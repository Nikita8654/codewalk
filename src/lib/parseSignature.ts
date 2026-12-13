import type { Language } from "./types";

export type ParamKind = "string" | "number" | "boolean" | "array" | "json" | "unknown";

export type FnParam = {
  name: string;
  typeLabel?: string;
  kind: ParamKind;
  /** Suggested starter value as text for the input box */
  defaultText: string;
};

export type FnSignature = {
  name: string;
  params: FnParam[];
};

/**
 * Extract the primary recursive function signature from pasted source
 * so the UI can ask for each argument separately.
 */
export function parseSignature(code: string, language: Language): FnSignature | null {
  const src = code.trim();
  if (!src) return null;

  if (language === "python" || /^\s*def\s+\w+\s*\(/m.test(src)) {
    const m = src.match(/\bdef\s+([A-Za-z_][\w]*)\s*\(([^)]*)\)\s*:/);
    if (m) return buildSig(m[1], parsePythonParams(m[2]));
  }

  if (language === "go" || /\bfunc\s+\w+\s*\(/.test(src)) {
    const m = src.match(/\bfunc\s+([A-Za-z_][\w]*)\s*\(([^)]*)\)/);
    if (m) return buildSig(m[1], parseGoParams(m[2]));
  }

  if (
    language === "java" ||
    /\b(?:public|private|protected|static|boolean|void|int|String)\b/.test(src)
  ) {
    const m = src.match(
      /\b(?:public|private|protected)?\s*(?:static\s+)?(?:final\s+)?(?:[\w.]+(?:\s*<[^>]+>)?)\s+([A-Za-z_][\w]*)\s*\(([^)]*)\)\s*\{/,
    );
    if (m && !/^(if|for|while|switch|catch)$/.test(m[1])) {
      return buildSig(m[1], parseJavaParams(m[2]));
    }
  }

  // JavaScript / fallback
  const js =
    src.match(/\bfunction\s+([A-Za-z_][\w]*)\s*\(([^)]*)\)/) ||
    src.match(/\b(?:const|let|var)\s+([A-Za-z_][\w]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>/) ||
    src.match(/\b(?:const|let|var)\s+([A-Za-z_][\w]*)\s*=\s*(?:async\s*)?function\s*\(([^)]*)\)/);
  if (js) return buildSig(js[1], parseJsParams(js[2]));

  return null;
}

function buildSig(name: string, params: FnParam[]): FnSignature {
  return { name, params };
}

function parseJsParams(raw: string): FnParam[] {
  if (!raw.trim()) return [];
  return raw.split(",").map((p) => {
    const name = p.trim().split("=")[0].trim().replace(/\s*:.*$/, "");
    return param(name, undefined);
  }).filter((p) => p.name);
}

function parsePythonParams(raw: string): FnParam[] {
  if (!raw.trim()) return [];
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && p !== "self" && p !== "cls")
    .map((p) => {
      const [left] = p.split("=");
      const [name, typ] = left.split(":").map((x) => x.trim());
      return param(name, typ);
    })
    .filter((p) => p.name);
}

function parseJavaParams(raw: string): FnParam[] {
  if (!raw.trim()) return [];
  return raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const parts = p.split(/\s+/);
      const name = parts[parts.length - 1].replace(/[\[\]]/g, "");
      const typ = parts.slice(0, -1).join(" ");
      return param(name, typ);
    })
    .filter((p) => p.name);
}

function parseGoParams(raw: string): FnParam[] {
  if (!raw.trim()) return [];
  // Groups: s, p string, i, j int
  const out: FnParam[] = [];
  for (const part of raw.split(",")) {
    const toks = part.trim().split(/\s+/).filter(Boolean);
    if (toks.length === 0) continue;
    if (toks.length === 1) {
      out.push(param(toks[0], undefined));
    } else {
      const typ = toks[toks.length - 1];
      for (const name of toks.slice(0, -1)) out.push(param(name, typ));
    }
  }
  // Fix dangling names from "s, p string" when split gave "s" alone then "p string"
  // Already handled: "s" alone gets unknown; next part "p string" adds p with type.
  // Re-scan: if we have unknown followed by typed, OK for UI.
  return out;
}

function param(name: string, typ?: string): FnParam {
  const kind = kindFromType(typ, name);
  return {
    name,
    typeLabel: typ,
    kind,
    defaultText: defaultFor(name, kind),
  };
}

function kindFromType(typ: string | undefined, name: string): ParamKind {
  const t = (typ || "").toLowerCase();
  if (/string|str|char/.test(t)) return "string";
  if (/bool/.test(t)) return "boolean";
  if (/int|long|short|byte|float|double|number|i32|i64|f64/.test(t)) return "number";
  if (/\[\]|list|array|slice|vector/.test(t)) return "array";
  // name heuristics
  if (/^(s|p|str|text|pattern|word)$/i.test(name)) return "string";
  if (/^(i|j|k|n|m|lo|hi|idx|index|left|right|depth)$/i.test(name)) return "number";
  if (/^(flag|ok|found)$/i.test(name)) return "boolean";
  if (/^(arr|nums|list|xs)$/i.test(name)) return "array";
  return "unknown";
}

function defaultFor(name: string, kind: ParamKind): string {
  if (kind === "string") {
    if (/^p$|pattern/i.test(name)) return "a*";
    if (/^s$|str|text/i.test(name)) return "aa";
    return "abc";
  }
  if (kind === "boolean") return "true";
  if (kind === "array") return "[1, 2, 3]";
  if (kind === "number") {
    if (/^i$/i.test(name)) return "1";
    if (/^j$/i.test(name)) return "1";
    if (/^n$/i.test(name)) return "4";
    return "0";
  }
  return "0";
}

/** Build `name(arg0, arg1, …)` from UI field values (already as JS literals text). */
export function buildEntryCall(name: string, values: Record<string, string>, params: FnParam[]): string {
  const args = params.map((p) => {
    const raw = (values[p.name] ?? p.defaultText).trim();
    return formatArgLiteral(raw, p.kind);
  });
  return `${name}(${args.join(", ")})`;
}

function formatArgLiteral(raw: string, kind: ParamKind): string {
  if (!raw) return kind === "string" ? '""' : "undefined";
  // User already quoted or used JSON
  if (
    (raw.startsWith('"') && raw.endsWith('"')) ||
    (raw.startsWith("'") && raw.endsWith("'")) ||
    (raw.startsWith("`") && raw.endsWith("`")) ||
    (raw.startsWith("[") && raw.endsWith("]")) ||
    (raw.startsWith("{") && raw.endsWith("}")) ||
    raw === "true" ||
    raw === "false" ||
    raw === "null" ||
    /^-?\d+(\.\d+)?$/.test(raw)
  ) {
    return raw;
  }
  if (kind === "string") return JSON.stringify(raw);
  if (kind === "number") {
    const n = Number(raw);
    return Number.isFinite(n) ? String(n) : raw;
  }
  if (kind === "boolean") return raw.toLowerCase() === "true" ? "true" : "false";
  if (kind === "array") {
    try {
      JSON.parse(raw);
      return raw;
    } catch {
      return JSON.stringify(raw.split(/[\s,]+/).filter(Boolean).map((x) => (/^\d+$/.test(x) ? Number(x) : x)));
    }
  }
  // unknown — try number, else string
  if (/^-?\d+(\.\d+)?$/.test(raw)) return raw;
  return JSON.stringify(raw);
}
