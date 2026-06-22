# Stepwise

**Watch Python code run, one step at a time.**

Paste Python, give it an example test case (e.g. `quicksort([3,1,2])`), press
**Trace**, and scrub through execution. Four synced panels show exactly what happens:

- **Code** — the currently executing line, highlighted.
- **Locals** — variables in the current frame; changed values flash.
- **Call stack** — nested frames, so recursion shows as a growing/shrinking tower.
- **Data structure** — lists rendered as animated bars with colored index pointers
  (`i`, `lo`, `hi`, `mid`, …).

Built-in examples: binary search, bubble sort, quicksort, recursive Fibonacci.

## How it works

Python runs **entirely in your browser** via [Pyodide](https://pyodide.org) (WASM) —
no backend, nothing to deploy, and arbitrary code is sandboxed by the browser.

The tracer uses a **record-then-replay** model: the program runs once under
`sys.settrace`, capturing a snapshot of state at every line (the executing line, a
serialized copy of each frame's locals, and the call stack). The UI then replays that
array of steps, so stepping forward/back is instant.

See [`src/pyodide/tracer.py`](src/pyodide/tracer.py) for the harness and
[`docs/plans/2026-06-22-stepwise-design.md`](docs/plans/2026-06-22-stepwise-design.md)
for the full design.

## Development

```bash
npm install
npm run dev      # http://localhost:3006
npm test         # Vitest unit tests
npm run build    # typecheck + production build
```

## Stack

Vite · React · TypeScript · Pyodide · CodeMirror · Tailwind CSS · Zustand
