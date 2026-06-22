import { useStore } from "../state/store";
import { fmt, asIndex } from "./format";
import { Panel } from "./CodePanel";
import type { JsonValue } from "../types";

// Callout colors for index pointers — gold first, then the racing red, etc.
const POINTER_COLORS = ["#f5c518", "#ff2424", "#22d3ee", "#a855f7", "#34d399"];

export function DataViz() {
  const { steps, current } = useStore();
  const step = steps[current];
  const name = step?.mainCollection;

  const arr =
    name && step ? (step.stack[0]?.locals[name] as JsonValue) : undefined;

  if (!Array.isArray(arr)) {
    return (
      <Panel title="Data Structure">
        <div className="p-2 text-xs text-fog">
          No list to animate for this trace.
        </div>
      </Panel>
    );
  }

  const nums = arr.map((v) => (typeof v === "number" ? v : NaN));
  const allNumeric = nums.every((n) => !Number.isNaN(n));
  const maxVal = allNumeric ? Math.max(...nums, 1) : 1;

  // Index pointers from the current frame's int locals (i, lo, hi, mid, …).
  const pointers: { name: string; idx: number; color: string }[] = [];
  Object.entries(step.locals).forEach(([k, v]) => {
    const idx = asIndex(v);
    if (idx !== null && idx < arr.length) {
      pointers.push({
        name: k,
        idx,
        color: POINTER_COLORS[pointers.length % POINTER_COLORS.length],
      });
    }
  });

  return (
    <Panel
      title={`Data Structure · ${name}`}
      accent={
        <span className="font-mono text-[10px] text-fog">
          len {arr.length}
        </span>
      }
    >
      <div className="flex h-full items-end gap-1.5 overflow-x-auto px-3 pb-2 pt-8">
        {arr.map((v, i) => {
          const here = pointers.filter((p) => p.idx === i);
          const heightPct = allNumeric
            ? Math.max(6, (Number(v) / maxVal) * 100)
            : 50;
          const lead = here[0];
          return (
            <div
              key={i}
              className="relative flex min-w-7 flex-1 flex-col items-center"
            >
              {/* Callout labels above the pointed bar */}
              {here.length > 0 && (
                <div className="absolute -top-7 flex flex-col items-center">
                  <div className="flex gap-1">
                    {here.map((p) => (
                      <span
                        key={p.name}
                        className="font-display text-[10px] font-semibold uppercase track"
                        style={{ color: p.color }}
                      >
                        {p.name}
                      </span>
                    ))}
                  </div>
                  <span
                    className="h-3 w-px"
                    style={{ background: lead.color }}
                  />
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ background: lead.color }}
                  />
                </div>
              )}

              <div className="flex h-36 w-full items-end justify-center">
                <div
                  className="w-full rounded-t-sm transition-all duration-200"
                  style={{
                    height: `${heightPct}%`,
                    background: lead ? lead.color : "#4a4a4a",
                    boxShadow: lead ? `0 0 12px ${lead.color}55` : "none",
                  }}
                  title={fmt(v)}
                />
              </div>
              <div
                className={`mt-1 font-mono text-[11px] ${
                  lead ? "text-snow" : "text-[#bdbdbd]"
                }`}
              >
                {fmt(v)}
              </div>
              <div className="font-mono text-[10px] text-[#5a5a5a]">{i}</div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
