// Content of the roadmap, the pattern tree and the guide, and the views that draw roadmap and guide.
// Loaded after visualizer.js and visualizer-links.js. visualizer-pages.js shows the views. Text reaches the page through textContent only.
(function () {
  'use strict';

  const core = createCore();
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document !== 'undefined' && document.getElementById('shell') && document.getElementById('picker')) window.dsaGuide = startGuide(core);

  /* ====================================================================== */
  /* Part 1: content and logic                                              */
  /* ====================================================================== */
  function createCore() {
    /* ---------- roadmap ---------- */
    // parts: a title and lesson ids in reading order. A star marks the essential path.
    const STAGES = [
      { id: 'arrays', label: 'Arrays', title: 'Arrays and sorting', needs: [],
        what: 'An array keeps values side by side, so you can jump to any position at once. Sorting puts those values in order, which makes many later questions easy to answer.',
        why: 'Every later bound is a count of array reads and writes, so the counting starts here. Merge sort and quicksort also bring the two moves that return in every stage: solve halves and combine them, or fix one element and split around it.',
        gate: 'Why does merge sort cost Θ(n log n) on every input while quicksort does not, and which of the two keeps equal keys in order?',
        parts: [['Scan and swap', '*linear-search *insertion bubble selection shell-sort'], ['Divide', '*merge *quick'], ['Sort without comparing', '*counting-sort radix-sort bucket-sort cyclic-sort'], ['Rearrange in place', '*dutch-flag *rotate-array *next-permutation spiral-matrix fisher-yates']] },
      { id: 'hashing', label: 'Hashing', title: 'Hashing, prefix sums and bits', needs: ['arrays'],
        what: 'A hash table finds a stored value directly, without searching for it. A prefix sum stores the total up to each position, so the sum of any range is one subtraction. Bits let one number hold many yes-or-no answers.',
        why: 'All of these trade memory for a second pass. A table answers "seen before?" without a scan, a prefix array turns a range sum into one subtraction, and XOR cancels pairs without storing them. Later stages use them as ready parts.',
        gate: 'Count the subarrays with sum k when negative numbers are allowed. Why does a sliding window fail there, and what does the hash map hold instead?',
        parts: [['Tables', '*frequency *hash-probing mex *majority-vote'], ['Prefix and difference', '*prefix-sums *difference-array *prefix-2d difference-2d compression'], ['Bits', '*popcount *single-number two-singles'], ['Streams', 'reservoir-sampling']] },
      { id: 'pointers', label: 'Pointers', title: 'Two pointers and binary search', needs: ['arrays', 'hashing'],
        what: 'Two pointers are two positions that move through the data and never go back. Binary search looks at the middle of a sorted range and throws away the half that cannot hold the answer.',
        why: 'Both rest on one property, monotonicity: when a comparison rules out a whole block of candidates, the block never has to be read. Learn to name the property first. The loop follows from it.',
        gate: 'State the invariant of your binary search in one sentence. Does it still hold for an empty array, and when every element is smaller than the target?',
        parts: [['Two ends', '*two-pointers *container-water *trapping-rain'], ['Window', '*sliding-window'], ['Halving', '*binary-search *answer-search *quickselect ternary-search']] },
      { id: 'stacks', label: 'Stacks', title: 'Linked lists, stacks and queues', needs: ['arrays', 'hashing'],
        what: 'A linked list is a chain in which each item points to the next one. A stack gives back the newest item first, like a pile of plates. A queue gives back the oldest first, like a line at a counter.',
        why: 'A linked list gives up indexing to get O(1) splicing. Stacks and queues give up everything except one end, and that restriction is what makes them provable: a stack holds the work that is still open, in order. The next stage hides the same stack inside recursion.',
        gate: 'A monotonic stack has a while loop inside a for loop. Why is the total O(n), and which index does each pop settle?',
        parts: [['Links', '*reverse-list *floyd-cycle *doubly-linked-list'], ['Stacks', '*stack *brackets *min-stack *monotonic-stack *histogram-rectangle zero-rectangle expression'], ['Queues', '*queue *min-queue'], ['Built from both', '*lru-cache lfu-cache']] },
      { id: 'trees', label: 'Trees', title: 'Recursion, trees and heaps', needs: ['stacks'],
        what: 'Recursion solves a problem by solving smaller copies of it. A tree has that shape: every node is the top of a smaller tree. A heap is a tree that always keeps its smallest or largest value on top.',
        why: 'A tree is the shape of a recursive call. Once a function can assume that its two subtrees are solved, tree DP, divide and conquer and segment trees are the same habit with other data. A heap is a tree that keeps only the order it needs.',
        gate: 'Which traversal can compute subtree heights, and why can preorder not do it without a second visit?',
        parts: [['Traversals', '*tree-preorder *tree-inorder *tree-postorder *tree-levelorder morris-inorder'], ['Answers from subtrees', '*tree-diameter *lca *tree-serialize'], ['Search trees and tries', '*bst-insert *trie trie-xor'], ['Heaps', '*heap *heapsort *top-k *merge-k-lists *running-median sliding-median sliding-mode huffman']] },
      { id: 'choice', label: 'Choice', title: 'Backtracking and greedy', needs: ['trees'],
        what: 'Backtracking tries a choice, goes on, and takes the choice back when it leads nowhere. Greedy takes the choice that looks best now and never takes it back.',
        why: 'These are the two extremes of making choices. Backtracking walks the whole decision tree and undoes each step. Greedy walks one path and needs a proof, usually an exchange argument, that no other path does better. Dynamic programming sits between them, so both ends come first.',
        gate: 'Sort intervals by start instead of by end. Give the smallest input where the greedy choice loses.',
        parts: [['Enumerate', '*subsets *permutations combinations *combination-sum *bracket-generation gray-code submasks'], ['Prune', '*word-search *n-queens sudoku graph-coloring meet-middle'], ['Greedy with a proof', '*interval-scheduling *merge-intervals *meeting-rooms *jump-game *gas-station deadline-admission smith-rule johnson-rule']] },
      { id: 'graphs', label: 'Graphs', title: 'Graph traversal', needs: ['stacks', 'trees'],
        what: 'A graph is a set of points, called nodes, joined by lines, called edges. Traversal means visiting every node you can reach exactly once: level by level (BFS), or one path to its end first (DFS).',
        why: 'A graph is a tree that may return to where it was, so the only new idea is the visited mark. The order of the frontier then decides what you learn: a queue gives distances in edges, a stack gives finishing times, in-degrees give a valid order.',
        gate: 'Why must BFS mark a node when it enters the queue and not when it leaves? Which bound breaks otherwise?',
        parts: [['Two frontiers', '*graph-bfs *graph-dfs *bfs *dfs *islands *components *multi-source-bfs bidirectional-bfs'], ['Structure', '*bipartite *directed-cycle *topo-sort *dag-longest-path critical-path functional-graph graph-girth euler-path de-bruijn'], ['Merging sets', '*union-find']] },
      { id: 'paths', label: 'Paths', title: 'Shortest paths and spanning trees', needs: ['graphs', 'trees'],
        what: 'When each edge has a cost, a shortest path is the cheapest way from one node to another. A spanning tree joins all nodes without a circle; the minimum one does it at the lowest total cost.',
        why: 'Weights break BFS, because fewer edges no longer means cheaper. Each algorithm here repairs that under one assumption, and the assumption picks the algorithm: weights of 0 and 1, no negative edge, a bound on edges, or all pairs at once.',
        gate: 'Build three nodes and one negative edge for which Dijkstra with a visited set returns a wrong distance.',
        parts: [['One source', '*sparse-dijkstra *dijkstra *zero-one-bfs *bellman-ford negative-cycle pape a-star'], ['All pairs', '*floyd-warshall johnson-apsp'], ['Spanning trees', '*kruskal *prim boruvka second-mst kruskal-reconstruction']] },
      { id: 'dp', label: 'DP', title: 'Dynamic programming', needs: ['choice', 'graphs'],
        what: 'Dynamic programming splits a problem into smaller ones that keep coming back, solves each of them once, and stores the answer for later use.',
        why: 'Dynamic programming is a longest or shortest path through a DAG of states. The work is to choose a state that forgets everything the future does not need. Then the cost is the number of states times the choices in each.',
        gate: 'In 0/1 knapsack with one array, why does the capacity loop run downwards? What problem does the upward loop solve?',
        parts: [['One dimension', '*fibonacci *house-robber *kadane *stock-states *word-break'], ['Knapsack family', '*coin-change *subset-sum *knapsack'], ['Two sequences and grids', '*grid-paths *lcs *edit-distance distinct-subsequences common-substring regex-matching'], ['Subsequences', '*lis lis-reconstruct *palindrome-subsequence'], ['Intervals', '*range-dp matrix-chain burst-balloons egg-drop'], ['Trees', '*tree-dp rerooting tree-painting'], ['Masks, digits, profiles', '*bitmask-dp hamiltonian-path digit-dp profile-tiling']] },
      { id: 'ranges', label: 'Ranges', title: 'Range queries and faster DP', needs: ['trees', 'dp', 'hashing'],
        what: 'A range query asks about one part of an array, such as the sum or minimum from position l to r. These structures answer it quickly even when the values change. Some of them also speed up dynamic programming.',
        why: 'Prefix sums die at the first update. These structures store answers for blocks, so an update touches O(log n) blocks and a query joins O(log n) of them. The only demand is that two block answers can be combined. The same structures then remove a factor of n from many DP transitions.',
        gate: 'Which property must an operation have for a sparse table to answer in O(1), and why does sum not have it?',
        parts: [['Core structures', '*fenwick *segment-tree *lazy-segment-tree *sparse-table fenwick-updates segment-tree-descent fenwick-2d dynamic-segment-tree segment-tree-beats'], ['Order inside a range', 'merge-sort-tree persistent-tree wavelet-tree cartesian-rmq interval-tree'], ['Blocks and offline order', 'sqrt-decomposition sqrt-tree mos-algorithm cdq parallel-binary-search'], ['Sweeps', 'segment-union rectangle-union'], ['Faster transitions', 'sum-over-subsets divide-conquer-dp knuth-dp convex-hull-trick li-chao slope-trick aliens-trick']] },
      { id: 'strings', label: 'Strings', title: 'Strings', needs: ['arrays', 'hashing', 'dp'],
        what: 'A string is a row of characters. The central question is where a pattern occurs in a text, and how to find it without comparing the same characters again and again.',
        why: 'Naive matching forgets what it has just compared. Each algorithm here keeps a different summary of the text already read: a hash, a border length, a palindrome radius, or an automaton of all suffixes.',
        gate: 'After a mismatch KMP never moves the text pointer back. What exactly does the prefix function promise about the characters it skips?',
        parts: [['One pattern', '*rabin-karp *kmp *z-function horspool'], ['Many patterns, sets', 'aho-corasick set-hashing bloom-filter'], ['Palindromes', '*manacher even-manacher palindromic-tree'], ['All suffixes', 'suffix-array suffix-automaton suffix-tree'], ['Rotations and repeats', 'minimal-rotation lyndon repetitions']] },
      { id: 'numbers', label: 'Numbers', title: 'Number theory, counting and games', needs: ['arrays', 'dp'],
        what: 'Number theory studies whole numbers: divisors, primes and remainders. Counting finds how many ways there are without listing them. Game theory decides who wins when both players play perfectly.',
        why: 'When n reaches 10^18 no loop over n survives, and the answer has to come from structure: divisibility, a closed form, a repeated squaring. Counting problems then ask for the result modulo a prime, which is why inverses belong here.',
        gate: 'Why does a^(p−2) invert a modulo a prime p, and what does it return when p divides a?',
        parts: [['Divisors and primes', '*gcd *extended-gcd *sieve *trial-prime *factorization divisors totient linear-sieve totient-sieve segmented-sieve mobius'], ['Modular arithmetic', '*binary-power *inverse congruence diophantine crt garner factorial-mod fermat-test miller-rabin pollard-rho primitive-root discrete-log discrete-root montgomery factoring-exponentiation'], ['Counting', '*binomial *catalan *stars-bars *inclusion-exclusion factorial-power lucas burnside bishops labeled-graphs'], ['Linear recurrences', '*matrix-recurrence'], ['Games', '*nim grundy game-graph alpha-beta josephus puzzle-parity']] },
      { id: 'networks', label: 'Networks', title: 'Connectivity, flows and tree machinery', needs: ['paths', 'ranges'],
        what: 'Connectivity asks what falls apart when one node or edge is removed. A flow sends as much as possible from a source to a target through edges of limited capacity. Tree machinery answers questions about paths in a tree.',
        why: 'Contest and advanced interview material. Low links find what a single failure would cut. Flow turns matching, covering and cutting into one problem. Path decompositions let the range structures of stage 10 work on trees.',
        gate: 'Why must a flow residual graph contain reverse edges? Give a network where a greedy first path blocks the optimum without them.',
        parts: [['Weak points and components', '*bridges *articulation biconnected block-cut-tree *tarjan-scc scc condensation *two-sat strong-orientation online-bridges offline-deletion'], ['Flow', '*max-flow ford-fulkerson dinic push-relabel preflow mpm flow-demands min-cost-flow project-selection edge-connectivity vertex-connectivity stoer-wagner'], ['Matching', '*kuhn hopcroft-karp konig-cover path-cover hungarian stable-matching'], ['Paths in trees', '*binary-lifting *euler-tour tarjan-lca fcb-lca heavy-light centroid-decomposition small-to-large painted-path virtual-tree sqrt-queries link-cut-tree'], ['Tree shape', 'prufer tree-isomorphism kirchhoff fixed-walk-count fixed-walk-cost steiner-tree'], ['Balanced trees', 'treap avl red-black-tree splay-tree b-tree skip-list randomized-heap']] },
      { id: 'geometry', label: 'Geometry', title: 'Geometry, transforms and numerics', needs: ['numbers', 'pointers'],
        what: 'Geometry here means computing with points, lines and circles. Transforms, such as the FFT, multiply long polynomials quickly. Numerics solves systems of linear equations.',
        why: 'It comes last because its difficulty is precision, not ideas. One integer cross product answers left, right or on the line without a rounding error, and most of the stage is built on it. Transforms and elimination complete the toolbox.',
        gate: 'Coordinates lie between −10^9 and 10^9. Does the cross product of two difference vectors still fit in 64 bits, and at which coordinate bound does it stop fitting?',
        parts: [['Cross and dot product', '*orientation projection line-equation line-intersection *segment-intersection segment-overlap *polygon-area pick lattice-scan point-in-polygon'], ['Hulls and closest points', '*convex-hull convex-location rotating-calipers minkowski *closest-pair manhattan minimum-circle'], ['Circles', 'circle-line circle-circle circle-tangents'], ['Sweeps and subdivisions', 'segment-sweep vertical-decomposition half-planes voronoi delaunay planar-faces planar-location'], ['Three dimensions', 'vectors-3d three-planes'], ['Linear algebra', '*gaussian determinant matrix-rank crout *xor-basis'], ['Polynomials and big numbers', 'big-add big-multiply polynomial fft ntt'], ['Numerics and fractions', 'newton simpson annealing stern-brocot farey continued-fraction balanced-ternary']] },
    ];
    const MORE = { id: 'more', label: 'More', title: 'More lessons', needs: [], what: '', why: 'Lessons that joined the page after this roadmap was written. Use the search box or the side list to see where they belong.', gate: '' };

    /** Every id of `ids` exactly once. A lesson that no stage names goes to "More", so nothing can get lost. */
    function roadmap(ids) {
      const left = new Set(ids);
      const take = (id) => left.delete(id);
      const out = STAGES.map((s) => ({ ...s, parts: s.parts.map(([title, text]) => ({ title, lessons: text.split(' ').map((t) => ({ id: t.replace('*', ''), core: t[0] === '*' })).filter((l) => take(l.id)) })).filter((p) => p.lessons.length) }));
      if (left.size) out.push({ ...MORE, parts: [{ title: 'Unsorted', lessons: [...left].map((id) => ({ id, core: false })) }] });
      return out;
    }
    const lessonsOf = (stage, essential) => stage.parts.flatMap((p) => p.lessons).filter((l) => !essential || l.core);
    function progress(stages, known, essential) {
      const all = stages.flatMap((s) => lessonsOf(s, essential));
      return { done: all.filter((l) => known.has(l.id)).length, total: all.length };
    }
    /** The first lesson that is not understood yet, or null. */
    function next(stages, known, essential) {
      for (const s of stages) for (const l of lessonsOf(s, essential)) if (!known.has(l.id)) return { stage: s.id, id: l.id };
      return null;
    }

    /* ---------- pattern finder ---------- */
    // A question has options; an option leads to a node. An answer has lessons with the reason, and `check`: how the guess fails.
    const FINDER = {
      start: { ask: 'What does the problem hand you?', options: [
        ['An array or a list of numbers', 'array'], ['A string, or several', 'string'], ['A linked list', 'list'], ['A matrix of numbers', 'matrix'], ['A tree', 'tree'],
        ['A graph, a maze, or things that depend on each other', 'graph'], ['Intervals, meetings, events in time', 'interval'], ['A small set, n ≤ 20 or so, and every arrangement matters', 'small'],
        ['One number, a huge number, or "count the ways"', 'count'], ['Points or shapes in the plane', 'plane'], ['A class to design, or a stream', 'design']] },
      array: { ask: 'What is asked about the array?', options: [
        ['A contiguous subarray', 'sub'], ['A pair or triple of values', 'pair'], ['A position or value, and the input is sorted', 'sorted'], ['The k-th, or the k best', 'kth'], ['The nearest larger or smaller element', 'nearest'],
        ['The smallest or largest value that still works', 'answer'], ['Many range queries', 'range'], ['A subsequence, or a best total under a limit', 'subseq'], ['The missing, repeated or single value', 'missing'],
        ['How far can I get, or the fewest jumps', 'reach'], ['Sort it, or rearrange it in place', 'arrange']] },
      reach: { lessons: [['jump-game', 'Only the farthest index reached so far matters. When the current jump ends, take one more: each index is read once, O(n).'], ['gas-station', 'On a circle: if the tank runs dry at i, no start between the old start and i can work either, so jump to i + 1.']],
        check: 'Greedy works because reaching farther never hurts. If each jump has its own price, that is no longer true and you need DP or a shortest path.' },
      arrange: { ask: 'What do you know about the values?', options: [['Few different values, or a small range', 'arrsmall'], ['Nothing special, I need the full order', 'arrany'], ['I only move positions: rotate, or the next arrangement', 'arrmove']] },
      arrsmall: { lessons: [['counting-sort', 'Count how often each value occurs and write the values back: O(n + k) for k possible values.'], ['dutch-flag', 'Three kinds of values: three regions grow in one pass, with no extra memory.'], ['radix-sort', 'Larger numbers digit by digit, each pass stable.']],
        check: 'Counting sort needs memory for the whole range of values. For values up to 10^9 it is hopeless, however few of them there are.' },
      arrany: { lessons: [['merge', 'O(n log n) on every input, and equal elements keep their order. It also sorts linked lists.'], ['quick', 'In place and fast in practice. Needs a random pivot.'], ['heapsort', 'O(n log n) on every input and in place.']],
        check: 'In a contest call `std::sort`. Write your own only if the task forbids it or the sorting itself carries the answer, for example counting inversions.' },
      arrmove: { lessons: [['rotate-array', 'Three reversals rotate the array in place.'], ['next-permutation', 'Find the last position that can still grow, make it grow as little as possible, and put the rest in ascending order.']],
        check: 'Reduce the rotation by `k %= n` first, and return early when n is 0.' },
      sub: { ask: 'What makes a subarray valid?', options: [
        ['Growing it can only break the rule, shrinking can only repair it', 'window'], ['Its sum is exactly k, and values may be negative', 'sumk'], ['It has the largest sum', 'maxsum'], ['Its length is fixed, and I need the max or min of each', 'winmax']] },
      window: { lessons: [['sliding-window', 'The rule is monotone, so when the right end moves right, the left end never has to move back. Each index enters once and leaves once: O(n).'], ['frequency', 'The window usually carries a count per value, so that adding and removing one element is O(1).']],
        check: 'A sum rule is monotone only while no value is negative. With one negative value a longer window can have a smaller sum, and the left end would have to go back.' },
      sumk: { lessons: [['prefix-sums', 'sum(l..r) = P[r+1] − P[l]. Fixing r turns the question into: how many earlier prefixes equal P[r+1] − k?'], ['frequency', 'A hash map from prefix value to how often it occurred answers that in O(1), so one pass is enough.']],
        check: 'Put the empty prefix 0 in the map before the loop. Without it every subarray that starts at index 0 is lost.' },
      maxsum: { lessons: [['kadane', 'The best sum ending at i either extends the best one ending at i − 1 or starts fresh. Two candidates per index, so O(n).'], ['divide-conquer-dp', 'If the task is to cut the array into k parts instead, the best cut often moves monotonically.']],
        check: 'When all values are negative, decide whether the empty subarray is allowed. Starting with best = 0 silently says yes.' },
      winmax: { lessons: [['min-queue', 'An element that is older and no better than a newer one can never win again, so it is dropped. The deque stays sorted and its front is the answer.'], ['sparse-table', 'When the lengths differ per query and nothing changes, overlapping blocks answer in O(1).']],
        check: 'Store indices in the deque, not values. You need the index to know when the front has left the window.' },
      pair: { ask: 'Do you need the original positions?', options: [['Yes, or the array must stay as it is', 'pairhash'], ['No, only the values. Sorting is allowed or already done', 'pairsort']] },
      pairhash: { lessons: [['frequency', 'For each x look up target − x among the values seen before. One pass, O(n) expected.'], ['hash-probing', 'What the O(1) of that lookup rests on, and when it becomes O(n).']],
        check: 'Look up first, insert afterwards. The other order pairs an element with itself.' },
      pairsort: { lessons: [['two-pointers', 'In sorted order a sum that is too large rules out the right value with every remaining partner, so one comparison removes a whole row of pairs.'], ['container-water', 'The same elimination argument without sorting: the shorter wall is finished.']],
        check: 'For triples fix one value and run the pair scan on the rest, O(n²). Skip equal neighbours at both levels, or answers repeat.' },
      sorted: { lessons: [['binary-search', 'Sorted means the test a[i] ≥ x reads false, false, true, true. Search for the border, not for the value, and duplicates stop being a special case.'], ['ternary-search', 'Values rise and then fall: there is no border, but comparing two inner points still removes a third.']],
        check: 'A rotated sorted array still works, because one half is always sorted. With duplicates that test can be undecided and the worst case is O(n).' },
      kth: { ask: 'How does the data arrive?', options: [['All at once', 'kthall'], ['One by one, and I am asked again and again', 'kthstream'], ['Sorted already, in several lists', 'kthlists']] },
      kthall: { lessons: [['quickselect', 'A partition puts one element in its final place and only one side can hold the k-th, so the expected work is n + n/2 + n/4 + … < 2n for halving splits.'], ['top-k', 'A min-heap of size k keeps the k best and throws out its root. O(n log k), and the input is not reordered.']],
        check: 'Quickselect without a random pivot is O(n²) on inputs an adversary can choose, for example a sorted array with the last element as pivot.' },
      kthstream: { lessons: [['running-median', 'Two heaps hold the lower and the upper half. The median is at their roots and each insert moves at most a few elements.'], ['top-k', 'For a fixed k one heap of size k is enough.'], ['sliding-median', 'A moving window: two multisets can also erase the value that leaves.'], ['fenwick', 'If values are bounded and also leave again, count them in a Fenwick tree and descend to the k-th.']],
        check: 'A binary heap cannot delete an arbitrary element. In a moving window two plain heaps fail unless you delete lazily: mark the value and skip it when it reaches the top.' },
      kthlists: { lessons: [['merge-k-lists', 'Only the k heads can be next, so a heap of heads yields each element in O(log k).'], ['answer-search', 'Or guess a value and count how many elements are at most that value.']], check: 'Push the successor of the element you popped, not every element. Otherwise the heap grows to n.' },
      nearest: { lessons: [['monotonic-stack', 'Keep the indices that still wait for a larger element. A new element settles all smaller ones at once, and each index is pushed and popped once: O(n).'], ['histogram-rectangle', 'The nearest smaller element on both sides is the width a bar can reach.'], ['trapping-rain', 'Water above a bar needs the highest wall on both sides, the same question once more.']],
        check: 'Decide what equal values do. Strict on one side and not strict on the other counts each tie once. Strict on both counts twice, or never.' },
      answer: { lessons: [['answer-search', 'If x works, every larger x works too. Then feasibility is a sorted true/false sequence and binary search finds the border with about log₂(range) checks.'], ['binary-search', 'The search itself, with its invariant.'], ['aliens-trick', 'When the limit is "exactly k pieces" and the cost is convex in k, search the penalty per piece.']],
        check: 'Prove monotonicity before you search. Then make sure that the upper bound is feasible and that sums inside the check use long long.' },
      range: { ask: 'Does the array change between queries?', options: [['No', 'rangestatic'], ['Yes, single elements change', 'rangepoint'], ['Yes, whole ranges change', 'rangerange'], ['All updates first, then one look at the end', 'rangeend']] },
      rangestatic: { lessons: [['prefix-sums', 'Sums, counts and XOR have an inverse, so one subtraction of two prefixes gives the range. O(1) after O(n).'], ['sparse-table', 'min, max and gcd have no inverse, but overlapping blocks do no harm: two blocks of length 2^k cover the range.'], ['mos-algorithm', 'If an answer can only be extended by one element, for example "distinct values", order the queries so that the ends move O(n√q) steps in total.']],
        check: 'A sparse table must not be used for sums: the overlap would be counted twice.' },
      rangepoint: { lessons: [['fenwick', 'Sums with point updates: O(log n) for both, ten lines, one array.'], ['segment-tree', 'Any operation that combines two blocks: min, max, gcd, best subarray.'], ['compression', 'Values up to 10^9 but only n of them: replace each value by its rank first.']],
        check: 'A Fenwick tree starts at index 1. Index 0 has no lowest bit, and the update loop never ends.' },
      rangerange: { lessons: [['lazy-segment-tree', 'A pending update waits at the highest node it covers and moves down only when someone looks below.'], ['fenwick-updates', 'If only single elements are read, keep the differences in a Fenwick tree: a range add becomes two point updates, and an element is a prefix sum.'], ['dynamic-segment-tree', 'Coordinates up to 10^9 without knowing the queries in advance: create nodes when they are touched.']],
        check: 'Push the pending value down before you visit a child, in the query too. The usual bug is a query that skips it.' },
      rangeend: { lessons: [['difference-array', 'Adding v to l..r changes only two differences: +v at l and −v at r + 1. One prefix pass at the end restores the array.'], ['difference-2d', 'The same for rectangles, with four corners.']], check: 'Give the array n + 1 cells, or r + 1 writes past its end.' },
      subseq: { ask: 'What describes a partial solution?', options: [['The last element I took', 'lisleaf'], ['How much of a budget is used', 'knap'], ['Whether I hold something, or took the previous one', 'statedp'], ['The two ends of an interval', 'intervaldp']] },
      lisleaf: { lessons: [['lis', 'Among subsequences of equal length only the one with the smallest last value matters. Those values are sorted, so binary search gives O(n log n).'], ['lis-reconstruct', 'The tails array is not the subsequence. Parent links recover it.']], check: 'Strictly increasing uses `lower_bound`, non-decreasing uses `upper_bound`.' },
      knap: { lessons: [['knapsack', 'State: best value for each capacity. Each item is taken or left.'], ['subset-sum', 'Only reachability counts. A bitset divides the work by 64.'], ['coin-change', 'Items may repeat, so the capacity loop runs upwards.']],
        check: 'O(n·W) is polynomial in the value of W, not in its length. For W = 10^9 with n ≤ 40 use meet in the middle.' },
      statedp: { lessons: [['house-robber', 'Two states, taken and skipped, are all the future has to know.'], ['stock-states', 'Holding, sold and resting form a small automaton. Each day moves between the states.'], ['digit-dp', 'Counting numbers up to N digit by digit is the same idea: the state is whether the prefix still equals that of N.']],
        check: 'Update all states from the old values. Overwriting one in place lets a later line read a value from the same day.' },
      intervaldp: { lessons: [['range-dp', 'Solve short intervals first. A long one is split at each inner point: O(n³), good up to about n = 400.'], ['burst-balloons', 'Choosing the last action instead of the first makes the two sides independent.'], ['matrix-chain', 'The same split with a product as the cost.']],
        check: 'Loop over the length outside, over the left end inside. Looping over both ends directly reads intervals that are not solved yet.' },
      missing: { lessons: [['single-number', 'x ^ x = 0 and XOR ignores order, so all pairs vanish.'], ['two-singles', 'Two singles differ in at least one bit. That bit splits the array into two easy halves.'], ['cyclic-sort', 'Values 1..n are their own addresses: put each value in its place and look for the wrong one.'], ['majority-vote', 'A value that fills more than half survives when different values cancel in pairs.']],
        check: 'The vote returns a candidate even when no majority exists. Count it once more unless the problem promises one.' },

      list: { ask: 'What happens to the list?', options: [['Reverse it, or a part of it', 'listrev'], ['Find a cycle, the middle, or the n-th node from the end', 'listpace'], ['Merge sorted lists, or sort one', 'listmerge'], ['Its nodes are the digits of a number', 'bignum']] },
      listrev: { lessons: [['reverse-list', 'Three pointers: previous, current, next. Turn one arrow, then move all three on.'], ['doubly-linked-list', 'With a link in both directions a node can be taken out without searching for the one before it.']],
        check: 'Save `next` before you overwrite the arrow, or the rest of the list is lost. A dummy node in front removes the special case at the head.' },
      listpace: { lessons: [['floyd-cycle', 'Two pointers, one twice as fast. In a cycle the fast one gains one step per round, so they must meet. Without a cycle, the slow one is at the middle when the fast one reaches the end.']],
        check: 'Test `fast && fast->next` before the double step. For the n-th node from the end use the same speed with a head start of n.' },
      listmerge: { lessons: [['merge', 'Only the two heads can be the smallest, so take the smaller one again and again.'], ['merge-k-lists', 'With k lists a heap finds the smallest head in O(log k).']],
        check: 'End the result with a null pointer. After a split for merge sort, cut the first half off, or the recursion never ends.' },

      matrix: { ask: 'What do you do with the matrix?', options: [['Sums over rectangles', 'matsum'], ['Walk through it, or turn it, in a given pattern', 'matwalk'], ['Best path moving only right and down', 'matpath'], ['Largest rectangle or square of equal cells', 'matrect'], ['Regions, or the fewest steps through a maze', 'matmaze']] },
      matsum: { lessons: [['prefix-2d', 'Four corners of a table of prefix sums give any rectangle in O(1): add two, subtract two.'], ['difference-2d', 'The other way round: many rectangles get +v first, and you read the cells once at the end.']],
        check: 'Give the prefix table one extra row and column of zeros. Then the first row and column need no special case.' },
      matwalk: { lessons: [['spiral-matrix', 'Four borders move inwards. After each side is walked, that border moves by one.']], check: 'After two sides, test again that rows and columns are left. A single row would be read twice otherwise.' },
      matpath: { lessons: [['grid-paths', 'Each cell is entered only from above or from the left, so its answer needs only those two.']], check: 'If you may also move up or left, there is no order to fill the table in. Use a graph search instead.' },
      matrect: { lessons: [['zero-rectangle', 'Each row is the ground of a histogram, and a stack finds the largest rectangle in it: O(rows · columns).'], ['histogram-rectangle', 'The step used for each row.']], check: 'For squares a smaller DP is enough: 1 + the minimum of the three neighbours above and to the left.' },
      matmaze: { lessons: [['bfs', 'Fewest steps when each step costs the same.'], ['islands', 'Count the regions: one flood fill per unvisited cell.'], ['dfs', 'Mark or change one region.'], ['multi-source-bfs', 'Distance to the nearest of many cells: start from all of them at once.']],
        check: 'Mark a cell when it enters the queue, not when it leaves it. Otherwise it is queued many times.' },

      plane: { ask: 'What is asked about the points?', options: [['Which side, one line, or an area', 'plside'], ['The outline around all points', 'plhull'], ['The closest or the farthest pair', 'plpair'], ['Do segments cross? Is a point inside?', 'plcross']] },
      plside: { lessons: [['orientation', 'The sign of the cross product says left, right or on the line, with whole numbers only.'], ['polygon-area', 'Add the cross products of neighbouring corners and halve the sum.'], ['line-equation', 'Compare slopes by multiplying, never by dividing.']], check: 'Products of coordinates up to 10^9 need 64 bits, and a difference of two such products can need more.' },
      plhull: { lessons: [['convex-hull', 'Sort the points and keep only turns in one direction, once for the lower and once for the upper chain: O(n log n).'], ['rotating-calipers', 'Width or farthest pair, once the hull is known.']], check: 'Decide whether points on an edge of the hull belong to the answer. That is the difference between < and ≤.' },
      plpair: { lessons: [['closest-pair', 'Split by x. Across the border only a few neighbours in y can be closer: O(n log n).'], ['manhattan', 'With |dx| + |dy| only the largest and smallest x + y and x − y matter.'], ['rotating-calipers', 'The farthest pair lies on the convex hull.']], check: 'For n ≤ 5000 try all pairs. Compare squared distances, so no root and no rounding is needed.' },
      plcross: { lessons: [['segment-intersection', 'Two segments cross when each one separates the ends of the other.'], ['point-in-polygon', 'Count how often a ray from the point meets the border: odd means inside.']], check: 'Touching ends and segments on one line are their own case. Test them by hand.' },

      string: { ask: 'What is the task on the string?', options: [
        ['Find a pattern in a text', 'match'], ['Longest substring with some property', 'window'], ['Something with palindromes', 'pal'], ['Compare or edit two strings', 'two'], ['Many words, prefixes, a dictionary', 'dict'], ['Brackets, an expression, or undoing the last thing', 'expr'], ['Repeated or shared substrings', 'suffix'], ['Digits of a number too long for any type', 'bignum']] },
      bignum: { lessons: [['big-add', 'Add from the last digit and carry, as on paper.'], ['big-multiply', 'The digits i and j of the factors land in the places i + j and i + j + 1.']], check: 'Loop until both numbers are used up and the carry is 0. The last carry is the digit most often lost.' },
      match: { lessons: [['kmp', 'O(n + m) in the worst case with no collisions. The prefix function also answers questions about borders and periods.'], ['rabin-karp', 'A rolling hash is shorter to write and compares substrings of any position in O(1).'], ['z-function', 'For each position, how much of the start repeats here. Often the most direct tool.']],
        check: 'A fixed hash modulus and base can be attacked. Use a 61-bit modulus or two moduli, and a random base.' },
      pal: { ask: 'Substring or subsequence?', options: [['Substring, contiguous', 'palsub'], ['Subsequence, or fewest insertions', 'palseq']] },
      palsub: { lessons: [['manacher', 'Inside a known palindrome the mirror position already knows a radius, so each comparison moves the right border: O(n).'], ['even-manacher', 'Even lengths have their centre between two letters.'], ['palindromic-tree', 'Counts all distinct palindromic substrings. There are at most n of them.']], check: 'For n ≤ 5000 expanding around 2n − 1 centres is O(n²), enough, and much harder to get wrong.' },
      palseq: { lessons: [['palindrome-subsequence', 'Equal ends join the answer, otherwise drop one end. O(n²) states.'], ['lcs', 'It equals the longest common subsequence of the string and its reverse.']], check: 'Fewest insertions to make a palindrome = n − longest palindromic subsequence.' },
      two: { lessons: [['edit-distance', 'The state is a pair of prefixes. The last letters are matched, replaced, inserted or deleted.'], ['lcs', 'Only matching and skipping are allowed.'], ['regex-matching', 'With * in the pattern the choice is zero copies or one more copy.'], ['distinct-subsequences', 'Counting instead of optimising: add the cases and keep them disjoint.']], check: 'Row 0 and column 0 mean an empty prefix. Most wrong answers come from their initial values.' },
      dict: { lessons: [['trie', 'Shared prefixes are stored once and a lookup costs the word length, independent of the dictionary size.'], ['aho-corasick', 'All patterns in one pass over the text: a trie with KMP links.'], ['word-break', 'Can the text be cut into words? DP over prefixes.'], ['trie-xor', 'Numbers as strings of bits: maximum XOR goes for the opposite bit.']], check: 'Mark the end of a word in the trie. Without the mark, "app" is found because "apple" was inserted.' },
      expr: { lessons: [['brackets', 'The bracket opened last must close first, which is the definition of a stack.'], ['stack', 'Undo, nested paths, or neighbours that cancel: only the last open thing can change.'], ['expression', 'Two stacks, one for values and one for operators. Precedence decides when an operator may run.'], ['bracket-generation', 'Generate all valid strings: never more closed than open.']], check: 'At the end the stack must be empty. Checking only the matches accepts "((".' },
      suffix: { lessons: [['suffix-array', 'Every substring is a prefix of a suffix. Sorted suffixes put equal substrings next to each other.'], ['suffix-automaton', 'The smallest automaton that accepts all substrings, built online in O(n).'], ['common-substring', 'For two short strings a table of common suffix lengths is enough.'], ['rabin-karp', 'Binary search on the length with a hash set: if length L repeats, so does L − 1.']], check: 'There are n(n + 1)/2 substrings. For n = 10^5 that is 5·10^9, so never store them.' },

      graph: { ask: 'What do you need from the graph?', options: [
        ['The shortest or cheapest way', 'short'], ['Which parts are connected', 'conn'], ['An order that respects dependencies', 'order'], ['Connect everything as cheaply as possible', 'mst'], ['Pair things up, or push as much as possible through', 'flow'], ['What breaks when one edge or node fails', 'cut'], ['A path that uses every edge, or every node', 'every']] },
      short: { ask: 'What do the edges cost?', options: [['All the same', 'bfsleaf'], ['Only 0 or 1', 'zeroone'], ['Different, never negative', 'dijk'], ['Some are negative, or at most k edges are allowed', 'bell'], ['I need all pairs, and n ≤ 400', 'allpairs'], ['The graph has no cycle', 'dagleaf']] },
      bfsleaf: { lessons: [['graph-bfs', 'The queue holds at most two distances at a time, so the first visit is the shortest.'], ['bfs', 'The same on a grid. Neighbours come from four offsets.'], ['multi-source-bfs', 'Distance to the nearest of many sources: put all of them in the queue at the start.'], ['bidirectional-bfs', 'One start and one goal with a large branching factor b: 2·b^(d/2) nodes instead of b^d.']], check: 'If the state is more than a position, for example keys held or walls left to break, the visited mark must cover the whole state.' },
      zeroone: { lessons: [['zero-one-bfs', 'A 0-edge keeps the distance, so its end goes to the front of the deque. The deque stays sorted without a heap.']], check: 'Accept a node when it leaves the deque with its best distance. A node can enter more than once.' },
      dijk: { lessons: [['sparse-dijkstra', 'The closest open node is final, because every other way to it passes a node that is at least as far. A heap finds it in O(log V).'], ['dijkstra', 'The same on a weighted grid.'], ['a-star', 'With a lower bound on the rest of the way, fewer nodes are opened.']], check: 'The argument uses "no negative edge". One negative edge breaks it. For V ≤ 2000 and a dense graph the O(V²) version without a heap is faster.' },
      bell: { lessons: [['bellman-ford', 'After round i every shortest walk with at most i edges is correct. V − 1 rounds are enough without a negative cycle.'], ['negative-cycle', 'If round V still improves something, follow the parents V times and you stand on the cycle.'], ['fixed-walk-cost', 'Exactly k edges with k up to 10^18: min-plus matrix power.']], check: 'With a limit of k edges, relax from a copy of the previous round. In place, one round can use several edges.' },
      allpairs: { lessons: [['floyd-warshall', 'Allow node k as an intermediate stop, one after the other. 400³ = 6.4·10^7.'], ['johnson-apsp', 'Sparse graph with negative edges: reweight once, then run Dijkstra from each node.']], check: 'k is the outer loop. With k inside, paths over several intermediate nodes are missed.' },
      dagleaf: { lessons: [['dag-longest-path', 'In topological order every predecessor is final. O(V + E), negative weights and longest paths included.'], ['topo-sort', 'The order itself.']], check: 'Longest path is easy only without cycles. In a general graph it is NP-hard.' },
      conn: { ask: 'Does the graph change?', options: [['No', 'connstatic'], ['Edges are added', 'connadd'], ['Edges are removed too', 'conndel']] },
      connstatic: { lessons: [['components', 'One traversal per unvisited node.'], ['graph-dfs', 'The traversal itself: go deep, then step back.'], ['islands', 'The same on a grid.'], ['bipartite', 'Two colours along the way decide whether an odd cycle exists.'], ['tarjan-scc', 'Directed: a component is a set where each node reaches each other.']], check: 'Recursive DFS on 10^6 cells can overflow the call stack. Use a queue or your own stack.' },
      connadd: { lessons: [['union-find', 'Merge by size and compress paths: practically O(1) per operation.'], ['online-bridges', 'Keeps the number of bridges while edges arrive.']], check: 'A plain union-find cannot remove an edge.' },
      conndel: { lessons: [['offline-deletion', 'Read all queries first. Each edge lives for an interval of time, and a union-find with rollback walks the time tree.'], ['union-find', 'If edges are only removed, process the queries backwards: removals become additions.']], check: 'Rollback and path compression do not fit together. Use union by size alone, O(log n).' },
      order: { lessons: [['topo-sort', 'A task with no open requirement can go next. If the queue runs dry early, the rest contains a cycle.'], ['directed-cycle', 'Three colours in a DFS: an edge to a grey node closes a cycle.'], ['condensation', 'Cycles allowed? Shrink each strong component to one node and the result is a DAG.'], ['two-sat', 'Pairs of either/or conditions become implications.']], check: 'The order is rarely unique. For the smallest one take a min-heap in place of the queue.' },
      mst: { lessons: [['kruskal', 'The cheapest edge between two components is always safe. Sort once, union-find does the rest.'], ['prim', 'Grow one tree. The O(V²) version suits dense graphs and points in the plane.'], ['second-mst', 'Second best, or: which edges must be in the tree?']], check: 'A spanning tree does not hold shortest paths. The two problems have different answers on a triangle with sides 2, 2, 3.' },
      flow: { lessons: [['kuhn', 'Two groups, each in at most one pair: look for augmenting paths.'], ['max-flow', 'Capacities on edges. The maximum flow equals the minimum cut.'], ['hungarian', 'Each worker gets one job and the total cost counts: O(n³).'], ['bitmask-dp', 'For n ≤ 20 a mask of the jobs already taken is much shorter.'], ['min-cost-flow', 'Amount and price at once.']], check: 'Model first, then code: what is one unit of flow, and which capacity forbids what the problem forbids?' },
      cut: { lessons: [['bridges', 'An edge is a bridge when nothing below it reaches back above it.'], ['articulation', 'The same for nodes, with one extra rule for the root.'], ['biconnected', 'The parts that survive any single failure of a node.'], ['stoer-wagner', 'The cheapest set of edges that splits the graph.']], check: 'With parallel edges, skip the edge you came by, not the parent node.' },
      every: { lessons: [['euler-path', 'Every edge once: the degrees decide whether it exists, and the walk is O(E).'], ['hamiltonian-path', 'Every node once: NP-hard, so n ≤ 20 and a mask.'], ['de-bruijn', 'All words of length k in the shortest cyclic string is an Euler circuit.']], check: 'One word in the statement, edge or node, separates linear from exponential.' },

      tree: { ask: 'What is asked about the tree?', options: [['One value from the whole tree', 'treeone'], ['Something level by level', 'treelevel'], ['It is a search tree', 'treebst'], ['An answer for every node as root', 'treeall'], ['Many queries about paths or subtrees', 'treequery']] },
      treeone: { lessons: [['tree-postorder', 'Children first: each node combines two finished answers.'], ['tree-preorder', 'Node first, when a value is handed down from the root, for example the path so far.'], ['tree-diameter', 'The function returns one thing, the depth, and updates another, the best path through the node.'], ['tree-dp', 'Two answers per node, taken and not taken.'], ['tree-serialize', 'A traversal with markers for empty children describes the tree completely.']], check: 'Separate what you return to the parent from what you record as the answer. A path that bends at a node cannot be continued upwards.' },
      treelevel: { lessons: [['tree-levelorder', 'Read the size of the queue first. That many nodes form the level.']], check: 'Loop up to a stored size. `queue.size()` inside the condition grows while you push.' },
      treebst: { lessons: [['tree-inorder', 'Inorder of a search tree is sorted, so "k-th", "valid?" and "closest" become questions about a sorted array.'], ['bst-insert', 'Each comparison drops one subtree.'], ['red-black-tree', 'What std::map does to stay at height O(log n).']], check: 'Validating a node against its two children is not enough. Pass the allowed range down.' },
      treeall: { lessons: [['rerooting', 'When the root moves over one edge, only two subtree answers change. Two traversals give all n answers.'], ['tree-painting', 'The same with sizes.']], check: 'The operation needs an inverse, or prefix and suffix combinations over the children.' },
      treequery: { lessons: [['lca', 'The path u to v is u to lca to v, so distances come from depths.'], ['binary-lifting', 'The 2^k-th ancestor in a table: any jump in O(log n).'], ['euler-tour', 'A subtree is a contiguous range of entry times, so a Fenwick tree can sum it.'], ['heavy-light', 'Path queries with updates: O(log n) ranges per path.']], check: 'Put log₂ n rounded up levels in the table. For n = 10^5 that is 17.' },

      interval: { ask: 'What do you do with the intervals?', options: [['Choose as many as possible without overlap', 'ivpick'], ['Merge them, or find free time', 'ivmerge'], ['How many overlap at once?', 'ivcount'], ['Tasks with deadlines, weights or two machines', 'ivsched']] },
      ivpick: { lessons: [['interval-scheduling', 'Take the interval that ends first. Swapping it into any optimal choice keeps the choice valid, so it is safe.'], ['lis', 'With weights greedy fails: sort by end, then DP with binary search for the last compatible interval.']], check: 'Is [1,2] followed by [2,3] an overlap? The statement decides between < and ≤.' },
      ivmerge: { lessons: [['merge-intervals', 'Sorted by start, a new interval can only touch the last one that is open.'], ['segment-union', 'Only the total length, with a sweep.'], ['interval-tree', 'Intervals come and go, and you ask for an overlap.']], check: 'Extend the end with max. The next interval may lie completely inside the last one.' },
      ivcount: { lessons: [['meeting-rooms', 'Plus one at a start, minus one at an end, sorted by time. The highest running sum is the answer.'], ['difference-array', 'Small coordinates: no sorting needed.'], ['compression', 'Large coordinates, few events.']], check: 'For equal times the order of start and end events decides whether touching intervals count.' },
      ivsched: { lessons: [['deadline-admission', 'Accept each job by deadline. When time runs out drop the longest one, with a heap.'], ['smith-rule', 'Weighted waiting time: compare two neighbours and the ratio time/weight appears.'], ['johnson-rule', 'Two machines in sequence.']], check: 'The exchange argument must hold for neighbours and be transitive, or sorting by it is not a valid order.' },

      small: { ask: 'How small is n, and what are you looking for?', options: [['All solutions, listed', 'listall'], ['n ≤ 20, the best or the number of ways over subsets', 'masks'], ['n ≤ 40, a subset with some sum', 'forty'], ['A placement under strict rules', 'place']] },
      listall: { lessons: [['subsets', 'Take or skip, 2^n leaves.'], ['permutations', 'n! leaves, with a used mark. n ≤ 10 or so.'], ['combination-sum', 'Reuse allowed. A start index stops the same set from appearing in another order.'], ['combinations', 'Exactly k of n.']], check: 'With equal elements, sort and skip a value that equals its unused left neighbour. A set at the end hides the wasted time, it does not remove it.' },
      masks: { lessons: [['bitmask-dp', 'The order of the chosen elements does not matter, only which ones: n! orders shrink to 2^n masks.'], ['hamiltonian-path', 'Mask plus last node, 2^n·n states.'], ['submasks', 'Split a mask into parts: all submasks of all masks are 3^n.'], ['sum-over-subsets', 'Sums over all submasks for all masks in n·2^n.']], check: '20·2^20 is 2.1·10^7, fine. 2^20 × 20 ints are 84 MB, so check the memory limit too.' },
      forty: { lessons: [['meet-middle', 'Two halves of 20: 2·2^20 sums, sorted and matched, in place of 2^40.'], ['two-pointers', 'Matches the two sorted lists.']], check: 'If the target is small, subset-sum DP over the value beats it.' },
      place: { lessons: [['n-queens', 'Column and diagonal marks make each check O(1).'], ['sudoku', 'Fill the cell with the fewest candidates first.'], ['graph-coloring', 'The first node may take only one colour: symmetry removed.'], ['word-search', 'Mark on the way in, unmark on the way out.']], check: 'Prune before the recursive call. A check at the start of the call pays for the call every time.' },

      count: { ask: 'What is asked about the number?', options: [['Its bits', 'bits'], ['Each value follows from the few before it', 'recur'], ['Count the ways, modulo 10^9 + 7', 'ways'], ['Primes, divisors, gcd', 'primes'], ['A step repeated up to 10^18 times', 'power'], ['Two players, both perfect', 'game'], ['Numbers in [L, R] with some digit rule', 'digits']] },
      bits: { lessons: [['popcount', '`x & (x − 1)` removes the lowest set bit, so the loop runs once per set bit.'], ['single-number', 'XOR cancels equal pairs.'], ['gray-code', 'An order of all codes in which neighbours differ in one bit: `i ^ (i >> 1)`.'], ['xor-basis', 'The largest XOR of any selection, with at most one stored number per bit.']],
        check: 'Shift an unsigned or 64-bit one. `1 << 31` overflows int, and `==` binds tighter than `&`, so write the brackets.' },
      recur: { lessons: [['fibonacci', 'Keep only the last few values. O(n) time, O(1) memory.'], ['matrix-recurrence', 'For n up to 10^18 the same rule becomes a matrix power.'], ['josephus', 'The survivor of n people follows from the survivor of n − 1.']], check: 'Write down the first values by hand, n = 0 and n = 1 included. Most mistakes sit there, not in the rule.' },
      ways: { lessons: [['binomial', 'Choose k of n. Factorials and inverse factorials answer each query in O(1).'], ['stars-bars', 'Distribute equal things among different boxes.'], ['catalan', 'Balanced structures: brackets, binary trees, paths below the diagonal.'], ['inclusion-exclusion', 'At least one condition violated: add singles, subtract pairs, and so on.'], ['inverse', 'Division modulo a prime.'], ['grid-paths', 'With obstacles there is no formula left, but the DP remains.']], check: 'Multiply in long long and reduce after every product. A subtraction can go below zero: add the modulus.' },
      primes: { lessons: [['gcd', 'O(log min(a, b)), the answer to most divisibility questions.'], ['trial-prime', 'Is one number prime? Try divisors up to its square root.'], ['divisors', 'How many divisors, and their sum, from the prime powers.'], ['sieve', 'All primes up to 10^7 in well under a second.'], ['factorization', 'One number up to 10^12: divide up to its square root.'], ['miller-rabin', 'One number up to 10^18.'], ['pollard-rho', 'And its factors.']], check: '`i * i <= n` overflows int for n near 2^31. Write `i <= n / i` or use long long.' },
      power: { lessons: [['binary-power', 'Square and halve: 60 squarings reach 10^18.'], ['matrix-recurrence', 'A linear recurrence is one matrix, so its n-th term is a power.'], ['functional-graph', 'Each state has one successor and there are few states: a table of jumps by 2^i reaches step k in O(log k), and every walk ends in a cycle.'], ['fixed-walk-count', 'Walks with k edges are entries of the k-th matrix power.']], check: 'A k×k matrix costs k³ per product: k = 100 and 60 squarings are already 6·10^7 to 1.2·10^8.' },
      game: { lessons: [['nim', 'XOR of the heaps: 0 means the player to move loses.'], ['grundy', 'Independent games add up by XOR of their mex values.'], ['game-graph', 'Positions can repeat: compute win, loss and draw backwards.'], ['alpha-beta', 'Scores rather than win or loss: minimax with cuts.']], check: 'Print the first 30 losing positions with a brute force and look at them. Many game problems are a pattern in n.' },
      digits: { lessons: [['digit-dp', 'Build the number digit by digit. Once the prefix is smaller than that of N, the rest is free: count(R) − count(L − 1).']], check: 'Leading zeros need their own state when the rule talks about digits that occur.' },

      design: { ask: 'Which operations must be fast?', options: [['Get, put and throw out the oldest', 'cache'], ['Insert and ask for min, max or median', 'extremes'], ['Insert, erase and ask for neighbours in order', 'ordered'], ['Is it in the set? Memory is tight', 'member'], ['A random element of a stream', 'sample'], ['Last in first out, or first in first out', 'ends']] },
      ends: { lessons: [['stack', 'Add and remove at the same end, O(1).'], ['queue', 'Add at the back, remove at the front. A ring buffer avoids moving anything.']], check: 'A queue from two stacks moves each element once, so it is O(1) on average, but a single call can take O(n).' },
      cache: { lessons: [['lru-cache', 'A hash map finds the node, a doubly linked list moves it to the front: O(1) each.'], ['lfu-cache', 'One list per frequency and the smallest frequency in use.'], ['doubly-linked-list', 'Why erasing needs the previous pointer.']], check: 'Store the key in the list node. When it is thrown out you must erase it from the map as well.' },
      extremes: { lessons: [['heap', 'Only the extreme is needed, so only the path to the root has to be in order.'], ['min-stack', 'Last in, first out, with the minimum: store the minimum at each push.'], ['min-queue', 'First in, first out, with the minimum.'], ['running-median', 'Two heaps.']], check: '`std::priority_queue` is a max-heap. For the minimum pass `greater<>`.' },
      ordered: { lessons: [['treap', 'A search tree that stays balanced through random priorities, and supports split and merge.'], ['red-black-tree', 'The one behind std::map and std::set.'], ['skip-list', 'The same bounds in expectation, with linked lists.'], ['b-tree', 'Wide nodes for disks and caches.']], check: 'std::set cannot give the k-th element. A Fenwick tree over ranks can.' },
      member: { lessons: [['bloom-filter', 'k bits per key. "No" is certain, "yes" may be wrong.'], ['hash-probing', 'The exact answer, and how the load factor sets the cost.']], check: 'A plain Bloom filter cannot delete: the bit may belong to another key.' },
      sample: { lessons: [['reservoir-sampling', 'Keep the i-th element with probability 1/i. After n elements each one stands there with probability 1/n.'], ['fisher-yates', 'A uniform order of a known array.']], check: 'Picking j from the whole array in every step of a shuffle gives n^n equally likely runs. That is not divisible by n! for n > 2, so the result is biased.' },
    };

    // One well-known free problem for each answer, and other words a statement uses for it. A test checks each problem against the question lists.
    const CLASSIC = {
      window: ['longest-substring-without-repeating-characters', 'longest shortest smallest window at most k distinct substring subarray consecutive'], sumk: ['subarray-sum-equals-k', 'number of subarrays sum equals k divisible by k'],
      maxsum: ['maximum-subarray', 'maximum sum contiguous'], winmax: ['sliding-window-maximum', 'every window of size k maximum minimum'], pairhash: ['two-sum', 'two numbers add up to target indices'],
      pairsort: ['two-sum-ii-input-array-is-sorted', 'triplets three sum closest squeeze ends'], sorted: ['binary-search', 'rotated sorted array first last position insert O(log n)'], kthall: ['kth-largest-element-in-an-array', 'k largest smallest closest most frequent top'],
      kthstream: ['find-median-from-data-stream', 'median stream running'], kthlists: ['merge-k-sorted-lists', 'smallest k-th sorted matrix lists'], nearest: ['daily-temperatures', 'next greater element previous smaller days until warmer span visible'],
      answer: ['koko-eating-bananas', 'minimize the maximum maximize the minimum speed capacity days at least'], rangestatic: ['range-sum-query-immutable', 'sum between left and right queries'], rangepoint: ['range-sum-query-mutable', 'update index sum range count smaller after self inversions'],
      rangerange: ['falling-squares', 'add to every element assign range maximum'], rangeend: ['corporate-flight-bookings', 'add increment all between bookings'], lisleaf: ['longest-increasing-subsequence', 'increasing subsequence chain envelopes'],
      knap: ['partition-equal-subset-sum', 'capacity weight coins amount target choose items'], statedp: ['house-robber', 'adjacent cooldown buy sell stock robber'], intervaldp: ['burst-balloons', 'merge cut remove cost interval last'],
      missing: ['single-number', 'appears once twice missing duplicate majority'], reach: ['jump-game-ii', 'jump reach last index minimum number taps circular'], arrsmall: ['sort-colors', 'colors zeros ones twos'], arrany: ['sort-an-array', 'sort ascending'], arrmove: ['rotate-array', 'rotate next permutation lexicographically'],
      listrev: ['reverse-linked-list', 'reverse between groups swap nodes'], listpace: ['linked-list-cycle', 'cycle middle remove n-th node end'], listmerge: ['merge-two-sorted-lists', 'merge sort list'], bignum: ['add-strings', 'digits add multiply strings big'],
      matsum: ['range-sum-query-2d-immutable', 'submatrix block rectangle sum'], matwalk: ['spiral-matrix', 'spiral rotate diagonal order'], matpath: ['minimum-path-sum', 'robot unique paths down right obstacles'], matrect: ['maximal-rectangle', 'maximal square ones rectangle'], matmaze: ['number-of-islands', 'island flood fill maze walls rotting oranges shortest path binary matrix'],
      plside: ['check-if-it-is-a-straight-line', 'collinear straight line triangle area'], plhull: ['erect-the-fence', 'fence outline hull'], plpair: ['minimize-manhattan-distances', 'closest farthest distance points'], plcross: [null, 'intersect cross inside polygon'],
      match: ['find-the-index-of-the-first-occurrence-in-a-string', 'pattern occurrence needle haystack prefix suffix border'], palsub: ['longest-palindromic-substring', 'palindromic substrings'], palseq: ['longest-palindromic-subsequence', 'palindrome subsequence insertions'],
      two: ['edit-distance', 'convert word1 word2 insert delete replace common subsequence interleaving wildcard'], dict: ['implement-trie-prefix-tree', 'dictionary words prefix search autocomplete'], expr: ['valid-parentheses', 'parentheses brackets calculator evaluate decode nested undo'], suffix: ['longest-duplicate-substring', 'duplicate repeated substring distinct substrings'],
      bfsleaf: ['shortest-path-in-binary-matrix', 'minimum number of steps moves transform fewest nearest'], zeroone: ['minimum-cost-to-make-at-least-one-valid-path-in-a-grid', 'zero one cost obstacle removal flips'], dijk: ['network-delay-time', 'minimum cost time weighted effort probability'], bell: ['cheapest-flights-within-k-stops', 'at most k stops edges negative'],
      allpairs: ['find-the-city-with-the-smallest-number-of-neighbors-at-a-threshold-distance', 'all pairs every city threshold'], dagleaf: ['longest-increasing-path-in-a-matrix', 'longest path no cycle prerequisites time'], connstatic: ['number-of-provinces', 'connected components groups provinces reachable bipartite two colors'], connadd: ['redundant-connection', 'union connect join accounts equations'],
      conndel: ['bricks-falling-when-hit', 'remove edges delete hits'], order: ['course-schedule-ii', 'prerequisites order dependencies before courses build alien cycle'], mst: ['min-cost-to-connect-all-points', 'connect all minimum cost spanning cables'], flow: ['maximum-students-taking-exam', 'assign match pairs workers jobs bipartite matching'],
      cut: ['critical-connections-in-a-network', 'critical connection bridge removing disconnects'], every: ['reconstruct-itinerary', 'every edge exactly once itinerary tickets visit all nodes'],
      treeone: ['diameter-of-binary-tree', 'depth height path sum balanced diameter'], treelevel: ['binary-tree-level-order-traversal', 'level row right side view zigzag width'], treebst: ['validate-binary-search-tree', 'binary search tree k-th smallest valid insert delete'], treeall: ['sum-of-distances-in-tree', 'every node as root sum of distances'], treequery: ['lowest-common-ancestor-of-a-binary-tree', 'ancestor distance between nodes queries subtree path k-th'],
      ivpick: ['non-overlapping-intervals', 'maximum number of events non-overlapping remove arrows balloons'], ivmerge: ['merge-intervals', 'merge overlapping insert interval free time'], ivcount: ['car-pooling', 'rooms at the same time concurrent capacity passengers'], ivsched: ['course-schedule-iii', 'deadline duration profit last day'],
      listall: ['subsets', 'all possible return every combination permutation generate'], masks: ['partition-to-k-equal-sum-subsets', 'n up to 16 20 assign each visited set'], forty: ['partition-array-into-two-arrays-to-minimize-sum-difference', 'n up to 30 40 closest subset sum'], place: ['n-queens', 'queens sudoku board place word search'],
      bits: ['number-of-1-bits', 'bits binary representation xor and or'], recur: ['climbing-stairs', 'stairs steps n-th number sequence'], ways: ['unique-paths', 'how many ways modulo 10^9 + 7 arrangements'], primes: ['count-primes', 'prime divisor gcd factor multiple'], power: ['powx-n', 'n up to 10^18 k-th step power'],
      game: ['nim-game', 'players optimally win first alice bob'], digits: ['numbers-at-most-n-given-digit-set', 'digits between low and high numbers without repeated'],
      cache: ['lru-cache', 'cache least recently used capacity'], extremes: ['min-stack', 'minimum maximum constant time retrieve'], ordered: ['design-skiplist', 'sorted set floor ceiling neighbours skiplist'], member: ['design-hashset', 'contains hash set membership'], sample: ['linked-list-random-node', 'random equal probability shuffle'], ends: ['implement-queue-using-stacks', 'push pop peek front stack queue'],
    };
    /* ---------- limits ---------- */
    const lg = Math.log10, L2 = lg(2);
    const factorial10 = (n) => { if (n < 2) return 0; if (n <= 60) { let s = 0; for (let i = 2; i <= n; i++) s += lg(i); return s; } return (n * Math.log(n) - n + Math.log(2 * Math.PI * n) / 2 + 1 / (12 * n)) / Math.LN10; };
    const log2 = (n) => Math.max(1, Math.log2(n));
    // `ops` is log10 of the number of steps, because n! has no other way to stay finite.
    const GROWTH = [
      { id: 'log', name: 'log n', ops: (n) => lg(log2(n)) }, { id: 'root', name: '√n', ops: (n) => lg(n) / 2 }, { id: 'lin', name: 'n', ops: (n) => lg(n) }, { id: 'nlog', name: 'n log n', ops: (n) => lg(n) + lg(log2(n)) },
      { id: 'nroot', name: 'n√n', ops: (n) => 1.5 * lg(n) }, { id: 'sq', name: 'n²', ops: (n) => 2 * lg(n) }, { id: 'cube', name: 'n³', ops: (n) => 3 * lg(n) }, { id: 'half', name: 'n·2^{n/2}', ops: (n) => lg(n) + n / 2 * L2 },
      { id: 'exp', name: '2^{n}', ops: (n) => n * L2 }, { id: 'nexp', name: 'n·2^{n}', ops: (n) => lg(n) + n * L2 }, { id: 'fact', name: 'n!', ops: factorial10 },
    ];
    const BUDGET = 8, EDGE = 9; // 10^8 steps are about a second, 10^9 only with a very small constant
    const verdict = (e) => (e <= BUDGET + 1e-9 ? 'fits' : e <= EDGE + 1e-9 ? 'tight' : 'slow');
    /** The largest n whose step count stays within 10^8. */
    function largest(g) {
      let lo = 1, hi = 1e18;
      if (g.ops(hi) <= BUDGET) return Infinity;
      while (hi - lo > Math.max(1, lo * 1e-12)) { const mid = Math.floor(lo + (hi - lo) / 2); if (g.ops(mid) <= BUDGET + 1e-12) lo = mid; else hi = mid; }
      return lo;
    }
    const UP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    const power = (e) => '10' + [...String(e)].map((c) => UP[c]).join('');
    function count(e) { // e = log10 of the value
      if (e < 4) return String(Math.round(10 ** e));
      if (e >= 1000) return '10^(' + (e < 1e15 ? Math.floor(e).toLocaleString('en') : e.toExponential(1).replace('e+', '·10^')) + ')';
      let m = Math.round(10 ** (e - Math.floor(e)) * 10) / 10, x = Math.floor(e);
      if (m >= 10) { m = 1; x++; }
      return (m === 1 ? '' : m + '·') + power(x);
    }
    function time(e) { // at 10^8 steps a second
      const s = e - 8;
      if (s < -3) return 'under 1 ms';
      if (s < 0) return Math.round(10 ** (s + 3)) + ' ms';
      const v = 10 ** Math.min(s, 300);
      for (const [size, name] of [[3.156e7, 'year'], [86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']]) if (v >= size) {
        if (name === 'year' && v / size > 1e10) return 'longer than the universe exists';
        const k = v / size, t = k < 10 ? Math.round(k * 10) / 10 : k < 1e4 ? Math.round(k) : count(lg(k));
        return t + ' ' + name + (t === 1 ? '' : 's');
      }
      return '1 second';
    }
    /** Reads "2e5", "10^5", "200 000" or "2*10^5". Returns null for anything else and for values outside 1..10^18. */
    function readN(text) {
      const m = String(text).toLowerCase().replace(/[\s,_]/g, '').match(/^(?:(\d+(?:\.\d+)?)(?:[*x·×](?=10\^))?)?(?:(?:10\^|e)(\d{1,2}))?$/);
      if (!m || (m[1] === undefined && m[2] === undefined) || (m[1] === undefined && !/10\^/.test(text)) || (/\d10\^/.test(String(text).replace(/\s/g, '')) && !/[*x·×]/i.test(text))) return null;
      const v = (m[1] === undefined ? 1 : Number(m[1])) * 10 ** Number(m[2] || 0);
      return v >= 1 && v <= 1e18 ? Math.round(v) : null;
    }
    const LIMITS = [
      { max: 11, n: 'n ≤ 11', cost: 'n!', sum: '11! = 4·10⁷, and 12! is already 4.8·10⁸', use: 'Try every order.', lessons: ['permutations', 'n-queens'] },
      { max: 22, n: 'n ≤ 20', cost: '2^{n}·n', sum: '20·2²⁰ = 2.1·10⁷', use: 'A mask of the chosen elements as DP state, or every subset.', lessons: ['bitmask-dp', 'subsets', 'hamiltonian-path'] },
      { max: 42, n: 'n ≤ 40', cost: '2^{n/2}·n', sum: '40·2²⁰ = 4.2·10⁷', use: 'Split in two halves, enumerate each, match them.', lessons: ['meet-middle'] },
      { max: 100, n: 'n ≤ 100', cost: 'n⁴', sum: '100⁴ = 10⁸', use: 'DP with three indices and a split, or a dense flow.', lessons: ['range-dp', 'max-flow'] },
      { max: 464, n: 'n ≤ 400', cost: 'n³', sum: '400³ = 6.4·10⁷', use: 'Interval DP, all pairs, elimination.', lessons: ['floyd-warshall', 'matrix-chain', 'hungarian'] },
      { max: 1e4, n: 'n ≤ 5000', cost: 'n²', sum: '5000² = 2.5·10⁷', use: 'DP over two prefixes, all pairs of positions, Prim or Dijkstra without a heap.', lessons: ['lcs', 'edit-distance', 'prim'] },
      { max: 215443, n: 'n ≤ 2·10⁵', cost: 'n log² n or n√n', sum: '2·10⁵·18² = 6.5·10⁷, and (2·10⁵)^1.5 = 8.9·10⁷', use: 'Blocks, a sorted structure inside a tree, binary search around an n log n check.', lessons: ['mos-algorithm', 'merge-sort-tree', 'answer-search'] },
      { max: 4.5e6, n: 'n ≤ 10⁶', cost: 'n log n', sum: '10⁶·20 = 2·10⁷', use: 'Sorting, heaps, range trees, union-find. This is the usual target for n = 10⁵.', lessons: ['merge', 'segment-tree', 'sparse-dijkstra', 'union-find'] },
      { max: 1e8, n: 'n ≤ 10⁷', cost: 'n', sum: '10⁷, but 10⁷ ints are 40 MB', use: 'Two pointers, prefix sums, a monotonic stack, a sieve. Here memory and input speed set the limit.', lessons: ['two-pointers', 'prefix-sums', 'monotonic-stack', 'sieve'] },
      { max: 1e16, n: 'n ≤ 10¹⁴', cost: '√n', sum: '√10¹⁴ = 10⁷', use: 'Pairs of divisors, trial division.', lessons: ['factorization', 'divisors', 'trial-prime'] },
      { max: 1e18, n: 'n ≤ 10¹⁸', cost: 'log n', sum: 'log₂ 10¹⁸ ≈ 60', use: 'Repeated squaring, gcd, digits, binary search on the answer.', lessons: ['binary-power', 'gcd', 'digit-dp', 'matrix-recurrence'] },
    ];
    const CAVEATS = [
      ['What is one step', '10^8 steps a second is a rule of thumb for additions, comparisons and array reads in compiled C++ with -O2. An integer division takes several times as long, a hash lookup or a heap operation tens of times, and a read that misses every cache about 100 ns, the time of a hundred or more simple steps.'],
      ['Order of access', 'Walking a matrix row by row reads 16 ints per cache line. Walking it column by column can miss on every read. Same O(n²), often 5 to 10 times slower [Likely].'],
      ['More than one input', 'With several test cases the bound is on the sum. If the statement limits the sum of n, clear only what the last case used. Resetting a full array 10^5 times is quadratic.'],
      ['Which n', 'A graph has V and E, a table has rows times columns, a knapsack has the capacity. Compute with the product that your loops really run.'],
      ['Read it backwards', 'The limit is a hint from the author. n ≤ 20 says subsets, n ≤ 400 says three loops, n = 10^5 says that n² was meant to fail. It tells you the intended bound, not the method.'],
      ['Output size', 'If the answer itself has 2^n parts, no algorithm is faster than printing them.'],
    ];

    /* ---------- complexity ---------- */
    const fixed = (x) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : x.toFixed(3));
    const times = (e, p) => {
      const n = Math.abs(e) < 1e-9 ? '' : Math.abs(e - 1) < 1e-9 ? 'n' : 'n^{' + fixed(e) + '}';
      const l = !p ? '' : p === 'loglog' ? 'log log n' : Math.abs(p - 1) < 1e-9 ? 'log n' : 'log^{' + fixed(p) + '} n';
      return n && l ? n + ' ' + l : n || l || '1';
    };
    /** T(n) = a·T(n/b) + Θ(n^k · log^p n). Compares the work per level: the ratio of two levels is a / b^k. */
    function master(a, b, k, p = 0) {
      if (![a, b, k, p].every(Number.isFinite)) return { error: 'Every field needs a number.' };
      if (a < 1) return { error: 'a must be at least 1. With less than one call per level there is no tree to add up.' };
      if (b <= 1) return { error: 'b must be greater than 1. Otherwise the pieces do not shrink and the recursion never ends.' };
      if (k < 0) return { error: 'k must not be negative. The work outside the calls cannot shrink as n grows and still be polynomial.' };
      const c = Math.log(a) / Math.log(b), out = { c, ratio: a / b ** k };
      if (Math.abs(c - k) < 1e-9) {
        out.where = 'every level';
        out.bound = p > -1 ? times(k, p + 1) : p === -1 ? times(k, 'loglog') : times(k, 0);
        out.why = p > -1 ? 'Every level costs about the same, so the bound is one level times the log n levels.' : p === -1 ? 'The levels cost n^{k}/1, n^{k}/2, n^{k}/3, … and a harmonic sum over log n terms is log log n. The textbook theorem with three cases has no answer here.' : 'The log factor shrinks fast enough for the sum over all levels to stay constant.';
      } else if (k < c) { out.where = 'the leaves'; out.bound = times(c, 0); out.why = 'Each level costs more than the one above, a geometric series that its last term dominates. The number of leaves, a^{depth} = n^{log_b a}, is the bound.'; } else {
        out.where = 'the root'; out.bound = times(k, p); out.why = 'Each level costs less than the one above. The series converges and the first call pays for all of it.';
      }
      // Six levels of n = b^6, as a share of the most expensive one.
      const cost = Array.from({ length: 7 }, (_, i) => a ** i * b ** (k * (6 - i)) * Math.max(1, 6 - i) ** p);
      out.levels = cost.map((x) => x / Math.max(...cost));
      return out;
    }
    const PRESETS = [['Merge sort', 2, 2, 1, 0], ['Binary search', 1, 2, 0, 0], ['Karatsuba', 3, 2, 1, 0], ['Strassen', 7, 2, 2, 0], ['Root heavy', 2, 2, 2, 0], ['n / log n', 2, 2, 1, -1]];
    /** Cost of each of n pushes into an array that doubles when it is full: one write plus the copies. */
    function pushes(n) { const out = []; let cap = 1; for (let i = 0; i < n; i++) { let c = 1; if (i === cap) { c += i; cap *= 2; } out.push(c); } return out; }

    const COST = [
      { id: 'loops', title: 'Loops: add up the inner count', lead: 'A bound is a count. Write down how often the innermost line runs as a sum over the outer loops, then solve the sum. Multiplying the loop limits is only right when the inner limit does not depend on the outer variable.',
        steps: [['All pairs i < j: the inner loop runs from i + 1 to n − 1, that is n − 1 − i times.', 'Σ (n − 1 − i), i from 0 to n − 1 = (n − 1) + … + 1 + 0 = n(n − 1)/2'], ['Half of n² is still Θ(n²): the constant ½ does not depend on n.', ''], ['The loops below have a growing step: j goes from i to n in steps of i, that is ⌊n/i⌋ times.', 'Σ ⌊n/i⌋ ≤ n(1 + 1/2 + 1/3 + … + 1/n) ≤ n(ln n + 1) = O(n log n)']],
        code: 'int pairs(int n) {\n  int steps = 0;\n  for (int i = 1; i <= n; i++)\n    for (int j = i; j <= n; j += i)\n      steps++;\n  return steps;\n}',
        worked: ['n = 16. The inner loop runs ⌊16/i⌋ times for i = 1 to 16:', '16 + 8 + 5 + 4 + 3 + 2 + 2 + 2 + 8·1 = 50', 'The bound: 16·(ln 16 + 1) = 16·3.77 = 60.4. The product of the limits, 16·16 = 256, is five times too large.'],
        breaks: ['A line is not always one step. `s = s + c` copies the whole string, so n appends cost 1 + 2 + … + n = Θ(n²). `s += c` is amortised O(1).', 'Measure in the size of the input. A loop up to the value W is exponential in the number of digits of W. That is why knapsack is called pseudo-polynomial.'], lessons: ['sieve', 'bubble', 'knapsack'] },
      { id: 'tree', title: 'Recursion: draw the tree, add the levels', lead: 'Unfold the recurrence into a tree of calls. Write the work outside the recursive calls at each node, add it up per level, then add the levels. This works for every recurrence, also where the master theorem is silent.',
        steps: [['Merge sort: two halves and a linear merge.', 'T(n) = 2T(n/2) + n, T(1) = 1'], ['Level i has 2^i nodes of size n/2^i, so each level costs the same.', '2^i · n/2^i = n'], ['The sizes reach 1 after log₂ n halvings. Below that stand n leaves of cost 1.', 'T(n) = n log₂ n + n'], ['An uneven split does not hurt as long as it is a fixed share: with n/3 and 2n/3 the depth is log₁.₅ n and no level costs more than n.', 'T(n) = O(n log n)'], ['A split that removes only a constant does hurt. This is quicksort on its worst pivot.', 'T(n) = T(n − 1) + n = n(n + 1)/2']],
        worked: ['n = 8. Level costs: 1·8 = 8, then 2·4 = 8, then 4·2 = 8, then 8 leaves of 1 = 8.', 'Total 8·3 + 8 = 32 = 8·log₂ 8 + 8.', 'With T(n − 1) instead: 8 + 7 + 6 + 5 + 4 + 3 + 2 + 1 = 36, and for n = 1024 it is 524 800 against 11 264.'],
        breaks: ['Two calls on n − 1 are 2^n nodes, not n². Memoisation collapses them when they repeat the same arguments.', 'Space is the depth, not the size of the tree. A recursion 10^6 deep needs roughly 100 MB of stack at 100 bytes a frame [Likely]. Windows gives 1 MB by default, Linux usually 8 MB.'], lessons: ['merge', 'quick', 'fibonacci'] },
      { id: 'master', title: 'The master theorem, and where it fails', lead: 'For equal pieces the tree is a geometric series, and the theorem is its three cases. Level i has a^i calls of size n/b^i, so it costs n^k·(a/b^k)^i. Only the ratio a/b^k matters: above 1 the leaves win, at 1 all levels tie, below 1 the root wins.', calc: true,
        breaks: ['Pieces of different size, T(n/3) + T(2n/3), or T(n/2) + T(n/4). Draw the tree or use Akra–Bazzi.', 'Pieces that shrink by subtraction, T(n − 1). There is no b.', 'a that grows with n, such as n·T(n/2). The number of calls per level is no longer a^i.', 'Work between two cases, such as n/log n against n. The plain theorem needs a polynomial gap. The log exponent p above covers this one: n log log n.', 'Work that oscillates, such as n^(1 + sin n). The root case also needs a·f(n/b) ≤ c·f(n) with c < 1. For n^k·log^p n this always holds.'], lessons: ['binary-search', 'merge', 'big-multiply'] },
      { id: 'amortised', title: 'Amortised: the cost of the sequence', lead: 'One operation can be expensive when the cheap ones before it have paid. Bound the total of n operations and divide by n. It is a guarantee for the whole sequence, with no probability in it, and it is different from the average case.',
        steps: [['A vector doubles when it is full. n pushes write n elements.', 'writes = n'], ['Copies happen at sizes 1, 2, 4, … below n.', '1 + 2 + 4 + … + 2^m < 2·2^m < 2n, with 2^m < n'], ['Together less than 3n, so each push is amortised O(1).', 'total < 3n'], ['The same as a bank: each push pays 3. One writes the element, two are saved and pay for copying it and one older element at the next doubling.', 'Φ = 2·size − capacity']],
        chart: true,
        worked: ['9 pushes. Writes: 9. Copies when the size is 1, 2, 4 and 8: 1 + 2 + 4 + 8 = 15.', 'Total 24 < 3·9 = 27. The 9th push alone costs 9.', 'Grow by a fixed 4 cells instead and 1000 pushes copy 4 + 8 + … + 996 = 124 500 elements. That is Θ(n²).'],
        breaks: ['Halving the memory as soon as the array is half full: a push and a pop at the border copy everything each time. Shrink at a quarter.', 'A single operation still has its full price. A real-time system cares about that one.', 'Go back to an old version and repeat the expensive step, and the savings are spent twice. Persistent structures need another argument.'], lessons: ['monotonic-stack', 'union-find', 'min-queue', 'splay-tree'] },
    ];

    /* ---------- C++ ---------- */
    const CONTAINERS = [
      ['vector', 'O(1) by index', 'push_back O(1) amortised, middle O(n)', 'Growing beyond capacity invalidates everything. Otherwise from the changed position on.'],
      ['string', 'O(1) by index', '+= O(1) amortised, substr O(length)', 'Like vector.'],
      ['deque', 'O(1) by index', 'Both ends O(1), middle O(n)', 'A push at an end invalidates iterators, not references.'],
      ['list', 'O(n)', 'O(1) at a known iterator, splice O(1)', 'Only the erased element.'],
      ['map, set', 'O(log n), sorted', 'O(log n)', 'Only the erased element.'],
      ['unordered_map, unordered_set', 'O(1) expected, O(n) worst', 'O(1) expected', 'A rehash invalidates iterators. References and pointers stay valid.'],
      ['priority_queue', 'top O(1)', 'push and pop O(log n), from a range O(n)', 'Has no iterators.'],
      ['bitset<N>', 'O(1)', '&, |, ^, << in N/64 steps', 'Fixed size, no iterators.'],
    ];
    const TRAPS = [
      { id: 'overflow', name: 'Area and midpoint', title: 'Overflow happens before the assignment', bad: 'long long area(int w, int h) {\n  return w * h;\n}\nint middle(int l, int r) {\n  return (l + r) / 2;\n}', good: 'long long area(int w, int h) {\n  return 1LL * w * h;\n}\nint middle(int l, int r) {\n  return l + (r - l) / 2;\n}',
        fault: 'The type of `w * h` comes from w and h, not from the return type. 50 000 · 50 000 = 2.5·10⁹ does not fit in an int (max 2 147 483 647), and signed overflow is undefined behaviour, not a wrap-around you may rely on.', also: 'The same with `INT_MAX` as infinity: `dist[u] + w` overflows. Use 1e9 for int and 1e18 for long long, so that infinity plus one edge still fits.' },
      { id: 'order', name: 'Sort from large to small', title: 'A comparator must be a strict weak order', bad: 'void sortDown(vector<int>& a) {\n  sort(a.begin(), a.end(),\n       [](int x, int y) { return x >= y; });\n}', good: 'void sortDown(vector<int>& a) {\n  sort(a.begin(), a.end(),\n       [](int x, int y) { return x > y; });\n}',
        fault: '`comp(x, x)` must be false. With `>=` two equal elements each come before the other, and `std::sort` can run past the end of the array. It often shows only with more than 16 elements, because short ranges take another path.', also: 'All three rules: never `comp(x, x)`; not both `comp(x, y)` and `comp(y, x)`; and "neither comes first" must be transitive. Returning `x - y` converts to true for every different pair.' },
      { id: 'unsigned', name: 'Best pair of neighbours', title: 'size() is unsigned', bad: 'int lastPair(const vector<int>& a) {\n  int best = 0;\n  for (size_t i = 0; i < a.size() - 1; i++)\n    best = max(best, a[i] + a[i + 1]);\n  return best;\n}', good: 'int lastPair(const vector<int>& a) {\n  int best = 0, n = a.size();\n  for (int i = 0; i + 1 < n; i++)\n    best = max(best, a[i] + a[i + 1]);\n  return best;\n}',
        fault: 'For an empty vector `a.size() - 1` is 18 446 744 073 709 551 615 on a 64-bit system, so the loop reads far outside. A countdown with `size_t i` and `i >= 0` never ends for the same reason.', also: 'Comparing an int with size() converts the int: `-1 < a.size()` is false.' },
      { id: 'erase', name: 'Drop the zero counts', title: 'Erasing inside a loop', bad: 'void dropZeros(map<int, int>& count) {\n  for (auto it = count.begin(); it != count.end(); ++it)\n    if (it->second == 0) count.erase(it);\n}', good: 'void dropZeros(map<int, int>& count) {\n  for (auto it = count.begin(); it != count.end();)\n    if (it->second == 0) it = count.erase(it);\n    else ++it;\n}',
        fault: 'After `erase(it)` the iterator points at a node that is gone, and `++it` reads it. `erase` returns the next valid iterator.', also: 'For a vector, one erase per element is O(n²). Use `a.erase(remove_if(…), a.end())`: one pass, O(n).' },
      { id: 'reference', name: 'Append the first element again', title: 'A reference into a growing vector', bad: 'int addTwice(vector<int>& a) {\n  int& first = a[0];\n  a.push_back(first);\n  first = 7;\n  return a[0];\n}', good: 'int addTwice(vector<int>& a) {\n  int first = a[0];\n  a.push_back(first);\n  a[0] = 7;\n  return a[0];\n}',
        fault: '`push_back` may move the array to new memory. `first` then points at freed cells. It works in small tests and fails when the size reaches the capacity.', also: 'The same with nodes in a pool: `Node& p = pool[i]` is dead after `pool.push_back`. Keep the index.' },
      { id: 'lookup', name: 'Seen before?', title: 'Reading a map with [ ] inserts', bad: 'bool known(unordered_map<int, int>& seen, int x) {\n  return seen[x] > 0;\n}', good: 'bool known(const unordered_map<int, int>& seen, int x) {\n  auto it = seen.find(x);\n  return it != seen.end() && it->second > 0;\n}',
        fault: '`seen[x]` creates the key with value 0. The map grows with every question, `size()` is wrong, and in a range-based loop over the map the insertion can rehash and invalidate the loop.', also: 'For set and map use `s.lower_bound(x)`. The free function `lower_bound(s.begin(), s.end(), x)` needs O(n) steps there, because their iterators cannot jump.' },
      { id: 'shift', name: 'One bit and one slot', title: 'Shifts, powers and remainders', bad: 'long long bit(int k) {\n  return 1 << k;\n}\nint slot(int hash, int m) {\n  return hash % m;\n}', good: 'long long bit(int k) {\n  return 1LL << k;\n}\nint slot(int hash, int m) {\n  return (hash % m + m) % m;\n}',
        fault: '`1` is an int, so a shift by 32 or more is undefined for a 32-bit int. And `-7 % 5` is −2 in C++: the remainder takes the sign of the left side, so the slot can be negative.', also: '`pow` returns a double. `(int)pow(10, 2)` may give 99 with some libraries. Multiply in integers.' },
      { id: 'empty', name: 'Unmatched brackets', title: 'top, front and back of nothing', bad: 'int closeAll(const string& s) {\n  stack<char> open;\n  int bad = 0;\n  for (char c : s)\n    if (c == \'(\') open.push(c);\n    else if (open.top() == \'(\') open.pop();\n    else bad++;\n  return bad;\n}', good: 'int closeAll(const string& s) {\n  stack<char> open;\n  int bad = 0;\n  for (char c : s)\n    if (c == \'(\') open.push(c);\n    else if (!open.empty()) open.pop();\n    else bad++;\n  return bad;\n}',
        fault: '`top()` on an empty stack is undefined behaviour. No exception, no message: it returns whatever stands in memory or crashes. The input `)` is enough.', also: 'Same family: an uninitialised int in a function, a missing return, an index equal to `size()`. Test with the empty input and with n = 1.' },
    ];
    const IDIOMS = [
      { title: 'Heaps with the smallest on top', code: 'vector<int> cheapestFirst(const vector<pair<int, int>>& jobs) {\n  // pairs compare by first, then by second\n  priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>>\n      heap(jobs.begin(), jobs.end());\n  vector<int> order;\n  while (!heap.empty()) {\n    order.push_back(heap.top().second);\n    heap.pop();\n  }\n  return order;\n}', note: 'Building from a range is O(n), n single pushes are O(n log n). For the heap the comparator is reversed: `greater` puts the smallest on top.' },
      { title: 'Two keys in one comparator', code: 'void rankWords(vector<pair<string, int>>& w) {\n  sort(w.begin(), w.end(), [](const pair<string, int>& a, const pair<string, int>& b) {\n    if (a.second != b.second) return a.second > b.second;  // more often first\n    return a.first < b.first;                              // then alphabetical\n  });\n}', note: 'Decide on the first key only when it differs. Joining the tests with && or || is the usual way to break the order. Take the arguments by const reference, or each comparison copies two strings.' },
      { title: 'Position, count and neighbour in a sorted range', code: 'int countEqual(const vector<int>& a, int x) {\n  auto r = equal_range(a.begin(), a.end(), x);\n  return r.second - r.first;\n}\nbool closestBelow(const set<int>& s, int x, int& out) {\n  auto it = s.lower_bound(x);  // first element >= x\n  if (it == s.begin()) return false;\n  out = *prev(it);\n  return true;\n}', note: 'lower_bound is the first position not below x, upper_bound the first above x. Check against begin before you step back and against end before you read.' },
      { title: 'A pair as a hash key', code: 'struct PairHash {\n  size_t operator()(const pair<int, int>& p) const {\n    unsigned long long x = (unsigned long long)(unsigned)p.first << 32 | (unsigned)p.second;\n    x ^= x >> 31;\n    x *= 0x9E3779B97F4A7C15ULL;\n    return size_t(x ^ x >> 32);\n  }\n};\nint distinctCells(const vector<pair<int, int>>& cells) {\n  unordered_set<pair<int, int>, PairHash> seen(cells.begin(), cells.end());\n  return seen.size();\n}', note: 'The standard has no hash for pair. For a grid, `r * columns + c` as one number is simpler still. `std::hash<int>` is usually the number itself, so an attacker can make all keys collide. LeetCode rarely does, Codeforces does.' },
      { title: 'Fast input', code: 'long long sumAll() {\n  ios::sync_with_stdio(false);\n  cin.tie(nullptr);\n  int n, x;\n  long long sum = 0;\n  cin >> n;\n  while (n-- > 0 && cin >> x) sum += x;\n  cout << sum << \'\\n\';\n  return sum;\n}', note: 'Needed only where you read input yourself: from about 10^5 numbers on. The two lines stop cin from syncing with C streams and from flushing cout. After them do not mix with `scanf` or `printf`. `endl` flushes every time, so write `\'\\n\'`. LeetCode calls your method and reads the input for you.' },
    ];

    /* ---------- working in VS Code ---------- */
    const LOOP = [
      ['O', 'Open', 'Type a number, a name or a link. The statement opens beside your code file, with the samples ready as tests.', ''],
      ['', 'Think first', 'Read n, compute the budget, name the pattern and its invariant. Write the bound as a comment before the first line of code.', 'limits'],
      ['R', 'Run', 'Runs your code against the samples here. Add your own cases with Alt+D, T: empty, one element, all equal, the largest n.', ''],
      ['U', 'Stress', 'Write a slow solution that you trust as the reference. Random cases run until the two disagree, and the failing case is shrunk and saved.', ''],
      ['G', 'Debug', 'Set a breakpoint with F9 on the line where the invariant should hold. The first failing case runs into it.', ''],
      ['S', 'Submit', 'Copies the code and opens the LeetCode page: Ctrl+A, Ctrl+V, Ctrl+Enter. After it is accepted run DSA: Mark as Solved.', ''],
      ['N', 'Note', 'One note per problem: the signal you missed, the invariant, the bound. Not the code.', ''],
      ['J', 'Mistakes', 'What happened, why, and the check that would have caught it. Written the same day, or it repeats.', ''],
      ['Q', 'Review', 'Solved problems return on a schedule. Solve them again from an empty file, then say how well you remembered.', ''],
      ['I', 'Contest', 'A set of problems against the clock. It shows what you can still do without a hint.', ''],
    ];
    const SYMPTOMS = [
      { name: 'I do not see the approach', do: [['', 'Solve n = 3 and n = 4 by hand and write down what you did in which order.'], ['', 'Read the limit and use the pattern finder.', 'finder'], ['Alt+D, V', 'Draw the test case, or step through the lesson. The "Learn" buttons above the statement lead to the lessons for its topics.'], ['Alt+D, H', 'A hint without the solution. After 30 minutes, not after 3.']] },
      { name: 'Wrong answer', do: [['Alt+D, U', 'Find the smallest failing input. Guessing at a large one costs more time.'], ['Alt+D, G', 'Step to the first line where the invariant is false. The bug is there or earlier.'], ['Alt+D, T', 'Keep the case as a test.'], ['Alt+D, J', 'Log it in the mistake journal: what happened, why, and what you will check next time.']] },
      { name: 'Time limit exceeded', do: [['', 'Put the largest n in the limits page. If the bound does not fit, no small change helps.', 'limits'], ['', 'If it fits, look for a hidden factor: a copy per call, a string built with s = s + c, erase in the middle, a vector passed by value.', 'cost'], ['Alt+D, U', 'After the change, compare the fast version against the old one. The old one is now the reference.']] },
      { name: 'Runtime error', do: [['', 'Try the empty input, one element and equal elements first.'], ['', 'Go through the traps of the C++ page: index −1 or n, top() of an empty stack, a dead iterator, overflow.', 'cpp'], ['', 'A crash only for large n in a recursive function is the call stack.'], ['Alt+D, G', 'The debugger stops at the line that crashes. Read the call stack from the top.']] },
      { name: 'Solved, but slowly', do: [['Alt+D, N', 'Write the one sentence that would have saved the time.'], ['Alt+D, J', 'Log the detour like a mistake.'], ['Alt+D, Q', 'Solve it again when it is due. If it is slow again, take the lesson and three problems of the same topic: "Practise on LeetCode" next to the title of the lesson.']] },
      { name: 'I want to test myself', do: [['Alt+D, I', 'Contest mode: a set of problems against the clock, without hints.'], ['Alt+D, J', 'Afterwards log each problem that failed or took too long.'], ['Alt+D, Q', 'They come back in review.']] },
    ];
    const WEEK = 'A rhythm that holds: one stage at a time, two or three lessons a day. Play the lesson once, predict the steps on the second run, answer its recall questions without looking, then solve two problems of the topic. Start each day with what is due in Alt+D, Q. Every second week a contest.';

    return { STAGES, FINDER, CLASSIC, GROWTH, LIMITS, CAVEATS, COST, PRESETS, CONTAINERS, TRAPS, IDIOMS, LOOP, SYMPTOMS, WEEK, roadmap, lessonsOf, progress, next, verdict, largest, count, time, readN, master, pushes };
  }

  /* ====================================================================== */
  /* Part 2: the page                                                       */
  /* ====================================================================== */
  function startGuide(core) {
    const $ = (id) => document.getElementById(id);
    const links = window.DSA_LINKS || { names: {} };
    // acquireVsCodeApi may run only once per page, so its result is shared.
    if (!window.dsaVsCode && typeof acquireVsCodeApi === 'function') { try { window.dsaVsCode = acquireVsCodeApi(); } catch (e) { /* another script holds it */ } }
    const vscode = window.dsaVsCode || null;

    /* ---------- what is remembered ---------- */
    const load = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
    const store = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } };
    const ids = (key) => { const v = load(key); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); };
    const old = load('dsa.guide');
    const saved = old && typeof old === 'object' && !Array.isArray(old) ? old : {};
    const keep = (more) => store('dsa.guide', Object.assign(saved, more));

    /* ---------- small helpers ---------- */
    function el(tag, cls, kids) {
      const x = document.createElement(tag);
      if (cls) x.className = cls;
      if (kids !== undefined) x.append(...[].concat(kids).filter(Boolean));
      return x;
    }
    function button(cls, kids, onClick, label) {
      const b = el('button', cls, kids);
      b.type = 'button';
      if (label) b.setAttribute('aria-label', label);
      b.addEventListener('click', onClick);
      return b;
    }
    // `code`, 10^8, n^{k}, log_b and [Likely] become elements. Everything else stays text.
    function rich(text) {
      const out = [];
      let at = 0;
      for (const m of text.matchAll(/`([^`]+)`|\^(?:\{([^}]*)\}|\(([^)]*)\)|(\d+(?:\.\d+)?|[a-z]))|_([a-z])\b|\[(Certain|Likely|Guessing)\]/g)) {
        if (m.index > at) out.push(text.slice(at, m.index));
        const up = m[2] || m[3] || m[4];
        out.push(m[1] ? el('code', '', m[1]) : up ? el('sup', '', rich(up)) : m[5] ? el('sub', '', m[5]) : el('span', 'gd-chip', m[6]));
        at = m.index + m[0].length;
      }
      if (at < text.length) out.push(text.slice(at));
      return out;
    }
    const fill = (box, ...kids) => box.replaceChildren(...kids.flat().filter(Boolean));
    const p = (text, cls) => el('p', cls, rich(text));
    const head = (title, lead) => el('header', 'gd-head', [heading('h3', title), lead && p(lead, 'gd-lead')]);
    function heading(tag, text, cls) { const x = el(tag, cls, rich(text)); x.tabIndex = -1; return x; }
    const names = new Map(Array.from($('picker').options).filter((o) => o.value !== 'case').map((o) => [o.value, o.textContent]));
    const nameOf = (id) => names.get(id) || links.names[id] || id;
    const stages = core.roadmap([...names.keys()]);
    const stageOf = (id) => stages.find((s) => s.id === id);
    let known = new Set(), seen = new Set();
    const status = (id) => (known.has(id) ? 'done' : seen.has(id) ? 'seen' : 'new');
    const SAY = { done: 'understood', seen: 'opened before', new: 'not opened yet' };

    /* ---------- links to lessons and pages ---------- */
    // visualizer-pages.js is loaded later and does the switching.
    const openLesson = (id) => window.dsaPages.lesson(id);
    const go = (page, arg) => window.dsaPages.go(page, arg);
    const refresh = () => { known = ids('dsa.notes.understood'); seen = ids('dsa.seen'); };
    function lessonButton(id, cls, reason) {
      const s = status(id);
      const b = button('gd-lesson ' + s + (cls ? ' ' + cls : ''), [el('i'), el('span', 'gd-name', nameOf(id)), reason && el('span', 'gd-reason', rich(reason))], () => openLesson(id));
      b.append(el('span', 'gd-sr', ', ' + SAY[s]));
      return b;
    }
    const chips = (list) => el('div', 'gd-chips', list.filter((id) => names.has(id)).map((id) => lessonButton(id, 'small')));

    /** Buttons that swap one view below them. */
    function views(label, list, chosen, onPick) {
      const row = el('div', 'gd-tabs'), box = el('div', 'gd-view');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', label);
      const pick = (id, quiet) => {
        const item = list.find((x) => x.id === id) || list[0];
        for (const b of row.children) b.setAttribute('aria-pressed', String(b.dataset.id === item.id));
        box.replaceChildren(item.draw());
        if (!quiet) onPick(item.id);
      };
      for (const x of list) { const b = button('', x.name, () => pick(x.id)); b.dataset.id = x.id; row.append(b); }
      pick(chosen, true);
      return [row, box];
    }

    /* ---------- roadmap ---------- */
    function drawRoadmap(arg) {
      let essential = saved.scope !== 'all';
      let at = stageOf(arg) ? arg : ''; // nothing chosen: every topic is on offer
      const root = el('div', 'gd-roadmap');
      const bar = el('div', 'gd-go');
      const detail = el('section', 'gd-stage');
      // The chosen topic stands between what it needs and what builds on it. Its definition and lessons follow, then all other topics.
      const SVG = 'http://www.w3.org/2000/svg', lines = document.createElementNS(SVG, 'svg');
      lines.setAttribute('class', 'rd-lines'); lines.setAttribute('aria-hidden', 'true');
      const zone = (cls, title) => { const name = heading('h4', title), list = el('ol'), note = el('p', 'rd-note'); return { name, list, note, node: el('section', 'rd-zone ' + cls, [name, note, list]) }; };
      const before = zone('rd-before', 'Prerequisites'), here = zone('rd-here', 'Your topic'), after = zone('rd-after', 'Followed by'), rest = zone('rd-rest', 'All other topics');
      const map = el('div', 'rd-map', [el('div', 'rd-flow', [lines, before.node, here.node, after.node]), detail, rest.node]);
      const said = el('p', 'gd-sr'); said.setAttribute('role', 'status');
      const cells = new Map(stages.map((s, i) => {
        const bar = el('i', 'rd-bar'), b = button('rd-card', [window.loadStar ? window.loadStar.icon(s.id) : '', el('span', 'rd-name', [el('small', '', 'Stage ' + (i + 1)), el('b', '', s.title)]), el('span', 'rd-count'), bar], () => pick(s.id));
        return [s.id, { b, li: el('li', '', b) }];
      }));
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
      /** What comes after a topic: the stages that need it, or else simply the next one in the order. */
      function followers(s) {
        const list = stages.filter((x) => x.needs.includes(s.id));
        return list.length ? { list, needed: true } : { list: stages.slice(stages.indexOf(s) + 1, stages.indexOf(s) + 2), needed: false };
      }
      function arrange() {
        const topic = stageOf(at);
        root.classList.toggle('open', !topic);
        map.firstChild.hidden = detail.hidden = !topic;
        rest.name.textContent = topic ? 'All other topics' : 'Where do you want to start?';
        if (!topic) { rest.list.replaceChildren(...stages.map((s) => cells.get(s.id).li)); rest.note.hidden = true; return; }
        const next = followers(topic), first = stages.filter((s) => topic.needs.includes(s.id));
        const put = (z, list, text) => { z.list.replaceChildren(...list.map((s) => cells.get(s.id).li)); z.list.hidden = !list.length; z.note.textContent = text || ''; z.note.hidden = !text; };
        put(before, first, first.length ? '' : 'Nothing. You can start here.');
        put(here, [topic]);
        put(after, next.list, next.needed ? '' : next.list.length ? 'No stage depends on this one. Next in the order:' : 'This is the last stage.');
        put(rest, stages.filter((s) => s !== topic && !first.includes(s) && !next.list.includes(s)));
        before.name.textContent = first.length === 1 ? 'Prerequisite' : 'Prerequisites';
      }
      function connect() {
        const flow = lines.parentNode;
        if (!at || !flow.offsetWidth) return;
        lines.setAttribute('viewBox', '0 0 ' + flow.offsetWidth + ' ' + flow.offsetHeight);
        // Offsets ignore the cards' movement, so the lines always lead to where a card comes to rest.
        const at2 = (x, side) => [x.offsetLeft + (side ? x.offsetWidth : 0), x.offsetTop + x.offsetHeight / 2];
        const mid = cells.get(at).b, into = at2(mid, 0), out = at2(mid, 1);
        const curve = ([x1, y1], [x2, y2], cls) => { const path = document.createElementNS(SVG, 'path'), m = (x1 + x2) / 2; path.setAttribute('d', 'M' + x1 + ' ' + y1 + 'C' + m + ' ' + y1 + ' ' + m + ' ' + y2 + ' ' + x2 + ' ' + y2); path.setAttribute('class', cls); return path; };
        lines.replaceChildren(...[...before.list.children].map((li) => curve(at2(li.firstChild, 1), into, 'in')), ...[...after.list.children].map((li) => curve(out, at2(li.firstChild, 0), 'out')));
      }
      const watch = new ResizeObserver(connect);
      watch.observe(map);
      let moves = [];
      function pick(id, focus) {
        if (id === at && !focus) { detail.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); detail.querySelector('h4').focus({ preventScroll: true }); return; }
        const cards = [...cells.values()].map((c) => c.b);
        const was = cards.map((b) => b.getBoundingClientRect()); // mid-flight positions count, so a quick second click does not jump
        for (const m of moves) m.cancel();
        moves = [];
        at = id;
        keep({ stage: id });
        draw();
        window.dsaPages.note('roadmap', id);
        said.textContent = stageOf(id).title + '. ' + before.name.textContent + ': ' + (stageOf(id).needs.map((x) => stageOf(x).title).join(', ') || 'none') + '. Followed by: ' + (followers(stageOf(id)).list.map((x) => x.title).join(', ') || 'nothing') + '.';
        if (focus) detail.querySelector('h4').focus({ preventScroll: true });
        else { cells.get(id).b.focus({ preventScroll: true }); map.firstChild.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); }
        if (calm.matches) return;
        const now = cards.map((b) => b.getBoundingClientRect());
        cards.forEach((b, i) => {
          const dx = was[i].left - now[i].left, dy = was[i].top - now[i].top;
          if (Math.abs(dx) + Math.abs(dy) > 1) moves.push(b.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,.75,.2,1)' }));
        });
        for (const x of [lines, before.name, after.name, before.note, after.note]) moves.push(x.animate([{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }], { duration: 620 }));
      }
      function scope(value) { essential = value; keep({ scope: value ? 'core' : 'all' }); draw(); }
      function draw() {
        const total = core.progress(stages, known, essential), go = core.next(stages, known, essential);
        const meter = el('progress');
        meter.max = total.total || 1;
        meter.value = total.done;
        meter.setAttribute('aria-label', 'Topics understood');
        const toggle = (value, name) => { const b = button('', [name, el('em', '', String(core.progress(stages, known, value).total))], () => { scope(value); bar.querySelector('[aria-pressed="true"]').focus(); }); b.setAttribute('aria-pressed', String(essential === value)); return b; };
        const group = el('div', 'gd-toggle', [toggle(true, 'Essential'), toggle(false, 'Everything')]);
        group.setAttribute('role', 'group');
        group.setAttribute('aria-label', 'Lessons shown');
        fill(bar, at && button('gd-link rd-all', '← All topics', () => window.dsaPages.go('roadmap')), go ? total.done > 0 && button('main gd-continue', ['Continue', el('span', '', nameOf(go.id))], () => openLesson(go.id)) : el('p', 'gd-all', essential ? 'The essential path is done. Everything else is open.' : 'Every lesson is understood.'),
          el('div', 'gd-meter', [el('span', '', total.done + ' of ' + total.total + ' understood'), meter]), group);
        const topic = stageOf(at);
        for (const s of stages) {
          const { b } = cells.get(s.id), n = core.progress([s], known, essential);
          b.className = 'rd-card' + (n.total && n.done === n.total ? ' full' : '');
          b.style.setProperty('--p', n.total ? 100 * n.done / n.total + '%' : '0%');
          b.querySelector('.rd-count').textContent = n.done + '/' + n.total;
          b.setAttribute('aria-label', 'Stage ' + (stages.indexOf(s) + 1) + ', ' + s.title + ', ' + n.done + ' of ' + n.total + ' understood');
          if (s.id === at) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
        }
        arrange();
        connect();
        if (!topic) return;
        const i = stages.indexOf(topic);
        const hidden = essential ? core.lessonsOf(topic).length - core.lessonsOf(topic, true).length : 0;
        const go2 = core.next([topic], known, essential);
        const title = heading('h4', topic.title);
        title.className = 'gd-sr'; // the card above already shows it
        fill(detail, title,
          el('div', 'gd-stage-text', [
            topic.what && el('div', 'rd-what', [el('h5', '', 'What it is'), p(topic.what)]),
            el('div', '', [el('h5', '', 'Why it comes here'), p(topic.why)]),
            topic.gate && el('div', 'gd-call gate', [el('h5', '', 'Move on when you can answer'), p(topic.gate)]),
            go2 && (!total.done || !go || go.stage !== topic.id) && button('main', [core.progress([topic], known, essential).done ? 'Continue here' : 'Start here'], () => openLesson(go2.id)),
          ]),
          el('div', 'gd-parts', [el('h5', 'rd-title', 'Lessons in this topic'), ...topic.parts.map((x) => {
            const list = x.lessons.filter((l) => !essential || l.core);
            return list.length > 0 && el('div', 'gd-part', [el('h5', '', x.title), el('ol', '', list.map((l) => el('li', '', lessonButton(l.id, !essential && l.core ? 'core' : ''))))]);
          }), hidden > 0 && button('gd-more', hidden + ' more in this stage', () => { scope(false); detail.querySelector('h4').focus({ preventScroll: true }); })]),
          el('div', 'gd-step', [i > 0 && button('turn', '←', () => pick(stages[i - 1].id, true), 'Previous stage: ' + stages[i - 1].title), i < stages.length - 1 && button('turn', '→', () => pick(stages[i + 1].id, true), 'Next stage: ' + stages[i + 1].title)]),
        );
      }
      draw();
      root.append(head('Roadmap', 'Choose any topic to see what it needs first and what it leads to.'), bar, map, said);
      root.leave = () => watch.disconnect();
      return root;
    }

    /* ---------- limits ---------- */
    let size = 200000;
    function drawLimits() {
      const field = el('input'), slide = el('input'), error = el('p', 'gd-error');
      field.id = 'gd-n'; field.type = 'text'; field.autocomplete = 'off'; field.spellcheck = false; field.setAttribute('aria-describedby', 'gd-n-error');
      error.id = 'gd-n-error';
      error.setAttribute('role', 'alert');
      slide.type = 'range'; slide.min = '0'; slide.max = '18'; slide.step = '0.05'; slide.setAttribute('aria-label', 'Size n on a logarithmic scale');
      const label = el('label', '', 'Largest n'); label.htmlFor = 'gd-n';
      const bars = core.GROWTH.map((g) => {
        const fill = el('i'), steps = el('span', 'gd-ops'), t = el('span', 'gd-time'), says = el('span', 'gd-says');
        const track = el('span', 'gd-track', fill);
        track.setAttribute('aria-hidden', 'true');
        return { g, fill, steps, t, says, row: el('li', '', [el('span', 'gd-g', rich(g.name)), track, steps, t, says]) };
      });
      const rows = core.LIMITS.map((l) => {
        const cell = (name, kids, cls) => { const td = el('td', cls, kids); td.dataset.name = name; return td; };
        const th = el('th', '', l.n); th.scope = 'row';
        return { l, tr: el('tr', '', [th, cell('Bound', el('b', '', rich('O(' + l.cost + ')'))), cell('Arithmetic', rich(l.sum)), cell('Typical technique', [p(l.use), chips(l.lessons)])]) };
      });
      const SAYS = { fits: 'fits', tight: 'borderline', slow: 'too slow' };
      const human = (n) => (n < 1e6 ? n.toLocaleString('en').replace(/,/g, ' ') : core.count(Math.log10(n)));
      function draw(from) {
        if (from !== field) field.value = human(size);
        if (from !== slide) slide.value = String(Math.log10(size));
        slide.setAttribute('aria-valuetext', human(size));
        for (const b of bars) {
          const e = b.g.ops(size), v = core.verdict(e);
          b.row.className = v;
          b.fill.style.setProperty('--w', Math.min(100, Math.max(0.6, 100 * e / 18)) + '%');
          b.steps.replaceChildren(...rich(core.count(e)));
          b.t.textContent = core.time(e);
          b.says.textContent = SAYS[v];
        }
        const hit = rows.find((r) => size <= r.l.max);
        for (const r of rows) { r.tr.classList.toggle('on', r === hit); if (r === hit) r.tr.setAttribute('aria-current', 'true'); else r.tr.removeAttribute('aria-current'); }
      }
      field.addEventListener('input', () => {
        const n = core.readN(field.value.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (s) => '^' + [...s].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')));
        error.textContent = n === null ? 'Write a number from 1 to 10^18, for example 200000, 2e5 or 10^5.' : '';
        field.toggleAttribute('aria-invalid', false);
        if (n === null) { field.setAttribute('aria-invalid', 'true'); return; }
        size = n;
        draw(field);
      });
      slide.addEventListener('input', () => { const v = 10 ** Number(slide.value), k = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 1); size = Math.max(1, Math.round(v / k) * k); error.textContent = ''; field.removeAttribute('aria-invalid'); draw(slide); });
      const list = el('ol', 'gd-bars', bars.map((b) => b.row));
      list.setAttribute('aria-label', 'Steps and time for each bound');
      const table = el('table', '', [el('thead', '', el('tr', '', ['Limit', 'Bound', 'Arithmetic', 'Typical technique'].map((t) => { const th = el('th', '', t); th.scope = 'col'; return th; }))), el('tbody', '', rows.map((r) => r.tr))]);
      draw();
      return el('div', 'gd-limits', [
        head('Limits', 'Compiled C++ does about 10^8 simple steps in a second. Put the largest n into a bound: up to 10^8 it fits, up to 10^9 only a tight loop over an array has a chance, above that the idea is wrong and no tuning saves it.'),
        el('div', 'gd-size', [el('div', '', [label, field]), slide, error]), list,
        el('p', 'gd-foot', 'The line marks 10⁸. The scale is logarithmic: each step to the right is a factor, not a sum.'),
        el('h4', '', 'From the limit to the technique'), el('div', 'gd-table', table),
        el('h4', '', 'What the arithmetic leaves out'), el('dl', 'gd-dl', core.CAVEATS.map(([a, b]) => el('div', '', [el('dt', '', a), el('dd', '', rich(b))]))),
      ]);
    }

    /* ---------- complexity ---------- */
    function bars(values, names, label) {
      const top = Math.max(...values);
      const box = el('div', 'gd-chart', values.map((v, i) => { const b = el('span', v === top ? 'peak' : '', [el('i'), el('small', '', names[i])]); b.style.setProperty('--h', String(Math.round(104 * v / top))); return b; }));
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', label);
      return box;
    }
    let call = { a: 2, b: 2, k: 1, p: 0 };
    function calculator() {
      const out = el('div', 'gd-out');
      out.setAttribute('role', 'status');
      const chart = el('div');
      const inputs = {};
      const make = (key, name, step) => {
        const i = el('input'), l = el('label', '', rich(name));
        i.type = 'number'; i.step = step; i.id = 'gd-m-' + key; l.htmlFor = i.id;
        i.addEventListener('input', () => { call = { ...call, [key]: i.value === '' ? NaN : Number(i.value) }; draw(); });
        inputs[key] = i;
        return el('div', '', [l, i]);
      };
      const write = () => { for (const k of Object.keys(inputs)) inputs[k].value = String(call[k]); };
      function draw() {
        const r = core.master(call.a, call.b, call.k, call.p);
        if (r.error) { out.replaceChildren(el('p', 'gd-error', r.error)); chart.replaceChildren(); return; }
        const num = (x) => String(Math.round(x * 1000) / 1000);
        out.replaceChildren(
          el('p', 'gd-bound', ['T(n) = Θ(', ...rich(r.bound), ')']),
          p('Ratio of two levels: a / b^{k} = ' + num(r.ratio) + '. Critical exponent: log_b a = ' + num(r.c) + (Math.abs(r.c - call.k) < 1e-9 ? ' = k' : r.c > call.k ? ' > k' : ' < k') + '. The work sits in ' + r.where + '.'), p(r.why));
        chart.replaceChildren(bars(r.levels, ['root', '1', '2', '3', '4', '5', 'leaves'], 'Work per level for n = b to the power 6. The most expensive part: ' + r.where + '.'), el('p', 'gd-foot', 'Work per level of the call tree for n = b⁶'));
      }
      const box = el('div', 'gd-calc', [
        el('p', 'gd-math', rich('T(n) = a·T(n/b) + Θ(n^{k}·log^{p} n)')),
        el('div', 'gd-fields', [make('a', 'a, number of calls', '1'), make('b', 'b, shrink factor', '1'), make('k', 'k, power of n outside', '0.5'), make('p', 'p, power of the log', '1')]),
        el('div', 'gd-tries', core.PRESETS.map(([name, a, b, k, q]) => button('', name, () => { call = { a, b, k, p: q }; write(); draw(); }))), out, chart]);
      write();
      draw();
      return box;
    }
    function drawCost() {
      const list = core.COST.map((c) => ({ id: c.id, name: { loops: 'Loops', tree: 'Recursion', master: 'Master theorem', amortised: 'Amortised' }[c.id], draw: () => el('article', 'gd-topic', [
        el('h4', '', c.title), p(c.lead, 'gd-lead'), c.calc && calculator(),
        c.steps && el('ol', 'gd-steps', c.steps.map(([text, math]) => el('li', '', [p(text), math && el('p', 'gd-math', rich(math))]))),
        c.code && code(c.code),
        c.chart && el('div', '', [bars(core.pushes(17), Array.from({ length: 17 }, (_, i) => String(i + 1)), 'Cost of push 1 to 17. Pushes 2, 3, 5, 9 and 17 cost 2, 3, 5, 9 and 17, all others cost 1.'), el('p', 'gd-foot', 'Cost of each push into a doubling array. The gaps grow as fast as the peaks.')]),
        c.worked && el('div', 'gd-call worked', [el('h5', '', 'Worked example'), ...c.worked.map((t) => p(t))]),
        el('div', 'gd-call check', [el('h5', '', 'Where it breaks'), el('ul', '', c.breaks.map((t) => el('li', '', rich(t))))]),
        chips(c.lessons)]) }));
      return el('div', 'gd-cost', [head('Complexity from first principles', 'Four ways to count. Every bound in the lessons comes from one of them.'), ...views('Ways to count', list, saved.cost, (id) => keep({ cost: id }))]);
    }

    /* ---------- C++ ---------- */
    const WORDS = /(\/\/.*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(return|for|if|else|while|const|struct|operator|auto|true|false)\b|\b(int|long|void|bool|char|double|unsigned|size_t|vector|string|map|set|stack|pair|greater|priority_queue|unordered_map|unordered_set)\b|\b(0x[0-9A-F]+ULL|\d+(?:LL)?)\b/g;
    function code(text, cls, label) {
      const pre = el('pre', 'gd-code' + (cls ? ' ' + cls : ''));
      let at = 0;
      for (const m of text.matchAll(WORDS)) {
        pre.append(text.slice(at, m.index), el('span', m[1] ? 'w-note' : m[2] ? 'w-text' : m[3] ? 'w-key' : m[4] ? 'w-type' : 'w-num', m[0]));
        at = m.index + m[0].length;
      }
      pre.append(text.slice(at));
      pre.tabIndex = 0;
      pre.setAttribute('role', 'group');
      pre.setAttribute('aria-label', label || 'C++ code');
      return pre;
    }
    function trap(t) {
      const fix = el('div', 'gd-fix', [el('strong', '', t.title), p(t.fault), code(t.good, 'good', 'Corrected code'), p(t.also, 'gd-also')]);
      fix.id = 'gd-fix-' + t.id;
      fix.hidden = true;
      const b = button('', 'What goes wrong?', () => { fix.hidden = !fix.hidden; b.setAttribute('aria-expanded', String(!fix.hidden)); b.textContent = fix.hidden ? 'What goes wrong?' : 'Hide the answer'; });
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-controls', fix.id);
      return el('article', 'gd-trap', [el('h5', '', t.name), code(t.bad, 'bad', 'Code with a fault'), b, fix]);
    }
    function drawCpp() {
      const table = () => {
        const cols = ['Container', 'Read', 'Change', 'What a change invalidates'];
        return el('div', '', [el('div', 'gd-table', el('table', '', [el('thead', '', el('tr', '', cols.map((c) => { const th = el('th', '', c); th.scope = 'col'; return th; }))),
          el('tbody', '', core.CONTAINERS.map((r) => el('tr', '', r.map((c, i) => { const x = el(i ? 'td' : 'th', '', i ? rich(c) : el('code', '', c)); if (i) x.dataset.name = cols[i]; else x.scope = 'row'; return x; }))))])),
        el('div', 'gd-call check', [el('h5', '', 'How to choose'), p('Start with `vector`. It wins far beyond what the bounds say, because its elements stand next to each other in memory. Take `unordered_map` for lookup alone, `map` or `set` when you need order or neighbours, `priority_queue` when only the extreme counts, `deque` when both ends move. `list` is right only when you hold iterators and splice, as in an LRU cache.')])]);
      };
      const list = [
        { id: 'traps', name: 'Traps', draw: () => el('div', '', [p('Eight fragments that compile and pass the samples. Find the fault before you open the answer.', 'gd-lead'), el('div', 'gd-grid', core.TRAPS.map(trap))]) },
        { id: 'containers', name: 'Containers', draw: table },
        { id: 'idioms', name: 'Idioms', draw: () => el('div', 'gd-idioms', core.IDIOMS.map((x) => el('article', '', [el('h5', '', x.title), code(x.code), p(x.note)]))) },
      ];
      return el('div', 'gd-cpp', [head('C++ for DSA', 'What the containers cost, what a change does to your iterators, and the faults that no compiler reports.'), ...views('Parts of the C++ page', list, saved.cpp, (id) => keep({ cpp: id }))]);
    }

    /* ---------- working in VS Code ---------- */
    function drawWork() {
      const keys = (k) => el('span', 'gd-keys', [el('kbd', '', 'Alt+D'), el('kbd', 'hot', k)]);
      const PLACES = { roadmap: ['Roadmap', 'roadmap'], finder: ['Pattern tree', 'patterns'], limits: ['Limits', 'guide', 'limits'], cost: ['Complexity', 'guide', 'cost'], cpp: ['C++', 'guide', 'cpp'] };
      const jump = (id) => id && button('gd-link', 'Open ' + PLACES[id][0], () => go(PLACES[id][1], PLACES[id][2]));
      const loop = el('ol', 'gd-loop', core.LOOP.map(([k, name, text, to]) => el('li', k ? '' : 'plain', [el('div', '', [k ? keys(k) : el('span', 'gd-keys', el('kbd', '', 'no key')), el('h5', '', name)]), p(text), jump(to)])));
      const list = core.SYMPTOMS.map((s, i) => ({ id: String(i), name: s.name, draw: () => el('ol', 'gd-do', s.do.map(([k, text, to]) => el('li', '', [k ? el('kbd', 'hot', k) : el('span', 'gd-dash', ''), el('div', '', [p(text), jump(to)])]))) }));
      return el('div', 'gd-work', [
        head('One problem in VS Code', 'Press Alt+D, let go, then press the letter.' + (vscode ? '' : ' The keys work in VS Code. This page runs in a browser, where lessons and notes are the same.')), loop,
        el('h4', '', 'What happened?'), ...views('What happened?', list, saved.work, (id) => keep({ work: id })),
        el('h4', '', 'A rhythm'), p(core.WEEK, 'gd-why')]);
    }

    /* ---------- how the site works ---------- */
    function drawStart() {
      const link = (text, page) => button('gd-link', text, () => go(page));
      const part = (name, kids) => el('section', 'gd-how', [el('h4', '', name), ...kids]);
      const keys = [['Space', 'Play or pause'], ['← →', 'One step back or forward'], ['Home End', 'First or last step'], ['[ ]', 'Previous or next topic'], ['P', 'Predict: guess the next step before you see it'], ['/', 'Search from anywhere']];
      return el('div', 'gd-start', [
        head('How to use this site', 'Every topic has one page: an animation, notes in plain words, the C++ code and questions to practise on.'),
        part('Where to begin', [el('ul', 'gd-where', [
          el('li', '', [p('You are new to algorithms, or you want an order to follow.'), link('Roadmap', 'roadmap')]),
          el('li', '', [p('You are stuck on a problem and do not know which algorithm it wants.'), link('Pattern tree', 'patterns')]),
          el('li', '', [p('You know the name of the topic.'), link('Topics', 'topics')]),
          el('li', '', [p('You want questions, by difficulty or by topic.'), link('Practice', 'practice')])])]),
        part('How to study one topic', [el('ol', 'gd-study', [
          ['Open Notes and read "Start here"', 'It explains the idea with an everyday picture and a small example, without assuming that you know the topic.'],
          ['Play the animation', 'Each step says what happens and why. Slow it down, step by hand, or put in your own numbers.'],
          ['Open Code', 'Change the input and press Run. Follow the highlighted C++ line and the variables. Drag the divider to resize the panel.'],
          ['Predict', 'Play it a second time and guess each step first. Whatever you guess wrong is the part to read again.'],
          ['Solve', 'Open a question under "Practice on LeetCode". Those where the topic is the main idea come first, easy ones on top.'],
          ['Mark it as understood', 'The button is under the notes. The roadmap counts it.'],
        ].map(([name, text]) => el('li', '', [el('h5', '', name), p(text)])))]),
        part('Keys', [el('dl', 'gd-keylist', keys.flatMap(([k, t]) => [el('dt', '', k.split(' ').map((x) => el('kbd', '', x))), el('dd', '', t)]))]),
        part('Your progress', [p('Ticks, saved topics and solved questions are kept in this browser only. Nothing is sent anywhere, and clearing the browser data removes them.')]),
      ]);
    }

    const PARTS = [['start', 'How to use', drawStart], ['limits', 'Limits', drawLimits], ['cost', 'Complexity', drawCost], ['cpp', 'C++', drawCpp]];
    if (vscode) PARTS.push(['work', 'In VS Code', drawWork]);
    return { core, el, button, rich, fill, p, head, heading, names, nameOf, stages, ids, load, store, saved, keep, refresh, lessonButton, chips, vscode, PARTS, drawRoadmap, status: (id) => status(id), known: () => known };
  }
})();
