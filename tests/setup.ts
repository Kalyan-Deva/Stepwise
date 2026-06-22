// Vitest setup. Extends expect with jest-dom-style matchers if needed later.
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
});
