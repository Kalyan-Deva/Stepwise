import { useEffect } from "react";
import { useStore } from "../state/store";

export function Controls() {
  const {
    steps,
    current,
    playing,
    speed,
    goto,
    stepForward,
    stepBack,
    reset,
    setPlaying,
    setSpeed,
  } = useStore();

  const total = steps.length;
  const atEnd = current >= total - 1;
  const pct = total > 1 ? Math.round((current / (total - 1)) * 100) : 0;

  useEffect(() => {
    if (!playing) return;
    if (atEnd) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(stepForward, speed);
    return () => clearTimeout(id);
  }, [playing, current, speed, atEnd, stepForward, setPlaying]);

  if (total === 0) return null;

  return (
    <div className="flex items-center gap-4 rounded-xl border border-edge bg-panel/70 px-3 py-2">
      {/* Gold pill of circular transport buttons (mirrors the mock's nav) */}
      <div className="flex items-center gap-1.5 rounded-full bg-gold px-2 py-1.5">
        <Round onClick={reset} title="Reset">
          ⏮
        </Round>
        <Round onClick={stepBack} title="Step back" disabled={current === 0}>
          ◀
        </Round>
        <Round
          onClick={() => setPlaying(!playing)}
          title={playing ? "Pause" : "Play"}
          solid
        >
          {playing ? "❚❚" : "▶"}
        </Round>
        <Round onClick={stepForward} title="Step forward" disabled={atEnd}>
          ▶
        </Round>
      </div>

      {/* Scrubber with a gold % tooltip, echoing the mock's progress bar */}
      <div className="relative flex-1">
        <div
          className="pointer-events-none absolute -top-6 -translate-x-1/2 rounded bg-gold px-1.5 py-0.5 font-display text-[10px] font-bold text-ink"
          style={{ left: `${pct}%` }}
        >
          {pct}%
        </div>
        <input
          type="range"
          min={0}
          max={total - 1}
          value={current}
          onChange={(e) => goto(Number(e.target.value))}
          className="w-full accent-gold"
        />
        <div className="mt-0.5 text-center font-display text-[10px] uppercase track text-fog">
          step {current + 1} / {total}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="font-display text-[10px] uppercase track text-fog">
          speed
        </span>
        <input
          type="range"
          min={60}
          max={900}
          step={20}
          value={960 - speed}
          onChange={(e) => setSpeed(960 - Number(e.target.value))}
          className="w-20 accent-fog"
        />
      </div>
    </div>
  );
}

function Round({
  children,
  onClick,
  title,
  disabled,
  solid,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  disabled?: boolean;
  solid?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs transition disabled:opacity-30 ${
        solid
          ? "bg-ink text-gold hover:bg-[#2a2a2a]"
          : "bg-ink/30 text-ink hover:bg-ink/50 hover:text-gold"
      }`}
    >
      {children}
    </button>
  );
}
