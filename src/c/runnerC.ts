// C tracer. Drives JSCPP's debugger one source line at a time and records a
// snapshot of program state per step, producing the same TraceResult shape the
// Python tracer does — so the replay UI is identical across languages.
import type { TraceResult, Step, Frame, JsonValue, TraceEvent } from "../types";

// JSCPP is ~900 kB; load it only on the first C trace so Python users don't
// pay for it on initial load.
type Jscpp = typeof import("JSCPP").default;
let jscppPromise: Promise<Jscpp> | null = null;
function loadJscpp(): Promise<Jscpp> {
  if (!jscppPromise) {
    jscppPromise = import("JSCPP").then((m) => m.default);
  }
  return jscppPromise;
}

const STEP_CAP = 10_000;
const MAX_ITEMS = 200;
const MAX_DEPTH = 4;
const PRIME_CAP = 2000;

/** Turn a JSCPP value cell ({t, v}) into a JSON-able value for the UI. */
function serializeCell(cell: any, depth = 0): JsonValue {
  if (cell == null) return null;
  const t = cell.t;
  let v = "v" in cell ? cell.v : cell;

  // Array / pointer-backed-by-array: value is { target: cell[], position }.
  if (v && typeof v === "object" && Array.isArray(v.target)) {
    const elems = v.target as any[];
    const isChar = elems[0]?.t?.name === "char";
    if (isChar) {
      let s = "";
      for (const e of elems.slice(0, MAX_ITEMS)) {
        const code = Number(e.v);
        if (code === 0) break; // stop at the null terminator
        s += String.fromCharCode(code);
      }
      return s;
    }
    if (depth >= MAX_DEPTH) return "[…]";
    return elems.slice(0, MAX_ITEMS).map((e) => serializeCell(e, depth + 1));
  }

  if (t?.name === "char" && typeof v === "number") {
    return `'${String.fromCharCode(v)}'`;
  }
  if (typeof v === "bigint") return Number(v);
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "string") {
    return v;
  }
  if (v == null) return null;
  // Nested cell (e.g. a dereferenced pointer).
  if (v && typeof v === "object" && "v" in v) return serializeCell(v, depth + 1);
  try {
    return String(v);
  } catch {
    return "<?>";
  }
}

/** Collect the data variables from one JSCPP scope, dropping functions/builtins. */
function collectVars(scope: any): Record<string, JsonValue> {
  const out: Record<string, JsonValue> = {};
  const vars = scope?.variables || {};
  for (const name of Object.keys(vars)) {
    const cell = vars[name];
    if (!cell || typeof cell !== "object" || !("t" in cell) || !("v" in cell)) {
      continue;
    }
    // Skip function entries (libc builtins + the user's own functions).
    if (typeof cell.v === "function" || cell.t?.type === "function") continue;
    if (cell.v === undefined) continue;
    out[name] = serializeCell(cell);
  }
  return out;
}

function longestArray(locals: Record<string, JsonValue>): string | undefined {
  let best: string | undefined;
  let bestLen = -1;
  for (const [name, val] of Object.entries(locals)) {
    if (Array.isArray(val) && val.length > bestLen) {
      best = name;
      bestLen = val.length;
    }
  }
  return best;
}

/** Build call-stack frames from the nested JSCPP scope chain. */
function buildFrames(scopes: any[], lineByDepth: number[], curLine: number): Frame[] {
  const frames: Frame[] = [];
  let cur: Frame | null = null;
  for (const sc of scopes) {
    const name: string = sc?.["$name"] || "";
    const vars = collectVars(sc);
    if (name.startsWith("function ")) {
      cur = { func: name.slice("function ".length), locals: {}, line: 0 };
      frames.push(cur);
      Object.assign(cur.locals, vars);
    } else if (cur) {
      // Block scope (for/if/compound) — its vars belong to the current frame.
      Object.assign(cur.locals, vars);
    }
    // "global" scope is intentionally left out of the frame list.
  }
  // Assign a source line to each frame: the top frame is at the current line;
  // lower frames sit at the line they were last paused on (their call site).
  const top = frames.length - 1;
  if (top >= 0) lineByDepth[top] = curLine;
  lineByDepth.length = frames.length; // drop stale deeper entries on return
  frames.forEach((f, d) => {
    f.line = d === top ? curLine : lineByDepth[d] ?? curLine;
  });
  return frames;
}

export async function runTraceC(code: string, stdin: string): Promise<TraceResult> {
  let JSCPP: Jscpp;
  try {
    JSCPP = await loadJscpp();
  } catch (e) {
    return { ok: false, error: `Failed to load C engine: ${friendly(e)}` };
  }

  let stdout = "";
  let dbg: ReturnType<typeof JSCPP.run>;
  try {
    dbg = JSCPP.run(code, stdin ?? "", {
      debug: true,
      stdio: { write: (s: string) => (stdout += s) },
      maxTimeout: 5000,
    });
  } catch (e) {
    return { ok: false, error: friendly(e) };
  }

  const steps: Step[] = [];
  const lineByDepth: number[] = [];
  let truncated = false;
  let prevDepth = 0;
  let error: string | undefined;
  let errorLine: number | undefined;

  try {
    // Prime the interpreter to the first executable node.
    let node = dbg.nextNode();
    let primed = 0;
    while (node == null && primed < PRIME_CAP) {
      dbg.next();
      node = dbg.nextNode();
      primed++;
    }

    while (steps.length < STEP_CAP) {
      node = dbg.nextNode();
      const line = node ? node.sLine : -1;
      if (line < 0) break; // program finished

      const scopes = dbg.rt?.scope || [];
      const frames = buildFrames(scopes, lineByDepth, line);
      const depth = frames.length;
      const topLocals = frames[depth - 1]?.locals ?? {};

      let event: TraceEvent = "line";
      if (steps.length === 0 || depth > prevDepth) event = "call";
      else if (depth < prevDepth) event = "return";
      prevDepth = depth;

      steps.push({
        line,
        event,
        func: frames[depth - 1]?.func ?? "(global)",
        depth,
        locals: topLocals,
        stack: frames,
        mainCollection: longestArray(frames[0]?.locals ?? {}),
      });

      const done = dbg.continue();
      if (done !== false) break;
    }

    if (steps.length >= STEP_CAP) truncated = true;
  } catch (e) {
    // Runtime error partway through — keep the partial trace.
    error = friendly(e);
    const last = steps[steps.length - 1];
    if (last) errorLine = last.line;
  }

  return { ok: true, steps, stdout, truncated, error, errorLine };
}

function friendly(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  // JSCPP prefixes many errors; trim noise but keep the useful part.
  return msg.replace(/^Error:\s*/, "").trim() || "C execution failed.";
}
