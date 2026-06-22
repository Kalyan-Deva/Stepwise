import { describe, it, expect } from "vitest";
import { fmt, asIndex } from "../src/components/format";

describe("fmt", () => {
  it("renders Python-style primitives", () => {
    expect(fmt(null)).toBe("None");
    expect(fmt(true)).toBe("True");
    expect(fmt(false)).toBe("False");
    expect(fmt(42)).toBe("42");
    expect(fmt("hi")).toBe("hi");
  });

  it("renders lists and nested lists", () => {
    expect(fmt([1, 2, 3])).toBe("[1, 2, 3]");
    expect(fmt([[1], [2, 3]])).toBe("[[1], [2, 3]]");
  });

  it("renders dicts", () => {
    expect(fmt({ a: 1, b: 2 })).toBe("{a: 1, b: 2}");
  });

  it("renders sets via the __set__ wrapper", () => {
    expect(fmt({ __set__: [1, 2] })).toBe("{1, 2}");
  });
});

describe("asIndex", () => {
  it("accepts non-negative integers", () => {
    expect(asIndex(0)).toBe(0);
    expect(asIndex(5)).toBe(5);
  });

  it("rejects negatives, floats, and non-numbers", () => {
    expect(asIndex(-1)).toBeNull();
    expect(asIndex(1.5)).toBeNull();
    expect(asIndex("3")).toBeNull();
    expect(asIndex(null)).toBeNull();
  });
});
