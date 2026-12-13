import type { Language } from "./types";

export type TranspileResult = {
  js: string;
  notes: string[];
};

/**
 * Convert a recursive function written in Python / Java / Go / JS into
 * runnable JavaScript for in-browser offline tracing.
 *
 * Supports typical interview-style recursive helpers (if/return/calls).
 * Not a full language runtime — exotic syntax may need a small rewrite.
 */
export function transpileToJs(code: string, language: Language): TranspileResult {
  const src = code.trim();
  const notes: string[] = [];

  if (!src) {
    throw new Error("Paste a recursive function first.");
  }

  switch (language) {
    case "javascript":
      return { js: src, notes };
    case "java":
      return { js: transpileJava(src, notes), notes };
    case "python":
      return { js: transpilePython(src, notes), notes };
    case "go":
      return { js: transpileGo(src, notes), notes };
    default:
      return { js: src, notes };
  }
}

function transpileJava(src: string, notes: string[]): string {
  notes.push("Converted Java → JavaScript for offline tracing (types/modifiers stripped).");
  let s = stripBlockComments(src);
  s = s.replace(/\/\/.*$/gm, "");

  // Full method signatures → function name(params)
  // e.g. private boolean solve(String s, String p, int i, int j) {
  s = s.replace(
    /\b(?:public|private|protected)?\s*(?:static\s+)?(?:final\s+)?(?:[\w.]+(?:\s*<[^>]+>)?)\s+([A-Za-z_][\w]*)\s*\(([^)]*)\)\s*\{/g,
    (_m, name: string, params: string) => {
      if (/^(if|for|while|switch|catch)$/.test(name)) return _m;
      const names = params
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => p.split(/\s+/).pop()!.replace(/[\[\]]/g, ""));
      return `function ${name}(${names.join(", ")}) {`;
    },
  );

  s = s.replace(/\bfunction\s+function\s+/g, "function ");

  // Local declarations: boolean skip = … → let skip = …
  s = s.replace(
    /\b(?:boolean|int|long|short|byte|float|double|char|String|Integer|Boolean|Object|var|List|ArrayList)(?:\s*<[^>]+>)?\s+([A-Za-z_][\w]*)\s*=/g,
    "let $1 =",
  );
  // Local declarations without init: int i; → let i;
  s = s.replace(
    /\b(?:boolean|int|long|short|byte|float|double|char|String|Integer|Boolean|Object)\s+([A-Za-z_][\w]*)\s*;/g,
    "let $1;",
  );

  // Java string/array APIs
  s = s.replace(/\.length\(\)/g, ".length");
  s = s.replace(/\.charAt\s*\(\s*([^)]+)\s*\)/g, "[$1]");
  s = s.replace(/\.equals\s*\(\s*([^)]+)\s*\)/g, " === $1");
  s = s.replace(/\bnull\b/g, "null");
  s = s.replace(/\bnew\s+ArrayList\s*(?:<[^>]*>)?\s*\(\s*\)/g, "[]");

  if (!/\bfunction\s+\w+\s*\(/.test(s)) {
    throw new Error(
      "Could not find a Java method to convert. Use something like: private boolean solve(String s, int i) { ... }",
    );
  }
  return s.trim();
}

function transpileGo(src: string, notes: string[]): string {
  notes.push("Converted Go → JavaScript for offline tracing (types stripped).");
  let s = stripBlockComments(src);
  s = s.replace(/\/\/.*$/gm, "");

  // func Name(params) ReturnType {  OR  func Name(params) {
  s = s.replace(
    /\bfunc\s+([A-Za-z_][\w]*)\s*\(([^)]*)\)\s*[\w\[\].]*(?:\s*,\s*[\w\[\].]*)*\s*\{/g,
    (_m, name: string, params: string) => {
      const names = parseGoParams(params);
      return `function ${name}(${names.join(", ")}) {`;
    },
  );

  s = s.replace(/:=/g, "=");
  // rune/string indexing already []
  s = s.replace(/\blen\s*\(\s*([^)]+)\s*\)/g, "$1.length");
  // Go if/for without parens → JS parens: if n <= 1 { → if (n <= 1) {
  s = s.replace(/\bif\s+([^{]+)\s*\{/g, (_m, cond: string) => {
    const c = cond.trim();
    if (c.startsWith("(") && c.endsWith(")")) return `if ${c} {`;
    return `if (${c}) {`;
  });
  s = s.replace(/\bfor\s+([^{]+)\s*\{/g, (_m, cond: string) => {
    const c = cond.trim();
    // range loops not supported offline yet
    if (/\brange\b/.test(c)) {
      throw new Error(
        "Go `for range` is not supported offline yet — use an index loop or paste a simpler recursive helper.",
      );
    }
    if (c.startsWith("(")) return `for ${c} {`;
    return `for (${c}) {`;
  });

  if (!/\bfunction\s+\w+\s*\(/.test(s)) {
    throw new Error(
      "Could not find a Go func to convert. Use: func solve(s string, i int) bool { ... }",
    );
  }
  return s.trim();
}

function parseGoParams(params: string): string[] {
  if (!params.trim()) return [];
  // Groups like: s, p string, i, j int
  const names: string[] = [];
  for (const part of params.split(",")) {
    const toks = part.trim().split(/\s+/).filter(Boolean);
    if (toks.length === 0) continue;
    // last token may be type; if only one token it's a name continuing a group
    if (toks.length === 1) {
      names.push(toks[0]);
    } else {
      // name type  OR  name name type — take all but last as names
      names.push(...toks.slice(0, -1));
    }
  }
  return names;
}

function transpilePython(src: string, notes: string[]): string {
  notes.push("Converted Python → JavaScript for offline tracing (indentation → braces).");
  // Normalize newlines and expand tabs
  const rawLines = src.replace(/\t/g, "    ").replace(/\r\n/g, "\n").split("\n");
  const lines = rawLines.map((l) => l.replace(/\s+$/g, ""));

  // Find def blocks and convert
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const defMatch = line.match(/^(\s*)def\s+([A-Za-z_][\w]*)\s*\((.*)\)\s*:/);
    if (!defMatch) {
      // skip module-level non-def noise lightly
      if (line.trim() && !line.trim().startsWith("#")) {
        // allow constants
        out.push(convertPythonExprLine(line, 0));
      }
      i += 1;
      continue;
    }

    const indent0 = defMatch[1].length;
    const name = defMatch[2];
    const params = defMatch[3]
      .split(",")
      .map((p) => p.trim().split("=")[0].trim())
      .filter((p) => p && p !== "self" && p !== "cls")
      .map((p) => p.replace(/:.*/, "").trim());

    out.push(`function ${name}(${params.join(", ")}) {`);
    i += 1;

    const bodyLines: { indent: number; text: string }[] = [];
    while (i < lines.length) {
      const L = lines[i];
      if (!L.trim()) {
        bodyLines.push({ indent: -1, text: "" });
        i += 1;
        continue;
      }
      if (L.trim().startsWith("#") && leadingSpaces(L) <= indent0) {
        break;
      }
      const ind = leadingSpaces(L);
      if (ind <= indent0 && L.trim()) {
        // next top-level
        break;
      }
      bodyLines.push({ indent: ind, text: L.slice(ind) });
      i += 1;
    }

    out.push(...pythonBodyToJs(bodyLines, indent0));
    out.push("}");
  }

  const js = out.join("\n").trim();
  if (!/\bfunction\s+\w+\s*\(/.test(js)) {
    throw new Error(
      "Could not find a Python def to convert. Use: def solve(s, p, i, j): ...",
    );
  }
  return js;
}

function leadingSpaces(line: string): number {
  const m = line.match(/^ */);
  return m ? m[0].length : 0;
}

function pythonBodyToJs(
  body: { indent: number; text: string }[],
  baseIndent: number,
): string[] {
  // Use relative indent levels (usually 4 spaces)
  const meaningful = body.filter((b) => b.indent >= 0 && b.text.trim());
  const indents = [...new Set(meaningful.map((b) => b.indent))].sort((a, b) => a - b);
  const levelOf = (ind: number) => Math.max(0, indents.indexOf(ind));

  const result: string[] = [];
  const stack: number[] = [-1]; // indent levels open

  const closeTo = (level: number) => {
    while (stack.length > 1 && stack[stack.length - 1] >= level) {
      stack.pop();
      result.push("}");
    }
  };

  for (const row of body) {
    if (row.indent < 0 || !row.text.trim()) {
      result.push("");
      continue;
    }
    if (row.text.trim().startsWith("#")) {
      result.push("// " + row.text.trim().slice(1).trim());
      continue;
    }

    const level = levelOf(row.indent);
    closeTo(level);

    let text = row.text.trim();
    // if / elif / else / while / for
    const ifm = text.match(/^if\s+(.+):$/);
    const elifm = text.match(/^elif\s+(.+):$/);
    const elsem = text.match(/^else\s*:$/);
    const whilem = text.match(/^while\s+(.+):$/);
    const form = text.match(/^for\s+([A-Za-z_][\w]*)\s+in\s+(.+):$/);

    if (ifm) {
      result.push(`if (${pyExpr(ifm[1])}) {`);
      stack.push(level);
      continue;
    }
    if (elifm) {
      // close previous block at same level already done by closeTo? elif needs } else if
      // closeTo(level) closed deeper; for elif we need to close the previous if at same level
      if (stack[stack.length - 1] === level - 0 && result.length) {
        // previous if opened at level — replace last close
      }
      // Simpler: close one brace for previous if/elif body then else if
      if (stack.length && stack[stack.length - 1] === level) {
        stack.pop();
        result.push("}");
      }
      result.push(`else if (${pyExpr(elifm[1])}) {`);
      stack.push(level);
      continue;
    }
    if (elsem) {
      if (stack.length && stack[stack.length - 1] === level) {
        stack.pop();
        result.push("}");
      }
      result.push("else {");
      stack.push(level);
      continue;
    }
    if (whilem) {
      result.push(`while (${pyExpr(whilem[1])}) {`);
      stack.push(level);
      continue;
    }
    if (form) {
      result.push(
        `for (const ${form[1]} of ${pyExpr(form[2])}) {`,
      );
      stack.push(level);
      continue;
    }

    // return / assign / expr
    if (text.startsWith("return ")) {
      result.push(`return ${pyExpr(text.slice(7))};`);
    } else if (text === "return") {
      result.push("return;");
    } else if (/^[A-Za-z_][\w]*(\[[^\]]+\])?\s*=/.test(text)) {
      result.push(`${pyExpr(text)};`);
    } else {
      result.push(`${pyExpr(text)};`);
    }
  }

  while (stack.length > 1) {
    stack.pop();
    result.push("}");
  }

  void baseIndent;
  return result;
}

function convertPythonExprLine(line: string, _indent: number): string {
  const t = line.trim();
  if (!t || t.startsWith("#")) return "";
  return pyExpr(t) + ";";
}

function pyExpr(expr: string): string {
  let e = expr.trim();
  e = e.replace(/\bTrue\b/g, "true");
  e = e.replace(/\bFalse\b/g, "false");
  e = e.replace(/\bNone\b/g, "null");
  e = e.replace(/\band\b/g, "&&");
  e = e.replace(/\bor\b/g, "||");
  e = e.replace(/\bnot\b/g, "!");
  // len(x) → x.length
  e = e.replace(/\blen\s*\(\s*([^)]+)\s*\)/g, "$1.length");
  // // comments already handled
  return e;
}

function stripBlockComments(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Detect language from code if the UI tab is wrong. */
export function detectLanguageHint(code: string, fallback: Language): Language {
  if (/^\s*def\s+\w+\s*\(/m.test(code)) return "python";
  if (/\bfunc\s+\w+\s*\(/.test(code)) return "go";
  if (
    /\b(private|public|protected)\s+/.test(code) ||
    /\b(boolean|String|void|int)\s+\w+\s*\(/.test(code)
  ) {
    return "java";
  }
  if (/\bfunction\s+\w+\s*\(|\bconst\s+\w+\s*=/.test(code)) return "javascript";
  return fallback;
}
