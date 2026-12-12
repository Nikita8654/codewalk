"use client";

type Props = {
  stepIndex: number;
  stepCount: number;
  playing: boolean;
  speed: number;
  onPrev: () => void;
  onNext: () => void;
  onPlayToggle: () => void;
  onReset: () => void;
  onSpeed: (v: number) => void;
};

export function PlaybackControls({
  stepIndex,
  stepCount,
  playing,
  speed,
  onPrev,
  onNext,
  onPlayToggle,
  onReset,
  onSpeed,
}: Props) {
  return (
    <div className="playback">
      <div className="playback-buttons">
        <button type="button" className="ctrl-btn" onClick={onPrev} disabled={stepIndex <= 0}>
          ← Prev
        </button>
        <button type="button" className="ctrl-btn" onClick={onNext} disabled={stepIndex >= stepCount - 1}>
          Next →
        </button>
        <button
          type="button"
          className={`ctrl-btn ctrl-primary ${playing ? "is-playing" : ""}`}
          onClick={onPlayToggle}
        >
          {playing ? "❚❚ Pause" : "▷ Play"}
        </button>
        <button type="button" className="ctrl-btn" onClick={onReset}>
          ↺ Reset
        </button>
      </div>
      <label className="speed-control">
        <span>Speed</span>
        <input
          type="range"
          min={0.35}
          max={3}
          step={0.05}
          value={speed}
          onChange={(e) => onSpeed(Number(e.target.value))}
        />
        <span>{speed.toFixed(1)}×</span>
      </label>
      <div className="step-counter">
        Step {stepCount === 0 ? 0 : stepIndex + 1} of {stepCount}
      </div>
    </div>
  );
}
