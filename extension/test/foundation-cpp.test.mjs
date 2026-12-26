// Compiles the C++ shown for the foundation lessons once, runs it on seeded inputs and compares every answer with the animation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const core = createRequire(import.meta.url)('../media/visualizer.js');
const GROUPS = ['Sorting', 'Search and pointers', 'Linked list', 'Trees', 'Containers', 'Range queries', 'DP and backtracking', 'Bit manipulation',
  'Greedy and scheduling', 'Games and puzzles', 'Numerical methods', 'Combinatorics', 'Algebra'];
// Topics merged from fragments have their own C++ comparison in the *-lessons.test.mjs files.
const source = readFileSync(new URL('../media/visualizer.js', import.meta.url), 'utf8'), later = source.slice(source.indexOf('/* === '));
const lessons = core.algorithms.filter((a) => GROUPS.includes(a.group) && !later.includes(`lesson('${a.id}'`));
const J = JSON.stringify;
const CASES = 30;
const NULL = 2000000001;

// Fixed seed, so a failure can be repeated.
let seed = 20261225;
const random = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
const list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const ints = (n, lo, hi) => list(n, () => int(lo, hi));
const pick = (a) => a[int(0, a.length - 1)];
const text = (n, alphabet) => list(n, () => pick(Array.from(alphabet))).join('');
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const distinct = (n, lo, hi) => { const s = new Set(); while (s.size < n) s.add(int(lo, hi)); return [...s]; };
const span = (n) => { const l = int(0, n - 1); return { l, r: int(l, n - 1) }; };
const spans = (count, n) => list(count, () => { const { l, r } = span(n); return [l, r]; });
const BIG = 1000000000;
// Mostly small values with many ties, sometimes the largest magnitudes that the page accepts.
const numbers = (max) => ints(int(1, max), ...pick([[-9, 9], [-50, 50], [0, 3], [-BIG, BIG]]));
const treeText = (max, unique) => {
  const n = int(1, max), values = unique ? distinct(n, -99, 99) : ints(n, -9, 9), out = [values[0]];
  for (let made = 1, open = 1; made < n && open > 0; open--) for (let side = 0; side < 2 && made < n; side++) {
    if (random() < 0.3 && !(open === 1 && side === 1)) out.push(null); else { out.push(values[made++]); open++; }
  }
  return out;
};
const wins = (rows, cols) => list(int(0, rows * cols), () => [int(0, rows - 1), int(0, cols - 1)]);

// The picture of a finished search tree as sorted "parent>child" pairs.
const shape = (steps, view) => { const p = view(steps[steps.length - 1]); return p.edges.map((e) => [Number(p.nodes[e.a].v), Number(p.nodes[e.b].v)]).sort((x, y) => x[0] - y[0] || x[1] - y[1]); };
const net = (s) => s.view.find((p) => p.t === 'net');

const nums = (max, edge = []) => ({ gen: () => ({ nums: numbers(max) }), edge: [[0], [7], [5, 5, 5], [2, 1], [1, 2, 3, 4], [4, 3, 2, 1], [-BIG, BIG], ...edge].map((x) => ({ nums: x })) });
const sort = (call) => ({ ...nums(40), cpp: `auto a=H::ints(); ${call}; H::out(a);` });
const query = (call, edge = []) => ({ cpp: `auto a=H::ints(); int l=H::num(),r=H::num(); H::out(${call});`, edge: [{ nums: [5], l: 0, r: 0 }, { nums: [BIG, BIG, BIG], l: 0, r: 2 }, { nums: [-BIG, -BIG], l: 1, r: 1 }, ...edge], gen: () => { const a = numbers(24); return { nums: a, ...span(a.length) }; } });
const walk = (call) => ({ cpp: `TreeNode* t=H::tree<TreeNode>(); ${call}`, gen: () => ({ root: treeText(40) }), edge: [{ root: [null] }, { root: [1] }, { root: [1, null, 2, null, 3] }, { root: [1, 2, null, 3] }, { root: [4, 4, 4] }] });
const number = (cpp, lo, hi, edge = [lo, hi]) => ({ cpp: `int n=H::num(); H::out(${cpp});`, gen: () => ({ n: int(lo, hi) }), edge: edge.map((n) => ({ n })) });
const pair = (cpp, a, b, edge) => ({ cpp: `int a=H::num(),b=H::num(); H::out(${cpp});`, gen: () => ({ a: int(...a), b: int(...b) }), edge });
const jobs = (cpp) => ({ cpp: `auto a=H::pairs(); ${cpp}`, gen: () => ({ edges: list(int(1, 18), () => [int(1, pick([9, 10000])), int(1, pick([20, 10000]))]) }), edge: [{ edges: [[1, 1]] }, { edges: [[5, 1]] }, { edges: [[2, 2], [2, 2], [2, 2]] }, { edges: list(18, () => [10000, 10000]) }] });

/* id: { cpp: reads the inputs in field order, calls the shown code and prints JSON; gen: random inputs; edge: fixed inputs;
   js: what the C++ is expected to print (default: the result); near: allowed relative error }. Inputs rejected by the page are skipped. */
const T = {
  bubble: sort('bubbleSort(a)'), insertion: sort('insertionSort(a)'), selection: sort('selectionSort(a)'),
  merge: sort('mergeSort(a,0,int(a.size())-1)'), quick: sort('quickSort(a,0,int(a.size())-1)'), heapsort: sort('heapSort(a)'),
  'counting-sort': { cpp: 'auto a=H::ints(); countingSort(a); H::out(a);', gen: () => { const base = pick([0, -BIG, BIG - 40, -20]); return { nums: ints(int(1, 24), base, base + 40) }; }, edge: [{ nums: [5] }, { nums: [-3, -3] }] },
  'binary-search': { cpp: 'auto a=H::ints(); int t=H::num(); H::out(lowerBound(a,t));', gen: () => { const a = numbers(40).sort((x, y) => x - y); return { nums: a, target: pick([pick(a), pick(a) + 1, int(-12, 12)]) }; }, edge: [[[1], 0], [[1], 1], [[1], 2], [[2, 2, 2], 2]].map(([n, target]) => ({ nums: n, target })) },
  'two-pointers': { cpp: 'auto a=H::ints(); int t=H::num(); H::out(pairSum(a,t));', gen: () => { const a = numbers(40).sort((x, y) => x - y); return { nums: a, target: random() < 0.6 ? pick(a) + pick(a) : int(-20, 20) }; }, edge: [{ nums: [1], target: 2 }, { nums: [BIG, BIG], target: 2 * BIG }, { nums: [-BIG, -BIG], target: -2 * BIG }, { nums: [BIG, BIG], target: 5 }] },
  'sliding-window': { cpp: 'H::out(longestUnique(H::text()));', gen: () => ({ s: text(int(1, 40), pick(['ab', 'abcdef', 'aé😀 z', 'abcdefghijklmnopqrstuvwxyz'])) }), edge: ['a', 'abba', 'aaaa', '😀a😀'].map((s) => ({ s })) },
  'prefix-sums': query('rangeSum(a,l,r)'), 'monotonic-stack': { ...nums(40), cpp: 'auto a=H::ints(); H::out(nextGreater(a));' },
  mex: { ...nums(24, [[0, 1, 2], [-1]]), cpp: 'H::out(mex(H::ints()));' },
  'linear-search': { cpp: 'auto a=H::ints(); int t=H::num(); H::out(firstIndex(a,t));', gen: () => { const a = numbers(24); return { nums: a, target: pick([pick(a), 3]) }; }, edge: [{ nums: [1], target: 1 }, { nums: [1], target: 2 }, { nums: [4, 4], target: 4 }] },
  quickselect: { cpp: 'auto a=H::ints(); int k=H::num(); H::out(selectK(a,k));', gen: () => { const a = numbers(24); return { nums: a, k: int(1, a.length) }; }, edge: [{ nums: [1], k: 1 }, { nums: [3, 3, 3], k: 2 }, { nums: [1, 2, 3], k: 3 }, { nums: [3, 2, 1], k: 1 }] },
  'ternary-search': { cpp: 'H::out(peak(H::ints()));', gen: () => { const a = distinct(int(1, 24), -99, 99).sort((x, y) => x - y), cut = int(0, a.length - 1), right = a.slice(0, -1).filter((_, i) => i % 5 < cut % 5); return { nums: a.filter((x) => !right.includes(x)).concat(right.reverse()) }; }, edge: [[1], [1, 2], [2, 1], [1, 2, 3, 4, 5], [5, 4, 3, 2, 1], [1, 3, 2, 1]].map((x) => ({ nums: x })) },
  compression: { ...nums(24), cpp: 'H::out(compress(H::ints()));' },
  'reverse-list': { gen: () => ({ head: numbers(40) }), edge: [[1], [1, 2], [3, 3, 3]].map((head) => ({ head })), cpp: 'vector<int> out; for(auto p=::reverse_head(H::list<ListNode>(H::ints(),-1));p;p=p->next) out.push_back(p->val); H::out(out);' },
  'floyd-cycle': { cpp: 'auto a=H::ints(); int pos=H::num(); auto h=H::list<ListNode>(a,pos); auto hit=detectCycle(h); int i=-1; if(hit) for(i=0;h!=hit;h=h->next) ++i; H::out(i);', gen: () => { const a = ints(int(1, 24), 0, 9); return { head: a, pos: int(-1, a.length - 1) }; }, edge: [[1, -1], [1, 0], [2, 0], [2, 1], [24, 23], [24, 0]].map(([n, pos]) => ({ head: list(n, (i) => i), pos })) },
  'doubly-linked-list': { cpp: 'auto a=H::ints(); int i=H::num(); H::out(eraseAt(a,i));', gen: () => { const a = numbers(24); return { nums: a, index: int(0, a.length - 1) }; }, edge: [{ nums: [1], index: 0 }, { nums: [1, 2], index: 0 }, { nums: [1, 2], index: 1 }] },
  'bst-insert': { ...nums(31), cpp: 'TreeNode* t=nullptr; for(int x:H::ints()) t=insert(t,x); vector<int> v; H::inorder(t,v,[](TreeNode* q){return q->val;}); vector<pair<int,int>> e; H::edges(t,e,[](TreeNode* q){return q->val;}); H::out(make_pair(v,e));', js: (r) => [r.result, shape(r.steps, net)] },
  'tree-inorder': walk('vector<int> v; inorder(t,v); H::out(v);'), 'tree-preorder': walk('vector<int> v; preorder(t,v); H::out(v);'), 'tree-postorder': walk('vector<int> v; postorder(t,v); H::out(v);'), 'tree-levelorder': walk('H::out(levels(t));'),
  heap: { cpp: 'vector<int> h,p; for(int x:H::ints()) push(h,x); for(int k=H::num();k>0;--k) p.push_back(pop(h)); H::out(make_pair(h,p));', gen: () => { const a = numbers(31); return { nums: a, pops: int(0, a.length) }; }, edge: [{ nums: [1], pops: 1 }, { nums: [1], pops: 0 }, { nums: [2, 2, 2], pops: 3 }], js: (r) => [r.result.heap, r.result.popped] },
  trie: { cpp: 'Node root; for(auto& w:H::words()) insert(&root,w); vector<string> all; int count=0; function<void(Node*,string)> go=[&](Node* p,string s){ ++count; if(p->end) all.push_back(s); for(int i=0;i<26;++i) if(p->next[i]) go(p->next[i],s+char(97+i)); }; go(&root,""); H::out(make_pair(all,count));', gen: () => ({ words: list(int(1, 12), () => text(int(1, 6), pick(['ab', 'abcz']))) }), edge: [['a'], ['a', 'a'], ['abc', 'ab', 'a'], ['zzzzzzzzzz']].map((words) => ({ words })), js: (r) => [[...r.result.words].sort(), r.result.nodes] },
  lca: { cpp: 'TreeNode* t=H::tree<TreeNode>(); int a=H::num(),b=H::num(); H::out(lca(t,a,b)->val);', gen: () => { const root = treeText(40, true), v = root.filter((x) => x !== null); return { root, a: pick(v), b: pick(v) }; }, edge: [{ root: [1], a: 1, b: 1 }, { root: [1, 2], a: 1, b: 2 }] },
  'binary-lifting': { cpp: 'auto p=H::ints(); int u=H::num(),v=H::num(); H::out(ancestor(p,u,v));', gen: () => { const n = int(1, 24), deep = random() < 0.4; return { nums: list(n, (i) => (i ? int(deep ? Math.max(0, i - 2) : 0, i - 1) : 0)), u: int(0, n - 1), v: int(0, n - 1) }; }, edge: [{ nums: [0], u: 0, v: 0 }, { nums: [0, 0], u: 0, v: 1 }, { nums: list(24, (i) => Math.max(0, i - 1)), u: 23, v: 0 }] },
  treap: { cpp: 'Node* t=nullptr; auto a=H::ints(),p=H::ints(); for(int i=0;i<int(a.size());++i) insert(t,a[i],p[i]); vector<pair<int,int>> e; H::edges(t,e,[](Node* q){return q->key;}); H::out(make_pair(t->key,e));', gen: () => { const n = int(1, 18); return { nums: distinct(n, -50, 50), priorities: ints(n, 0, pick([3, 99])) }; }, edge: [{ nums: [1], priorities: [1] }, { nums: [1, 2, 3], priorities: [1, 2, 3] }, { nums: [1, 2, 3], priorities: [5, 5, 5] }], js: (r) => [r.result, shape(r.steps, net)] },
  prufer: { cpp: 'int n=H::num(); H::out(encode(H::graph(n,H::pairs(),true)));', gen: () => { const n = int(2, 12), name = shuffle(list(n, (i) => i)); return { n, edges: list(n - 1, (i) => [name[i + 1], name[int(0, i)]]) }; }, edge: [{ n: 2, edges: [[0, 1]] }, { n: 4, edges: [[3, 0], [3, 1], [3, 2]] }] },
  avl: { ...nums(20), cpp: 'AVL t; int root=t.build(H::ints()); vector<vector<int>> v; for(auto& q:t.t) v.push_back({q.key,q.l,q.r,q.h}); H::out(make_pair(root,v));', js: (r) => [r.result.root, r.result.nodes.map((q) => [q.x, q.l, q.r, q.h])] },
  'randomized-heap': { cpp: 'auto a=H::ints(); MeldHeap h(H::num()); H::out(h.drain(a));', gen: () => ({ nums: numbers(18), seed: int(1, 100000) }), edge: [{ nums: [1], seed: 1 }, { nums: [2, 2, 2], seed: 100000 }] },
  stack: { ...nums(24), cpp: 'H::out(drain(H::ints()));' }, queue: { ...nums(24), cpp: 'H::out(drain(H::ints()));' },
  // track() returns nothing, so a recording stack stands in for std::stack.
  'min-stack': { ...nums(24), before: 'vector<pair<int,int>> seen; template<class V> struct stack: std::stack<V> { void push(const V& v) { seen.push_back(v); std::stack<V>::push(v); } };', cpp: 'seen.clear(); track(H::ints()); H::out(seen);', js: (r) => r.steps.filter((s) => s.note.startsWith('Push')).map((s) => s.view.map((p) => Number(p.a[p.a.length - 1]))) },
  'min-queue': { cpp: 'auto a=H::ints(); int k=H::num(); H::out(minima(a,k));', gen: () => { const a = numbers(24); return { nums: a, k: int(1, a.length) }; }, edge: [{ nums: [1], k: 1 }, { nums: [2, 2, 2], k: 2 }, { nums: [3, 2, 1], k: 3 }] },
  frequency: { ...nums(24), cpp: 'auto m=countKeys(H::ints()); map<int,int> s(m.begin(),m.end()); H::out(vector<pair<int,int>>(s.begin(),s.end()));', js: (r) => (r.result instanceof Map ? [...r.result] : Object.entries(r.result)).map(([k, v]) => [Number(k), v]).sort((x, y) => x[0] - y[0]) },
  brackets: { cpp: 'auto s=H::text(); H::out(balanced(string(s.begin(),s.end())));', gen: () => { let s = ''; const open = []; for (let i = int(1, 12); i; i--) if (open.length && random() < 0.5) s += { '(': ')', '[': ']', '{': '}' }[open.pop()]; else { const c = pick(['(', '[', '{']); open.push(c); s += c; } while (open.length) s += { '(': ')', '[': ']', '{': '}' }[open.pop()]; return { s: random() < 0.5 ? s : s.slice(0, -1) + pick(['(', ')', ']', '}']) }; }, edge: ['(', ')', '([)]', '()', ')(', '(()'].map((s) => ({ s })) },
  'hash-probing': { cpp: 'auto a=H::ints(); auto v=insertKeys(a,H::num()); vector<vector<int>> o; for(auto& p:v) o.push_back(p.first?vector<int>{p.second}:vector<int>()); H::out(o);', gen: () => { const m = int(1, 24); return { nums: ints(int(1, m), ...pick([[-30, 30], [-BIG, BIG]])), m }; }, edge: [{ nums: [1], m: 1 }, { nums: [-1, -8, 6], m: 7 }], js: (r) => (r.result ? r.result.map((x) => (x === null ? [] : [x])) : 'overflow') },
  fenwick: query('range(a,l,r)'), 'segment-tree': query('query(a,l,r)'), 'sparse-table': query('rmq(a,l,r)'), 'sqrt-decomposition': query('blocks(a,l,r)'),
  'difference-array': { cpp: 'int n=H::num(); H::out(coverage(n,H::pairs()));', gen: () => { const n = int(1, 40); return { n, edges: spans(int(1, 20), n) }; }, edge: [{ n: 1, edges: [[0, 0]] }, { n: 5, edges: [[0, 4], [4, 4]] }, { n: 3, edges: [] }] },
  'lazy-segment-tree': { cpp: 'auto a=H::ints(); auto e=H::pairs(); auto d=H::ints(); int l=H::num(),r=H::num(),n=a.size(); LazyTree t(n); t.build(a,1,0,n-1); for(int i=0;i<int(e.size());++i) t.range(1,0,n-1,e[i].first,e[i].second,true,d[i]); H::out(t.range(1,0,n-1,l,r,false));', gen: () => { const a = numbers(16), q = int(1, 12); return { nums: a, edges: spans(q, a.length), deltas: ints(q, ...pick([[-9, 9], [-BIG, BIG]])), ...span(a.length) }; }, edge: [{ nums: [1], edges: [[0, 0]], deltas: [-1], l: 0, r: 0 }] },
  'persistent-tree': { cpp: 'auto a=H::ints(),p=H::ints(),d=H::ints(); int v=H::num(),l=H::num(),r=H::num(); Persistent t; H::out(t.run(a,p,d,v,l,r));', gen: () => { const a = numbers(16), q = int(1, 12); return { nums: a, positions: ints(q, 0, a.length - 1), deltas: ints(q, ...pick([[-9, 9], [-BIG, BIG]])), version: int(0, q), ...span(a.length) }; }, edge: [{ nums: [1], positions: [0], deltas: [5], version: 0, l: 0, r: 0 }, { nums: [1], positions: [0], deltas: [5], version: 1, l: 0, r: 0 }] },
  'fenwick-updates': { cpp: 'auto a=H::ints(),p=H::ints(),d=H::ints(); int l=H::num(),r=H::num(); H::out(updatedSum(a,p,d,l,r));', gen: () => { const a = numbers(16), q = int(1, 12); return { nums: a, positions: ints(q, 0, a.length - 1), deltas: ints(q, ...pick([[-9, 9], [-BIG, BIG]])), ...span(a.length) }; }, edge: [{ nums: [1], positions: [0], deltas: [5], l: 0, r: 0 }] },
  'sqrt-tree': { cpp: 'auto a=H::ints(); int l=H::num(),r=H::num(); H::out(SqrtSums(a).query(l,r));', gen: () => { const a = numbers(16); return { nums: a, ...span(a.length) }; }, edge: [{ nums: [1], l: 0, r: 0 }, { nums: [1, 2], l: 0, r: 1 }, { nums: ints(16, BIG, BIG), l: 0, r: 15 }] },
  'mos-algorithm': { cpp: 'auto a=H::ints(); H::out(distinctCounts(a,H::pairs()));', gen: () => { const a = ints(int(1, 24), 0, 6); return { nums: a, edges: spans(int(1, 12), a.length) }; }, edge: [{ nums: [1], edges: [[0, 0]] }, { nums: [1, 1, 2, 2], edges: [[3, 3], [0, 0], [0, 3], [0, 3]] }] },
  'fenwick-2d': { cpp: 'int n=H::num(),m=H::num(); auto e=H::pairs(); auto d=H::ints(); auto c=H::pairs(); BIT2D t(n,m); for(int i=0;i<int(e.size());++i) t.add(e[i].first,e[i].second,d[i]); H::out(t.rectangle(c[0].first,c[0].second,c[1].first,c[1].second));', gen: () => { const rows = int(1, 10), cols = int(1, 10), q = int(1, 12), y = span(rows), x = span(cols); return { rows, cols, edges: list(q, () => [int(0, rows - 1), int(0, cols - 1)]), deltas: ints(q, ...pick([[-9, 9], [-BIG, BIG]])), corners: [[y.l, x.l], [y.r, x.r]] }; }, edge: [{ rows: 1, cols: 1, edges: [[0, 0]], deltas: [3], corners: [[0, 0], [0, 0]] }] },
  knapsack: { cpp: 'auto w=H::ints(),v=H::ints(); int c=H::num(); H::out(knapsack(w,v,c));', gen: () => { const n = int(1, 10); return { w: ints(n, 1, 12), v: ints(n, 0, pick([20, BIG])), cap: int(0, 30) }; }, edge: [{ w: [1], v: [5], cap: 0 }, { w: [5], v: [5], cap: 4 }, { w: [5], v: [5], cap: 5 }] },
  lcs: { cpp: 'auto a=H::text(),b=H::text(); H::out(lcs(a,b));', gen: () => ({ a: text(int(1, 16), 'abc😀'), b: text(int(1, 16), 'abc😀') }), edge: [['a', 'a'], ['a', 'b'], ['abc', 'cba']].map(([a, b]) => ({ a, b })), js: (r) => r.result.length },
  'n-queens': { cpp: 'vector<int> col(H::num(),-1); bool ok=place(0,col); H::out(ok?col:vector<int>());', gen: () => ({ n: int(1, 8) }), edge: list(8, (i) => ({ n: i + 1 })), js: (r) => r.result || [] },
  kadane: { ...nums(24, [[-3, -1, -2]]), cpp: 'H::out(bestSum(H::ints()));' }, lis: { ...nums(24), cpp: 'H::out(lis(H::ints()));' },
  'edit-distance': { cpp: 'auto a=H::text(),b=H::text(); H::out(edits(a,b));', gen: () => ({ s: text(int(1, 14), 'abc😀'), p: text(int(1, 14), 'abc😀') }), edge: [['a', 'a'], ['a', 'b'], ['a', 'bcd']].map(([s, p]) => ({ s, p })) },
  'coin-change': { cpp: 'auto a=H::ints(); int t=H::num(); H::out(change(a,t));', gen: () => ({ nums: ints(int(1, 5), 1, 15), amount: int(0, 40) }), edge: [{ nums: [5], amount: 0 }, { nums: [5], amount: 3 }, { nums: [BIG], amount: 40 }, { nums: [1], amount: 40 }] },
  'grid-paths': { cpp: 'int r=H::num(),c=H::num(); vector<vector<bool>> w(r,vector<bool>(c)); for(auto p:H::pairs()) w[p.first][p.second]=true; H::out(paths(w));', gen: () => { const rows = int(1, 12), cols = int(1, 12); return { rows, cols, edges: wins(rows, cols).slice(0, int(0, 6)) }; }, edge: [{ rows: 1, cols: 1, edges: [] }, { rows: 1, cols: 1, edges: [[0, 0]] }, { rows: 12, cols: 12, edges: [] }, { rows: 3, cols: 3, edges: [[2, 2]] }] },
  'subset-sum': { cpp: 'auto a=H::ints(); int t=H::num(); H::out(possible(a,t));', gen: () => ({ nums: ints(int(1, 8), 1, 20), target: int(0, 40) }), edge: [{ nums: [3], target: 0 }, { nums: [3], target: 6 }, { nums: [BIG], target: 4 }] },
  'bitmask-dp': { cpp: 'auto a=H::ints(); int n=int(sqrt(double(a.size()))+0.5); vector<vector<int>> c(n,vector<int>(n)); for(int i=0;i<n*n;++i) c[i/n][i%n]=a[i]; H::out(assignJobs(c));', gen: () => ({ nums: ints(int(1, 4) ** 2, 0, pick([9, BIG])) }), edge: [{ nums: [0] }, { nums: ints(25, 0, 50) }] },
  'range-dp': { cpp: 'H::out(mergeCost(H::ints()));', gen: () => ({ nums: ints(int(1, 12), 1, pick([9, BIG])) }), edge: [{ nums: [4] }, { nums: [4, 5] }] },
  'divide-conquer-dp': { cpp: 'auto a=H::ints(); int k=H::num(); H::out(partitionCost(a,k));', gen: () => { const n = int(1, 15); return { nums: ints(n, 0, pick([3, 1000])), k: int(1, n) }; }, edge: [{ nums: [0], k: 1 }, { nums: [0, 0, 0], k: 2 }, { nums: [1, 2, 3], k: 3 }] },
  'knuth-dp': { cpp: 'H::out(mergePiles(H::ints()));', gen: () => ({ nums: ints(int(1, 15), 0, pick([3, 1000])) }), edge: [{ nums: [4] }, { nums: [0, 0, 0, 0] }, { nums: [4, 5] }] },
  'profile-tiling': { cpp: 'int r=H::num(),c=H::num(); H::out(tilings(r,c));', gen: () => ({ rows: int(1, 6), cols: int(1, 6) }), edge: [[1, 1], [1, 2], [2, 1], [3, 3], [6, 6]].map(([rows, cols]) => ({ rows, cols })) },
  'digit-dp': { cpp: 'int n=H::num(),t=H::num(); H::out(digitCount(n,t));', gen: () => ({ n: int(0, pick([99, 999999])), target: int(0, pick([12, 54])) }), edge: [[0, 0], [0, 1], [999999, 54], [999999, 27], [10, 1]].map(([n, target]) => ({ n, target })) },
  'zero-rectangle': { cpp: 'int r=H::num(),c=H::num(); vector<vector<int>> a(r,vector<int>(c)); for(auto p:H::pairs()) a[p.first][p.second]=1; H::out(zeroArea(a));', gen: () => { const rows = int(1, 10), cols = int(1, 10); return { rows, cols, edges: wins(rows, cols).slice(0, int(0, 30)) }; }, edge: [{ rows: 1, cols: 1, edges: [] }, { rows: 1, cols: 1, edges: [[0, 0]] }, { rows: 10, cols: 10, edges: [] }] },
  popcount: { cpp: 'H::out(popcount8(H::num()));', gen: () => ({ mask: int(0, 255) }), edge: [0, 1, 128, 255].map((mask) => ({ mask })) },
  submasks: { cpp: 'H::out(subsets(H::num()));', gen: () => ({ mask: int(0, 255) }), edge: [0, 1, 128, 255].map((mask) => ({ mask })) },
  'gray-code': number('gray(n)', 1, 6),
  'interval-scheduling': { cpp: 'H::out(solve(H::pairs()));', gen: () => ({ edges: list(int(1, 20), () => { const l = int(0, 20); return [l, l + int(1, 8)]; }) }), edge: [{ edges: [[0, 1]] }, { edges: [[0, 5], [5, 9]] }, { edges: [[-9, -4], [-4, -1], [-3, 2]] }, { edges: [[0, BIG], [1, 2]] }] },
  'smith-rule': jobs('vector<Job> v; for(auto p:a) v.push_back({p.first,p.second}); H::out(weightedWait(v));'), 'johnson-rule': jobs('H::out(makespan(a));'), 'deadline-admission': jobs('H::out(admitted(a));'),
  josephus: { cpp: 'int n=H::num(),k=H::num(); H::out(survivor(n,k));', gen: () => ({ n: int(1, 100), k: int(1, 100) }), edge: [[1, 1], [2, 1], [100, 100]].map(([n, k]) => ({ n, k })) },
  nim: { cpp: 'H::out(winning(H::ints()));', gen: () => ({ nums: ints(int(1, 4), 0, pick([3, BIG])) }), edge: [[0], [1], [3, 3], [1, 2, 3]].map((x) => ({ nums: x })) },
  'game-graph': { cpp: 'int n=H::num(); H::out(classify(H::graph(n,H::pairs(),false)));', gen: () => { const n = int(1, 12), seen = new Set(); for (let i = int(0, 20); i; i--) { const a = int(0, n - 1), b = int(0, n - 1); if (a !== b) seen.add(a + ',' + b); } return { n, edges: [...seen].map((s) => s.split(',').map(Number)) }; }, edge: [{ n: 1, edges: [] }, { n: 2, edges: [[0, 1], [1, 0]] }, { n: 1, edges: [[0, 0]] }] },
  grundy: { cpp: 'int n=H::num(); H::out(nimbers(n,H::ints()));', gen: () => ({ n: int(0, 40), nums: ints(int(1, 6), 1, 10) }), edge: [{ n: 0, nums: [1] }, { n: 5, nums: [9] }, { n: 9, nums: [1, 1] }] },
  'puzzle-parity': { cpp: 'H::out(solvable(H::ints()));', gen: () => ({ nums: shuffle(list(16, (i) => i)) }), edge: [{ nums: list(16, (i) => (i + 1) % 16) }, { nums: list(16, (i) => i) }] },
  newton: { ...number('root(n)', 1, 10000), near: 1e-9 }, simpson: { ...number('integrate(n)', 2, 60), gen: () => ({ n: 2 * int(1, 30) }), near: 1e-12 },
  'stern-brocot': pair('locate(a,b)', [1, 60], [1, 60], [{ a: 1, b: 1 }, { a: 60, b: 1 }, { a: 1, b: 60 }, { a: 12, b: 18 }]), farey: number('farey(n)', 1, 25),
  annealing: { cpp: 'auto a=H::ints(); int s=H::num(),r=H::num(); H::out(anneal(a,s,r));', gen: () => ({ nums: ints(int(2, 24), ...pick([[0, 9], [-BIG, BIG]])), seed: int(1, 65535), rounds: int(1, 120) }), edge: [{ nums: [1, 2], seed: 1, rounds: 1 }, { nums: [2, 1], seed: 65535, rounds: 120 }] },
  binomial: { cpp: 'int n=H::num(),k=H::num(); H::out(choose(n,k));', gen: () => { const n = int(0, 40); return { n, k: int(0, n) }; }, edge: [[0, 0], [5, 0], [5, 5], [40, 20]].map(([n, k]) => ({ n, k })) },
  'factorial-power': { cpp: 'int n=H::num(),p=H::num(); H::out(exponent(n,p));', gen: () => ({ n: int(0, 100000), p: pick([2, 3, 5, 7, 11, 97]) }), edge: [{ n: 0, p: 2 }, { n: 1, p: 2 }, { n: 100000, p: 2 }] },
  catalan: number('catalan(n)', 0, 20, [0, 1, 2, 20]),
  combinations: { cpp: 'int n=H::num(),k=H::num(); H::out(combinations(n,k));', gen: () => { const n = int(1, 8); return { n, k: int(1, n) }; }, edge: [{ n: 1, k: 1 }, { n: 5, k: 5 }, { n: 5, k: 1 }] },
  'inclusion-exclusion': { cpp: 'int n=H::num(); H::out(divisible(n,H::ints()));', gen: () => ({ n: int(1, 10000), nums: ints(int(1, 6), 1, 20) }), edge: [{ n: 1, nums: [2] }, { n: 10, nums: [1] }, { n: 30, nums: [2, 2, 4] }, { n: 10000, nums: [20, 19, 18, 17, 16, 15, 14, 13] }] },
  'stars-bars': { cpp: 'int n=H::num(),k=H::num(); H::out(distribute(n,k));', gen: () => ({ n: int(0, 25), k: int(1, 12) }), edge: [[0, 1], [0, 12], [25, 12], [25, 1]].map(([n, k]) => ({ n, k })) },
  burnside: { cpp: 'int n=H::num(),k=H::num(); H::out(necklaces(n,k));', gen: () => ({ n: int(1, 14), k: int(1, 6) }), edge: [[1, 1], [14, 6], [2, 2]].map(([n, k]) => ({ n, k })) },
  'labeled-graphs': number('connected(n)', 1, 10),
  bishops: { cpp: 'int n=H::num(),k=H::num(); H::out(bishops(n,k));', gen: () => { const n = int(1, 5); return { n, k: int(0, 2 * n) }; }, edge: [[1, 0], [1, 1], [1, 2], [2, 2], [7, 12], [7, 6]].map(([n, k]) => ({ n, k })) },
  'bracket-generation': number('generate(n)', 0, 6),
  gcd: pair('gcdPair(a,b)', [1, 10000], [1, 10000], [{ a: 1, b: 1 }, { a: 10000, b: 10000 }, { a: 6, b: 9 }]), 'extended-gcd': pair('bezout(a,b)', [1, 10000], [1, 10000], [{ a: 1, b: 1 }, { a: 6, b: 9 }, { a: 10000, b: 1 }]),
  'binary-power': { cpp: 'int a=H::num(),b=H::num(),m=H::num(); H::out(power(a,b,m));', gen: () => ({ a: int(0, 100), b: int(0, 10000), m: int(2, 10000) }), edge: [[0, 0, 2], [0, 5, 7], [100, 10000, 10000], [5, 1, 5]].map(([a, b, m]) => ({ a, b, m })) },
  fibonacci: number('fib(n)', 0, 70, [0, 1, 2, 70]), sieve: number('primesTo(n)', 2, 100, [2, 3, 4, 100]), 'linear-sieve': number('leastPrime(n)', 2, 60, [2, 3, 4, 60]),
  'trial-prime': number('isPrime(n)', 1, 10000, [1, 2, 3, 4, 9, 9973, 10000]), factorization: number('solve(n)', 1, 10000, [1, 2, 4, 9973, 8192]), totient: number('solve(n)', 1, 10000, [1, 2, 4, 9973, 8192]), divisors: number('solve(n)', 1, 10000, [1, 2, 4, 9973, 8192, 10000]),
  'balanced-ternary': number('balanced(n)', 1, 10000, [1, 2, 3, 10000]), 'continued-fraction': pair('expand(a,b)', [1, 10000], [1, 10000], [{ a: 1, b: 1 }, { a: 1, b: 2 }, { a: 6, b: 3 }]),
  'big-add': { cpp: 'auto a=H::text(),b=H::text(); H::out(add(string(a.begin(),a.end()),string(b.begin(),b.end())));', gen: () => ({ s: text(int(1, 60), pick(['09', '0123456789'])), p: text(int(1, 60), pick(['09', '0123456789'])) }), edge: [['0', '0'], ['000', '00'], ['999', '1'], ['0012', '3']].map(([s, p]) => ({ s, p })) },
  fft: { cpp: 'vector<C> a; for(int x:H::ints()) a.push_back(x); fft(a); vector<pair<double,double>> o; for(C c:a) o.push_back({c.real(),c.imag()}); H::out(o);', gen: () => ({ nums: ints(2 ** int(0, 5), -20, 20) }), edge: [{ nums: [3] }, { nums: [1, -1] }, { nums: ints(32, 0, 0) }], near: 1e-9 },
  polynomial: { cpp: 'auto a=H::ints(),b=H::ints(); H::out(multiply(a,b));', gen: () => ({ nums: ints(int(1, 14), ...pick([[-9, 9], [-1000000, 1000000]])), b: ints(int(1, 14), ...pick([[-9, 9], [-1000000, 1000000]])) }), edge: [{ nums: [0], b: [0] }, { nums: [1], b: [2, 3] }] },
};

const HARNESS = `#include <bits/stdc++.h>
using namespace std;
namespace H {
  int num() { int x; if(!(cin>>x)) throw runtime_error("missing input"); return x; }
  vector<int> ints() { vector<int> a(num()); for(int& x:a) x=num(); return a; }
  vector<pair<int,int>> pairs() { vector<pair<int,int>> a(num()); for(auto& p:a) { p.first=num(); p.second=num(); } return a; }
  u32string text() { u32string s; for(int x:ints()) s+=char32_t(x); return s; }
  vector<string> words() { vector<string> a(num()); for(auto& s:a) for(int x:ints()) s+=char(x); return a; }
  vector<vector<int>> graph(int n,const vector<pair<int,int>>& e,bool both) { vector<vector<int>> g(n); for(auto p:e) { g[p.first].push_back(p.second); if(both) g[p.second].push_back(p.first); } return g; }
  template<class N> N* list(const vector<int>& a,int pos) { vector<N*> v; for(int x:a) { v.push_back(new N{x,nullptr}); if(v.size()>1) v[v.size()-2]->next=v.back(); } if(pos>=0) v.back()->next=v[pos]; return v.empty()?nullptr:v[0]; }
  template<class N> N* tree() {
    auto a=ints(); if(a.empty() || a[0]==${NULL}) return nullptr;
    vector<N*> q{new N(a[0])}; size_t i=1;
    for(size_t h=0;h<q.size() && i<a.size();++h) {
      N* p=q[h];
      for(int side=0;side<2 && i<a.size();++side,++i) if(a[i]!=${NULL}) { N* c=new N(a[i]); (side?p->right:p->left)=c; q.push_back(c); }
    }
    return q[0];
  }
  template<class N,class F> void inorder(N* t,vector<int>& v,F f) { if(t) { inorder(t->left,v,f); v.push_back(f(t)); inorder(t->right,v,f); } }
  template<class N,class F> void edges(N* t,vector<pair<int,int>>& v,F f) { if(!t) return; for(N* c:{t->left,t->right}) if(c) { v.push_back({f(t),f(c)}); edges(c,v,f); } sort(v.begin(),v.end()); }
  void put(int x) { cout<<x; } void put(long long x) { cout<<x; } void put(bool x) { cout<<(x?"true":"false"); }
  void put(double x) { cout<<setprecision(17)<<x; } void put(const string& s) { cout<<'"'<<s<<'"'; }
  template<class A,class B> void put(const pair<A,B>&);
  template<class V> void put(const vector<V>& a) { cout<<'['; for(size_t i=0;i<a.size();++i) { if(i) cout<<','; put(a[i]); } cout<<']'; }
  template<size_t N> void put(const array<int,N>& a) { put(vector<int>(a.begin(),a.end())); }
  template<class A,class B> void put(const pair<A,B>& p) { cout<<'['; put(p.first); cout<<','; put(p.second); cout<<']'; }
  template<class V> void out(const V& x) { put(x); cout<<endl; }
}
`;
const space = (id) => 'lesson_' + id.replace(/-/g, '_');
function program() {
  const parts = lessons.map((a) => `namespace ${space(a.id)} {\n${T[a.id].before || ''}\n${a.code.lines.join('\n')}\nvoid runCase() { ${T[a.id].cpp.replace('::reverse_head', space(a.id) + '::reverse')} }\n}`);
  return HARNESS + parts.join('\n') + `\nint main() {\n  string id;\n  while(cin>>id) {\n    try {\n${lessons.map((a) => `      if(id=="${a.id}") ${space(a.id)}::runCase();`).join('\n')}\n    } catch(const overflow_error&) { cout<<"\\"overflow\\""<<endl; }\n  }\n}\n`;
}
const codes = (s) => { const c = Array.from(s, (x) => x.codePointAt(0)); return [c.length, ...c]; };
const encode = (f, v) => {
  if (f.type === 'int') return [v];
  if (f.type === 'str') return codes(v);
  if (f.type === 'words') return [v.length, ...v.flatMap(codes)];
  if (f.type === 'edges') return [v.length, ...v.flat()];
  return [v.length, ...v.map((x) => (x === null ? NULL : x))];
};
const same = (want, got, near) => {
  if (Array.isArray(want)) return Array.isArray(got) && want.length === got.length && want.every((x, i) => same(x, got[i], near));
  return near && typeof want === 'number' ? Math.abs(want - got) <= near * Math.max(1, Math.abs(want)) : Object.is(want, got) || want === got;
};

test('every foundation lesson has a C++ comparison', () => {
  assert.deepEqual(lessons.map((a) => a.id).sort(), Object.keys(T).sort());
});

test('no Java in displayed text and every highlighted line is real code', () => {
  for (const a of lessons) {
    const code = a.code.lines.join('\n');
    assert.doesNotMatch(code, /System\.out|\b(?:public|private|static|final|boolean|Integer|String|HashMap|ArrayList|ArrayDeque|PriorityQueue|Arrays|Collections|Math|null)\b|\bnew \w+\[|\.(?:length\b(?!\()|(?:add|poll|charAt|isEmpty|peek|offer)\()/, a.id);
    assert.ok(a.code.lines.every((l) => l === l.trimEnd()), a.id + ' has trailing spaces');
    const { steps } = core.runAlgorithm(a.id);
    assert.doesNotMatch([a.name, a.about, a.tip, a.time, a.space, ...steps.map((s) => s.note)].join('\n'), /\bjava\b|ArrayList|HashMap|PriorityQueue/i, a.id);
    for (const s of steps) assert.ok(a.code.lines[s.line - 1].trim(), a.id + ' highlights a blank line: ' + s.note);
  }
});

test('displayed C++ gives the same answers as the animations', { timeout: 170000 }, (t) => {
  if (spawnSync('g++', ['--version']).status !== 0) { t.skip('g++ was not found, so the displayed C++ was not compiled or run'); return; }
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-foundation-'));
  try {
    const cases = [];
    for (const a of lessons) {
      const spec = T[a.id];
      let accepted = 0;
      const add = (input) => {
        const raw = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, typeof v === 'string' ? J(v) : Array.isArray(v) ? J(v) : String(v)]));
        // Fields that a case leaves out keep their default, so they must not be left out here.
        assert.deepEqual(Object.keys(input).sort(), a.fields.map((f) => f.key).sort(), a.id + ' fields');
        let r;
        try { r = core.runAlgorithm(a.id, raw); } catch (e) { if (e instanceof core.InputError) return e.message; throw e; }
        accepted++;
        cases.push({ id: a.id, input, near: spec.near, want: JSON.parse(J((spec.js || ((x) => x.result))(r))), line: [a.id, ...a.fields.flatMap((f) => encode(f, input[f.key]))].join(' ') });
        return '';
      };
      for (const input of spec.edge) assert.equal(add(input), '', a.id + ' rejects ' + J(input));
      const edges = accepted;
      let why = '';
      for (let k = 0; k < CASES * 5 && accepted < edges + CASES; k++) why = add(spec.gen()) || why;
      assert.ok(accepted >= edges + CASES, a.id + ' accepted only ' + (accepted - edges) + ' random inputs. ' + why);
    }
    const source = path.join(dir, 'all.cpp'), exe = path.join(dir, 'all.exe');
    writeFileSync(source, program());
    // DSA_CPP_DEBUG=1 also checks every index, iterator and signed overflow. Compiling takes about a third longer.
    const checks = process.env.DSA_CPP_DEBUG ? ['-ftrapv', '-D_GLIBCXX_DEBUG'] : [];
    const built = spawnSync('g++', ['-std=c++14', '-pipe', '-O0', '-Wall', '-Wno-unused', ...checks, source, '-o', exe], { encoding: 'utf8', timeout: 120000 });
    assert.equal(built.status, 0, (built.stderr || String(built.error)).slice(0, 4000));
    assert.equal(built.stderr, '', 'g++ -Wall warnings');
    const ran = spawnSync(exe, [], { input: cases.map((c) => c.line).join('\n') + '\n', encoding: 'utf8', timeout: 45000, maxBuffer: 1 << 26 });
    const got = ran.stdout.split(/\r?\n/).filter(Boolean), wrong = [], failed = new Set();
    cases.forEach((c, i) => {
      if (failed.has(c.id) || (i > got.length)) return;
      if (i === got.length) { wrong.push(c.id + ' stopped the program on ' + J(c.input) + ' ' + ran.stderr.slice(0, 500)); return; }
      if (!same(c.want, JSON.parse(got[i]), c.near)) { failed.add(c.id); wrong.push(`${c.id} ${J(c.input)}\n  animation ${J(c.want)}\n  C++       ${got[i]}`); }
    });
    assert.deepEqual(wrong, [], wrong.join('\n'));
    assert.equal(got.length, cases.length);
    assert.equal(ran.status, 0, ran.stderr);
    t.diagnostic(`${lessons.length} lessons, ${cases.length} inputs compared`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
