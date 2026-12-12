"use client";

import { useState } from "react";
import {
  DEFAULT_LLM,
  generateVizFromCode,
  loadLlmSettings,
  saveLlmSettings,
  type LlmSettings,
  type PasteVizResult,
} from "@/lib/llm";
import type { Language } from "@/lib/types";
import { LANGUAGE_LABELS } from "@/lib/types";

type Props = {
  language: Language;
  code: string;
  onCodeChange: (code: string) => void;
  onGenerated: (result: PasteVizResult, code: string) => void;
  onClose: () => void;
};

export function PasteMode({
  language,
  code,
  onCodeChange,
  onGenerated,
  onClose,
}: Props) {
  const [settings, setSettings] = useState<LlmSettings>(() => loadLlmSettings());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);

  function updateSettings(patch: Partial<LlmSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveLlmSettings(next);
  }

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const result = await generateVizFromCode(code, LANGUAGE_LABELS[language], settings);
      onGenerated(result, code);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generation failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="paste-panel">
      <div className="paste-header">
        <div>
          <h2>Paste any recursive code</h2>
          <p>
            Your API key stays in <code>localStorage</code> and is sent only to the
            endpoint you configure (OpenAI-compatible). No server secrets needed.
          </p>
        </div>
        <button type="button" className="ctrl-btn" onClick={onClose}>
          Back to templates
        </button>
      </div>

      <div className="paste-settings">
        <label>
          API key
          <div className="key-row">
            <input
              type={showKey ? "text" : "password"}
              value={settings.apiKey}
              onChange={(e) => updateSettings({ apiKey: e.target.value })}
              placeholder="sk-..."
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

      <textarea
        className="paste-code"
        value={code}
        onChange={(e) => onCodeChange(e.target.value)}
        spellCheck={false}
        placeholder="Paste a recursive function…"
      />

      <div className="paste-actions">
        <button
          type="button"
          className="ctrl-btn ctrl-primary"
          onClick={run}
          disabled={busy || !code.trim()}
        >
          {busy ? "Generating steps…" : "Generate visualization"}
        </button>
        {error && <p className="paste-error">{error}</p>}
      </div>
    </div>
  );
}
