import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Step, TraceResult } from "../src/types";

// Mock the Pyodide runner so the store never touches the network.
const mockRunTrace = vi.fn<(c: string, t: string) => Promise<TraceResult>>();
vi.mock("../src/pyodide/runner", () => ({
  runTrace: (c: string, t: string) => mockRunTrace(c, t),
}));

import { useStore } from "../src/state/store";

function step(line: number): Step {
  return { line, event: "line", func: "f", depth: 1, locals: {}, stack: [] };
}

const reset = () =>
  useStore.setState({
    steps: [],
    current: 0,
    status: "idle",
    error: null,
    playing: false,
  });

describe("store navigation", () => {
  beforeEach(() => {
    mockRunTrace.mockReset();
    reset();
  });

  it("stepForward and stepBack stay in bounds", () => {
    useStore.setState({ steps: [step(1), step(2), step(3)], current: 0 });
    const s = useStore.getState();
    s.stepBack();
    expect(useStore.getState().current).toBe(0); // clamped at start
    s.stepForward();
    s.stepForward();
    s.stepForward();
    s.stepForward(); // past the end
    expect(useStore.getState().current).toBe(2); // clamped at end
  });

  it("goto clamps to valid range", () => {
    useStore.setState({ steps: [step(1), step(2)], current: 0 });
    useStore.getState().goto(99);
    expect(useStore.getState().current).toBe(1);
    useStore.getState().goto(-5);
    expect(useStore.getState().current).toBe(0);
  });

  it("loadExample resets steps and current", () => {
    useStore.setState({ steps: [step(1)], current: 1 });
    useStore.getState().loadExample("fibonacci");
    const st = useStore.getState();
    expect(st.steps).toHaveLength(0);
    expect(st.current).toBe(0);
    expect(st.testCase).toContain("fib");
  });

  it("trace stores steps on success", async () => {
    mockRunTrace.mockResolvedValue({
      ok: true,
      steps: [step(1), step(2)],
      stdout: "",
      truncated: false,
    });
    await useStore.getState().trace();
    const st = useStore.getState();
    expect(st.status).toBe("ready");
    expect(st.steps).toHaveLength(2);
  });

  it("trace surfaces errors", async () => {
    mockRunTrace.mockResolvedValue({ ok: false, error: "SyntaxError: bad" });
    await useStore.getState().trace();
    const st = useStore.getState();
    expect(st.status).toBe("error");
    expect(st.error).toContain("SyntaxError");
    expect(st.steps).toHaveLength(0);
  });
});
