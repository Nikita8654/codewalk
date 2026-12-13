import type { NodeStatus, TreeEdgeDef, TreeNodeDef, VizStep } from "./types";
import type { PasteVizResult } from "./llm";

export type OfflineTraceOptions = {
  code: string;
  /** e.g. `fib(5)` or `permute([1,2,3])` */
  entry: string;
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

export function suggestEntry(code: string): string {
  const names = detectFunctionNames(code);
  if (names.includes("fib")) return "fib(5)";
  if (names.includes("factorial")) return "factorial(5)";
  if (names.includes("solve")) {
    // Common LeetCode-style string DP / match helpers
    if (/solve\s*\(\s*[^)]*s[^)]*p[^)]*i[^)]*j/.test(code) || /charAt/.test(code)) {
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
 * Run pasted JavaScript in-browser with call wrapping.
 * Builds a recursion tree + VizSteps. Detects runaway depth / call count
 * (typical missing or wrong base case).
 */
export function traceJavaScript(options: OfflineTraceOptions): OfflineTraceResult {
  const maxDepth = options.maxDepth ?? 14;
  const maxCalls = options.maxCalls ?? 250;
  const code = options.code.trim();
  const entry = options.entry.trim();
  if (!code) throw new Error("Paste a recursive JavaScript function first.");
  if (!entry) throw new Error("Provide an entry call, e.g. fib(5).");

  const fnNames = detectFunctionNames(code);
  if (fnNames.length === 0) {
    if (looksLikeTypedMethodCode(code)) {
      throw new Error(
        "This looks like Java (or another typed language). Offline tracing only runs JavaScript in the browser — rewrite as `function solve(...) { ... }` (drop types like String/int/boolean and modifiers like private), set Entry to something like solve(\"aa\", \"a*\", 1, 1), then Build tree offline. Or open Optional: LLM assist for Java as-is.",
      );
    }
    throw new Error(
      "No JavaScript function found. Use `function name(...) { ... }` or `const name = (...) => { ... }`. Entry must call that name (not main() unless you defined main).",
    );
  }

  const nodes: TreeNodeDef[] = [];
  const edges: TreeEdgeDef[] = [];
  const nodeIds: string[] = [];
  const warnings: string[] = [];
  let diagnosis: string | null = null;

  const status: Record<string, NodeStatus> = {};
  const steps: VizStep[] = [];
  const stack: Frame[] = [];
  let callCount = 0;
  let maxDepthReached = 0;
  const argRepeats = new Map<string, number>();

  function snapshotStatus(): Record<string, NodeStatus> {
    return { ...status };
  }

  function emit(partial: Omit<VizStep, "id" | "nodeStatus">) {
    steps.push({
      id: steps.length + 1,
      nodeStatus: snapshotStatus(),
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

      const label = `${name}(${args.map(formatArg).join(", ")})`;
      const sig = `${name}::${args.map(formatArg).join(",")}`;
      argRepeats.set(sig, (argRepeats.get(sig) ?? 0) + 1);
      if ((argRepeats.get(sig) ?? 0) >= 8) {
        warnings.push(
          `Arguments ${label} repeated many times — base case may be wrong for this input.`,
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
          label: args.map(formatArg).join(", ") || "call",
        });
      }

      setCurrent(nodeId);
      stack.push({ nodeId, label, args });
      maxDepthReached = Math.max(maxDepthReached, stack.length);

      if (stack.length > maxDepth) {
        const err = new Error(
          `Call stack exceeded depth ${maxDepth} at ${label}. Check the base case — the tree never bottoms out.`,
        );
        (err as Error & { code?: string }).code = "depth";
        throw err;
      }

      emit({
        line: guessLine(code, name),
        narrative: `Enter ${label}. Depth ${stack.length}.`,
        nodeId,
        callStack: stack.map((f) => f.label),
        locals: Object.fromEntries(
          args.map((a, i) => [`arg${i}`, formatArg(a)]),
        ),
      });

      try {
        const result = fn.apply(this, args);
        setCurrent(nodeId);
        status[nodeId] = "recorded";
        emit({
          line: guessLine(code, name),
          narrative: `Return from ${label} → ${formatResult(result)}.`,
          nodeId,
          callStack: stack.map((f) => f.label),
          locals: {
            ...Object.fromEntries(args.map((a, i) => [`arg${i}`, formatArg(a)])),
            result: formatResult(result),
          },
          results: [formatResult(result)],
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
