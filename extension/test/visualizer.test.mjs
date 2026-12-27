import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (name) => readFileSync(new URL('../media/' + name, import.meta.url), 'utf8');
const source = read('visualizer.js');
// Load as CommonJS by hand, so the result does not depend on a "type" field in a package.json.
const mod = { exports: {} };
vm.runInThisContext('(function (module, exports) {' + source + '\n})', { filename: 'visualizer.js' })(mod, mod.exports);
const core = mod.exports;
const run = (id, raw) => core.runAlgorithm(id, raw);
const J = JSON.stringify;

// Fixed seed, so a failure can be repeated.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const random = rng(20261225);
const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
const ints = (n, lo, hi) => Array.from({ length: n }, () => int(lo, hi));
const num = (a, b) => a - b;
const last = (r) => r.steps[r.steps.length - 1];

const SORTS = ['bubble', 'insertion', 'selection', 'merge', 'quick', 'heapsort'];

test('every algorithm: default run has valid lines, notes and separate snapshots', () => {
  assert.ok(core.algorithms.length >= 100);
  assert.equal(core.byId.size, core.algorithms.length);
  assert.doesNotMatch(read('visualizer.html'), /Java/i);
  for (const a of core.algorithms) {
    assert.ok(a.tip && a.tip.length > 20, a.id + ' needs a tip');
    assert.doesNotMatch(a.code.lines.join('\n'), /\b(?:Java|boolean|Integer|String|HashMap|ArrayList|ArrayDeque|PriorityQueue|Arrays|Collections|Math|null)\b|int\[\]|\.(?:add|poll|charAt|isEmpty|peek)\(/, a.id);
    const r = run(a.id);
    assert.ok(r.steps.length > 1, a.id);
    for (const s of r.steps) {
      assert.ok(s.line >= 1 && s.line <= a.code.lines.length, a.id + ' line');
      assert.ok(s.note.length > 0 && !/undefined|NaN/.test(s.note), a.id + ': ' + s.note);
      assert.ok(!/undefined|NaN/.test(J(s.vars)), a.id + ' vars ' + J(s.vars));
      assert.ok(s.view.length > 0);
    }
    assert.equal(new Set(r.steps.map((s) => s.view)).size, r.steps.length, a.id + ' shares a view');
    assert.equal(J(run(a.id).steps), J(r.steps), a.id + ' is not repeatable');
    assert.ok(a.time && a.space && a.about && a.legend.length, a.id);
    assert.ok(a.code.lines.every((l) => !l.includes('//@')), a.id + ' leaks a tag');
    assert.deepEqual(a.code.tags.size, [...a.code.tags.values()].filter((v, i, all) => all.indexOf(v) === i).length);
  }
});

test('sorts: last step is sorted, for random and edge inputs', () => {
  const inputs = [[1], [2, 1], [5, 5, 5], [0, 0], [-3, -1, -2], [1, 2, 3, 4], [4, 3, 2, 1]];
  for (let k = 0; k < 60; k++) inputs.push(ints(int(1, 20), -30, 30));
  for (const id of SORTS) {
    for (const nums of inputs) {
      const before = J(nums);
      const want = nums.slice().sort(num);
      const r = run(id, { nums: J(nums) });
      assert.deepEqual(r.result, want, id + ' ' + before);
      const bars = last(r).view[0];
      assert.equal(bars.t, 'bars');
      assert.deepEqual(bars.a, want);
      assert.ok(bars.c.every((c) => c === 'ok'), id + ' marks all bars done ' + before);
      assert.deepEqual(r.steps[0].view[0].a.length, nums.length);
      let prev = { comparisons: 0, moves: 0 };
      for (const s of r.steps) { assert.ok(s.counts.comparisons >= prev.comparisons && s.counts.moves >= prev.moves); prev = s.counts; }
    }
  }
});

test('sort counts match known values', () => {
  const r = run('bubble', { nums: '[3,2,1]' });
  assert.deepEqual(last(r).counts, { comparisons: 3, moves: 6 });
  assert.equal(last(run('selection', { nums: '[4,3,2,1]' })).counts.comparisons, 6);
  assert.equal(last(run('insertion', { nums: '[1,2,3,4]' })).counts.comparisons, 3);
});

test('binary search matches a linear scan', () => {
  for (let k = 0; k < 200; k++) {
    const a = ints(int(1, 25), -12, 12).sort(num);
    const target = int(-15, 15);
    let want = a.findIndex((v) => v >= target);
    if (want < 0) want = a.length;
    assert.equal(run('binary-search', { nums: J(a), target: String(target) }).result, want);
  }
  assert.match(run('binary-search', { nums: '[3,1,2]', target: '2' }).notices[0], /sorted first/);
});

test('pair sum matches brute force', () => {
  for (let k = 0; k < 200; k++) {
    const a = ints(int(1, 14), -10, 10).sort(num);
    const target = int(-20, 20);
    const possible = a.some((x, i) => a.some((y, j) => j > i && x + y === target));
    const [l, r] = run('two-pointers', { nums: J(a), target: String(target) }).result;
    assert.equal(l >= 0, possible, J(a) + ' ' + target);
    if (possible) { assert.ok(l < r); assert.equal(a[l] + a[r], target); }
  }
});

test('longest part without repeats matches brute force', () => {
  for (let k = 0; k < 150; k++) {
    const s = ints(int(1, 18), 0, 4).map((c) => 'abcde'[c]).join('');
    let want = 0;
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= s.length; j++) if (new Set(s.slice(i, j)).size === j - i) want = Math.max(want, j - i);
    assert.equal(run('sliding-window', { s }).result, want, s);
  }
});

test('prefix sums and next greater match brute force', () => {
  for (let k = 0; k < 150; k++) {
    const a = ints(int(1, 16), -9, 9);
    const l = int(0, a.length - 1);
    const r = int(l, a.length - 1);
    assert.equal(run('prefix-sums', { nums: J(a), l: String(l), r: String(r) }).result, a.slice(l, r + 1).reduce((x, y) => x + y, 0));
    assert.deepEqual(run('monotonic-stack', { nums: J(a) }).result, a.map((v, i) => { const n = a.slice(i + 1).find((x) => x > v); return n === undefined ? -1 : n; }));
  }
});

test('linked lists: reverse, and the start of a cycle', () => {
  for (let k = 0; k < 60; k++) {
    const a = ints(int(1, 12), -9, 9);
    assert.deepEqual(run('reverse-list', { head: J(a) }).result, a.slice().reverse());
    const pos = int(-1, a.length - 1);
    assert.equal(run('floyd-cycle', { head: J(a), pos: String(pos) }).result, pos, J(a) + ' pos ' + pos);
  }
});

// A random tree in LeetCode form, plus expected orders taken from a plain object tree.
function randomTree(n) {
  const root = { v: int(-99, 99) };
  const all = [root];
  while (all.length < n) {
    const p = all[int(0, all.length - 1)];
    const side = random() < 0.5 ? 'l' : 'r';
    if (!p[side]) { p[side] = { v: int(-99, 99) }; all.push(p[side]); }
  }
  const level = [];
  const q = [root];
  while (q.length) { const x = q.shift(); level.push(x ? x.v : null); if (x) q.push(x.l, x.r); }
  while (level[level.length - 1] === null) level.pop();
  const rows = [];
  (function walk(x, d) { if (!x) return; (rows[d] = rows[d] || []).push(x.v); walk(x.l, d + 1); walk(x.r, d + 1); })(root, 0);
  const pre = (x) => (x ? [x.v, ...pre(x.l), ...pre(x.r)] : []);
  const ino = (x) => (x ? [...ino(x.l), x.v, ...ino(x.r)] : []);
  return { level, rows, pre: pre(root), ino: ino(root) };
}

test('tree traversals are right, with nulls in the input', () => {
  for (let k = 0; k < 80; k++) {
    const t = randomTree(int(1, 20));
    const root = J(t.level);
    assert.deepEqual(run('tree-inorder', { root }).result, t.ino);
    assert.deepEqual(run('tree-preorder', { root }).result, t.pre);
    assert.deepEqual(run('tree-levelorder', { root }).result, t.rows);
  }
});

test('BST insert, heap and trie', () => {
  for (let k = 0; k < 60; k++) {
    const a = ints(int(1, 20), -40, 40);
    assert.deepEqual(run('bst-insert', { nums: J(a) }).result, [...new Set(a)].sort(num));
    const pops = int(0, a.length);
    const r = run('heap', { nums: J(a), pops: String(pops) }).result;
    const sorted = a.slice().sort(num);
    assert.deepEqual(r.popped, sorted.slice(0, pops));
    assert.deepEqual(r.heap.slice().sort(num), sorted.slice(pops));
    r.heap.forEach((v, i) => { if (i) assert.ok(r.heap[(i - 1) >> 1] <= v); });
    const words = Array.from({ length: int(1, 8) }, () => ints(int(1, 5), 0, 2).map((c) => 'abc'[c]).join(''));
    const trie = run('trie', { words: words.join(' ') }).result;
    assert.deepEqual(trie.words, [...new Set(words)].sort());
    const starts = new Set(['']);
    words.forEach((w) => { for (let i = 1; i <= w.length; i++) starts.add(w.slice(0, i)); });
    assert.equal(trie.nodes, starts.size);
  }
});

function randomMaze(costs) {
  const R = int(1, 6);
  const C = int(2, 6);
  const g = Array.from({ length: R }, () => Array.from({ length: C }, () => (random() < 0.3 ? '#' : costs ? String(int(1, 9)) : '.')));
  const s = int(0, R * C - 1);
  let e = int(0, R * C - 1);
  if (e === s) e = (s + 1) % (R * C);
  g[Math.floor(s / C)][s % C] = 'S';
  g[Math.floor(e / C)][e % C] = 'E';
  return { g, text: g.map((r) => r.join('')).join('\n') };
}
// Relax every cell until nothing changes. Slow and simple.
function bruteCost(g) {
  const d = g.map((r) => r.map((ch) => (ch === 'S' ? 0 : Infinity)));
  let end = null;
  for (let changed = true; changed;) {
    changed = false;
    g.forEach((row, r) => row.forEach((ch, c) => {
      if (ch === 'E') end = [r, c];
      if (ch === '#') return;
      const enter = /[1-9]/.test(ch) ? Number(ch) : 1;
      for (const [y, x] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) if (d[y] && d[y][x] !== undefined && d[y][x] + enter < d[r][c]) { d[r][c] = d[y][x] + enter; changed = true; }
    }));
  }
  return d[end[0]][end[1]] === Infinity ? -1 : d[end[0]][end[1]];
}

test('BFS, DFS and Dijkstra match brute force on small grids', () => {
  let blocked = 0;
  for (let k = 0; k < 150; k++) {
    const plain = randomMaze(false);
    const want = bruteCost(plain.g);
    if (want < 0) blocked++;
    assert.equal(run('bfs', { grid: plain.text }).result, want, plain.text);
    const path = run('dfs', { grid: plain.text }).result;
    assert.equal(path !== null, want >= 0);
    if (path) {
      assert.equal(plain.g[path[0][0]][path[0][1]], 'S');
      const end = path[path.length - 1];
      assert.equal(plain.g[end[0]][end[1]], 'E');
      path.forEach(([r, c], i) => { assert.notEqual(plain.g[r][c], '#'); if (i) assert.equal(Math.abs(r - path[i - 1][0]) + Math.abs(c - path[i - 1][1]), 1); });
    }
    const priced = randomMaze(true);
    assert.equal(run('dijkstra', { grid: priced.text }).result, bruteCost(priced.g), priced.text);
  }
  assert.ok(blocked > 5, 'some mazes must have no path');
});

test('topological sort and union-find', () => {
  let cyclic = 0;
  for (let k = 0; k < 120; k++) {
    const n = int(1, 9);
    const edges = Array.from({ length: int(0, 12) }, () => [int(0, n - 1), int(0, n - 1)]).filter((e) => e[0] !== e[1]);
    const reach = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_z, j) => edges.some((e) => e[0] === i && e[1] === j)));
    for (let m = 0; m < n; m++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (reach[i][m] && reach[m][j]) reach[i][j] = true;
    const hasCycle = reach.some((r, i) => r[i]);
    const order = run('topo-sort', { n: String(n), edges: J(edges) }).result;
    if (hasCycle) { cyclic++; assert.deepEqual(order, []); } else {
      assert.deepEqual(order.slice().sort(num), Array.from({ length: n }, (_, i) => i));
      edges.forEach(([a, b]) => assert.ok(order.indexOf(a) < order.indexOf(b)));
    }
    const seen = new Set();
    let groups = 0;
    const visit = (x) => { if (seen.has(x)) return; seen.add(x); edges.forEach(([a, b]) => { if (a === x) visit(b); if (b === x) visit(a); }); };
    for (let i = 0; i < n; i++) if (!seen.has(i)) { groups++; visit(i); }
    assert.equal(run('union-find', { n: String(n), edges: J(edges) }).result, groups);
  }
  assert.ok(cyclic > 5);
});

test('knapsack and LCS match brute force', () => {
  for (let k = 0; k < 80; k++) {
    const n = int(1, 7);
    const w = ints(n, 1, 8);
    const v = ints(n, 0, 9);
    const cap = int(0, 18);
    let best = 0;
    for (let mask = 0; mask < 1 << n; mask++) {
      let tw = 0; let tv = 0;
      for (let i = 0; i < n; i++) if (mask >> i & 1) { tw += w[i]; tv += v[i]; }
      if (tw <= cap) best = Math.max(best, tv);
    }
    const r = run('knapsack', { w: J(w), v: J(v), cap: String(cap) });
    assert.equal(r.result, best);
    assert.equal(last(r).view[0].rows[n][cap], String(best));

    const word = () => ints(int(1, 8), 0, 2).map((c) => 'xyz'[c]).join('');
    const [a, b] = [word(), word()];
    const isSub = (s, t) => { let i = 0; for (const ch of t) if (ch === s[i]) i++; return i === s.length; };
    let long = 0;
    for (let mask = 0; mask < 1 << a.length; mask++) { const s = [...a].filter((_, i) => mask >> i & 1).join(''); if (s.length > long && isSub(s, b)) long = s.length; }
    const got = run('lcs', { a, b }).result;
    assert.equal(got.length, long, a + ' ' + b);
    assert.ok(got.word.length === long && isSub(got.word, a) && isSub(got.word, b));
  }
});

test('N-queens finds a valid board or says there is none', () => {
  for (let n = 1; n <= 8; n++) {
    const col = run('n-queens', { n: String(n) }).result;
    if (n === 2 || n === 3) { assert.equal(col, null); continue; }
    assert.equal(col.length, n);
    col.forEach((c, r) => col.forEach((d, q) => { if (q > r) assert.ok(c !== d && Math.abs(c - d) !== q - r); }));
  }
});

test('bad algorithm input gives a clear message and names the field', () => {
  const fails = (id, raw, key, re) => assert.throws(() => run(id, raw), (e) => e.name === 'InputError' && e.field === key && re.test(e.message), id + ' ' + J(raw));
  fails('bubble', { nums: '' }, 'nums', /at least 1/);
  fails('bubble', { nums: '[1, 2' }, 'nums', /not a valid list/);
  fails('bubble', { nums: '1, two' }, 'nums', /whole number/);
  fails('bubble', { nums: J(ints(41, 0, 9)) }, 'nums', /limit here is 40/);
  fails('binary-search', { target: 'x' }, 'target', /whole number/);
  fails('prefix-sums', { l: '5', r: '2' }, 'l', /must not be after/);
  fails('bfs', { grid: 'S..\n..' }, 'grid', /row 2/);
  fails('bfs', { grid: 'S..' }, 'grid', /one E/);
  fails('topo-sort', { n: '2', edges: '[[0,5]]' }, 'edges', /does not exist/);
  fails('knapsack', { w: '[1]', v: '[1,2]' }, 'v', /same number/);
  fails('floyd-cycle', { head: '[1]', pos: '3' }, 'pos', /below 1/);
  for (const id of ['constructor', '__proto__', '', 'nope']) assert.throws(() => run(id), /no algorithm/);
});

const one = (text, kind) => { const r = core.parseCase(text, kind); assert.equal(r.items.length, 1); return r.items[0]; };

test('case parsing: shapes, nulls and names', () => {
  const tree = one('[1,null,2,3]');
  assert.equal(tree.kind, 'tree');
  assert.deepEqual(tree.panel.nodes.map((n) => n.v), ['1', '2', '3']);
  assert.deepEqual(tree.panel.edges.map((e) => [e.a, e.b]), [[0, 1], [1, 2]]);
  assert.deepEqual(core.buildTree([5, 4, 7, 3, null, 2, null, -1, null, 9]).nodes.map((n) => [n.v, n.l, n.r]), [[5, 1, 2], [4, 3, -1], [7, 4, -1], [3, 5, -1], [2, 6, -1], [-1, -1, -1], [9, -1, -1]]);
  assert.equal(one('[3,1,2]').kind, 'array');
  assert.equal(one('[]').kind, 'array');
  assert.equal(one('[]', 'tree').panel.nodes.length, 0);
  assert.equal(one('[null]', 'tree').panel.nodes.length, 0);
  assert.equal(one('[]', 'list').kind, 'list');
  assert.equal(one('[1,2,3]', 'list').panel.t, 'list');
  assert.equal(one('[1,2,3]', 'tree').panel.edges.length, 2);
  assert.equal(one('"hello world"').kind, 'string');
  assert.equal(one('""').panel.a.length, 0);
  assert.equal(one('plain text').kind, 'string');
  assert.equal(one('[["1","0"],["0","1"]]').kind, 'grid');
  assert.equal(one('[[1,2,3],[4,5,6]]').kind, 'grid');
  assert.equal(one('[[0,1],[1,2]]').kind, 'graph');
  assert.equal(one('[[0,1],[1,2]]', 'grid').kind, 'grid');
  assert.equal(one('[[1,2],[3],[3],[]]').kind, 'graph');
  assert.equal(one('["#..",".#."]', 'grid').panel.rows[0].length, 3);
  const two = core.parseCase('[2,7,11,15]\n9').items;
  assert.deepEqual(two.map((x) => x.kind), ['array', 'value']);
  const named = core.parseCase('Input: nums = [2,7,11,15], target = 9').items;
  assert.deepEqual(named.map((x) => [x.name, x.kind]), [['nums', 'array'], ['target', 'value']]);
  assert.equal(one('[\n [1,2,3],\n [4,5,6]\n]').kind, 'grid');
  const counted = core.parseCase('5\n[[0,1],[1,2]]').items[1];
  assert.equal(counted.kind, 'graph');
  assert.equal(counted.panel.nodes.length, 5);
  const delay = core.parseCase('[[2,1,1],[2,3,1],[3,4,1]]\n4\n2').items[0];
  assert.equal(delay.kind, 'graph');
  assert.deepEqual(delay.panel.nodes.map((n) => n.v), ['1', '2', '3', '4']);
  assert.equal(delay.panel.edges[0].w, '1');
});

test('case parsing: grids are not mistaken for graphs, and names help', () => {
  const kinds = (text) => core.parseCase(text).items.map((x) => x.kind);
  assert.deepEqual(kinds('[[1,1,1],[1,1,0],[1,0,1]]\n1\n1\n2'), ['grid', 'value', 'value', 'value']);
  assert.deepEqual(kinds('[[0,0,0],[1,1,0],[0,0,0],[0,1,1],[0,0,0]]\n1'), ['grid', 'value']);
  assert.deepEqual(kinds('[[2,1,1],[2,3,1],[3,4,1]]\n4\n2'), ['graph', 'value', 'value']);
  assert.deepEqual(kinds('root = [1,2,3]'), ['tree']);
  assert.deepEqual(kinds('head = [1,2,3], k = 2'), ['list', 'value']);
  assert.deepEqual(kinds('grid = [[0,1],[1,0]]'), ['grid']);
  assert.deepEqual(kinds('edges = [[0,1],[1,2]]'), ['graph']);
  assert.deepEqual(kinds('root = 5'), ['value']);
  assert.deepEqual(kinds('constructor = [1,2]'), ['array']);
  assert.equal(one('root = [1,2,3]', 'array').kind, 'array');
});

test('case parsing: empty, malformed and hostile input', () => {
  const bad = (text, re, kind) => assert.throws(() => core.parseCase(text, kind), (e) => e.name === 'InputError' && re.test(e.message), String(text).slice(0, 40));
  bad('', /nothing to draw/);
  bad('  \n \n', /nothing to draw/);
  bad('[1,2', /never closed/);
  bad('[1,2]]', /too many/);
  bad('[1,,2]', /commas/);
  bad('"abc', /quote is never closed/);
  bad('{"a":1}', /Objects/);
  bad('1]', /never opened/);
  bad('[null,1]', /no root/, 'tree');
  bad('[1,null,null,2]', /no parent/, 'tree');
  bad('[1,2]', /known shape/, 'constructor');
  bad('5', /can be drawn as a binary tree/, 'tree');
  bad('x'.repeat(20001), /limit is 20000/);
  bad(J(Array(201).fill(1)), /201 items/);
  bad(J([Array(41).fill(1), Array(41).fill(2)]), /41 columns/);
  bad(Array(21).fill('1').join('\n'), /21 values/);
  bad(null, /must be text/);
  const html = one('"<img src=x onerror=alert(1)>"');
  assert.equal(html.panel.a.join('').replace(/␣/g, ' '), '<img src=x onerror=alert(1)>');
  assert.equal(one('[[[1]]]').kind, 'value');
  assert.equal(one('["__proto__","constructor"]').kind, 'array');
});

test('hash parsing', () => {
  const lines = '[1,null,2]\n"a&b=c%"';
  const h = core.parseHash('#case=' + encodeURIComponent(lines) + '&kind=tree');
  assert.equal(h.case, lines);
  assert.equal(h.kind, 'tree');
  assert.deepEqual([core.parseHash('#algo=bfs&step=12').algo, core.parseHash('#algo=bfs&step=12').step], ['bfs', 12]);
  assert.match(core.parseHash('#case=%E0%A4%A').error, /broken/);
  assert.equal(core.parseHash('').algo, null);
});

test('layouts keep nodes apart and inside the picture', () => {
  for (let k = 0; k < 25; k++) {
    const n = int(2, 30);
    const edges = Array.from({ length: int(0, n * 2) }, () => ({ a: int(0, n - 1), b: int(0, n - 1) }));
    for (const layout of [core.layoutGraph(n, edges), core.layoutLayers(n, edges.filter((e) => e.a < e.b))]) {
      assert.equal(layout.pos.length, n);
      layout.pos.forEach((p, i) => {
        assert.ok(p.x >= 18 && p.x <= layout.w - 18 && p.y >= 18 && p.y <= layout.h - 18);
        layout.pos.forEach((q, j) => { if (j > i) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 36, 'nodes overlap'); });
      });
    }
  }
});

test('an edge that would hide behind a node is bent around it', () => {
  const pos = [{ x: 30, y: 60 }, { x: 130, y: 60 }, { x: 230, y: 60 }];
  assert.equal(core.bendFor({ a: 0, b: 1 }, pos, 260, 120), 0);
  assert.notEqual(core.bendFor({ a: 0, b: 2 }, pos, 260, 120), 0);
  const graph = run('topo-sort').steps[0].view[0];
  assert.notEqual(graph.edges.find((e) => e.a === 5 && e.b === 6).bend, 0);
});

test('range structures agree on arbitrary inclusive ranges, even singleton and negative inputs', () => {
  for (let k = 0; k < 50; k++) {
    const a = Array.from({length:int(1, 20)}, () => int(-50, 50));
    const l = int(0, a.length - 1), r = int(l, a.length - 1);
    const input = { nums:J(a), l, r }, part = a.slice(l,r+1);
    for (const id of ['fenwick','segment-tree','sqrt-decomposition'])
      assert.equal(run(id,input).result, part.reduce((x,y) => x+y), id);
    assert.equal(run('sparse-table',input).result, Math.min(...part));
    const rank = int(1,a.length);
    assert.equal(run('quickselect',{nums:J(a),k:rank}).result, a.slice().sort((x,y)=>x-y)[rank-1]);
    const small = a.map(x => x % 10 || 0); // JSON serializes negative zero as zero.
    assert.deepEqual(run('counting-sort',{nums:J(small)}).result, small.slice().sort((x,y)=>x-y));
  }
  assert.throws(() => run('fenwick',{l:2,r:1}), core.InputError);
  assert.throws(() => run('counting-sort',{nums:'0 1000000000'}), core.InputError);
});

test('container order, traversal, negative values and dynamic programming', () => {
  assert.deepEqual(run('tree-postorder',{root:'[1,2,3,null,4]'}).result,[4,2,3,1]);
  assert.equal(run('lca',{a:3,b:7}).result,3);
  assert.deepEqual(run('stack',{nums:'1 2 3'}).result,[3,2,1]);
  assert.deepEqual(run('queue',{nums:'1 2 3'}).result,[1,2,3]);
  assert.deepEqual(run('min-queue',{nums:'3 1 1 4 2',k:2}).result,[1,1,1,2]);
  assert.equal(run('brackets',{s:'([)]'}).result,false);
  assert.equal(run('kadane',{nums:'-9 -2 -7'}).result,-2);
  assert.equal(run('lis',{nums:'2 2 2'}).result,1);
  assert.equal(run('coin-change',{nums:'2 4',amount:7}).result,-1);
  assert.equal(run('subset-sum',{nums:'2',target:4}).result,false);
  assert.equal(run('grid-paths',{rows:3,cols:3,edges:'[]'}).result,6);
  assert.equal(run('range-dp',{nums:'3 1 2'}).result,9);
  assert.equal(run('bitmask-dp',{nums:'4 1 2 5'}).result,3);
  assert.equal(run('edit-distance').result,3);
  assert.deepEqual(run('difference-array',{n:3,edges:'[[0,2],[2,2]]'}).result,[1,1,2]);
});

test('graph cycles, disconnected and parallel edges, rerouting, shortest paths and spanning weights', () => {
  const parallel = {n:3,edges:'[[0,1],[0,1],[1,2]]'};
  assert.deepEqual(run('bridges',parallel).result,[2]);
  assert.deepEqual(run('articulation',parallel).result,[1]);
  assert.equal(run('directed-cycle',parallel).result,false);
  assert.equal(run('bipartite',{n:3,edges:'[[0,1],[1,2],[2,0]]'}).result,false);
  assert.deepEqual(run('scc').result,[0,0,0,1,1]);
  assert.equal(run('kuhn').result,3);
  assert.equal(run('max-flow',{n:4,edges:'[[0,1],[0,2],[1,3],[2,3]]',weights:'4 2 1 5'}).result,3);
  assert.deepEqual(run('bellman-ford',{n:2,edges:'[[0,1],[1,0]]',weights:'1 -2'}).result,[]);
  assert.deepEqual(run('bellman-ford',{n:3,edges:'[[1,2]]',weights:'-1'}).result,[0,Infinity,Infinity]);
  assert.throws(()=>run('zero-one-bfs',{weights:'1 0 2 0 0 1'}),core.InputError);
  assert.equal(run('prim',{n:3,edges:'[[0,1]]',weights:'2'}).result,null);
  for(let k=0;k<20;k++) {
    const weights=Array.from({length:6},()=>int(0,1)).join(' ');
    const source=run('floyd-warshall',{weights}).result[0];
    for(const id of ['zero-one-bfs','bellman-ford']) assert.deepEqual(run(id,{weights}).result,source);
    assert.equal(run('kruskal',{weights}).result,run('prim',{weights}).result);
  }
});

test('string matching uses code point indices and includes overlapping matches', () => {
  for (const s of ['aaaaa','🙂a🙂a🙂','ababa','a']) {
    const a = [...s];
    for (const p of ['aaa','🙂a','aba','a','longer']) {
      const starts = a.map((_,i)=>i).filter(i=>a.slice(i,i+[...p].length).join('')===p);
      for(const id of ['kmp','rabin-karp']) assert.deepEqual(run(id,{s,p}).result,starts);
    }
    const suffixes = a.map((_,i)=>i).sort((i,j)=>a.slice(i).join('') < a.slice(j).join('') ? -1 : 1);
    assert.deepEqual(run('suffix-array',{s}).result,suffixes);
  }
  assert.deepEqual(run('manacher').result,[1,2,1,4,1,2,1]);
  assert.deepEqual(run('z-function',{s:'aaaa'}).result,[0,3,2,1]);
});

test('arithmetic, geometry, scheduling and numerical examples', () => {
  assert.deepEqual(run('sieve',{n:10}).result,[2,3,5,7]);
  assert.deepEqual(run('factorization',{n:60}).result,[2,2,3,5]);
  assert.deepEqual(run('divisors',{n:12}).result,[6,28]);
  assert.equal(run('totient',{n:12}).result,4);
  assert.equal(run('binary-power',{b:0}).result,1);
  assert.equal(run('binomial',{n:0,k:0}).result,1);
  assert.deepEqual(run('submasks',{mask:0}).result,[0]);
  assert.equal(run('nim',{nums:'1 2 3'}).result,false);
  assert.equal(run('factorial-power').result,24);
  assert.throws(()=>run('factorial-power',{p:9}),core.InputError);
  assert.equal(run('matrix-rank',{nums:'1 2 2 4'}).result,1);
  assert.equal(run('determinant',{nums:'0 1 1 0'}).result,-1);
  assert.equal(run('polygon-area',{edges:'[[0,0],[4,0],[0,3]]'}).result,6);
  assert.deepEqual(run('convex-hull',{edges:'[[0,0],[1,1],[2,2]]'}).result,[[0,0],[2,2]]);
  assert.equal(run('interval-scheduling').result,3);
  assert.equal(run('segment-union').result,7);
  assert.ok(Math.abs(run('simpson',{n:40}).result-0.2)<1e-6);
});

test('advanced structures, failure links, ancestor jumps and enumeration', () => {
  assert.equal(run('treap').result,6);
  assert.equal(run('treap',{nums:'5 2 3',priorities:'1 2 3'}).result,3);
  assert.equal(run('binary-lifting').result,1);
  assert.equal(run('binary-lifting',{u:0,v:8}).result,0);
  assert.equal(run('aho-corasick').result,4);
  assert.equal(run('aho-corasick',{words:'a aa aaa',s:'aaaa'}).result,9);
  assert.deepEqual(run('euler-path',{n:3,edges:'[[0,1],[1,2]]'}).result,[2,1,0]);
  assert.deepEqual(run('euler-path',{n:4,edges:'[[0,1],[0,1],[2,3],[2,3]]'}).result,[]);
  assert.equal(run('combinations',{n:10,k:5}).result.length,252);
  assert.equal(run('inclusion-exclusion',{n:20,nums:'2 4 5'}).result,12);
});

test('page files obey the webview rules', () => {
  const html = read('visualizer.html');
  const css = ['visualizer.css', 'visualizer-stage.css', 'visualizer-notes.css', 'visualizer-practice.css', 'visualizer-play.css', 'visualizer-guide.css', 'visualizer-pages.css'].map(read).join('\n'), play = read('route.js') + read('visualizer-play.js') + read('visualizer-notes.js') + read('visualizer-guide.js') + read('visualizer-links.js') + read('visualizer-practice.js') + read('visualizer-tree.js') + read('lodestar.js') + read('load-star.js') + read('visualizer-pages.js');
  for (const need of ['<!--CSP-->', 'href="palette.css"', 'href="visualizer.css"', 'src="visualizer.js"', 'href="visualizer-stage.css"', 'href="visualizer-play.css"', 'src="visualizer-play.js"']) assert.equal(html.split(need).length, 2, need);
  assert.ok(html.indexOf('<!--CSP-->') < html.indexOf('<meta'));
  assert.ok(!/\sstyle\s*=/i.test(html) && !/<style/i.test(html) && !/\son[a-z]+\s*=/i.test(html));
  assert.deepEqual(html.match(/<script[^>]*>[^<]*<\/script>/g), ['<script src="route.js"></script>', '<script src="visualizer.js"></script>', '<script src="visualizer-notes-data.js"></script>', '<script src="visualizer-notes.js"></script>', '<script src="visualizer-problems.js"></script>', '<script src="visualizer-practice.js"></script>', '<script src="visualizer-play.js"></script>', '<script src="visualizer-links.js"></script>', '<script src="visualizer-guide.js"></script>', '<script src="visualizer-tree.js"></script>', '<script src="lodestar.js"></script>', '<script src="load-star.js"></script>', '<script src="visualizer-pages.js"></script>']);
  for (const f of [...html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))"/g)]) assert.ok(read(f[1]).length, f[1]);
  assert.ok(!/https?:|\/\/fonts|@import|url\(/.test(css) && !/(src|href)="https?:/.test(html));
  assert.ok(!/\beval\s*\(|new Function|innerHTML|outerHTML|insertAdjacentHTML|document\.write|setAttribute\('style'/.test(source + play));
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket/.test(source + play));
  for (const [name, text] of [['css', css], ['html', html]]) assert.ok(!/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i.test(text.replace(/href="#[^"]*"/g, '')), name + ' has a hard-coded colour');
  const known = new Set([...read('palette.css').matchAll(/--([a-z0-9]+):/g)].map((m) => m[1]));
  const local = new Set([...css.matchAll(/--([a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  for (const m of css.matchAll(/var\(--([a-z0-9-]+)/g)) assert.ok(known.has(m[1]) || local.has(m[1]) || (source + play).includes("'--" + m[1] + "'"), 'unknown variable ' + m[1]);
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of source.matchAll(/\$\('([a-z-]+)'\)/g)) assert.ok(ids.has(m[1]), 'no element with id ' + m[1]);
});
