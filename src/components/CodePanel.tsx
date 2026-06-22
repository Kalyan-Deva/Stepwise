import { useEffect, useRef } from "react";
import { useStore } from "../state/store";

export function CodePanel() {
  const { code, steps, current } = useStore();
  const activeLine = steps[current]?.line ?? -1;
  const lines = code.replace(/\n$/, "").split("\n");
  const activeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeLine]);

  return (
    <Panel
      title="Code"
      accent={
        activeLine > 0 ? (
          <span className="font-mono text-[10px] text-gold">L{activeLine}</span>
        ) : undefined
      }
    >
      <div className="overflow-auto font-mono text-[13px] leading-6">
        {lines.map((line, i) => {
          const n = i + 1;
          const active = n === activeLine;
          return (
            <div
              key={n}
              ref={active ? activeRef : undefined}
              className={`flex whitespace-pre px-2 ${
                active
                  ? "border-l-2 border-gold bg-gold/15"
                  : "border-l-2 border-transparent"
              }`}
            >
              <span className="w-8 shrink-0 select-none text-right text-[#5a5a5a]">
                {n}
              </span>
              <span
                className={`w-4 shrink-0 select-none text-gold ${
                  active ? "" : "opacity-0"
                }`}
              >
                ▸
              </span>
              <span className={active ? "text-snow" : "text-[#cfcfcf]"}>
                {line || " "}
              </span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function Panel({
  title,
  children,
  className = "",
  accent,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  accent?: React.ReactNode;
}) {
  return (
    <div
      className={`flex min-h-0 flex-col rounded-xl border border-edge bg-panel/70 ${className}`}
    >
      <div className="flex items-center justify-between border-b border-edge-2 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="h-3 w-1 rounded bg-gold" />
          <span className="font-display text-xs font-semibold uppercase track text-fog">
            {title}
          </span>
        </div>
        {accent}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-1">{children}</div>
    </div>
  );
}
