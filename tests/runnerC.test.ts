import { describe, it, expect } from "vitest";
import { runTraceC } from "../src/c/runnerC";

describe("C runner (JSCPP)", () => {
  it("traces a bubble sort: array ends sorted, stdout captured", async () => {
    const code = `#include <stdio.h>
void bubble_sort(int arr[], int n) {
    for (int i = 0; i < n - 1; i++)
        for (int j = 0; j < n - i - 1; j++)
            if (arr[j] > arr[j + 1]) {
                int tmp = arr[j]; arr[j] = arr[j + 1]; arr[j + 1] = tmp;
            }
}
int main() {
    int arr[5] = {5, 2, 9, 1, 6};
    bubble_sort(arr, 5);
    for (int i = 0; i < 5; i++) printf("%d ", arr[i]);
    return 0;
}
`;
    const r = await runTraceC(code, "");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.steps.length).toBeGreaterThan(0);
    expect(r.stdout.trim()).toBe("1 2 5 6 9");
    // The bottom frame's array is the flagged collection and ends sorted.
    const last = r.steps[r.steps.length - 1];
    const arr = last.stack[0].locals[last.mainCollection ?? "arr"];
    expect(arr).toEqual([1, 2, 5, 6, 9]);
  });

  it("captures the recursion tower for a recursive function", async () => {
    const code = `int factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}
int main() { return factorial(4); }
`;
    const r = await runTraceC(code, "");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // At maximum recursion depth there should be main + factorial(4..1) frames.
    const maxDepth = Math.max(...r.steps.map((s) => s.depth));
    expect(maxDepth).toBeGreaterThanOrEqual(5);
    const deepest = r.steps.find((s) => s.depth === maxDepth)!;
    expect(deepest.func).toBe("factorial");
  });

  it("surfaces a compile error as ok:false", async () => {
    const r = await runTraceC("int main() { this is not C }", "");
    expect(r.ok).toBe(false);
  });
});
