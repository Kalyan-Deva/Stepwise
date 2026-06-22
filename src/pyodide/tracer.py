"""
Stepwise tracer harness.

Runs a user's Python code once under sys.settrace and records a snapshot of
program state at every line/call/return. The frontend replays these snapshots.

Entry point: run_trace(user_code: str, test_case: str) -> dict
Returns a JSON-able dict matching the TraceResult type on the TS side.
"""

import sys
import io
import ast
import math
import copy
import random
from contextlib import redirect_stdout

USER_FILENAME = "<user>"
STEP_CAP = 10_000
MAX_DEPTH = 4
MAX_ITEMS = 200
MAX_STR = 200

# Complexity-analysis budget.
CX_OPS_CAP = 2_000_000  # stop scaling once a run exceeds this many ops
CX_HARD_CAP = 8_000_000  # absolute kill switch within a single run

PREAMBLE_FILENAME = "<preamble>"

# Injected (untraced) before user code so raw LeetCode-style solutions "just
# work": the typing names LeetCode auto-imports, the usual stdlib helpers, and
# ListNode / TreeNode plus array builders. Runs under a separate filename so it
# never shows up as trace steps and never shifts the user's line numbers.
LEETCODE_PREAMBLE = """
from typing import *
import math, re, heapq, bisect, functools, itertools, collections
from collections import defaultdict, Counter, deque, OrderedDict
from functools import lru_cache, cache, reduce

null = None
inf = float("inf")


class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

    def __repr__(self):
        vals, node, seen = [], self, 0
        while node is not None and seen < 100:
            vals.append(str(node.val))
            node = node.next
            seen += 1
        if node is not None:
            vals.append("…")
        return " -> ".join(vals)


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

    def __repr__(self):
        return f"TreeNode({self.val})"


def linked(arr):
    \"\"\"Build a linked list from an array: linked([1,2,3]) -> 1 -> 2 -> 3\"\"\"
    head = None
    for v in reversed(list(arr)):
        head = ListNode(v, head)
    return head


def tree(arr):
    \"\"\"Build a binary tree from a LeetCode level-order array (use None/null for gaps).\"\"\"
    arr = list(arr)
    if not arr or arr[0] is None:
        return None
    root = TreeNode(arr[0])
    q = deque([root])
    i = 1
    while q and i < len(arr):
        node = q.popleft()
        if i < len(arr) and arr[i] is not None:
            node.left = TreeNode(arr[i])
            q.append(node.left)
        i += 1
        if i < len(arr) and arr[i] is not None:
            node.right = TreeNode(arr[i])
            q.append(node.right)
        i += 1
    return root
"""


def _install_preamble(namespace):
    """Exec the LeetCode helpers into namespace, untraced. Never fatal."""
    try:
        exec(compile(LEETCODE_PREAMBLE, PREAMBLE_FILENAME, "exec"), namespace)
    except Exception:
        pass


class StepCapExceeded(Exception):
    pass


def serialize(value, depth=0):
    """Convert a Python value into a JSON-able structure, with caps."""
    if value is None or isinstance(value, bool):
        return value
    if isinstance(value, int):
        # Guard against huge ints that don't fit a JS number cleanly.
        return value if abs(value) < 2**53 else repr(value)
    if isinstance(value, float):
        if value != value or value in (float("inf"), float("-inf")):
            return repr(value)  # NaN / inf aren't valid JSON
        return value
    if isinstance(value, str):
        return value if len(value) <= MAX_STR else value[:MAX_STR] + "…"

    if depth >= MAX_DEPTH:
        return _short_repr(value)

    if isinstance(value, (list, tuple)):
        items = [serialize(v, depth + 1) for v in value[:MAX_ITEMS]]
        if len(value) > MAX_ITEMS:
            items.append(f"… +{len(value) - MAX_ITEMS} more")
        return items
    if isinstance(value, set):
        try:
            ordered = sorted(value, key=repr)
        except Exception:
            ordered = list(value)
        out = [serialize(v, depth + 1) for v in ordered[:MAX_ITEMS]]
        return {"__set__": out}
    if isinstance(value, dict):
        out = {}
        for i, (k, v) in enumerate(value.items()):
            if i >= MAX_ITEMS:
                out["…"] = f"+{len(value) - MAX_ITEMS} more"
                break
            out[str(k)] = serialize(v, depth + 1)
        return out

    return _short_repr(value)


def _short_repr(value):
    try:
        r = repr(value)
    except Exception:
        r = f"<{type(value).__name__}>"
    return r if len(r) <= MAX_STR else r[:MAX_STR] + "…"


def run_trace(user_code, test_case):
    steps = []
    stdout_buf = io.StringIO()

    try:
        compiled = compile(user_code, USER_FILENAME, "exec")
    except SyntaxError as e:
        return {"ok": False, "error": f"SyntaxError: {e.msg}", "line": e.lineno}

    namespace = {}
    _install_preamble(namespace)

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != USER_FILENAME:
            return tracer
        if event not in ("call", "line", "return", "exception"):
            return tracer

        if len(steps) >= STEP_CAP:
            raise StepCapExceeded()

        # Walk the stack from current frame up, keeping only user frames.
        stack = []
        f = frame
        while f is not None:
            if f.f_code.co_filename == USER_FILENAME:
                stack.append(
                    {
                        "func": f.f_code.co_name,
                        "line": f.f_lineno,
                        "locals": {
                            k: serialize(v) for k, v in f.f_locals.items()
                        },
                    }
                )
            f = f.f_back
        stack.reverse()  # index 0 = bottom (oldest)

        step = {
            "line": frame.f_lineno,
            "event": event,
            "func": frame.f_code.co_name,
            "depth": len(stack),
            "locals": stack[-1]["locals"] if stack else {},
            "stack": stack,
            "mainCollection": _main_from_stack(stack),
        }
        if event == "return":
            step["retval"] = serialize(arg)
        if event == "exception":
            step["retval"] = _short_repr(arg[1]) if arg else None
        steps.append(step)
        return tracer

    truncated = False
    error = None
    error_line = None
    has_test = test_case.strip() != ""
    try:
        with redirect_stdout(stdout_buf):
            if has_test:
                # Define everything untraced, then trace just the test call.
                exec(compiled, namespace)
                sys.settrace(tracer)
                try:
                    eval(test_case, namespace)
                finally:
                    sys.settrace(None)
            else:
                # No test case: trace the whole script's top-level execution,
                # so pasting any runnable code "just works".
                sys.settrace(tracer)
                try:
                    exec(compiled, namespace)
                finally:
                    sys.settrace(None)
    except StepCapExceeded:
        truncated = True
    except SyntaxError as e:
        error = f"SyntaxError in test case: {e.msg}"
        error_line = e.lineno
    except Exception as e:
        # Runtime error inside user code — report it with the last user line.
        error = f"{type(e).__name__}: {e}"
        tb = e.__traceback__
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == USER_FILENAME:
                error_line = tb.tb_lineno
            tb = tb.tb_next

    if error is not None and not steps:
        return {"ok": False, "error": error, "line": error_line}

    result = {
        "ok": True,
        "steps": steps,
        "stdout": stdout_buf.getvalue(),
        "truncated": truncated,
    }
    if error is not None:
        # Partial trace plus an error — surface both.
        result["error"] = error
        result["errorLine"] = error_line
    return result


def _main_from_stack(stack):
    """Pick the longest list among the bottom frame's locals, by name."""
    if not stack:
        return None
    best_name, best_len = None, -1
    for name, val in stack[0]["locals"].items():
        if isinstance(val, list) and len(val) > best_len:
            best_name, best_len = name, len(val)
    return best_name


# ---------------------------------------------------------------------------
# Empirical time-complexity analysis
# ---------------------------------------------------------------------------
#
# We can't read Big-O off source reliably, so we *measure* it: run the function
# for several input sizes, count how many user-code lines execute (a proxy for
# operations), then see which growth curve the counts track most closely.

# Candidate complexity classes and their growth functions.
_CX_CLASSES = [
    ("O(1)", lambda n: 1.0),
    ("O(log n)", lambda n: math.log2(n) if n > 1 else 1.0),
    ("O(n)", lambda n: float(n)),
    ("O(n log n)", lambda n: n * math.log2(n) if n > 1 else 1.0),
    ("O(n²)", lambda n: float(n) ** 2),
    ("O(n³)", lambda n: float(n) ** 3),
    ("O(2ⁿ)", lambda n: 2.0 ** min(n, 60)),
]


def _count_ops(fn, args):
    """Run fn(*args) and count executed user-code lines."""
    counter = [0]

    def counting(frame, event, arg):
        if frame.f_code.co_filename == USER_FILENAME and event == "line":
            counter[0] += 1
            if counter[0] > CX_HARD_CAP:
                raise StepCapExceeded()
        return counting

    sys.settrace(counting)
    try:
        fn(*[copy.deepcopy(a) for a in args])
    except StepCapExceeded:
        pass
    except Exception:
        pass
    finally:
        sys.settrace(None)
    return counter[0]


def _scaled_args(orig_args, idx, kind, n, sorted_asc):
    """Return a copy of orig_args with the scaled argument set to size n."""
    args = list(orig_args)
    if kind == "list":
        if sorted_asc:
            args[idx] = list(range(n))
        else:
            rng = random.Random(0)
            seq = list(range(n))
            rng.shuffle(seq)
            args[idx] = seq
        # Scale companion int args (e.g. a search "target" or k) with the list,
        # so early-exit searches actually traverse instead of measuring O(1).
        for j, a in enumerate(orig_args):
            if j != idx and isinstance(a, int) and not isinstance(a, bool):
                args[j] = n - 1
    else:  # int
        args[idx] = n
    return args


def _fit(points):
    """Rank complexity classes by how constant ops / g(n) stays (low cov wins)."""
    ranking = []
    for name, g in _CX_CLASSES:
        ratios = []
        for n, ops in points:
            gv = g(n)
            if gv > 0:
                ratios.append(ops / gv)
        if not ratios:
            continue
        mean = sum(ratios) / len(ratios)
        if mean == 0:
            continue
        var = sum((r - mean) ** 2 for r in ratios) / len(ratios)
        cov = (var ** 0.5) / mean
        ranking.append({"name": name, "cov": round(cov, 4)})
    ranking.sort(key=lambda c: c["cov"])
    return ranking


def measure_complexity(user_code, test_case):
    test_case = (test_case or "").strip()
    if not test_case:
        return {"ok": False, "error": "Add a function call as the test case to measure complexity."}

    try:
        tree = ast.parse(test_case, mode="eval")
    except SyntaxError:
        return {"ok": False, "error": "Could not parse the test case."}
    call = tree.body
    if not isinstance(call, ast.Call):
        return {"ok": False, "error": "Complexity analysis needs a function call like f(x)."}
    try:
        orig_args = [ast.literal_eval(a) for a in call.args]
    except Exception:
        return {"ok": False, "error": "Call arguments must be literals to scale them."}

    # Define the user's functions (with LeetCode helpers available).
    ns = {}
    _install_preamble(ns)
    try:
        exec(compile(user_code, USER_FILENAME, "exec"), ns)
    except Exception as e:
        return {"ok": False, "error": f"{type(e).__name__}: {e}"}

    # Resolve the callable: bare name f(...) or method Solution().method(...).
    if isinstance(call.func, ast.Name):
        target_name = call.func.id
        fn = ns.get(target_name)
    elif isinstance(call.func, ast.Attribute):
        target_name = call.func.attr
        try:
            receiver = eval(
                compile(ast.Expression(call.func.value), "<cx>", "eval"), ns
            )
            fn = getattr(receiver, target_name)
        except Exception as e:
            return {"ok": False, "error": f"Could not resolve call: {type(e).__name__}: {e}"}
    else:
        return {"ok": False, "error": "Unsupported call form for analysis."}
    if not callable(fn):
        return {"ok": False, "error": f"'{target_name}' is not callable."}

    arg_names = _param_names(user_code, target_name)
    # Pick what to scale: first list/tuple, else first int.
    idx, kind, sorted_asc, param = None, None, False, ""
    for i, a in enumerate(orig_args):
        if isinstance(a, (list, tuple)):
            idx, kind = i, "list"
            seq = list(a)
            sorted_asc = seq == sorted(seq)
            param = arg_names[i] if i < len(arg_names) else f"arg{i}"
            break
    if idx is None:
        for i, a in enumerate(orig_args):
            if isinstance(a, int) and not isinstance(a, bool):
                idx, kind = i, "int"
                param = arg_names[i] if i < len(arg_names) else f"arg{i}"
                break
    if idx is None:
        return {"ok": False, "error": "No list or integer argument to scale."}

    if kind == "list":
        sizes = [64, 128, 256, 512, 1024, 2048]
    else:
        base = max(2, int(orig_args[idx]))
        sizes = [base + 2 * k for k in range(1, 9)]

    points = []
    truncated = False
    for n in sizes:
        args = _scaled_args(orig_args, idx, kind, n, sorted_asc)
        ops = _count_ops(fn, args)
        points.append((n, ops))
        if ops >= CX_OPS_CAP:
            truncated = True
            break

    if len(points) < 3:
        return {"ok": False, "error": "Not enough data points to estimate complexity."}

    ranking = _fit(points)
    if not ranking:
        return {"ok": False, "error": "Could not fit a complexity curve."}

    return {
        "ok": True,
        "label": ranking[0]["name"],
        "scaled": kind,
        "param": param,
        "points": [{"n": n, "ops": ops} for n, ops in points],
        "ranking": ranking,
        "truncated": truncated,
    }


def _param_names(user_code, fname):
    """Best-effort: parameter names of the target function for nicer labels."""
    try:
        mod = ast.parse(user_code)
    except SyntaxError:
        return []
    for node in ast.walk(mod):
        if isinstance(node, ast.FunctionDef) and node.name == fname:
            names = [a.arg for a in node.args.args]
            # Drop the implicit receiver so method args line up with the call.
            if names and names[0] in ("self", "cls"):
                names = names[1:]
            return names
    return []
