// Lesson names, and which lessons a LeetCode problem practises. Loaded by the visualizer page (window.DSA_LINKS) and by extension.js (require).
// The lessons come from the checked question lists in visualizer-problems.js. A problem that is not in them gets none: a guess would mislead.
(function (root) {
  'use strict';

  // Lesson names, so that extension.js does not have to load the whole visualizer.
  const names = {
    bubble: 'Bubble sort', insertion: 'Insertion sort', selection: 'Selection sort', merge: 'Merge sort', quick: 'Quick sort', heapsort: 'Heap sort', 'binary-search': 'Binary search (lower bound)',
    'two-pointers': 'Two pointers (pair sum)', 'sliding-window': 'Sliding window (longest without repeats)', 'prefix-sums': 'Prefix sums', 'monotonic-stack': 'Monotonic stack (next greater)',
    'reverse-list': 'Reverse a linked list', 'floyd-cycle': 'Floyd cycle detection', 'bst-insert': 'Binary search tree insert', 'tree-inorder': 'Inorder traversal', 'tree-preorder': 'Preorder traversal',
    'tree-levelorder': 'Level-order traversal', heap: 'Heap push and pop (min-heap)', trie: 'Trie insert', bfs: 'BFS on a grid', dfs: 'DFS on a grid', dijkstra: 'Dijkstra on a grid', 'topo-sort': 'Topological sort (Kahn)',
    'union-find': 'Union-find', knapsack: '0/1 knapsack', lcs: 'Longest common subsequence', 'n-queens': 'N-queens (first solution)', 'tree-postorder': 'Postorder traversal', stack: 'Stack (LIFO)', queue: 'Queue (FIFO)',
    'min-stack': 'Minimum stack', 'min-queue': 'Deque · sliding minimum', frequency: 'Hash map · frequencies', mex: 'MEX · missing nonnegative', fenwick: 'Fenwick tree', 'segment-tree': 'Segment tree · sums',
    'sparse-table': 'Sparse table · RMQ', 'sqrt-decomposition': 'Square root decomposition', kadane: 'Kadane · maximum subarray', lis: 'Longest increasing subsequence', gcd: 'Euclidean GCD',
    'extended-gcd': 'Extended Euclidean algorithm', 'binary-power': 'Binary exponentiation', fibonacci: 'Fibonacci · rolling DP', josephus: 'Josephus problem', binomial: 'Binomial coefficient',
    'factorial-power': 'Prime exponent in n!', newton: 'Newton square root', popcount: 'Count set bits', submasks: 'Enumerate submasks', 'bellman-ford': 'Bellman–Ford', 'floyd-warshall': 'Floyd–Warshall',
    kruskal: 'Kruskal · minimum spanning forest', bipartite: 'Bipartite check', components: 'Connected components', kmp: 'KMP · prefix function and matching', 'z-function': 'Z-function', 'rabin-karp': 'Rabin–Karp · rolling hash',
    'edit-distance': 'Edit distance', 'coin-change': 'Coin change · minimum coins', sieve: 'Sieve of Eratosthenes', 'linear-sieve': 'Linear sieve', 'gray-code': 'Gray code', nim: 'Nim · optimal play', catalan: 'Catalan numbers',
    brackets: 'Balanced brackets', 'counting-sort': 'Counting sort', 'linear-search': 'Linear search', 'interval-scheduling': 'Interval scheduling', 'segment-union': 'Length of segment union',
    'polygon-area': 'Polygon area · shoelace', 'convex-hull': 'Convex hull · monotone chain', determinant: 'Determinant · elimination', 'matrix-rank': 'Matrix rank · elimination', prim: 'Prim · minimum spanning tree',
    'zero-one-bfs': '0–1 BFS', bridges: 'Bridges · low links', articulation: 'Articulation points', scc: 'Strong components · Kosaraju', 'max-flow': 'Maximum flow · Edmonds–Karp', 'suffix-array': 'Suffix array · doubling',
    manacher: 'Manacher · odd palindromes', quickselect: 'Quickselect · k-th smallest', 'trial-prime': 'Primality · trial division', factorization: 'Prime factorization', totient: 'Euler totient',
    divisors: 'Divisor count and sum', 'balanced-ternary': 'Balanced ternary', 'continued-fraction': 'Continued fractions', simpson: 'Simpson integration', 'ternary-search': 'Ternary search',
    'grid-paths': 'Grid paths with obstacles', 'subset-sum': 'Subset sum · 0/1 DP', 'bitmask-dp': 'Bitmask DP · assignment', 'range-dp': 'Range DP · merge costs', 'difference-array': 'Difference array · range additions',
    compression: 'Coordinate compression', lca: 'Lowest common ancestor', 'directed-cycle': 'Directed cycle detection', kuhn: 'Kuhn · bipartite matching', 'aho-corasick': 'Aho–Corasick · multiple patterns',
    'binary-lifting': 'LCA · binary lifting', 'euler-path': 'Eulerian path · Hierholzer', treap: 'Treap · insert and rotate', combinations: 'Generate k-combinations', 'inclusion-exclusion': 'Inclusion–exclusion',
    'suffix-automaton': 'Suffix automaton', 'suffix-tree': 'Suffix tree · compressed trie', lyndon: 'Lyndon factorization · Duval', repetitions: 'Tandem repeats · adjacent blocks', 'even-manacher': 'Manacher · even palindromes',
    inverse: 'Modular inverse', congruence: 'Linear congruence', diophantine: 'Linear Diophantine equation', crt: 'Chinese remainder theorem', 'factorial-mod': 'Factorial modulo a prime · stripped',
    'big-add': 'Arbitrary precision · addition', fft: 'Fast Fourier transform · radix two', polynomial: 'Polynomials · convolution', prufer: 'Prüfer encoding', kirchhoff: 'Kirchhoff · spanning tree count',
    'second-mst': 'Second spanning tree · edge exchange', 'game-graph': 'Win, loss or draw on a graph', grundy: 'Sprague–Grundy · subtraction game', 'stars-bars': 'Stars and bars', burnside: 'Burnside · necklace rotations',
    'labeled-graphs': 'Connected labeled graphs', bishops: 'Nonattacking bishops', 'bracket-generation': 'Generate balanced parentheses', 'puzzle-parity': '15 puzzle · solvability', 'stern-brocot': 'Stern–Brocot search',
    farey: 'Farey sequence', orientation: 'Triangle orientation and area', projection: 'Dot product · nearest point on a segment', 'vectors-3d': '3D vectors · dot, cross and triple products',
    'three-planes': 'Intersection of three planes', 'line-equation': 'Equation of a line', 'segment-intersection': 'Segment intersection · closed endpoints', 'line-intersection': 'Infinite line intersection',
    'segment-sweep': 'Sweep line · intersecting pair', 'circle-line': 'Circle–line intersection', 'circle-circle': 'Circle–circle intersection', 'circle-tangents': 'Common tangents to two circles',
    'minimum-circle': 'Minimum enclosing circle', pick: 'Pick’s theorem · lattice points', 'convex-location': 'Point in convex polygon', 'closest-pair': 'Closest pair · active strip', manhattan: 'Manhattan diameter',
    minkowski: 'Minkowski sum · convex polygons', 'half-planes': 'Half-plane intersection · clipping', voronoi: 'Voronoi diagram · clipped cells', delaunay: 'Delaunay triangulation · empty circles',
    'segment-overlap': 'Segment intersection · construct the overlap', 'lattice-scan': 'Non-lattice polygon · integer point scan', 'vertical-decomposition': 'Vertical decomposition · polygon area',
    'convex-hull-trick': 'Convex hull trick · lower envelope', 'li-chao': 'Li Chao tree · line minimum', 'planar-faces': 'Planar faces · directed edge walks', 'planar-location': 'Planar point location · slabs',
    gaussian: 'Gaussian elimination · linear systems', crout: 'Crout LU · determinant', annealing: 'Simulated annealing', expression: 'Expression parsing · two stacks', 'divide-conquer-dp': 'Divide-and-conquer DP',
    'knuth-dp': 'Knuth optimization', 'profile-tiling': 'Broken profile · domino tiling', 'digit-dp': 'Digit DP · digit sums', 'zero-rectangle': 'Largest zero rectangle', 'lazy-segment-tree': 'Lazy segment tree · range add',
    'persistent-tree': 'Persistent segment tree', 'fenwick-updates': 'Fenwick tree · point updates', 'sqrt-tree': 'Sqrt tree · static range sums', 'offline-deletion': 'Offline deletion · rollback DSU',
    'hash-probing': 'Hash collisions · linear probing', 'doubly-linked-list': 'Doubly linked list · erase', avl: 'AVL tree · rotations', 'randomized-heap': 'Randomized meldable heap',
    'mos-algorithm': 'Mo’s algorithm · distinct counts', 'fenwick-2d': '2D Fenwick tree · rectangle sums', 'smith-rule': 'Smith’s rule · weighted waiting', 'johnson-rule': 'Johnson’s rule · two machines',
    'deadline-admission': 'Deadline admission · Moore–Hodgson', 'sparse-dijkstra': 'Dijkstra · sparse graph', 'negative-cycle': 'Recover a negative cycle', 'fixed-walk-count': 'Count walks of k edges',
    'fixed-walk-cost': 'Minimum cost with k edges', dinic: 'Dinic · blocking flows', 'edge-connectivity': 'Edge connectivity · global cuts', 'push-relabel': 'Push–relabel · highest label', preflow: 'Push–relabel · first active',
    'flow-demands': 'Circulation with lower bounds', 'min-cost-flow': 'Minimum-cost flow', hungarian: 'Hungarian assignment', 'stoer-wagner': 'Stoer–Wagner · global minimum cut', 'heavy-light': 'Heavy-light decomposition',
    'centroid-decomposition': 'Centroid decomposition', 'tree-painting': 'Tree painting · reroot scores', 'tarjan-lca': 'Tarjan offline LCA', 'online-bridges': 'Online bridges · DSU and forest',
    'strong-orientation': 'Strong orientation · Robbins’ theorem', pape: 'D’Esopo–Pape · deque relaxation', 'two-sat': '2-SAT · implication graph', condensation: 'SCC condensation DAG', 'fcb-lca': 'Farach-Colton–Bender LCA',
    'cartesian-rmq': 'Range minimum via Cartesian tree', 'vertex-connectivity': 'Vertex connectivity · split vertices', mpm: 'MPM · potential-based blocking flow', 'ford-fulkerson': 'Ford–Fulkerson · DFS',
    'painted-path': 'Painted edges · path queries', 'graph-bfs': 'BFS · adjacency list', 'graph-dfs': 'DFS · adjacency list', 'euler-tour': 'Euler tour · subtree sums',
    'small-to-large': 'Small-to-large merging · distinct colours', 'dynamic-segment-tree': 'Dynamic segment tree · sparse coordinates', 'merge-sort-tree': 'Merge sort tree · count at most x',
    'wavelet-tree': 'Wavelet tree · k-th smallest in a range', 'splay-tree': 'Splay tree · insert and find', 'red-black-tree': 'Red–black tree · insertion', 'b-tree': 'B-tree · insertion with splits',
    'skip-list': 'Skip list · seeded towers', 'lru-cache': 'LRU cache', 'lfu-cache': 'LFU cache · frequency buckets', 'bloom-filter': 'Bloom filter · probable membership', 'interval-tree': 'Interval tree · find an overlap',
    'segment-tree-descent': 'Segment tree descent · first prefix sum ≥ x', subsets: 'Subsets · take or skip', permutations: 'Permutations · used flags', 'combination-sum': 'Combination sum · reuse allowed',
    'word-search': 'Word search on a board', sudoku: 'Sudoku 4×4 · constraint search', 'house-robber': 'House robber · take or skip', 'stock-states': 'Stock trading · hold, sold, rest', 'word-break': 'Word break · prefix DP',
    'palindrome-subsequence': 'Longest palindromic subsequence', 'matrix-chain': 'Matrix chain · best parentheses', 'sum-over-subsets': 'Sum over subsets (SOS DP)', 'meet-middle': 'Meet in the middle · subset sum',
    'egg-drop': 'Egg drop · floors per move', islands: 'Islands · flood fill', 'multi-source-bfs': 'Multi-source BFS · nearest source', 'bidirectional-bfs': 'Bidirectional BFS', 'a-star': 'A* search on a grid',
    huffman: 'Huffman coding', 'jump-game': 'Jump game · fewest jumps', 'gas-station': 'Gas station · circular tour', 'answer-search': 'Binary search on the answer', 'tree-dp': 'Tree DP · maximum independent set',
    'dag-longest-path': 'Longest path in a DAG', 'shell-sort': 'Shell sort', 'radix-sort': 'Radix sort (LSD)', 'bucket-sort': 'Bucket sort', 'dutch-flag': 'Dutch national flag', 'cyclic-sort': 'Cyclic sort',
    'majority-vote': 'Majority vote · Boyer–Moore', 'next-permutation': 'Next permutation', 'trapping-rain': 'Trapping rain water', 'container-water': 'Container with most water',
    'histogram-rectangle': 'Largest rectangle in histogram', 'spiral-matrix': 'Spiral matrix', 'rotate-array': 'Rotate array by reversal', 'fisher-yates': 'Fisher–Yates shuffle', 'reservoir-sampling': 'Reservoir sampling',
    'merge-intervals': 'Merge intervals', 'meeting-rooms': 'Meeting rooms · sweep line', 'merge-k-lists': 'Merge k sorted lists', 'running-median': 'Running median · two heaps', 'top-k': 'Top k largest · min-heap',
    'morris-inorder': 'Morris traversal', 'tree-diameter': 'Diameter of a tree', 'tree-serialize': 'Serialize and rebuild a tree', 'trie-xor': 'Binary trie · maximum XOR pair', garner: 'Garner · mixed radix digits',
    'primitive-root': 'Primitive root of a prime', 'discrete-log': 'Discrete logarithm · baby steps, giant steps', 'discrete-root': 'Discrete root · x^k ≡ a', montgomery: 'Montgomery multiplication',
    'factoring-exponentiation': 'Factoring exponentiation · powers modulo 2^d', 'fermat-test': 'Fermat primality test', 'miller-rabin': 'Miller–Rabin primality test', 'pollard-rho': 'Pollard rho · find a factor',
    'big-multiply': 'Big integer multiplication', ntt: 'Number theoretic transform', 'totient-sieve': 'Euler totient sieve', 'segmented-sieve': 'Segmented sieve', 'matrix-recurrence': 'Matrix exponentiation · linear recurrence',
    lucas: 'Lucas theorem · binomials modulo a prime', mobius: 'Möbius function sieve', 'xor-basis': 'XOR basis · maximum XOR', 'single-number': 'Single number · XOR', 'two-singles': 'Two single numbers · lowest set bit',
    'minimal-rotation': 'Minimal rotation · two candidates', horspool: 'Boyer–Moore–Horspool search', 'palindromic-tree': 'Palindromic tree (eertree)', 'common-substring': 'Longest common substring',
    'distinct-subsequences': 'Distinct subsequences', 'regex-matching': 'Regular expression matching', 'burst-balloons': 'Burst balloons · last choice', 'lis-reconstruct': 'LIS with reconstruction',
    rerooting: 'Rerooting · sum of distances', 'slope-trick': 'Slope trick · make non-decreasing', 'aliens-trick': 'Lagrangian (aliens) optimisation', 'prefix-2d': '2D prefix sums', 'difference-2d': '2D difference array',
    'rectangle-union': 'Rectangle area union · sweep', cdq: 'CDQ divide and conquer', 'parallel-binary-search': 'Parallel binary search', boruvka: 'Borůvka · minimum spanning tree', 'tarjan-scc': 'Strong components · Tarjan',
    biconnected: 'Biconnected components · edge stack', 'tree-isomorphism': 'Tree isomorphism · centres', 'johnson-apsp': 'All pairs · Johnson', 'stable-matching': 'Stable matching · Gale–Shapley',
    'hopcroft-karp': 'Bipartite matching · Hopcroft–Karp', 'konig-cover': 'Minimum vertex cover · Kőnig', 'path-cover': 'Minimum path cover of a DAG', 'graph-coloring': 'Graph colouring · backtracking',
    'hamiltonian-path': 'Hamiltonian path · bitmask', 'de-bruijn': 'De Bruijn sequence · Euler circuit', 'rotating-calipers': 'Farthest pair · rotating calipers', 'point-in-polygon': 'Point in polygon · winding number',
    'alpha-beta': 'Minimax · alpha-beta pruning', 'set-hashing': 'Set hashing · random XOR', 'virtual-tree': 'Virtual tree · compress to key vertices', 'kruskal-reconstruction': 'Kruskal reconstruction tree · bottleneck path',
    'link-cut-tree': 'Link-cut tree · dynamic forest', 'steiner-tree': 'Steiner tree · subset DP', 'functional-graph': 'Functional graph · cycles and k-th successor', 'block-cut-tree': 'Block-cut tree',
    'critical-path': 'Critical path · slack', 'project-selection': 'Project selection · minimum cut', 'graph-girth': 'Girth · shortest cycle', 'segment-tree-beats': 'Segment tree beats · range minimum with x',
    'sqrt-queries': 'Sqrt over queries · nearest marked vertex', 'sliding-median': 'Sliding window median · two multisets', 'sliding-mode': 'Sliding window mode · counts with removal',
  };

  /** Lessons a problem practises: those where it is the main idea first, and special lessons before broad ones. */
  function forProblem(slug, data) {
    const found = [];
    for (const [id, own] of Object.entries((data || {}).lessons || {})) {
      const q = own.q.find((x) => x[0] === slug);
      if (q) found.push({ id, name: names[id], core: q[1], size: own.q.length });
    }
    return found.sort((a, b) => b.core - a.core || a.size - b.size).map(({ id, name }) => ({ id, name }));
  }

  const api = { names, forProblem };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DSA_LINKS = api;
})(typeof globalThis === 'object' ? globalThis : this);
