<div align="center">

<img src="docs/icon.svg" width="72" alt="">

# Lodestar

### Watch any algorithm run, one step at a time, beside its C++ code.

335 algorithms and data structures, 2,251 matching LeetCode questions, on the web and inside VS Code.<br>
Free, no account, no ads.

<!-- live -->
### **[▶ Try it live](https://dsa-lodestar.aryanmori.workers.dev)**
**[Get the VS Code extension](#vs-code-extension)** · **[What it can do](#what-you-can-do)** · **[Run it yourself](#run-it-yourself)**
<!-- /live -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/media/hero-dark.webp">
  <img src=".github/media/hero-light.webp" width="760" alt="Three lessons playing: a Voronoi diagram fills the plane cell by cell, a red-black tree grows and rebalances itself, and A* search finds the way through a maze.">
</picture>

</div>

## Why

You can read the code for Dijkstra ten times and still not see *why* it works. Lodestar shows every step as a picture, says in one plain sentence what just happened, and marks the line of code that did it. Go forwards, go back, change the input, and look again.

## What you can do

### Learn a topic from zero

Every lesson has notes in the same order: the question, the words, the slow way, the trick, and a small example by hand. They stay open beside the animation.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/media/notes-dark.webp">
  <img src=".github/media/notes-light.webp" width="760" alt="A splay tree rotating each new key to the top, with the beginner notes open beside it.">
</picture>

### Try your own input

Draw a wall and the search finds a new way around it. Type your own numbers, or edit a graph by hand: every step is worked out again.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/media/input-dark.webp">
  <img src=".github/media/input-light.webp" width="760" alt="Drawing two walls across a grid with the mouse. Each time, A* search runs again and finds a new way around them.">
</picture>

### Find out which algorithm a problem needs

Say what the problem gives you, answer a short question or two, and the pattern tree names the method. It also says when that method would be wrong.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/media/clues-dark.webp">
  <img src=".github/media/clues-light.webp" width="760" alt="Choosing Graph or maze, then the cheapest way, and arriving at Dijkstra, which finds the cheapest path through a maze.">
</picture>

<sub>The clips are sped up.</sub>

**Also inside:** a roadmap of 14 stages that shows what to learn next · questions that stop before a step and ask what happens next · a C++ reference · an input-limits calculator ("n is 10⁵, which speed do I need?") · a complexity explorer · three colour themes · keyboard control for everything · saved progress that never leaves your browser.

<details>
<summary><b>See all topics covered</b></summary>
<br>

| Area | Topics |
| --- | --- |
| **Sorting** (12) | Bubble sort · Insertion sort · Selection sort · Merge sort · Quick sort · Heap sort · Counting sort · Shell sort · Radix sort (LSD) · Bucket sort · Dutch national flag · Cyclic sort |
| **Search and pointers** (23) | Binary search (lower bound) · Two pointers (pair sum) · Sliding window (longest without repeats) · Prefix sums · Monotonic stack (next greater) · MEX · missing nonnegative · Linear search · Quickselect · k-th smallest · Ternary search · Coordinate compression · Meet in the middle · subset sum · Binary search on the answer · Majority vote · Boyer–Moore · Next permutation · Trapping rain water · Container with most water · Largest rectangle in histogram · Spiral matrix · Rotate array by reversal · Fisher–Yates shuffle · Reservoir sampling · Sliding window median · two multisets · Sliding window mode · counts with removal |
| **Linked list** (4) | Reverse a linked list · Floyd cycle detection · Doubly linked list · erase · Merge k sorted lists |
| **Trees** (26) | Binary search tree insert · Inorder traversal · Preorder traversal · Level-order traversal · Heap push and pop (min-heap) · Trie insert · Postorder traversal · Lowest common ancestor · LCA · binary lifting · Treap · insert and rotate · Prüfer encoding · AVL tree · rotations · Randomized meldable heap · Euler tour · subtree sums · Small-to-large merging · distinct colours · Splay tree · insert and find · Red–black tree · insertion · B-tree · insertion with splits · Interval tree · find an overlap · Morris traversal · Diameter of a tree · Serialize and rebuild a tree · Binary trie · maximum XOR pair · Tree isomorphism · centres · Virtual tree · compress to key vertices · Link-cut tree · dynamic forest |
| **Graphs** (71) | BFS on a grid · DFS on a grid · Dijkstra on a grid · Topological sort (Kahn) · Union-find · Bellman–Ford · Floyd–Warshall · Kruskal · minimum spanning forest · Bipartite check · Connected components · Prim · minimum spanning tree · 0–1 BFS · Bridges · low links · Articulation points · Strong components · Kosaraju · Maximum flow · Edmonds–Karp · Directed cycle detection · Kuhn · bipartite matching · Eulerian path · Hierholzer · Kirchhoff · spanning tree count · Second spanning tree · edge exchange · Offline deletion · rollback DSU · Dijkstra · sparse graph · Recover a negative cycle · Count walks of k edges · Minimum cost with k edges · Dinic · blocking flows · Edge connectivity · global cuts · Push–relabel · highest label · Push–relabel · first active · Circulation with lower bounds · Minimum-cost flow · Hungarian assignment · Stoer–Wagner · global minimum cut · Heavy-light decomposition · Centroid decomposition · Tree painting · reroot scores · Tarjan offline LCA · Online bridges · DSU and forest · Strong orientation · Robbins’ theorem · D’Esopo–Pape · deque relaxation · 2-SAT · implication graph · SCC condensation DAG · Farach-Colton–Bender LCA · Range minimum via Cartesian tree · Vertex connectivity · split vertices · MPM · potential-based blocking flow · Ford–Fulkerson · DFS · Painted edges · path queries · BFS · adjacency list · DFS · adjacency list · Islands · flood fill · Multi-source BFS · nearest source · Bidirectional BFS · A* search on a grid · Longest path in a DAG · Borůvka · minimum spanning tree · Strong components · Tarjan · Biconnected components · edge stack · All pairs · Johnson · Stable matching · Gale–Shapley · Bipartite matching · Hopcroft–Karp · Minimum vertex cover · Kőnig · Minimum path cover of a DAG · De Bruijn sequence · Euler circuit · Kruskal reconstruction tree · bottleneck path · Functional graph · cycles and k-th successor · Block-cut tree · Critical path · slack · Project selection · minimum cut · Girth · shortest cycle |
| **DP and backtracking** (38) | 0/1 knapsack · Longest common subsequence · N-queens (first solution) · Kadane · maximum subarray · Longest increasing subsequence · Edit distance · Coin change · minimum coins · Grid paths with obstacles · Subset sum · 0/1 DP · Bitmask DP · assignment · Range DP · merge costs · Divide-and-conquer DP · Knuth optimization · Broken profile · domino tiling · Digit DP · digit sums · Largest zero rectangle · Subsets · take or skip · Permutations · used flags · Combination sum · reuse allowed · Word search on a board · Sudoku 4×4 · constraint search · House robber · take or skip · Stock trading · hold, sold, rest · Word break · prefix DP · Longest palindromic subsequence · Matrix chain · best parentheses · Egg drop · floors per move · Tree DP · maximum independent set · Distinct subsequences · Regular expression matching · Burst balloons · last choice · LIS with reconstruction · Rerooting · sum of distances · Slope trick · make non-decreasing · Lagrangian (aliens) optimisation · Graph colouring · backtracking · Hamiltonian path · bitmask · Steiner tree · subset DP |
| **Containers** (13) | Stack (LIFO) · Queue (FIFO) · Minimum stack · Deque · sliding minimum · Hash map · frequencies · Balanced brackets · Hash collisions · linear probing · Skip list · seeded towers · LRU cache · LFU cache · frequency buckets · Bloom filter · probable membership · Running median · two heaps · Top k largest · min-heap |
| **Range queries** (22) | Fenwick tree · Segment tree · sums · Sparse table · RMQ · Square root decomposition · Difference array · range additions · Lazy segment tree · range add · Persistent segment tree · Fenwick tree · point updates · Sqrt tree · static range sums · Mo’s algorithm · distinct counts · 2D Fenwick tree · rectangle sums · Dynamic segment tree · sparse coordinates · Merge sort tree · count at most x · Wavelet tree · k-th smallest in a range · Segment tree descent · first prefix sum ≥ x · 2D prefix sums · 2D difference array · Rectangle area union · sweep · CDQ divide and conquer · Parallel binary search · Segment tree beats · range minimum with x · Sqrt over queries · nearest marked vertex |
| **Algebra** (23) | Euclidean GCD · Extended Euclidean algorithm · Binary exponentiation · Fibonacci · rolling DP · Sieve of Eratosthenes · Linear sieve · Primality · trial division · Prime factorization · Euler totient · Divisor count and sum · Balanced ternary · Continued fractions · Arbitrary precision · addition · Fast Fourier transform · radix two · Polynomials · convolution · Fermat primality test · Miller–Rabin primality test · Pollard rho · find a factor · Big integer multiplication · Number theoretic transform · Euler totient sieve · Segmented sieve · Möbius function sieve |
| **Games and puzzles** (6) | Josephus problem · Nim · optimal play · Win, loss or draw on a graph · Sprague–Grundy · subtraction game · 15 puzzle · solvability · Minimax · alpha-beta pruning |
| **Combinatorics** (11) | Binomial coefficient · Prime exponent in n! · Catalan numbers · Generate k-combinations · Inclusion–exclusion · Stars and bars · Burnside · necklace rotations · Connected labeled graphs · Nonattacking bishops · Generate balanced parentheses · Lucas theorem · binomials modulo a prime |
| **Numerical methods** (5) | Newton square root · Simpson integration · Stern–Brocot search · Farey sequence · Simulated annealing |
| **Bit manipulation** (7) | Count set bits · Enumerate submasks · Gray code · Sum over subsets (SOS DP) · XOR basis · maximum XOR · Single number · XOR · Two single numbers · lowest set bit |
| **String processing** (17) | KMP · prefix function and matching · Z-function · Rabin–Karp · rolling hash · Suffix array · doubling · Manacher · odd palindromes · Aho–Corasick · multiple patterns · Suffix automaton · Suffix tree · compressed trie · Lyndon factorization · Duval · Tandem repeats · adjacent blocks · Manacher · even palindromes · Expression parsing · two stacks · Minimal rotation · two candidates · Boyer–Moore–Horspool search · Palindromic tree (eertree) · Longest common substring · Set hashing · random XOR |
| **Greedy and scheduling** (9) | Interval scheduling · Smith’s rule · weighted waiting · Johnson’s rule · two machines · Deadline admission · Moore–Hodgson · Huffman coding · Jump game · fewest jumps · Gas station · circular tour · Merge intervals · Meeting rooms · sweep line |
| **Geometry** (32) | Length of segment union · Polygon area · shoelace · Convex hull · monotone chain · Triangle orientation and area · Dot product · nearest point on a segment · 3D vectors · dot, cross and triple products · Intersection of three planes · Equation of a line · Segment intersection · closed endpoints · Infinite line intersection · Sweep line · intersecting pair · Circle–line intersection · Circle–circle intersection · Common tangents to two circles · Minimum enclosing circle · Pick’s theorem · lattice points · Point in convex polygon · Closest pair · active strip · Manhattan diameter · Minkowski sum · convex polygons · Half-plane intersection · clipping · Voronoi diagram · clipped cells · Delaunay triangulation · empty circles · Segment intersection · construct the overlap · Non-lattice polygon · integer point scan · Vertical decomposition · polygon area · Convex hull trick · lower envelope · Li Chao tree · line minimum · Planar faces · directed edge walks · Planar point location · slabs · Farthest pair · rotating calipers · Point in polygon · winding number |
| **Linear algebra** (5) | Determinant · elimination · Matrix rank · elimination · Gaussian elimination · linear systems · Crout LU · determinant · Matrix exponentiation · linear recurrence |
| **Modular arithmetic** (11) | Modular inverse · Linear congruence · Linear Diophantine equation · Chinese remainder theorem · Factorial modulo a prime · stripped · Garner · mixed radix digits · Primitive root of a prime · Discrete logarithm · baby steps, giant steps · Discrete root · x^k ≡ a · Montgomery multiplication · Factoring exponentiation · powers modulo 2^d |

</details>

## VS Code extension

Solve LeetCode without leaving your editor, with the same 335 lessons beside your code.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/media/extension-dark.webp">
  <img src=".github/media/extension-light.webp" width="760" alt="In VS Code: a Fenwick tree solution to a Hard problem passes the sample test, then the stress test finds a two-number input where it gives the wrong answer.">
</picture>

<sub>Recorded in VS Code with the theme that comes with Lodestar. Sped up, and waiting times are cut.</sub>

**Your code passes the sample, but fails when you submit?** Press **Stress test**. It tries hundreds of random inputs against a slow solution you trust, and shows you the *smallest* one that breaks your code.

**Your whole editor can match.** Two themes come with it: Lodestar Light and Lodestar Dark.

<img src=".github/media/themes.png" alt="The Lodestar home screen in VS Code, half in the cream and plum light theme and half in the black and gold dark theme.">

| You can | |
| --- | --- |
| **Open** a problem | by number, name or link: the statement on one side, a ready code file on the other |
| **Run and debug** it | on your own computer, in C++, Java or Python |
| **Learn** its pattern | one click opens the lesson for that problem |
| **Remember** it | the review queue brings solved problems back before you forget them |
| **Improve** | a mistake journal and timed contests |
| **Ask Claude** | a hint, an explanation or the bug, in Claude Code, or in claude.ai if you don't have it |
| **Type less** | 55 ready patterns in each language, such as `dsa-union-find` |

<!-- install -->
### **[Install it from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=aryanmori.dsa-lodestar)**

Or search for **Lodestar DSA** in the Extensions view of VS Code (`Ctrl+Shift+X`). Using an editor without the Marketplace? Install [the file](download/dsa-lodestar-1.5.0.vsix) with **Extensions: Install from VSIX...**.
<!-- /install -->

Then press `Alt+D`, let go, and press `M` for the home screen. More in the [extension guide](extension/README.md).

## Run it yourself

Nothing to install, nothing to build. Download the repository and open **`docs/index.html`** in a browser.

```
git clone https://github.com/Kiyotaka6433/dsa-lodestar
```

## How it is made

Plain HTML, CSS and JavaScript, with no framework and no dependencies. Each lesson is a small function that runs the real algorithm and records a snapshot at every step, so the picture can go backwards as easily as forwards. The tests compile the C++ shown on the page and check that it gives the same answers as the animation.

| Folder | What it holds |
| --- | --- |
| [`docs/`](docs) | the website |
| [`extension/`](extension) | the VS Code extension |
| [`content/`](content) | notes and question tags in editable form |
| [`tools/`](tools) | builds the hosted website |

Found a mistake, or miss an algorithm? [Open an issue](https://github.com/Kiyotaka6433/dsa-lodestar/issues) or read [how to contribute](CONTRIBUTING.md). Small fixes are very welcome.

## If it helped you

A ⭐ helps other people find it. Made by **[Aryan Mori](https://www.linkedin.com/in/aryan-mori-5480b8428/)**, who would love to hear which topic finally clicked.

<sub>[MIT licence](LICENSE). Questions link to LeetCode and no statements are copied. Not connected to LeetCode. The optional Evangelion look is a fan-made colour theme without official artwork, not connected to its makers.</sub>
