"use client";

import { useMemo, useState } from "react";
import {
  DEFAULT_LLM,
  generateVizFromCode,
  loadLlmSettings,
  saveLlmSettings,
  type LlmSettings,
  type PasteVizResult,
} from "@/lib/llm";
import { suggestEntry, traceOffline } from "@/lib/offlineTrace";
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

export function PasteMode({
  language,
  code,
  onCodeChange,
  onLanguageChange,
  onGenerated,
  onClose,
}: Props) {
  const [entry, setEntry] = useState(() => suggestEntry(code));
  const [settings, setSettings] = useState<LlmSettings>(() => loadLlmSettings());
  const [showLlm, setShowLlm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);

  const suggested = useMemo(() => suggestEntry(code), [code]);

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
      const result = traceOffline({
        code,
        entry: entry.trim() || suggested,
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
            <strong>No API key required.</strong> Paste Python, Java, JavaScript, or Go —
            Codewalk converts it and builds the recursion tree in your browser, flagging
            runaway depth / missing base cases. Set <em>Entry call</em> to your function
            (e.g. <code>solve(&quot;aa&quot;, &quot;a*&quot;, 1, 1)</code>), not{" "}
            <code>main()</code> unless you defined <code>main</code>.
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
        <label>
          Entry call
          <input
            type="text"
            value={entry}
            onChange={(e) => setEntry(e.target.value)}
            placeholder={suggested}
            spellCheck={false}
          />
        </label>
      </div>

      <p className="paste-hint">
        Pick the language that matches your paste. Offline mode transpiles to JS and
        executes locally — keep inputs small so the tree stays readable.
      </p>

      <textarea
        className="paste-code"
        value={code}
        onChange={(e) => {
          onCodeChange(e.target.value);
          if (!entry || entry === suggested) {
            setEntry(suggestEntry(e.target.value));
          }
        }}
        spellCheck={false}
        placeholder={PLACEHOLDERS[language]}
      />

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
            Optional richer narration via an OpenAI-compatible API. Key stays in{" "}
            <code>localStorage</code> only. Offline mode above does not need this.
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
