import type { Language } from "./types";

type Rule = { re: RegExp; label: string };

const RULES: Record<Language, Rule[]> = {
  javascript: [
    { re: /\brequire\s*\(/, label: "Node require()" },
    { re: /\bimport\s+.+from\b/, label: "ESM imports" },
    { re: /\bfetch\s*\(/, label: "fetch()" },
    { re: /\bfs\.|path\.|process\./, label: "Node built-ins" },
  ],
  java: [
    { re: /\bSystem\.out\./, label: "System.out" },
    { re: /\bScanner\b|\bBufferedReader\b/, label: "I/O classes" },
    { re: /\bHashMap\b|\bHashSet\b|\bTreeMap\b|\bLinkedList\b/, label: "java.util collections (beyond ArrayList→[])" },
    { re: /\bstream\s*\(|\.stream\s*\(/, label: "Java Streams" },
    { re: /\bOptional\b/, label: "Optional" },
    { re: /\bsynchronized\b/, label: "synchronized" },
    { re: /\bnew\s+\w+\s*\[/, label: "typed array construction" },
    { re: /\bclass\s+\w+/, label: "full class definitions (paste the recursive method only)" },
  ],
  python: [
    { re: /^\s*import\s+\w+/m, label: "import" },
    { re: /^\s*from\s+\w+\s+import/m, label: "from … import" },
    { re: /\bopen\s*\(/, label: "open()" },
    { re: /\bnumpy\b|\bpandas\b|\brequests\b/, label: "third-party libraries" },
    { re: /@[A-Za-z_]/, label: "decorators" },
    { re: /\basync\s+def\b/, label: "async def" },
    { re: /\byield\b/, label: "generators / yield" },
    { re: /\bwith\s+/, label: "with statements" },
  ],
  go: [
    { re: /^\s*import\s+/m, label: "import" },
    { re: /\bfmt\./, label: "fmt" },
    { re: /\bmake\s*\(/, label: "make()" },
    { re: /\bappend\s*\(/, label: "append()" },
    { re: /\bgo\s+\w+/, label: "goroutines" },
    { re: /\bchan\b/, label: "channels" },
    { re: /\brange\b/, label: "for range" },
    { re: /\bdefer\b/, label: "defer" },
  ],
};

/**
 * Detect language features that offline transpile cannot faithfully run.
 * Returns human-readable labels (empty = looks OK for interview-style recursion).
 */
export function findUnsupportedApis(code: string, language: Language): string[] {
  const hits: string[] = [];
  for (const rule of RULES[language] ?? []) {
    if (rule.re.test(code)) hits.push(rule.label);
  }
  return [...new Set(hits)];
}

export function unsupportedMessage(language: Language, hits: string[]): string {
  return (
    `This ${language} paste uses features offline mode can't emulate in the browser yet: ${hits.join(", ")}. ` +
    `Offline tracing runs a sandboxed conversion to JavaScript (browsers don't ship a JVM / CPython / Go runtime). ` +
    `Paste a self-contained recursive helper (if / return / self-calls), or use Optional LLM assist for narration without executing native APIs.`
  );
}
