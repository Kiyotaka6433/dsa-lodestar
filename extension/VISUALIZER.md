# Algorithm visualizer

335 lessons in 18 groups. Each has a step-by-step drawing, editable input, C++ code with the current line marked, time and space costs, a tip and notes.

Open [visualizer.html](media/visualizer.html) in a browser, or press `Alt+D` then `V` in VS Code. It needs no server and no internet connection. A link ending in `#algo=fenwick&step=3` opens one lesson at one step.

## Using it

- **Your input**: change the example and press **Run**. **Random**, **Example** and the preset buttons fill the input for you.
- **Playback**: `Space` plays, the arrows step, `Home` and `End` jump. The coloured strip shows every step and can be clicked.
- **Predict**: the page stops before a step and asks what happens next.
- **Drawing**: zoom and drag graphs, hover for values, and edit graphs and arrays directly where the lesson allows it.
- **Notes**: every lesson except the six basic sorts opens with a beginner explanation: the question, the words, the slow way, the trick and a small example by hand. Derivation, proof, mistakes and recall questions follow.
- **My test case**: draws a test case from a problem, separately from the lessons.

## Pages

The page has one address and several views, so Back and links work everywhere.

| Address | Page |
| --- | --- |
| `#home` | where to start, what you opened last, what you saved |
| `#topics` | all lessons by area, with a filter |
| `#patterns` | the pattern tree: from what a problem gives you to the algorithm, with search |
| `#practice` | 2,251 free LeetCode questions by topic, difficulty and status |
| `#roadmap` | 14 stages through all lessons, with a shorter Essential path |
| `#guide` | limits calculator, cost of code, C++ traps, and the VS Code workflow inside VS Code |

## Website and extension

The website in `docs/` of the dsa-visualizer repository is the source. Change it there, then copy it into the extension:

```
node extension/sync-site.mjs          # writes media/visualizer.html and its scripts and styles
node extension/sync-site.mjs --check  # only reports differences
```

## Links with VS Code

- From a lesson, **Practise on LeetCode** lists matching free LeetCode problems, unsolved and easiest first, and opens the chosen one in the editor.
- From a problem statement, the **Learn** buttons open the lessons for its topics.
- The problem's test case can be sent to **My test case**.

## Coverage

The baseline is the [CP-Algorithms navigation page](https://cp-algorithms.com/navigation.html), read on 25 December 2026. All **163 articles** have at least one lesson. [cp-algorithms-coverage.json](test/cp-algorithms-coverage.json) names the lessons for each article, and `test/coverage.test.mjs` checks that they exist.

"Has a lesson" does not mean every section of the article is reproduced. The known differences are listed under Gaps.

| Group | Lessons | Beyond the baseline, for example |
| --- | --- | --- |
| Sorting | 12 | radix, bucket, shell, Dutch flag, cyclic sort |
| Search and pointers | 23 | meet in the middle, histogram rectangle, sliding median and mode, reservoir sampling |
| Linked list | 4 | doubly linked list, merging k lists |
| Trees | 26 | AVL, red-black, B-tree, splay, link-cut and virtual trees, isomorphism |
| Graphs | 71 | A*, Johnson, Borůvka, Hopcroft–Karp, block-cut tree, critical path, project selection |
| DP and backtracking | 38 | digit DP, rerooting, slope trick, aliens trick, Steiner tree, Sudoku |
| Containers | 13 | skip list, LRU, LFU, Bloom filter, running median |
| Range queries | 22 | persistent, wavelet and beats segment trees, CDQ, parallel binary search |
| Algebra | 23 | NTT, Möbius, segmented sieve, Pollard's rho |
| Modular arithmetic | 11 | |
| Combinatorics | 11 | Lucas |
| Linear algebra | 5 | matrix recurrences |
| Numerical methods | 5 | |
| Bit manipulation | 7 | XOR basis, sum over subsets, single number |
| String processing | 17 | palindromic tree, Horspool, set hashing |
| Greedy and scheduling | 9 | Huffman, gas station, meeting rooms |
| Geometry | 32 | rotating calipers |
| Games and puzzles | 6 | alpha–beta |

The extra topics were chosen from the [USACO Guide](https://usaco.guide/), the [CSES problem set](https://cses.fi/problemset/), [VisuAlgo](https://visualgo.net/) and common LeetCode tags.

## Gaps

Not covered as lessons: Brent's cycle finding, Pollard's p − 1, knight's tours, cutting a polygon by a line, matroid intersection, a dynamic line container, bitset speed-ups, polynomial interpolation and multipoint evaluation, and Gomory–Hu trees. This list is not exhaustive.

Simplified on purpose:

- Inputs are small, so that every step can be recorded and drawn. Over the limit, the page says so.
- Flow lessons use capacity matrices, so their costs are the matrix bounds. Voronoi and Delaunay use simple slow constructions, not Fortune's or the divide-and-conquer method.
- Bellman–Ford reports negative cycles reachable from vertex 0.
- Geometry uses floating point where the answer is not an integer.
- The Hungarian, islands and multi-source BFS lessons are drawn as a matrix or grid, not as a network.
- The drawings run in JavaScript. The page shows the C++ but does not compile it.

The C++ is C++14. Unless a listing says otherwise, add `#include <bits/stdc++.h>` and `using namespace std;`, plus a `main`.

## Checks

From the workspace root:

```
node --test extension/test/*.test.mjs
node extension/test/tools/check-page.mjs
node extension/test/tools/check-notes.mjs
node extension/test/tools/check-layout.mjs
```

The first needs `g++` on the path, since the displayed C++ is compiled and run against brute-force answers. The second steps through every lesson in headless Edge. The last reports drawings that are cut off or too small.

## Update the installed extension

`bash extension/build-vsix.sh` builds `download/dsa-cockpit-1.2.0.vsix` and installs nothing.

1. In VS Code, run **Extensions: Install from VSIX...** and choose `download/dsa-cockpit-1.2.0.vsix`.
2. Run **Developer: Reload Window**.
3. Check that **DSA Cockpit (MAGI-01)** shows version **1.2.0**, then press `Alt+D`, `V`. The top right should say **335 topics**.

To go back, see section 8 of [ROLLBACK.md](../ROLLBACK.md).
