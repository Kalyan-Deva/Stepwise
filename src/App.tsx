import { useStore } from "./state/store";
import { Editor } from "./components/Editor";
import { Controls } from "./components/Controls";
import { CodePanel } from "./components/CodePanel";
import { VarsPanel } from "./components/VarsPanel";
import { CallStack } from "./components/CallStack";
import { DataViz } from "./components/DataViz";
import { ComplexityPanel } from "./components/ComplexityPanel";

export default function App() {
  const { status, error, warning, steps, truncated, stdout, complexity, language } =
    useStore();
  const traced = status === "ready" && steps.length > 0;

  return (
    <div className="relative flex h-screen flex-col gap-3 p-4">
      {/* Faint vertical wordmark watermark, like the mock */}
      <span className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 font-display text-7xl font-bold uppercase track text-white/[0.03] [writing-mode:vertical-rl]">
        Stepwise
      </span>

      {/* Header */}
      <header className="flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-2xl font-bold uppercase track text-snow">
            Step<span className="text-gold">wise</span>
          </h1>
          <span className="hidden font-display text-[11px] uppercase track text-fog sm:inline">
            Engineered to Trace
          </span>
        </div>
        <div className="stripes h-2 w-40 rounded-sm opacity-90" />
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[minmax(320px,38%)_1fr]">
        {/* Left: source + run */}
        <div className="flex min-h-0 flex-col">
          <Editor />
        </div>

        {/* Right: instrument panel */}
        <div className="flex min-h-0 flex-col gap-3">
          <Controls />
          {complexity && <ComplexityPanel />}

          {error && (
            <div className="rounded-xl border border-blood/50 bg-blood/10 px-3 py-2 text-sm text-[#ff8a8a]">
              {error}
            </div>
          )}
          {warning && (
            <div className="rounded-xl border border-gold/50 bg-gold/10 px-3 py-2 text-xs text-gold">
              {warning}
            </div>
          )}
          {truncated && (
            <div className="rounded-xl border border-gold/50 bg-gold/10 px-3 py-2 text-xs text-gold">
              Trace stopped at the step cap (possible infinite loop) — showing the
              first 10,000 steps.
            </div>
          )}

          {!traced && !error && status !== "tracing" && (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-edge text-center font-display text-sm uppercase track text-fog">
              <span>
                Pick an example or write {language === "c" ? "C" : "Python"},
                then hit <span className="text-gold">▶ Trace</span>
              </span>
            </div>
          )}
          {status === "tracing" && (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-edge font-display text-sm uppercase track text-fog">
              {language === "c"
                ? "Tracing…"
                : "Loading Python runtime & tracing…"}
            </div>
          )}

          {traced && (
            <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[1fr_1fr] gap-3 md:grid-cols-2">
              <CodePanel />
              <VarsPanel />
              <CallStack />
              <DataViz />
            </div>
          )}

          {traced && stdout && (
            <div className="max-h-24 overflow-auto rounded-xl border border-edge bg-black/40 px-3 py-2 font-mono text-xs text-[#c8c8c8]">
              <div className="mb-1 font-display text-[10px] uppercase track text-fog">
                stdout
              </div>
              <pre className="whitespace-pre-wrap">{stdout}</pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
