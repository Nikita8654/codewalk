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
import { suggestEntry, traceJavaScript } from "@/lib/offlineTrace";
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
      if (language !== "javascript") {
        onLanguageChange("javascript");
      }
      const result = traceJavaScript({
        code,
        entry: entry.trim() || suggested,
      });
      if (result.diagnosis) {
        setInfo(result.diagnosis);
      } else if (result.warnings.length) {
        setInfo(result.warnings.join(" "));
      } else {
        setInfo(
          `Traced ${result.callCount} calls (max depth ${result.maxDepthReached}). No API key used.`,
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
            <strong>No API key required.</strong> Codewalk runs your JavaScript in the
            browser, builds the recursion tree, and flags runaway depth / missing base
            cases. LLM is optional (other languages or richer narration only).
          </p>
        </div>
        <button type="button" className="ctrl-btn" onClick={onClose}>
          Back to templates
        </button>
      </div>

      <div className="paste-settings">
        <label>
          Language for editor
          <select
            value={language}
            onChange={(e) => onLanguageChange(e.target.value as Language)}
          >
            {(Object.keys(LANGUAGE_LABELS) as Language[]).map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang]}
                {lang !== "javascript" ? " (LLM optional)" : " (offline OK)"}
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

      {language !== "javascript" && (
        <p className="paste-hint">
          Offline tracing executes <strong>JavaScript</strong> only. Switch the language
          tab to JavaScript (or paste a JS version) for local tree building. Use optional
          LLM below for Python / Java / Go narration.
        </p>
      )}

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
        placeholder={`function fib(n) {\n  if (n <= 1) return n;\n  return fib(n - 1) + fib(n - 2);\n}`}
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
            Optional. Sends code to your OpenAI-compatible endpoint for multi-language
            walkthroughs. Key stays in <code>localStorage</code> only.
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
