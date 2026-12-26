"""LeetCode helpers and local runner. usage: lc.py solution.py class method|@design outParam casesFile types"""
import importlib.util
import json
import sys
import time
import traceback
from collections import deque


class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right


def to_list(values):
    head = tail = ListNode()
    for v in values:
        tail.next = ListNode(v)
        tail = tail.next
    return head.next


def to_tree(values):
    if not values or values[0] is None:
        return None
    root = TreeNode(values[0])
    queue, i = deque([root]), 1
    while i < len(values):
        node = queue.popleft()
        for side in ("left", "right"):
            if i < len(values) and values[i] is not None:
                child = TreeNode(values[i])
                setattr(node, side, child)
                queue.append(child)
            i += 1
    return root


def convert(value, kind):
    if kind == "ListNode":
        return to_list(value)
    if kind == "TreeNode":
        return to_tree(value)
    if kind in ("ListNode[]", "list<ListNode>"):
        return [to_list(v) for v in value]
    if kind in ("TreeNode[]", "list<TreeNode>"):
        return [to_tree(v) for v in value]
    return value


def plain(v):
    if isinstance(v, ListNode):
        out = []
        while v:
            if len(out) > 100_000:
                raise ValueError("Returned list has a cycle")
            out.append(v.val)
            v = v.next
        return out
    if isinstance(v, TreeNode):
        out, queue = [], deque([v])
        while queue:
            n = queue.popleft()
            out.append(n.val if n else None)
            if n:
                queue += [n.left, n.right]
        while out and out[-1] is None:
            out.pop()
        return out
    if isinstance(v, (list, tuple, set, frozenset, deque)):
        return [plain(x) for x in v]
    return v


def main():
    path, cls_name, method, out_param, cases_file, types = sys.argv[1:7]
    sys.setrecursionlimit(1_000_000)
    sys.modules["lc"] = sys.modules["__main__"]
    spec = importlib.util.spec_from_file_location("solution", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    cls, types, out_param = getattr(module, cls_name), json.loads(types), int(out_param)
    cases = []
    with open(cases_file, encoding="utf-8") as f:
        for line in f.read().splitlines():
            cases.append([]) if line == "#CASE" else cases[-1].append(json.loads(line))
    for k, lines in enumerate(cases):
        start = time.perf_counter()
        try:
            if method == "@design":
                ops, params = lines
                obj, out = cls(*params[0]), [None]
                for op, p in zip(ops[1:], params[1:]):
                    out.append(plain(getattr(obj, op)(*p)))
            else:
                args = [convert(v, t) for v, t in zip(lines, types)]
                start = time.perf_counter()
                result = getattr(cls(), method)(*args)
                out = plain(args[out_param] if out_param >= 0 else result)
            tail = "OK " + json.dumps(out, separators=(",", ":"))
        except Exception:
            tail = "ERR " + json.dumps("".join(traceback.format_exc(limit=-3)).strip())
        print(f"\n@@CASE {k} {(time.perf_counter() - start) * 1000:.3f} {tail}", flush=True)


if __name__ == "__main__":
    main()
