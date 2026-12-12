"use client";

import { useEffect, useRef } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import type { Language } from "@/lib/types";
import { LANGUAGE_MONACO } from "@/lib/types";

type Props = {
  code: string;
  language: Language;
  highlightLine: number;
  readOnly?: boolean;
  onChange?: (value: string) => void;
};

export function CodePanel({
  code,
  language,
  highlightLine,
  readOnly = true,
  onChange,
}: Props) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const decoRef = useRef<string[]>([]);

  const handleMount: OnMount = (ed) => {
    editorRef.current = ed;
    applyHighlight(ed, highlightLine);
  };

  useEffect(() => {
    if (editorRef.current) {
      applyHighlight(editorRef.current, highlightLine);
    }
  }, [highlightLine, code]);

  function applyHighlight(ed: editor.IStandaloneCodeEditor, line: number) {
    decoRef.current = ed.deltaDecorations(decoRef.current, [
      {
        range: {
          startLineNumber: line,
          startColumn: 1,
          endLineNumber: line,
          endColumn: 1,
        },
        options: {
          isWholeLine: true,
          className: "monaco-line-highlight",
          linesDecorationsClassName: "monaco-line-gutter",
        },
      },
    ]);
    ed.revealLineInCenter(line);
  }

  return (
    <div className="code-panel">
      <div className="panel-title">Source</div>
      <div style={{ flex: 1, minHeight: 0 }}>
      <Editor
        height="100%"
        language={LANGUAGE_MONACO[language]}
        value={code}
        onMount={handleMount}
        onChange={(v) => onChange?.(v ?? "")}
        theme="codewalk-dark"
        beforeMount={(monaco) => {
          monaco.editor.defineTheme("codewalk-dark", {
            base: "vs-dark",
            inherit: true,
            rules: [
              { token: "comment", foreground: "6b7c8c", fontStyle: "italic" },
              { token: "keyword", foreground: "d4a84b" },
              { token: "string", foreground: "7dba8a" },
              { token: "number", foreground: "7eb8d4" },
            ],
            colors: {
              "editor.background": "#0f1318",
              "editor.foreground": "#d5dde6",
              "editorLineNumber.foreground": "#4a5868",
              "editorLineNumber.activeForeground": "#c9a227",
              "editor.selectionBackground": "#2a3544",
              "editor.lineHighlightBackground": "#00000000",
            },
          });
        }}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 13,
          fontFamily: "var(--font-mono), ui-monospace, monospace",
          lineNumbers: "on",
          scrollBeyondLastLine: false,
          automaticLayout: true,
          wordWrap: "on",
          padding: { top: 12, bottom: 12 },
          renderLineHighlight: "none",
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
          tabSize: 2,
        }}
      />
      </div>
    </div>
  );
}
