# MAGI-01 shortcuts

Press **Alt+D**, let go, then press the second key.

| Keys | What it does |
|---|---|
| **Alt+A** | Ask Claude: opens the menu with your code, the statement and the last test run included |
| Alt+D, **O** | Open a problem by number, name or link |
| Alt+D, **D** | Open today's LeetCode problem |
| Alt+D, **R** | Run the test cases here |
| Alt+D, **G** | Debug (set a breakpoint first) |
| Alt+D, **T** | Edit the test cases |
| Alt+D, **S** | Submit: copies your code and opens the LeetCode page |
| Alt+D, **L** | Solve in another language |
| Alt+D, **P** | Show the problem statement |
| Alt+D, **N** | Open or create your note for this problem |
| Alt+D, **F** | Search your DSA notes |
| Alt+D, **V** | Visualize the test case or an algorithm |
| Alt+D, **Q** | Review queue: solved problems that are due again |
| Alt+D, **J** | Mistake journal |
| Alt+D, **I** | Contest mode |
| Alt+D, **U** | Stress test against your own reference solution |
| Alt+D, **M** | MAGI home screen |
| Alt+D, **K** | This page |

## Claude, straight to one action

| Keys | Action |
|---|---|
| Alt+D, **H** | Hint only |
| Alt+D, **E** | Explain |
| Alt+D, **B** | Find the bug |
| Alt+D, **C** | Complexity |
| Alt+D, **X** | Generate edge cases |

The question is filled in for you. Read it, add anything you like, then press Enter.

## Solve one problem, start to finish

1. **Alt+D, O** and type a number or name. The statement opens on the left, your code on the right.
2. Write the solution. Stuck? **Alt+D, H** gives a hint without the answer.
3. **Alt+D, R** runs the samples. **F9** sets a breakpoint and **Alt+D, G** steps through it.
4. **Alt+D, S** copies the code and opens LeetCode. After it is accepted, run **DSA: Mark as Solved** (Ctrl+Shift+P).
5. **Alt+D, N** opens your note for it.
6. It joins the review queue by itself. **Alt+D, Q** shows what is due and asks how well you remembered it.

## When it fails and you cannot see why

1. **Alt+D, U** opens the stress test. Write a slow but simple solution as the reference.
2. It tries random cases until the two disagree, then shrinks the case and saves it with its seed.
3. Add that case to your tests, fix the bug, and log the mistake so it comes back in review.

## On the LeetCode page

Sign in there once. Your code is already copied: **Ctrl+A**, **Ctrl+V**, then **Ctrl+Enter** to submit. **Ctrl+'** runs the samples.

## Test case format

```text
[2,7,11,15]
9
=> [0,1]
```

Input lines exactly as LeetCode shows them, then `=>` and the expected answer. Use `=> ?` to only see the output.

## Snippets

Type `dsa-` in a Java, C++ or Python file and pick a template. In Java and C++, type it inside `class Solution` but **outside** your method: most templates are whole methods.
