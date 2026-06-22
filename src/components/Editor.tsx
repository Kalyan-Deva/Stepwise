import CodeMirror from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import { EditorView } from "@codemirror/view";
import { useStore } from "../state/store";
import { EXAMPLES } from "../examples";

const editorTheme = EditorView.theme({
  "&": { fontSize: "13px", backgroundColor: "transparent" },
  ".cm-gutters": { backgroundColor: "transparent", border: "none" },
  ".cm-activeLine": { backgroundColor: "rgba(245,197,24,0.06)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent" },
  "&.cm-focused": { outline: "none" },
});

export function Editor() {
  const {
    code,
    testCase,
    status,
    analyzing,
    setCode,
    setTestCase,
    loadExample,
    trace,
    analyze,
  } = useStore();

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="font-display text-xs uppercase track text-fog">
          Source
        </span>
        <select
          className="rounded border border-edge bg-panel-2 px-2 py-1 font-sans text-xs text-snow outline-none focus:border-gold"
          onChange={(e) => loadExample(e.target.value)}
          defaultValue={EXAMPLES[0].id}
        >
          {EXAMPLES.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-edge bg-panel/70">
        <CodeMirror
          value={code}
          height="100%"
          theme="dark"
          extensions={[python(), editorTheme]}
          onChange={setCode}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label className="font-display text-[10px] uppercase track text-fog">
          Test case — call to run (blank = run the whole script)
        </label>
        <input
          className="rounded-lg border border-edge bg-panel-2 px-3 py-2 font-mono text-sm text-snow outline-none focus:border-gold"
          value={testCase}
          onChange={(e) => setTestCase(e.target.value)}
          spellCheck={false}
          placeholder="e.g. quicksort([3, 1, 2])"
        />
        <span className="text-[10px] text-fog">
          LeetCode ready — <span className="text-snow">List/Dict/Optional</span>{" "}
          &amp; <span className="text-snow">collections, heapq, lru_cache</span>{" "}
          preloaded. Build inputs with{" "}
          <span className="font-mono text-gold">linked([1,2,3])</span> /{" "}
          <span className="font-mono text-gold">tree([1,null,2])</span>.
        </span>
      </div>

      <div className="flex gap-2">
        <button
          onClick={trace}
          disabled={status === "tracing"}
          className="flex-1 rounded-lg bg-gold px-4 py-2.5 font-display text-sm font-semibold uppercase track text-ink transition hover:bg-[#ffd633] disabled:cursor-wait disabled:opacity-60"
        >
          {status === "tracing" ? "Tracing…" : "▶ Trace"}
        </button>
        <button
          onClick={analyze}
          disabled={analyzing}
          className="rounded-lg border border-gold px-4 py-2.5 font-display text-sm font-semibold uppercase track text-gold transition hover:bg-gold/10 disabled:cursor-wait disabled:opacity-60"
        >
          {analyzing ? "Analyzing…" : "Big-O"}
        </button>
      </div>
    </div>
  );
}
