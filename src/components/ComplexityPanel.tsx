import { useStore } from "../state/store";

export function ComplexityPanel() {
  const { complexity, analyzing } = useStore();

  if (analyzing) {
    return (
      <Shell>
        <span className="font-display text-sm uppercase track text-fog">
          Measuring…
        </span>
      </Shell>
    );
  }
  if (!complexity) return null;

  if (!complexity.ok) {
    return (
      <Shell>
        <div className="text-xs text-blood">{complexity.error}</div>
      </Shell>
    );
  }

  const { label, param, scaled, points, ranking, truncated } = complexity;
  const maxOps = Math.max(...points.map((p) => p.ops), 1);
  const confident = (ranking[0]?.cov ?? 1) < 0.15;

  return (
    <Shell>
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="font-display text-[10px] uppercase track text-fog">
            Estimated time complexity
          </div>
          <div className="font-display text-4xl font-bold leading-none text-gold">
            {label}
          </div>
          <div className="mt-1 font-sans text-[11px] text-fog">
            measured by scaling{" "}
            <span className="text-snow">
              {scaled === "list" ? "list" : "value"} “{param}”
            </span>
            {confident ? (
              <span className="ml-2 text-gold">● strong fit</span>
            ) : (
              <span className="ml-2 text-blood">● rough fit</span>
            )}
            {truncated && (
              <span className="ml-2 text-fog">· stopped at ops budget</span>
            )}
          </div>
        </div>

        {/* Measured growth — operations vs input size */}
        <div className="flex items-end gap-1.5">
          {points.map((p) => (
            <div key={p.n} className="flex flex-col items-center">
              <div className="flex h-16 items-end">
                <div
                  className="w-4 rounded-t-sm bg-gold/80"
                  style={{ height: `${Math.max(4, (p.ops / maxOps) * 100)}%` }}
                  title={`${p.ops.toLocaleString()} ops`}
                />
              </div>
              <span className="mt-0.5 font-mono text-[9px] text-fog">{p.n}</span>
            </div>
          ))}
          <span className="ml-1 self-end font-display text-[9px] uppercase track text-[#5a5a5a]">
            ops vs n
          </span>
        </div>
      </div>

      {/* Ranked candidates */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {ranking.slice(0, 5).map((c, i) => (
          <span
            key={c.name}
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
              i === 0
                ? "bg-gold text-ink"
                : "border border-edge bg-panel-2 text-fog"
            }`}
            title={`fit error ${c.cov}`}
          >
            {c.name}
          </span>
        ))}
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-edge bg-panel/70 p-4">
      {children}
    </div>
  );
}
