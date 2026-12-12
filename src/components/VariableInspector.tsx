"use client";

type Props = {
  locals: Record<string, string>;
  callStack: string[];
  results?: string[];
};

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="var-tag">{children}</span>;
}

export function VariableInspector({ locals, callStack, results }: Props) {
  const cur = locals.cur ?? locals.result ?? Object.values(locals)[0];
  const otherEntries = Object.entries(locals).filter(
    ([k]) => k !== "cur" && k !== "result",
  );

  return (
    <div className="inspector">
      <div className="panel-title">State</div>
      <div className="inspector-body">
        <section>
          <h3>cur (the path so far)</h3>
          <div className="tag-row">
            <Tag>{cur ?? "—"}</Tag>
          </div>
        </section>

        {otherEntries.length > 0 && (
          <section>
            <h3>locals</h3>
            <div className="tag-row">
              {otherEntries.map(([k, v]) => (
                <Tag key={k}>
                  {k}: {v}
                </Tag>
              ))}
            </div>
          </section>
        )}

        <section>
          <h3>Call stack, top is current</h3>
          <div className="tag-row">
            {callStack.length === 0 ? (
              <Tag>empty</Tag>
            ) : (
              [...callStack].reverse().map((frame, i) => (
                <Tag key={`${frame}-${i}`}>{frame}</Tag>
              ))
            )}
          </div>
        </section>

        <section>
          <h3>
            res
            {results ? ` (${results.length})` : ""}
          </h3>
          <div className="tag-row">
            {!results || results.length === 0 ? (
              <Tag>nothing yet</Tag>
            ) : (
              results.map((r, i) => <Tag key={`${r}-${i}`}>{r}</Tag>)
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
