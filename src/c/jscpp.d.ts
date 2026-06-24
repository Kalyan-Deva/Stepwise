// Minimal typing for the JSCPP CommonJS module — we only use the debug API.
declare module "JSCPP" {
  interface JscppDebugger {
    src: string;
    rt: any;
    next(): unknown;
    nextNode(): { sLine: number } | null;
    continue(): false | { v: number };
  }
  interface RunConfig {
    debug?: boolean;
    stdio?: { write: (s: string) => void };
    maxTimeout?: number;
    unsigned_overflow?: string;
  }
  const JSCPP: {
    run(code: string, input: string, config: RunConfig): JscppDebugger;
  };
  export default JSCPP;
}
