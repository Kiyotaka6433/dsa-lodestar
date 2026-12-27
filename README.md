<div align="center">

<img src="docs/icon.svg" width="72" alt="">

# Lodestar

### Watch any algorithm run, one step at a time, beside its C++ code.

335 algorithms and data structures, 2,251 matching LeetCode questions, on the web and inside VS Code.<br>
Free, no account, no ads.

<!-- live -->
**[Run it on your computer](#run-it-yourself)** · **[Get the VS Code extension](#vs-code-extension)** · **[What it can do](#what-you-can-do)**
<!-- /live -->

<img src=".github/media/hero.gif" width="900" alt="Searching for DFS on a graph, opening the lesson and playing it: nodes light up while the matching line of C++ is marked.">

</div>

## Why

You can read the code for Dijkstra ten times and still not see *why* it works. Lodestar shows every step as a picture, says in one plain sentence what just happened, and marks the line of code that did it. Go forwards, go back, change the input, and look again.

## What you can do

<table>
<tr>
<td width="50%" valign="top">
<h3>Learn it from zero</h3>
Every lesson has notes in the same order: the question, the words, the slow way, the trick, then a small example by hand.
<br><br><img src=".github/media/notes.gif" alt="Opening the notes of Union-Find, then stepping through its code.">
</td>
<td width="50%" valign="top">
<h3>Try your own input</h3>
Type your numbers, press Run, and the whole animation is worked out again for them. Drag a graph or an array where the lesson allows it.
<br><br><img src=".github/media/input.gif" alt="Typing six numbers into merge sort and watching them sort.">
</td>
</tr>
<tr>
<td valign="top">
<h3>Don't know which algorithm to use?</h3>
Start with what the problem gives you and answer a few short questions. The pattern tree leads you to the method.
<br><br><img src=".github/media/clues.gif" alt="Choosing Array, then following the clues down the pattern tree to an algorithm.">
</td>
<td valign="top">
<h3>Know what to learn next</h3>
A roadmap of 14 stages. Every topic shows what comes before it and what it leads to.
<br><br><img src=".github/media/roadmap.gif" alt="Following the arrows between topics on the roadmap.">
</td>
</tr>
</table>

**Also inside:** questions that stop before a step and ask what happens next · a C++ reference · an input-limits calculator ("n is 10⁵, which speed do I need?") · a complexity explorer · three colour themes · keyboard control for everything · saved progress that never leaves your browser.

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

The same lessons, next to your code, plus a full LeetCode workflow. **Open a problem by its number, run its tests on your own computer, and when one fails, find out why.**

<img src=".github/media/ext-home.png" width="900" alt="The extension's home screen: today's problem, the visualizer, and four ways to practise.">

| | |
| --- | --- |
| **Open** any free problem by number, name or link | the statement on one side, a ready code file on the other |
| **Run and debug** the samples locally | C++, Java and Python |
| **Stress test** | tries hundreds of random inputs until your code disagrees with a simple solution, then shrinks the input to the smallest one that fails |
| **Learn** | every problem links to the lessons that teach its pattern |
| **Review queue** | brings solved problems back before you forget them |
| **Mistake journal, timed contests** | write down why it failed, then practise against the clock |
| **165 snippets** | 55 ready patterns in each language, such as `dsa-dijkstra` and `dsa-union-find` |

<table>
<tr>
<td width="50%"><img src=".github/media/ext-problem.png" alt="A problem page with its test results."></td>
<td width="50%"><img src=".github/media/ext-stress.png" alt="A stress test that found a failing input."></td>
</tr>
</table>

<!-- install -->
**Install:** download [`dsa-lodestar-1.4.0.vsix`](download/dsa-lodestar-1.4.0.vsix). In VS Code press `Ctrl+Shift+P`, choose **Extensions: Install from VSIX...** and pick the file.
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
