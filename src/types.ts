// Shared types for the trace data model.

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** A single stack frame at a given step. */
export type Frame = {
  func: string;
  /** Local variables in this frame, serialized. */
  locals: Record<string, JsonValue>;
  /** Source line currently executing in this frame. */
  line: number;
};

export type TraceEvent = "call" | "line" | "return" | "exception";

/** One recorded execution step (snapshot of the whole program state). */
export type Step = {
  line: number;
  event: TraceEvent;
  func: string;
  depth: number;
  /** Locals of the *current* (top) frame — convenience mirror of stack[last]. */
  locals: Record<string, JsonValue>;
  /** Full call stack, bottom (index 0) to top (current). */
  stack: Frame[];
  /** Present on return events. */
  retval?: JsonValue;
  /** Name of the list variable to animate, if the tracer flagged one. */
  mainCollection?: string;
};

/** A measured (input size, operations) data point. */
export type CxPoint = { n: number; ops: number };

/** A candidate complexity class and how well it fit (lower cov = better). */
export type CxCandidate = { name: string; cov: number };

/** Result of an empirical time-complexity analysis. */
export type ComplexityResult =
  | {
      ok: true;
      label: string; // best-fit Big-O, e.g. "O(n log n)"
      scaled: "list" | "int";
      param: string; // which argument was varied
      points: CxPoint[];
      ranking: CxCandidate[];
      truncated: boolean; // hit the ops budget while scaling
    }
  | { ok: false; error: string };

/** Result of a trace run. */
export type TraceResult =
  | {
      ok: true;
      steps: Step[];
      stdout: string;
      truncated: boolean;
      /** Set when code ran but raised partway (partial trace). */
      error?: string;
      errorLine?: number;
    }
  | { ok: false; error: string; line?: number };
