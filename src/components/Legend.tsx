"use client";

const ITEMS = [
  { cls: "node-not-reached", label: "not reached" },
  { cls: "node-visited", label: "visited" },
  { cls: "node-current", label: "current call" },
  { cls: "node-recorded", label: "result recorded" },
] as const;

export function Legend() {
  return (
    <div className="legend" aria-label="Node status legend">
      {ITEMS.map((item) => (
        <div key={item.label} className="legend-item">
          <span className={`legend-swatch ${item.cls}`} />
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
