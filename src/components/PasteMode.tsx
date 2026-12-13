"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_LLM,
  generateVizFromCode,
  loadLlmSettings,
  saveLlmSettings,
  type LlmSettings,
  type PasteVizResult,
} from "@/lib/llm";
import { traceOffline } from "@/lib/offlineTrace";
import {
  buildEntryCall,
  parseSignature,
  type FnParam,
  type FnSignature,
} from "@/lib/parseSignature";
import type { Language } from "@/lib/types";
import { LANGUAGE_LABELS } from "@/lib/types";

type Props = {
  language: Language;
  code: string;
  onCodeChange: (code: string) => void;
  onLanguageChange: (language: Language) => void;
  onGenerated: (result: PasteVizResult, code: string) => void;
  onClose: () => void;
};

const PLACEHOLDERS: Record<Language, string> = {
  javascript: `function solve(s, p, i, j) {\n  if (i < 0 && j < 0) return true;\n  if (j < 0) return false;\n  // ...\n}`,
  java: `private boolean solve(String s, String p, int i, int j) {\n  if (i < 0 && j < 0) return true;\n  if (j < 0) return false;\n  // ...\n}`,
  python: `def solve(s, p, i, j):\n    if i < 0 and j < 0:\n        return True\n    if j < 0:\n        return False\n    # ...`,
  go: `func solve(s string, p string, i int, j int) bool {\n  if i < 0 && j < 0 { return true }\n  if j < 0 { return false }\n  // ...\n}`,
};

function defaultsFromSig(sig: FnSignature | null): Record<string, string> {
  if (!sig) return {};
  const o: Record<string, string> = {};
  for (const p of sig.params) o[p.name] = p.defaultText;
  return o;
}

export function PasteMode({
  language,
  code,
  onCodeChange,
  onLanguageChange,
  onGenerated,
  onClose,
}: Props) {
  const signature = useMemo(() => parseSignature(code, language), [code, language]);
  const [paramValues, setParamValues] = useState<Record<string, string>>(() =>
    defaultsFromSig(parseSignature(code, language)),
  );
  const [settings, setSettings] = useState<LlmSettings>(() => loadLlmSettings());
  const [showLlm, setShowLlm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);

  // Refresh param fields when signature shape changes
  useEffect(() => {
    setParamValues((prev) => {
      const next = defaultsFromSig(signature);
      if (!signature) return next;
      for (const p of signature.params) {
        if (prev[p.name] !== undefined && prev[p.name] !== "") {
          next[p.name] = prev[p.name];
        }
      }
      return next;
    });
  }, [signature]);

  const entryPreview = useMemo(() => {
    if (!signature) return "";
    return buildEntryCall(signature.name, paramValues, signature.params);
  }, [signature, paramValues]);

  function updateSettings(patch: Partial<LlmSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveLlmSettings(next);
  }

  function runOffline() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (!signature) {
        throw new Error(
          "Could not detect a function signature. Paste a named function/method (e.g. solve / fib / def solve).",
        );
      }
      const entry = buildEntryCall(signature.name, paramValues, signature.params);
      const result = traceOffline({
        code,
        entry,
        language,
      });
      if (result.diagnosis) {
        setInfo(result.diagnosis);
      } else if (result.warnings.length) {
        setInfo(result.warnings.join(" "));
      } else {
        setInfo(
          `Traced ${result.callCount} calls (max depth ${result.maxDepthReached}). Offline — no API key.`,
        );
      }
      onGenerated(result, code);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Offline trace failed");
    } finally {
      setBusy(false);
    }
  }

  async function runLlm() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const result = await generateVizFromCode(code, LANGUAGE_LABELS[language], settings);
      setInfo("Built with optional LLM narration.");
      onGenerated(result, code);
    } catch (e) {
      setError(e instanceof Error ? e.message : "LLM generation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="paste-panel">
      <div className="paste-header">
        <div>
          <h2>Paste recursive code</h2>
          <p>
            <strong>No API key required.</strong> Paste Python, Java, JavaScript, or Go.
            Fill in <em>caller arguments</em> below — Codewalk builds the recursion tree in
            your browser and flags runaway depth / missing base cases.
          </p>
        </div>
        <button type="button" className="ctrl-btn" onClick={onClose}>
          Back to templates
        </button>
      </div>

      <div className="paste-settings">
        <label>
          Language
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as Language)}
          >
            {(Object.keys(LANGUAGE_LABELS) as Language[]).map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang]} (offline)
              </option>
            ))}
          </select>
        </label>
        {signature && (
          <label>
            Function
            <input type="text" value={signature.name} readOnly />
          </label>
        )}
      </div>

      <p className="paste-hint">
        Offline mode runs in the browser (no JVM / CPython / Go runtime onboard). It
        converts a <strong>self-contained recursive helper</strong> so we can instrument
        calls. Language-only libraries (e.g. Java Streams, Python imports, Go{" "}
        <code>fmt</code>) can&apos;t be emulated — you&apos;ll get a clear error instead of a
        wrong tree.
      </p>

      <textarea
        className="paste-code"
        value={code}
        onChange={(e) => onCodeChange(e.target.value)}
        spellCheck={false}
        placeholder={PLACEHOLDERS[language]}
      />

      {signature && signature.params.length > 0 ? (
        <div className="param-panel">
          <div className="panel-title">Caller arguments for {signature.name}(…)</div>
          <div className="param-grid">
            {signature.params.map((p: FnParam) => (
              <label key={p.name} className="param-field">
                <span>
                  {p.name}
                  {p.typeLabel ? <em> : {p.typeLabel}</em> : null}
                </span>
                <input
                  type="text"
                  value={paramValues[p.name] ?? ""}
                  onChange={(e) =>
                    setParamValues((prev) => ({ ...prev, [p.name]: e.target.value }))
                  }
                  placeholder={p.defaultText}
                  spellCheck={false}
                />
              </label>
            ))}
          </div>
          <p className="param-preview">
            Entry: <code>{entryPreview}</code>
          </p>
        </div>
      ) : (
        <p className="paste-hint">
          {code.trim()
            ? "No parameters detected (zero-arg function) — or paste a clearer signature so we can build argument fields."
            : "Paste a function to unlock argument fields."}
        </p>
      )}

      <div className="paste-actions">
        <button
          type="button"
          className="ctrl-btn ctrl-primary"
          onClick={runOffline}
          disabled={busy || !code.trim()}
        >
          {busy ? "Tracing…" : "Build tree offline"}
        </button>
        <button
          type="button"
          className="ctrl-btn"
          onClick={() => setShowLlm((s) => !s)}
        >
          {showLlm ? "Hide LLM options" : "Optional: LLM assist"}
        </button>
        {error && <p className="paste-error">{error}</p>}
        {info && !error && <p className="paste-info">{info}</p>}
      </div>

      {showLlm && (
        <div className="paste-llm">
          <p>
            Optional richer narration via an OpenAI-compatible API. Does not execute
            native language runtimes either — it asks the model for a step trace.
          </p>
          <div className="paste-settings">
            <label>
              API key
              <div className="key-row">
                <input
                  type={showKey ? "text" : "password"}
                  value={settings.apiKey}
                  onChange={(e) => updateSettings({ apiKey: e.target.value })}
                  placeholder="sk-…"
                  autoComplete="off"
                />
                <button type="button" className="ctrl-btn" onClick={() => setShowKey((s) => !s)}>
                  {showKey ? "Hide" : "Show"}
                </button>
              </div>
            </label>
            <label>
              Base URL
              <input
                type="url"
                value={settings.baseUrl}
                onChange={(e) => updateSettings({ baseUrl: e.target.value })}
                placeholder={DEFAULT_LLM.baseUrl}
              />
            </label>
            <label>
              Model
              <input
                type="text"
                value={settings.model}
                onChange={(e) => updateSettings({ model: e.target.value })}
                placeholder={DEFAULT_LLM.model}
              />
            </label>
          </div>
          <button
            type="button"
            className="ctrl-btn"
            onClick={runLlm}
            disabled={busy || !code.trim()}
          >
            Generate with LLM
          </button>
        </div>
      )}
    </div>
  );
}
