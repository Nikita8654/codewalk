import type { Language, NodeStatus, TreeEdgeDef, TreeNodeDef, VizStep } from "./types";
import type { PasteVizResult } from "./llm";
import { detectLanguageHint, transpileToJs } from "./transpileToJs";
import { findUnsupportedApis, unsupportedMessage } from "./unsupportedApis";

export type OfflineTraceOptions = {
  code: string;
  /** e.g. `fib(5)` or `permute([1,2,3])` */
  entry: string;
  language?: Language;
  maxDepth?: number;
  maxCalls?: number;
};

export type OfflineTraceResult = PasteVizResult & {
  warnings: string[];
  diagnosis: string | null;
  returnValue: string | null;
  callCount: number;
  maxDepthReached: number;
};

type Frame = {
  nodeId: string;
  label: string;
  args: unknown[];
};

function formatArg(v: unknown): string {
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number" || typeof v === "boolean" || v === null) return String(v);
  if (Array.isArray(v)) {
    if (v.length > 8) return `[${v.slice(0, 8).map(formatArg).join(", ")}, …]`;
    return `[${v.map(formatArg).join(", ")}]`;
  }
  if (typeof v === "object" && v) {
    try {
      const s = JSON.stringify(v);
      return s.length > 48 ? `${s.slice(0, 45)}…` : s;
    } catch {
      return "{…}";
    }
  }
  return String(v);
}

/** Shorter labels for tree nodes so long strings don't dominate the canvas. */
function formatArgCompact(v: unknown): string {
  if (typeof v === "string") {
    if (v.length <= 10) return JSON.stringify(v);
    return JSON.stringify(`${v.slice(0, 6)}…`);
  }
  return formatArg(v);
}

function shortEdgeLabel(args: unknown[]): string {
  const nums = args.filter((a) => typeof a === "number");
  if (nums.length >= 2) return `${nums[nums.length - 2]}, ${nums[nums.length - 1]}`;
  if (nums.length === 1) return String(nums[0]);
  if (args.length === 0) return "call";
  return args.map(formatArgCompact).join(", ");
}

function formatResult(v: unknown): string {
  try {
    if (typeof v === "undefined") return "undefined";
    return typeof v === "string" ? JSON.stringify(v) : JSON.stringify(v);
  } catch {
    return String(v);
  }
}

/** Detect top-level function declarations / const fn = … */
export function detectFunctionNames(code: string): string[] {
  const names = new Set<string>();
  const patterns = [
    /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(/g,
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?function\b/g,
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(/g,
    /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?[A-Za-z_$][\w$]*\s*=>/g,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(code))) names.add(m[1]);
  }
  return [...names];
}

/** Heuristic: looks like Java/C#/typed method, not JS. */
export function looksLikeTypedMethodCode(code: string): boolean {
  return (
    /\b(private|public|protected)\s+(static\s+)?[\w<>\[\]]+\s+\w+\s*\(/.test(code) ||
    /\b(boolean|void|int|String|char|float|double|long)\s+\w+\s*\(/.test(code) ||
    /\w+\.(charAt|length)\s*\(/.test(code) && /\bString\b/.test(code)
  );
}

function detectAnyFunctionNames(code: string): string[] {
  const js = detectFunctionNames(code);
  if (js.length) return js;
  const names = new Set<string>();
  // Java methods
  for (const m of code.matchAll(
    /\b(?:public|private|protected|static|final|\s)*\s*(?:[\w.<>[\]]+)\s+([A-Za-z_][\w]*)\s*\(/g,
  )) {
    if (!/^(if|for|while|switch|catch|return)$/.test(m[1])) names.add(m[1]);
  }
  // Python
  for (const m of code.matchAll(/\bdef\s+([A-Za-z_][\w]*)\s*\(/g)) names.add(m[1]);
  // Go
  for (const m of code.matchAll(/\bfunc\s+([A-Za-z_][\w]*)\s*\(/g)) names.add(m[1]);
  return [...names];
}

export function suggestEntry(code: string): string {
  const names = detectAnyFunctionNames(code);
  if (names.includes("fib")) return "fib(5)";
  if (names.includes("factorial")) return "factorial(5)";
  if (names.includes("solve")) {
    // Common LeetCode-style string match helpers (s, p, i, j)
    if (
      /solve\s*\([^)]*\b(String|s)\b[^)]*\b(String|p)\b/i.test(code) ||
      /charAt|\.length\(\)|p\[/.test(code)
    ) {
      return 'solve("aa", "a*", 1, 1)';
    }
    return "solve(0)";
  }
  if (names.includes("search")) return "search(0, 6)";
  if (names.includes("permute") || names.includes("permutations")) {
    return `${names.find((n) => n.startsWith("permut")) ?? "permute"}()`;
  }
  if (names[0]) return `${names[0]}(3)`;
  return "main()";
}

/**
 * Offline trace for Python / Java / JavaScript / Go.
 * Non-JS sources are transpiled to JS, then executed with the same recursion tracer.
 */
export function traceOffline(options: OfflineTraceOptions): OfflineTraceResult {
  const language = detectLanguageHint(options.code, options.language ?? "javascript");
  const blocked = findUnsupportedApis(options.code, language);
  // Soft-warn for a single mild hit; hard-fail when several native-only APIs appear
  const hard = blocked.filter(
    (h) =>
      !/ArrayList|typed array/i.test(h) &&
      !/collections \(beyond/i.test(h),
  );
  if (hard.length >= 2 || blocked.some((h) => /import|Streams|goroutine|numpy|pandas|require/i.test(h))) {
    throw new Error(unsupportedMessage(language, blocked));
  }

  let js: string;
  let notes: string[];
  try {
    ({ js, notes } = transpileToJs(options.code, language));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(
      `${msg} — Offline mode cannot run a full ${language} runtime in the browser (no JVM/CPython/Go). ` +
        `Keep the recursive function self-contained, or use Optional LLM assist.`,
    );
  }

  try {
    const result = traceJavaScript({
      ...options,
      code: js,
      entry: options.entry,
    });
    const warnNative =
      blocked.length > 0
        ? [
            `Note: detected ${language}-specific APIs (${blocked.join(", ")}); tracing may be incomplete if they matter at runtime.`,
          ]
        : [];
    return {
      ...result,
      title: `Offline · ${language}`,
      warnings: [...notes, ...warnNative, ...result.warnings],
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/Unexpected|SyntaxError|is not defined/i.test(msg) || msg.includes("never called")) {
      throw new Error(
        `${msg} This often means a ${language}-only API or syntax didn't convert cleanly. ` +
          `Simplify to pure recursion (no stdlib-heavy calls), fix Entry arguments, and try again.`,
      );
    }
    throw e;
  }
}

/**
 * Run pasted JavaScript in-browser with call wrapping.
 * Builds a recursion tree + VizSteps. Detects runaway depth / call count
 * (typical missing or wrong base case).
 */
export function traceJavaScript(options: OfflineTraceOptions): OfflineTraceResult {
  const maxDepth = options.maxDepth ?? 14;
  const maxCalls = options.maxCalls ?? 250;
  const code = options.code.trim();
  const entry = options.entry.trim();
  if (!code) throw new Error("Paste a recursive function first.");
  if (!entry) throw new Error("Provide an entry call, e.g. fib(5) or solve(\"aa\", \"a*\", 1, 1).");

  const fnNames = detectFunctionNames(code);
  if (fnNames.length === 0) {
    if (looksLikeTypedMethodCode(code)) {
      throw new Error(
        "Could not run this as JavaScript. Pick the correct language tab (Java / Python / Go) and click Build tree offline — Codewalk will convert it automatically.",
      );
    }
    throw new Error(
      "No function found after conversion. Use a named function/method (solve, fib, …) and set Entry to call it — e.g. solve(\"aa\", \"a*\", 1, 1), not main() unless you defined main.",
    );
  }

  const nodes: TreeNodeDef[] = [];
  const edges: TreeEdgeDef[] = [];
  const nodeIds: string[] = [];
  const warnings: string[] = [];
  let diagnosis: string | null = null;

  const status: Record<string, NodeStatus> = {};
  const nodeReturns: Record<string, string> = {};
  const steps: VizStep[] = [];
  const stack: Frame[] = [];
  let callCount = 0;
  let maxDepthReached = 0;
  const argRepeats = new Map<string, number>();

  function snapshotStatus(): Record<string, NodeStatus> {
    return { ...status };
  }

  function emit(partial: Omit<VizStep, "id" | "nodeStatus" | "nodeReturns">) {
    steps.push({
      id: steps.length + 1,
      nodeStatus: snapshotStatus(),
      nodeReturns: { ...nodeReturns },
      ...partial,
    });
  }

  function setCurrent(id: string) {
    for (const k of Object.keys(status)) {
      if (status[k] === "current") status[k] = "visited";
    }
    status[id] = "current";
  }

  function wrap(name: string, fn: (...args: unknown[]) => unknown) {
    return function wrapped(this: unknown, ...args: unknown[]) {
      callCount += 1;
      if (callCount > maxCalls) {
        const err = new Error(
          `Stopped after ${maxCalls} calls — likely infinite recursion (missing or unreachable base case).`,
        );
        (err as Error & { code?: string }).code = "infinite";
        throw err;
      }

      const fullLabel = `${name}(${args.map(formatArg).join(", ")})`;
      const label = `${name}(${args.map(formatArgCompact).join(", ")})`;
      const sig = `${name}::${args.map(formatArg).join(",")}`;
      argRepeats.set(sig, (argRepeats.get(sig) ?? 0) + 1);
      if ((argRepeats.get(sig) ?? 0) >= 8) {
        warnings.push(
          `Arguments ${fullLabel} repeated many times — base case may be wrong for this input.`,
        );
      }

      const nodeId = `c${callCount}`;
      nodeIds.push(nodeId);
      nodes.push({ id: nodeId, label });
      status[nodeId] = "not_reached";

      const parent = stack[stack.length - 1];
      if (parent) {
        const edgeId = `${parent.nodeId}->${nodeId}`;
        edges.push({
          id: edgeId,
          source: parent.nodeId,
          target: nodeId,
          label: shortEdgeLabel(args),
        });
      }

      setCurrent(nodeId);
      stack.push({ nodeId, label: fullLabel, args });
      maxDepthReached = Math.max(maxDepthReached, stack.length);

      if (stack.length > maxDepth) {
        const err = new Error(
          `Call stack exceeded depth ${maxDepth} at ${fullLabel}. Check the base case — the tree never bottoms out.`,
        );
        (err as Error & { code?: string }).code = "depth";
        throw err;
      }

      emit({
        line: guessLine(code, name),
        narrative: `Enter ${fullLabel}. Depth ${stack.length}.`,
        nodeId,
        callStack: stack.map((f) => f.label),
        locals: Object.fromEntries(
          args.map((a, i) => [`arg${i}`, formatArg(a)]),
        ),
      });

      try {
        const result = fn.apply(this, args);
        const ret = formatResult(result);
        setCurrent(nodeId);
        status[nodeId] = "recorded";
        nodeReturns[nodeId] = ret;
        emit({
          line: guessLine(code, name),
          narrative: `Return from ${fullLabel} → ${ret}.`,
          nodeId,
          callStack: stack.map((f) => f.label),
          locals: {
            ...Object.fromEntries(args.map((a, i) => [`arg${i}`, formatArg(a)])),
            result: ret,
          },
          results: [ret],
        });
        return result;
      } catch (e) {
        setCurrent(nodeId);
        status[nodeId] = "visited";
        throw e;
      } finally {
        stack.pop();
        if (stack.length > 0) {
          setCurrent(stack[stack.length - 1].nodeId);
        }
      }
    };
  }

  const wrapAssignments = fnNames
    .map((n) => `if (typeof ${n} === "function") ${n} = __wrap(${JSON.stringify(n)}, ${n});`)
    .join("\n");

  const body = `
"use strict";
${code}
${wrapAssignments}
return (${entry});
`;

  let returnValue: string | null = null;

  emit({
    line: 1,
    narrative: `Offline trace: run ${entry} with recursion guards (max depth ${maxDepth}, max calls ${maxCalls}).`,
    nodeId: "",
    callStack: [],
    locals: { entry },
  });

  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- intentional sandbox for local educational tracing
    const runner = new Function("__wrap", body);
    const result = runner(wrap);
    returnValue = formatResult(result);
    for (const id of nodeIds) {
      if (status[id] === "current") status[id] = "visited";
    }
    emit({
      line: 1,
      narrative: `Finished. ${entry} → ${returnValue}. ${callCount} call(s), max depth ${maxDepthReached}.`,
      nodeId: nodeIds[0] ?? "",
      callStack: [],
      locals: { result: returnValue ?? "undefined", calls: String(callCount) },
      results: returnValue != null ? [returnValue] : [],
    });
    diagnosis = null;
  } catch (e) {
    const err = e as Error & { code?: string };
    const message = err?.message ?? String(e);
    diagnosis =
      err.code === "infinite" || err.code === "depth"
        ? message
        : `Runtime error while tracing: ${message}`;

    if (err.code === "infinite" || err.code === "depth") {
      warnings.push(diagnosis);
    }

    const current = stack[stack.length - 1]?.nodeId ?? nodeIds[nodeIds.length - 1] ?? "";
    emit({
      line: guessLine(code, stack[stack.length - 1]?.label.split("(")[0] ?? fnNames[0]),
      narrative: `⚠ ${diagnosis}`,
      nodeId: current,
      callStack: stack.map((f) => f.label),
      locals: {
        calls: String(callCount),
        depth: String(stack.length),
      },
    });
  }

  if (nodes.length === 0) {
    throw new Error(
      `Entry \`${entry}\` never called a traced function. Check the entry call matches a function in your code (${fnNames.join(", ")}).`,
    );
  }

  // Ensure every node has a status key
  for (const n of nodes) {
    if (!status[n.id]) status[n.id] = "not_reached";
  }
  // Re-stamp last step statuses for consistency on early failure
  if (steps.length > 0) {
    steps[steps.length - 1] = {
      ...steps[steps.length - 1],
      nodeStatus: snapshotStatus(),
      nodeReturns: { ...nodeReturns },
    };
  }

  const titleFn = fnNames[0] ?? "recursion";
  return {
    title: `Offline: ${titleFn}`,
    nodes,
    edges,
    steps,
    warnings: [...new Set(warnings)],
    diagnosis,
    returnValue,
    callCount,
    maxDepthReached,
  };
}

function guessLine(code: string, name: string): number {
  const lines = code.split("\n");
  const idx = lines.findIndex((l) => l.includes(`function ${name}`) || l.includes(`${name} =`));
  return idx >= 0 ? idx + 1 : 1;
}
