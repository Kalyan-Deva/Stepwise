import { useStore } from "../state/store";
import { fmt } from "./format";
import { Panel } from "./CodePanel";

export function VarsPanel() {
  const { steps, current } = useStore();
  const step = steps[current];
  const prev = current > 0 ? steps[current - 1] : undefined;

  const locals = step?.locals ?? {};
  // Flash a variable when it appears or changes vs. the previous step,
  // but only within the same frame depth (else every call looks "changed").
  const prevLocals = prev && prev.depth === step?.depth ? prev.locals : {};
  const entries = Object.entries(locals);

  return (
    <Panel title={`Locals — ${step?.func ?? ""}`}>
      {entries.length === 0 ? (
        <div className="p-2 text-xs text-fog">no local variables yet</div>
      ) : (
        <table className="w-full font-mono text-[13px]">
          <tbody>
            {entries.map(([name, value]) => {
              const changed =
                JSON.stringify(value) !== JSON.stringify(prevLocals[name]);
              return (
                <tr
                  key={name}
                  className={`border-b border-edge-2/60 ${
                    changed ? "animate-[flash_0.7s_ease]" : ""
                  }`}
                >
                  <td className="w-px whitespace-nowrap px-2 py-1 align-top font-semibold text-gold">
                    {name}
                  </td>
                  <td
                    className={`py-1 pr-2 align-top ${
                      changed ? "text-snow" : "text-[#c8c8c8]"
                    }`}
                  >
                    {fmt(value)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
