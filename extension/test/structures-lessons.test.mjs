// Tree and cache lessons against independent brute force, plus the displayed C++ itself.
// DSA_VISUALIZER may name another build of visualizer.js, for example a temporary merged copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.DSA_VISUALIZER ? path.resolve(process.env.DSA_VISUALIZER) : path.join(here, '../media/visualizer.js');
const core = (await import(pathToFileURL(file))).default;

const ids = ['euler-tour', 'small-to-large', 'dynamic-segment-tree', 'merge-sort-tree', 'wavelet-tree', 'splay-tree', 'red-black-tree',
  'b-tree', 'skip-list', 'lru-cache', 'lfu-cache', 'bloom-filter', 'interval-tree', 'segment-tree-descent'];
let seed = 90125;
const random = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const array = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const sum = (a) => a.reduce((s, x) => s + x, 0);
const unique = (a) => [...new Set(a)].sort((x, y) => x - y);
let longest = 0;
function result(id, input) {
  const text = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? JSON.stringify(v) : String(v)]));
  const { steps, result } = core.runAlgorithm(id, text);
  longest = Math.max(longest, steps.length);
  assert.ok(steps.length <= 200, id + ' took ' + steps.length + ' steps for ' + JSON.stringify(text));
  for (const s of steps) for (const p of s.view) if (p.t === 'net') for (const n of p.nodes) assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y) && n.x >= 0 && n.x <= p.w && n.y <= p.h, id + ' draws outside its panel');
  return result;
}
const rejects = (id, input) => assert.throws(() => result(id, input), core.InputError, id + ' ' + JSON.stringify(input));
const tree = (n) => array(n, (i) => (i ? random(3) ? random(i) : i - 1 : -1));
const inside = (parent, v, root) => { while (v > root) v = parent[v]; return v === root; };
const range = (n) => { const l = random(n); return [l, l + random(n - l)]; };

test('every lesson has 5 to 200 default steps and uses its code', () => {
  for (const id of ids) {
    const a = core.algorithms.find((x) => x.id === id), { steps } = core.runAlgorithm(id);
    assert.ok(a, id);
    assert.ok(steps.length >= 5 && steps.length <= 200, id + ' ' + steps.length);
    assert.ok(new Set(steps.map((s) => s.line)).size >= 2, id);
  }
});

test('Euler tour and small-to-large match direct subtree scans', () => {
  for (let trial = 0; trial < 150; trial++) {
    const n = trial < 10 ? 1 : trial < 20 ? 14 : 1 + random(14), parent = tree(n), value = array(n, () => random(1999) - 999), colour = array(n, () => random(6)), q = random(n);
    assert.equal(result('euler-tour', { parent, value, q }), sum(value.filter((_, v) => inside(parent, v, q))));
    assert.deepEqual([...result('small-to-large', { parent, colour })], array(n, (r) => new Set(colour.filter((_, v) => inside(parent, v, r))).size));
  }
  rejects('euler-tour', { parent: [0, 0], value: [1, 2], q: 0 });
  rejects('euler-tour', { parent: [-1, 2, 0], value: [1, 2, 3], q: 0 });
  rejects('euler-tour', { parent: [-1, 0], value: [1], q: 0 });
  rejects('euler-tour', { parent: [-1, 0], value: [1, 2], q: 2 });
  rejects('small-to-large', { parent: [-1, 0], colour: [1, 100] });
});

test('range structures match direct scans', () => {
  for (let trial = 0; trial < 200; trial++) {
    const size = [1, 2, 7, 64, 1000, 1024][random(6)], q = trial % 9 ? 1 + random(8) : 8;
    const positions = array(q, () => random(size)), amounts = array(q, () => random(41) - 20), [l, r] = range(size);
    assert.equal(result('dynamic-segment-tree', { size, positions, amounts, l, r }), sum(amounts.filter((_, i) => positions[i] >= l && positions[i] <= r)));
    const n = trial % 9 ? 1 + random(12) : 12, a = array(n, () => random(trial % 2 ? 100 : 5)), [s, e] = range(n), part = a.slice(s, e + 1).sort((x, y) => x - y), x = random(102) - 1;
    assert.equal(result('merge-sort-tree', { nums: a, l: s, r: e, x }), part.filter((y) => y <= x).length);
    for (let k = 1; k <= part.length; k++) assert.equal(result('wavelet-tree', { nums: a, l: s, r: e, k }), part[k - 1]);
    const b = array(1 + random(16), () => random(4)), total = sum(b), target = 1 + random(total + 2);
    let p = 0;
    assert.equal(result('segment-tree-descent', { nums: b, x: target }), b.findIndex((y) => (p += y) >= target));
  }
  rejects('wavelet-tree', { nums: [1, 2], l: 0, r: 1, k: 3 });
  rejects('merge-sort-tree', { nums: [1, 2], l: 1, r: 0, x: 1 });
  rejects('dynamic-segment-tree', { size: 8, positions: [8], amounts: [1], l: 0, r: 1 });
  rejects('dynamic-segment-tree', { size: 8, positions: [1, 2], amounts: [1], l: 0, r: 1 });
  rejects('segment-tree-descent', { nums: [1, -1], x: 1 });
});

function searchTree(nodes, root, keys) {
  const out = [];
  (function walk(i, p) { if (i < 0) return; assert.equal(nodes[i].p, p); walk(nodes[i].l, i); out.push(nodes[i].key); walk(nodes[i].r, i); })(root, -1);
  assert.deepEqual(out, unique(keys));
}
const keyLists = (max, count) => array(count, (t) => (t === 0 ? [5] : t === 1 ? array(max, (i) => i) : t === 2 ? array(max, (i) => max - i) : t === 3 ? Array(max).fill(3) : array(t % 4 ? 1 + random(max) : max, () => random(t % 2 ? 200 : 12) - 5)));

test('splay and red–black trees keep their invariants', () => {
  for (const nums of keyLists(10, 150)) {
    const x = random(2) ? nums[random(nums.length)] : random(15), out = result('splay-tree', { nums, x });
    searchTree(out.nodes, out.root, nums);
    assert.equal(out.found, nums.includes(x));
    if (out.found) assert.equal(out.nodes[out.root].key, x);
  }
  for (const nums of keyLists(12, 300)) {
    const { nodes, root } = result('red-black-tree', { nums });
    searchTree(nodes, root, nums);
    assert.equal(nodes[root].red, false);
    (function black(i) {
      if (i < 0) return 1;
      const { l, r, red } = nodes[i], a = black(l), b = black(r);
      assert.equal(a, b);
      if (red) for (const c of [l, r]) assert.ok(c < 0 || !nodes[c].red, 'red child of red');
      return a + (red ? 0 : 1);
    })(root);
  }
  rejects('red-black-tree', { nums: [1000] });
});

test('B-tree nodes stay sorted, balanced and within capacity', () => {
  for (const nums of keyLists(16, 200)) for (const degree of [2, 3, 4]) {
    const { root, nodes } = result('b-tree', { nums, degree }), out = [], depths = new Set();
    (function walk(i, depth) {
      const { keys, kids } = nodes[i];
      assert.ok(keys.length <= 2 * degree - 1 && keys.length >= (i === root ? 1 : degree - 1));
      assert.ok(!kids.length || kids.length === keys.length + 1);
      if (!kids.length) depths.add(depth);
      keys.forEach((x, k) => { if (kids.length) walk(kids[k], depth + 1); out.push(x); });
      if (kids.length) walk(kids[keys.length], depth + 1);
    })(root, 0);
    assert.deepEqual(out, unique(nums));
    assert.equal(depths.size, 1);
  }
  rejects('b-tree', { nums: [1], degree: 1 });
});

test('skip list lanes are sorted and reproducible', () => {
  for (const nums of keyLists(10, 150)) {
    const input = { nums, x: random(15), seed: random(1000001) }, out = result('skip-list', input);
    assert.equal(out.found, nums.includes(input.x));
    assert.deepEqual(result('skip-list', input), out);
    assert.deepEqual(out.nodes.map((n) => n.key).sort((a, b) => a - b), unique(nums));
    for (let level = 0; level < 4; level++) {
      const lane = out.nodes.map((n, i) => ({ ...n, id: i + 1 })).filter((n) => n.next.length > level).sort((a, b) => a.key - b.key);
      lane.forEach((n, i) => assert.equal(n.next[level], i + 1 < lane.length ? lane[i + 1].id : -1));
    }
  }
});

const makeOps = () => array(1 + random(20), () => (random(2) ? { key: random(5) } : { key: random(5), value: random(100) }));
const opsText = (ops) => ops.map((o) => (o.value === undefined ? 'get ' + o.key : 'put ' + o.key + ' ' + o.value)).join(', ');
// Timestamps and full scans instead of lists and buckets.
function cache(ops, capacity, frequent) {
  const data = new Map(), out = [];
  ops.forEach(({ key, value }, now) => {
    const e = data.get(key);
    if (e) { e.uses++; e.last = now; if (value !== undefined) e.value = value; }
    if (value === undefined) { out.push(e ? e.value : -1); return; }
    if (e) return;
    if (data.size === capacity) data.delete([...data].sort(([, a], [, b]) => (frequent && a.uses - b.uses) || a.last - b.last)[0][0]);
    data.set(key, { value, uses: 1, last: now });
  });
  return { out, data };
}
test('LRU and LFU caches match timestamp simulations', () => {
  for (let trial = 0; trial < 300; trial++) {
    const ops = makeOps(), capacity = 1 + random(4), text = opsText(ops);
    const a = cache(ops, capacity, false), b = cache(ops, capacity, true);
    const lru = result('lru-cache', { capacity, ops: text }), lfu = result('lfu-cache', { capacity, ops: text });
    assert.deepEqual(lru.out, a.out, text);
    assert.deepEqual(lru.entries, [...a.data].sort((x, y) => y[1].last - x[1].last).map(([k, e]) => [k, e.value]));
    assert.deepEqual(lfu.out, b.out, text);
    assert.deepEqual(lfu.entries, [...b.data].sort((x, y) => x[0] - y[0]).map(([k, e]) => [k, e.value, e.uses]));
  }
  for (const id of ['lru-cache', 'lfu-cache']) for (const ops of ['pop 1', 'put 1', 'get 1 2', ' , ', Array(21).fill('get 1').join(',')]) rejects(id, { capacity: 2, ops });
});

test('Bloom filter has no false negatives and interval search is exact', () => {
  for (let trial = 0; trial < 200; trial++) {
    const nums = array(1 + random(12), () => random(60)), m = 2 + random(31), k = 1 + random(5), x = random(60);
    const places = (v) => array(k, (i) => (v + i * (1 + v % (m - 1))) % m), set = new Set(nums.flatMap(places));
    assert.equal(result('bloom-filter', { nums, x, m, k }), places(x).every((p) => set.has(p)));
    assert.equal(result('bloom-filter', { nums, x: nums[0], m, k }), true);
    const intervals = array(trial % 9 ? 1 + random(12) : 12, (i) => { const a = trial % 9 ? random(50) : i; return [a, a + random(8)]; }), lo = random(60), hi = lo + random(5);
    const hits = intervals.filter(([a, b]) => a <= hi && lo <= b), found = result('interval-tree', { intervals, lo, hi });
    if (!hits.length) assert.equal(found, null);
    else assert.ok(hits.some((h) => h[0] === found[0] && h[1] === found[1]));
  }
  rejects('interval-tree', { intervals: [[5, 3]], lo: 1, hi: 2 });
  rejects('interval-tree', { intervals: [[1, 3]], lo: 3, hi: 2 });
  rejects('bloom-filter', { nums: [1], x: 1, m: 1, k: 1 });
});

test('displayed C++ returns the same results as the traces', (t) => {
  if (spawnSync('g++', ['--version']).status !== 0) return t.skip('g++ is not installed');
  const vec = (a) => 'vector<int>{' + a.join(',') + '}', body = [], expected = [];
  const check = (id, value, code) => { expected.push(id + ' ' + [value].flat(9).map(Number).join(' ')); body.push(`{ using namespace L_${id.replace(/-/g, '_')}; cout<<"${id}"; ${code} cout<<"\\n"; }`); };
  const out = (e) => `cout<<' '<<(${e});`;
  for (let trial = 0; trial < 12; trial++) {
    const n = 1 + random(12), parent = tree(n), a = array(n, () => random(20)), [l, r] = range(n), q = random(n), k = 1 + random(r - l + 1), x = 1 + random(20);
    const keys = array(12, () => random(40)), ten = keys.slice(0, 10);
    check('euler-tour', result('euler-tour', { parent, value: a, q }), out(`SubtreeSums(${vec(parent)},${vec(a)}).sum(${q})`));
    check('small-to-large', [...result('small-to-large', { parent, colour: a })], `for(int y:distinctColours(${vec(parent)},${vec(a)})) cout<<' '<<y;`);
    const positions = array(6, () => random(100)), amounts = array(6, () => random(30) - 10);
    check('dynamic-segment-tree', result('dynamic-segment-tree', { size: 100, positions, amounts, l: 10, r: 70 }), `SparseTree s(100); ${positions.map((p, i) => `s.add(${p},${amounts[i]});`).join('')} ${out('s.sum(10,70)')}`);
    check('merge-sort-tree', result('merge-sort-tree', { nums: a, l, r, x }), out(`MergeSortTree(${vec(a)}).atMost(${l},${r},${x})`));
    check('wavelet-tree', result('wavelet-tree', { nums: a, l, r, k }), out(`WaveletTree(${vec(a)}).kth(${l},${r},${k})`));
    check('segment-tree-descent', result('segment-tree-descent', { nums: a, x: x * 4 }), out(`PrefixSearch(${vec(a)}).firstAtLeast(${x * 4})`));
    const splay = result('splay-tree', { nums: ten, x }), fields = (s) => [s.root, s.nodes.map((v) => [v.key, v.l, v.r, v.p])];
    const dump = `cout<<' '<<s.root; for(auto& v:s.t) cout<<' '<<v.key<<' '<<v.l<<' '<<v.r<<' '<<v.p`;
    check('splay-tree', [splay.found, fields(splay)], `SplayTree s; for(int y:${vec(ten)}) s.insert(y); ${out(`s.find(${x})`)} ${dump};`);
    const rb = result('red-black-tree', { nums: keys });
    check('red-black-tree', [rb.root, rb.nodes.map((v) => [v.key, v.l, v.r, v.p, v.red])], `RedBlackTree s; for(int y:${vec(keys)}) s.insert(y); ${dump}<<' '<<v.red;`);
    const degree = 2 + trial % 3, bt = result('b-tree', { nums: keys, degree });
    check('b-tree', [bt.root, bt.nodes.map((v) => [v.keys, -1, v.kids, -2])], `BTree s(${degree}); for(int y:${vec(keys)}) s.insert(y); cout<<' '<<s.root; for(auto& v:s.t) { for(int y:v.keys) cout<<' '<<y; cout<<" -1"; for(int y:v.kids) cout<<' '<<y; cout<<" -2"; }`);
    const sk = result('skip-list', { nums: ten, x, seed: trial * 999 });
    check('skip-list', [sk.found, sk.nodes.map((v) => [v.key, v.next])], `SkipList s(${trial * 999}); for(int y:${vec(ten)}) s.insert(y); ${out(`s.find(${x})`)} for(size_t i=1;i<s.t.size();++i) { cout<<' '<<s.t[i].key; for(int y:s.t[i].next) cout<<' '<<y; }`);
    const ops = makeOps(), capacity = 1 + trial % 4;
    for (const [id, type] of [['lru-cache', 'LRUCache'], ['lfu-cache', 'LFUCache']])
      check(id, result(id, { capacity, ops: opsText(ops) }).out, `${type} s(${capacity}); ${ops.map((o) => (o.value === undefined ? out(`s.get(${o.key})`) : `s.put(${o.key},${o.value});`)).join('')}`);
    check('bloom-filter', result('bloom-filter', { nums: ten, x, m: 32, k: 2 }), `BloomFilter s(32,2); for(int y:${vec(ten)}) s.add(y); ${out(`s.mayContain(${x})`)}`);
    const intervals = array(6, () => { const s = random(50); return [s, s + random(9)]; }), hit = result('interval-tree', { intervals, lo: x, hi: x + 3 });
    check('interval-tree', hit || [-1], `IntervalTree s; int root=-1; ${intervals.map((p) => `root=s.insert(root,${p});`).join('')} int i=s.overlap(${x},${x + 3}); if(i<0) cout<<" -1"; else cout<<' '<<s.t[i].lo<<' '<<s.t[i].hi;`);
  }
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-structures-'));
  try {
    const cpp = path.join(dir, 'main.cpp'), exe = path.join(dir, 'main.exe');
    writeFileSync(cpp, '#include <bits/stdc++.h>\nusing namespace std;\n' + ids.map((id) => `namespace L_${id.replace(/-/g, '_')} {\n${core.algorithms.find((a) => a.id === id).code.lines.join('\n')}\n}`).join('\n') + '\nint main(){\n' + body.join('\n') + '\n}\n');
    const built = spawnSync('g++', ['-std=c++14', '-D_GLIBCXX_DEBUG', cpp, '-o', exe], { encoding: 'utf8', timeout: 120000 });
    assert.equal(built.status, 0, built.stderr);
    const ran = spawnSync(exe, [], { encoding: 'utf8', timeout: 20000 });
    assert.equal(ran.status, 0, ran.stderr);
    assert.deepEqual(ran.stdout.trim().split(/\r?\n/).map((s) => s.trim()), expected.map((s) => s.trim()));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test.after(() => console.log('longest trace: ' + longest + ' steps'));
