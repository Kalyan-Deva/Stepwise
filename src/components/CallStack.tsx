import { useStore } from "../state/store";
import { fmt } from "./format";
import { Panel } from "./CodePanel";
import type { Frame } from "../types";

export function CallStack() {
  const { steps, current } = useStore();
  const step = steps[current];
  const stack = step?.stack ?? [];

  return (
    <Panel title="Call stack">
      {stack.length === 0 ? (
        <div className="p-2 text-xs text-fog">no active frames</div>
      ) : (
        <div className="flex flex-col-reverse gap-1 p-1">
          {/* index 0 = bottom; render reversed so current (top) is on top */}
          {stack.map((frame, i) => (
            <FrameRow
              key={i}
              frame={frame}
              top={i === stack.length - 1}
              depth={i}
            />
          ))}
        </div>
      )}
    </Panel>
  );
}

function FrameRow({
  frame,
  top,
  depth,
}: {
  frame: Frame;
  top: boolean;
  depth: number;
}) {
  const args = Object.entries(frame.locals)
    .map(([k, v]) => `${k}=${fmt(v)}`)
    .join(", ");
  return (
    <div
      style={{ marginLeft: depth * 12 }}
      className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs ${
        top
          ? "border-gold/70 bg-gold/10 text-snow"
          : "border-edge bg-panel-2/50 text-fog"
      }`}
    >
      <span className={top ? "font-semibold text-gold" : "text-[#c8a93a]"}>
        {frame.func}
      </span>
      <span className="text-[#666]">(</span>
      <span className="truncate">{args}</span>
      <span className="text-[#666]">)</span>
      <span className="ml-2 text-[#666]">L{frame.line}</span>
    </div>
  );
}
