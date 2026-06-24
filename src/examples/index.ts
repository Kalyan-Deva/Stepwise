export type Language = "python" | "c";

export type Example = {
  id: string;
  title: string;
  description: string;
  code: string;
  testCase: string;
  lang: Language;
};

const PY_RAW = [
  {
    id: "binary-search",
    title: "Binary search",
    description: "Find a target in a sorted list by halving the search window.",
    code: `def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
`,
    testCase: "binary_search([1, 3, 5, 7, 9, 11, 13], 9)",
  },
  {
    id: "bubble-sort",
    title: "Bubble sort",
    description: "Repeatedly swap adjacent out-of-order elements until sorted.",
    code: `def bubble_sort(arr):
    n = len(arr)
    for i in range(n):
        for j in range(n - i - 1):
            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
    return arr
`,
    testCase: "bubble_sort([5, 2, 9, 1, 6])",
  },
  {
    id: "quicksort",
    title: "Quicksort",
    description: "Divide-and-conquer sort that partitions around a pivot.",
    code: `def quicksort(arr):
    if len(arr) <= 1:
        return arr
    pivot = arr[len(arr) // 2]
    less = [x for x in arr if x < pivot]
    equal = [x for x in arr if x == pivot]
    greater = [x for x in arr if x > pivot]
    return quicksort(less) + equal + quicksort(greater)
`,
    testCase: "quicksort([3, 6, 1, 8, 2, 9, 4])",
  },
  {
    id: "fibonacci",
    title: "Fibonacci (recursive)",
    description: "Naive recursion — watch the call-stack tower grow and unwind.",
    code: `def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)
`,
    testCase: "fib(5)",
  },
  {
    id: "leetcode-twosum",
    title: "LeetCode · Two Sum",
    description:
      "Classic class Solution shape — type hints work, no imports needed.",
    code: `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}
        for i, x in enumerate(nums):
            if target - x in seen:
                return [seen[target - x], i]
            seen[x] = i
        return []
`,
    testCase: "Solution().twoSum([2, 7, 11, 15], 9)",
  },
  {
    id: "leetcode-reverse-list",
    title: "LeetCode · Reverse Linked List",
    description:
      "Uses ListNode + the linked([...]) helper to build the input list.",
    code: `class Solution:
    def reverseList(self, head: ListNode) -> ListNode:
        prev = None
        while head:
            nxt = head.next
            head.next = prev
            prev = head
            head = nxt
        return prev
`,
    testCase: "Solution().reverseList(linked([1, 2, 3, 4, 5]))",
  },
];

// C examples. The "test case" field is unused for C (no eval step) — the whole
// program runs from main(). It's repurposed as optional stdin.
const C_RAW = [
  {
    id: "c-bubble-sort",
    title: "Bubble sort",
    description:
      "Classic nested-loop sort — watch the array animate as bars swap.",
    code: `#include <stdio.h>

void bubble_sort(int arr[], int n) {
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - i - 1; j++) {
            if (arr[j] > arr[j + 1]) {
                int tmp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = tmp;
            }
        }
    }
}

int main() {
    int arr[6] = {5, 2, 9, 1, 6, 3};
    bubble_sort(arr, 6);
    for (int i = 0; i < 6; i++) {
        printf("%d ", arr[i]);
    }
    return 0;
}
`,
    testCase: "",
  },
  {
    id: "c-binary-search",
    title: "Binary search",
    description: "Halve the window each step — lo / mid / hi track as pointers.",
    code: `#include <stdio.h>

int binary_search(int arr[], int n, int target) {
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (arr[mid] == target) return mid;
        else if (arr[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

int main() {
    int arr[7] = {1, 3, 5, 7, 9, 11, 13};
    int idx = binary_search(arr, 7, 9);
    printf("found at index %d\\n", idx);
    return 0;
}
`,
    testCase: "",
  },
  {
    id: "c-factorial",
    title: "Factorial (recursive)",
    description: "Recursion in C — the call-stack tower grows then unwinds.",
    code: `#include <stdio.h>

int factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}

int main() {
    int result = factorial(5);
    printf("%d\\n", result);
    return 0;
}
`,
    testCase: "",
  },
];

export const EXAMPLES: Example[] = [
  ...PY_RAW.map((e) => ({ ...e, lang: "python" as const })),
  ...C_RAW.map((e) => ({ ...e, lang: "c" as const })),
];

export const examplesFor = (lang: Language) =>
  EXAMPLES.filter((e) => e.lang === lang);
