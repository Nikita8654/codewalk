"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { TEMPLATES } from "@/lib/templates";
import type { PasteVizResult } from "@/lib/llm";
import type {
  AlgorithmTemplate,
  Language,
  TreeEdgeDef,
  TreeNodeDef,
  VizStep,
} from "@/lib/types";
import { LANGUAGE_LABELS } from "@/lib/types";
import { Legend } from "./Legend";
import { NarrativeBox } from "./NarrativeBox";
import { PasteMode } from "./PasteMode";
import { PlaybackControls } from "./PlaybackControls";
import { VariableInspector } from "./VariableInspector";

const RecursionTree = dynamic(
  () => import("./RecursionTree").then((m) => m.RecursionTree),
  { ssr: false, loading: () => <div className="tree-canvas tree-loading">Loading tree…</div> },
);

const CodePanel = dynamic(
  () => import("./CodePanel").then((m) => m.CodePanel),
  { ssr: false, loading: () => <div className="code-panel code-loading">Loading editor…</div> },
);

type Mode = "template" | "paste";

type Session = {
  title: string;
  code: Record<Language, string> | string;
  nodes: TreeNodeDef[];
  edges: TreeEdgeDef[];
  steps: VizStep[];
  inputLabel?: string;
};

function sessionFromTemplate(t: AlgorithmTemplate): Session {
  return {
    title: t.name,
    code: t.code,
    nodes: t.nodes,
    edges: t.edges,
    steps: t.steps,
    inputLabel: t.inputLabel,
  };
}

const EMPTY_STEP: VizStep = {
  id: 0,
  line: 1,
  narrative: "Select a template or paste code to begin.",
  nodeId: "",
  nodeStatus: {},
  callStack: [],
  locals: {},
  results: [],
};

export function CodewalkApp() {
  const [mode, setMode] = useState<Mode>("template");
  const [templateId, setTemplateId] = useState(TEMPLATES[0].id);
  const [language, setLanguage] = useState<Language>("java");
  const [session, setSession] = useState<Session>(() =>
    sessionFromTemplate(TEMPLATES[0]),
  );
  const [pasteDraft, setPasteDraft] = useState(
    `function fib(n) {\n  if (n <= 1) return n;\n  return fib(n - 1) + fib(n - 2);\n}\n`,
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const steps = session.steps;
  const step = steps[stepIndex] ?? EMPTY_STEP;

  const sourceCode = useMemo(() => {
    if (typeof session.code === "string") return session.code;
    return session.code[language];
  }, [session.code, language]);

  const selectTemplate = useCallback((id: string) => {
    const t = TEMPLATES.find((x) => x.id === id);
    if (!t) return;
    setTemplateId(id);
    setSession(sessionFromTemplate(t));
    setStepIndex(0);
    setPlaying(false);
    setMode("template");
  }, []);

  const onGenerated = useCallback(
    (result: PasteVizResult, code: string) => {
      setSession({
        title: result.title ?? "Custom recursion",
        code,
        nodes: result.nodes,
        edges: result.edges,
        steps: result.steps,
      });
      setStepIndex(0);
      setPlaying(false);
      setMode("template");
    },
    [],
  );

  const goPrev = useCallback(() => {
    setPlaying(false);
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const goNext = useCallback(() => {
    setStepIndex((i) => Math.min(steps.length - 1, i + 1));
  }, [steps.length]);

  const reset = useCallback(() => {
    setPlaying(false);
    setStepIndex(0);
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (stepIndex >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const ms = Math.max(180, 900 / speed);
    const t = window.setTimeout(() => {
      setStepIndex((i) => Math.min(steps.length - 1, i + 1));
    }, ms);
    return () => window.clearTimeout(t);
  }, [playing, stepIndex, steps.length, speed]);

  return (
    <div className="app-shell">
      <div className="lab-atmosphere" aria-hidden />
      <div className="app-inner">
      <header className="app-header">
        <div className="brand-block">
          <p className="brand">codewalk</p>
          <p className="brand-tag">Recursive algorithm laboratory</p>
        </div>
        <div className="header-controls">
          <label className="field">
            <span>Template</span>
            <select
              value={mode === "paste" ? "__paste__" : templateId}
              onChange={(e) => {
                if (e.target.value === "__paste__") {
                  setLanguage("javascript");
                  setMode("paste");
                  setPlaying(false);
                } else {
                  selectTemplate(e.target.value);
                }
              }}
            >
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
              <option value="__paste__">Paste code (offline)…</option>
            </select>
          </label>
          <div className="lang-tabs" role="tablist" aria-label="Language">
            {(Object.keys(LANGUAGE_LABELS) as Language[]).map((lang) => (
              <button
                key={lang}
                type="button"
                role="tab"
                aria-selected={language === lang}
                className={language === lang ? "lang-tab active" : "lang-tab"}
                onClick={() => setLanguage(lang)}
              >
                {LANGUAGE_LABELS[lang]}
              </button>
            ))}
          </div>
        </div>
      </header>

      {mode === "paste" ? (
        <PasteMode
          language={language}
          code={pasteDraft}
          onCodeChange={setPasteDraft}
          onLanguageChange={setLanguage}
          onGenerated={onGenerated}
          onClose={() => selectTemplate(templateId)}
        />
      ) : (
        <>
          <section className="viz-top">
            <div className="session-meta">
              <h1>{session.title}</h1>
              {session.inputLabel && <p className="input-label">{session.inputLabel}</p>}
            </div>
            <RecursionTree
              nodes={session.nodes}
              edges={session.edges}
              nodeStatus={step.nodeStatus}
              nodeReturns={step.nodeReturns}
              activeNodeId={step.nodeId}
            />
            <Legend />
          </section>

          <section className="viz-mid">
            <PlaybackControls
              stepIndex={stepIndex}
              stepCount={steps.length}
              playing={playing}
              speed={speed}
              onPrev={goPrev}
              onNext={() => {
                setPlaying(false);
                goNext();
              }}
              onPlayToggle={() => {
                if (!playing && stepIndex >= steps.length - 1) {
                  setStepIndex(0);
                  setPlaying(true);
                  return;
                }
                setPlaying((p) => !p);
              }}
              onReset={reset}
              onSpeed={setSpeed}
            />
            <NarrativeBox text={step.narrative} />
          </section>

          <section className="viz-bottom">
            <CodePanel
              code={sourceCode}
              language={language}
              highlightLine={step.line}
              readOnly={typeof session.code !== "string"}
            />
            <VariableInspector
              locals={step.locals}
              callStack={step.callStack}
              results={step.results}
            />
          </section>

          <footer className="app-footer">
            Templates and paste tracing (Python / Java / JS / Go) run fully offline.
            LLM assist is optional and never required.
          </footer>
        </>
      )}
      </div>
    </div>
  );
}
