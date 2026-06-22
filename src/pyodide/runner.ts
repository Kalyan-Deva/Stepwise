// Loads Pyodide (once), installs the tracer harness, and runs user code.
import type { TraceResult, ComplexityResult } from "../types";
import tracerSource from "./tracer.py?raw";

const PYODIDE_VERSION = "0.27.2";
const PYODIDE_BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

// Minimal shape of the Pyodide API we use.
type Pyodide = {
  runPython: (code: string) => unknown;
  globals: { set: (name: string, value: unknown) => void };
};

declare global {
  interface Window {
    loadPyodide?: (opts: { indexURL: string }) => Promise<Pyodide>;
  }
}

let pyodidePromise: Promise<Pyodide> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

/** Lazily load Pyodide and install the tracer module. Subsequent calls reuse it. */
export function getPyodide(): Promise<Pyodide> {
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = (async () => {
    await loadScript(`${PYODIDE_BASE}pyodide.js`);
    if (!window.loadPyodide) {
      throw new Error("Pyodide failed to initialize");
    }
    const py = await window.loadPyodide({ indexURL: PYODIDE_BASE });
    // Define the tracer functions in the interpreter's global namespace.
    py.runPython(tracerSource);
    return py;
  })();
  return pyodidePromise;
}

/** Run user code with a test-case expression and return recorded steps. */
export async function runTrace(
  userCode: string,
  testCase: string
): Promise<TraceResult> {
  let py: Pyodide;
  try {
    py = await getPyodide();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  try {
    py.globals.set("__user_code", userCode);
    py.globals.set("__test_case", testCase);
    const json = py.runPython(
      "import json; json.dumps(run_trace(__user_code, __test_case))"
    ) as string;
    return JSON.parse(json) as TraceResult;
  } catch (e) {
    return { ok: false, error: `Tracer error: ${(e as Error).message}` };
  }
}

/** Empirically estimate the Big-O time complexity of the test-case call. */
export async function analyzeComplexity(
  userCode: string,
  testCase: string
): Promise<ComplexityResult> {
  let py: Pyodide;
  try {
    py = await getPyodide();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  try {
    py.globals.set("__user_code", userCode);
    py.globals.set("__test_case", testCase);
    const json = py.runPython(
      "import json; json.dumps(measure_complexity(__user_code, __test_case))"
    ) as string;
    return JSON.parse(json) as ComplexityResult;
  } catch (e) {
    return { ok: false, error: `Analysis error: ${(e as Error).message}` };
  }
}
