import type { JsonValue } from "../types";

/** Compact one-line rendering of a serialized value. */
export function fmt(v: JsonValue): string {
  if (v === null) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (Array.isArray(v)) return "[" + v.map(fmt).join(", ") + "]";
  if (typeof v === "object") {
    if ("__set__" in v) {
      const items = (v["__set__"] as JsonValue[]).map(fmt).join(", ");
      return "{" + items + "}";
    }
    const entries = Object.entries(v).map(([k, val]) => `${k}: ${fmt(val)}`);
    return "{" + entries.join(", ") + "}";
  }
  return String(v);
}

/** Numbers usable as a list index (non-negative integers). */
export function asIndex(v: JsonValue): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null;
}
