import { create } from "zustand";
import type { Step, TraceResult, ComplexityResult } from "../types";
import { runTrace, analyzeComplexity } from "../pyodide/runner";
import { runTraceC } from "../c/runnerC";
import { EXAMPLES, examplesFor, type Language } from "../examples";

type Status = "idle" | "tracing" | "ready" | "error";

type State = {
  language: Language;
  code: string;
  testCase: string;
  status: Status;
  error: string | null;
  warning: string | null;
  steps: Step[];
  stdout: string;
  truncated: boolean;
  current: number; // index into steps
  playing: boolean;
  speed: number; // ms per step

  complexity: ComplexityResult | null;
  analyzing: boolean;

  setCode: (code: string) => void;
  setTestCase: (t: string) => void;
  setLanguage: (lang: Language) => void;
  loadExample: (id: string) => void;
  trace: () => Promise<void>;
  analyze: () => Promise<void>;
  goto: (i: number) => void;
  stepForward: () => void;
  stepBack: () => void;
  reset: () => void;
  setPlaying: (p: boolean) => void;
  setSpeed: (ms: number) => void;
};

const first = EXAMPLES[0];

export const useStore = create<State>((set, get) => ({
  language: first.lang,
  code: first.code,
  testCase: first.testCase,
  status: "idle",
  error: null,
  warning: null,
  steps: [],
  stdout: "",
  truncated: false,
  current: 0,
  playing: false,
  speed: 400,
  complexity: null,
  analyzing: false,

  setCode: (code) => set({ code }),
  setTestCase: (testCase) => set({ testCase }),

  setLanguage: (lang) => {
    if (lang === get().language) return;
    // Switch language and drop in that language's first example.
    const ex = examplesFor(lang)[0];
    set({
      language: lang,
      code: ex.code,
      testCase: ex.testCase,
      steps: [],
      status: "idle",
      error: null,
      warning: null,
      current: 0,
      playing: false,
      complexity: null,
    });
  },

  loadExample: (id) => {
    const ex = EXAMPLES.find((e) => e.id === id);
    if (!ex) return;
    set({
      language: ex.lang,
      code: ex.code,
      testCase: ex.testCase,
      steps: [],
      status: "idle",
      error: null,
      warning: null,
      current: 0,
      playing: false,
      complexity: null,
    });
  },

  analyze: async () => {
    if (get().language !== "python") {
      set({
        complexity: {
          ok: false,
          error: "Big-O analysis is available for Python only.",
        },
      });
      return;
    }
    set({ analyzing: true });
    const result = await analyzeComplexity(get().code, get().testCase);
    set({ analyzing: false, complexity: result });
  },

  trace: async () => {
    set({ status: "tracing", error: null, warning: null, playing: false });
    const { code, testCase, language } = get();
    const result: TraceResult =
      language === "c"
        ? await runTraceC(code, testCase)
        : await runTrace(code, testCase);
    if (!result.ok) {
      set({ status: "error", error: result.error, steps: [] });
      return;
    }
    set({
      status: "ready",
      steps: result.steps,
      stdout: result.stdout,
      truncated: result.truncated,
      current: 0,
      error: result.steps.length === 0 ? "No steps were recorded." : null,
      // Code ran but raised partway through — show as a non-blocking warning.
      warning: result.error
        ? `Execution stopped: ${result.error}` +
          (result.errorLine ? ` (line ${result.errorLine})` : "")
        : null,
    });
  },

  goto: (i) => {
    const max = get().steps.length - 1;
    set({ current: Math.max(0, Math.min(max, i)) });
  },

  stepForward: () => {
    const { current, steps } = get();
    if (current >= steps.length - 1) {
      set({ playing: false });
      return;
    }
    set({ current: current + 1 });
  },

  stepBack: () => {
    const { current } = get();
    set({ current: Math.max(0, current - 1), playing: false });
  },

  reset: () => set({ current: 0, playing: false }),

  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
}));
