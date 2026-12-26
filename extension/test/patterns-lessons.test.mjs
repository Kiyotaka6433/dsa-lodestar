// Checks the interview pattern lessons against independent brute force and runs their displayed C++.
// Before merging: DSA_VISUALIZER=<merged copy> node --test test/patterns-lessons.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const core = createRequire(import.meta.url)(process.env.DSA_VISUALIZER ? path.resolve(process.env.DSA_VISUALIZER) : '../media/visualizer.js');
const raw = (input) => Object.fromEntries(Object.entries(input).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
function run(id, input) {
  const out = core.runAlgorithm(id, raw(input));
  assert.ok(out.steps.length <= 200, `${id} takes ${out.steps.length} steps for ${JSON.stringify(input)}`);
  return out.result;
}
const fails = (id, input, field) => assert.throws(() => core.runAlgorithm(id, raw(input)), (e) => e.name === 'InputError' && e.field === field && e.message.length > 15);
let seed = 90210;
const random = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const array = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const ints = (low, high, most, least = 1) => array(least + random(most - least + 1), () => low + random(high - low + 1));
const sorted = (a) => a.slice().sort((x, y) => x - y);
const times = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Random level-order tree plus explicit nodes, built without the visualizer's parser.
function randomTree(n) {
  if (!n) return { list: [], root: null };
  const make = () => ({ v: random(100) - 50, l: null, r: null }), root = make(), all = [root];
  while (all.length < n) { const p = all[random(all.length)], side = random(2) ? 'l' : 'r'; if (!p[side]) all.push(p[side] = make()); }
  const list = [], q = [root];
  while (q.length) { const x = q.shift(); list.push(x ? x.v : null); if (x) q.push(x.l, x.r); }
  while (list[list.length - 1] === null) list.pop();
  return { list, root };
}

test('sorting lessons sort, on random, reversed, equal and extreme inputs', () => {
  const kinds = { 'shell-sort': [-50, 50, 14], 'radix-sort': [0, 9999, 14], 'bucket-sort': [0, 99, 16], 'dutch-flag': [0, 2, 24] };
  for (const [id, [low, high, most]] of Object.entries(kinds)) {
    const edge = [[low], array(most, () => high), array(most, () => low), array(most, (i) => Math.max(low, high - i))];
    for (const nums of [...edge, ...array(60, () => ints(low, high, most))]) assert.deepEqual(run(id, { nums }), sorted(nums), id);
  }
  times(40, (i) => { const n = 1 + i % 20; assert.deepEqual(run('cyclic-sort', { nums: mix(array(n, (k) => k + 1)) }), array(n, (k) => k + 1)); });
  assert.deepEqual(run('cyclic-sort', { nums: array(20, (k) => (k + 1) % 20 + 1) }), array(20, (k) => k + 1));
  fails('cyclic-sort', { nums: [1, 1] }, 'nums'); fails('dutch-flag', { nums: [3] }, 'nums'); fails('radix-sort', { nums: [-1] }, 'nums'); fails('bucket-sort', { nums: [100] }, 'nums');
});

test('majority vote, next permutation and rotation match direct definitions', () => {
  times(100, () => {
    const nums = ints(0, 2, 15);
    assert.equal(run('majority-vote', { nums }), [0, 1, 2].find((x) => nums.filter((y) => y === x).length > nums.length / 2) ?? null);
    const k = random(40), n = nums.length, turned = [];
    nums.forEach((x, i) => { turned[(i + k) % n] = x; });
    assert.deepEqual(run('rotate-array', { nums, k }), turned);
  });
  const orders = (a) => (a.length ? a.flatMap((x, i) => orders([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])) : [[]]);
  for (const base of [[1, 2, 3, 4], [0, 1, 1, 2], [2, 2], [7]]) {
    const all = [...new Set(orders(base).map(String))].sort().map((s) => s.split(',').map(Number));
    all.forEach((nums, i) => assert.deepEqual(run('next-permutation', { nums }), { found: i + 1 < all.length, nums: all[(i + 1) % all.length] }));
  }
});

test('water, container and histogram match quadratic brute force', () => {
  for (const nums of [[0], [5], [0, 0, 0], array(20, (i) => i), array(20, (i) => 20 - i), array(20, () => 9), ...array(120, () => ints(0, 9, 20))]) {
    const n = nums.length; let rain = 0, area = 0, rect = 0;
    for (let i = 0; i < n; i++) {
      rain += Math.min(Math.max(...nums.slice(0, i + 1)), Math.max(...nums.slice(i))) - nums[i];
      for (let j = i; j < n; j++) { area = Math.max(area, (j - i) * Math.min(nums[i], nums[j])); rect = Math.max(rect, (j - i + 1) * Math.min(...nums.slice(i, j + 1))); }
    }
    assert.equal(run('trapping-rain', { nums }), rain); assert.equal(run('container-water', { nums }), area); assert.equal(run('histogram-rectangle', { nums }), rect);
  }
  fails('trapping-rain', { nums: [-1] }, 'nums');
});

test('spiral order matches peeling and turning the matrix', () => {
  for (let rows = 1; rows <= 5; rows++) for (let cols = 1; cols <= 8; cols++) {
    const nums = ints(-9, 99, rows * cols, rows * cols), want = [];
    let g = array(rows, (r) => nums.slice(r * cols, r * cols + cols));
    while (g.length) { const top = g.shift(); want.push(...top); g = g.length ? top.map((_, c) => g.map((r) => r[r.length - 1 - c])) : []; }
    assert.deepEqual(run('spiral-matrix', { nums, cols }), want);
  }
  fails('spiral-matrix', { nums: [1, 2, 3], cols: 2 }, 'cols');
});

test('shuffle and sampling are repeatable, valid and close to uniform', () => {
  const last = array(4, () => 0), kept = array(6, () => 0);
  for (let s = 0; s < 3000; s++) {
    const key = random(1000001), a = run('fisher-yates', { nums: [0, 1, 2, 3], seed: key }), b = run('reservoir-sampling', { nums: [0, 1, 2, 3, 4, 5], k: 2, seed: key });
    assert.deepEqual(sorted(a), [0, 1, 2, 3]); assert.equal(new Set(b).size, 2);
    last[a[0]]++; b.forEach((x) => kept[x]++);
  }
  last.forEach((c) => assert.ok(Math.abs(c - 750) < 120, String(last))); kept.forEach((c) => assert.ok(Math.abs(c - 1000) < 150, String(kept)));
  assert.deepEqual(run('fisher-yates', { nums: [4], seed: 1 }), [4]);
  run('fisher-yates', { nums: array(24, (i) => i), seed: 3 }); run('reservoir-sampling', { nums: array(30, (i) => i), k: 10, seed: 3 });
  fails('reservoir-sampling', { nums: [1], k: 2 }, 'k');
});

test('intervals match a point by point count', () => {
  times(120, () => {
    const spans = array(1 + random(12), () => { const a = random(24); return [a, a + 1 + random(24 - a)]; });
    let rooms = 0;
    for (let t = 0; t < 24; t++) rooms = Math.max(rooms, spans.filter(([a, b]) => a <= t && t < b).length);
    assert.equal(run('meeting-rooms', { spans }), rooms);
    const closed = random(2) ? spans : spans.map(([a]) => [a, a]);
    // Half steps separate [1,2] and [3,4], which do not touch.
    const on = array(50, (t) => closed.some(([a, b]) => 2 * a <= t && t <= 2 * b)), want = [];
    on.forEach((x, t) => { if (x && !on[t - 1]) want.push([t / 2]); if (x && !on[t + 1]) want[want.length - 1].push(t / 2); });
    assert.deepEqual(run('merge-intervals', { spans: closed }), want);
  });
  fails('meeting-rooms', { spans: [[2, 2]] }, 'spans'); fails('merge-intervals', { spans: [[3, 2]] }, 'spans'); fails('merge-intervals', { spans: [] }, 'spans');
});

test('list and heap lessons match sorting', () => {
  times(80, () => {
    const [a, b, c] = array(3, () => sorted(ints(-9, 9, 10, 0)));
    assert.deepEqual(run('merge-k-lists', { a, b, c }), sorted([...a, ...b, ...c]));
    const nums = ints(-30, 30, 20), k = 1 + random(nums.length);
    assert.deepEqual(run('top-k', { nums, k }), sorted(nums).reverse().slice(0, k));
    assert.deepEqual(run('running-median', { nums }), nums.map((_, i) => { const s = sorted(nums.slice(0, i + 1)); return (s[i >> 1] + s[(i + 1) >> 1]) / 2; }));
  });
  assert.deepEqual(run('merge-k-lists', { a: [], b: [], c: [] }), []);
  fails('merge-k-lists', { a: [2, 1] }, 'a'); fails('top-k', { nums: [1], k: 2 }, 'k');
});

test('tree lessons match direct traversals and all-pairs distances', () => {
  const inorder = (x) => (x ? [...inorder(x.l), x.v, ...inorder(x.r)] : []);
  for (let i = 0; i < 120; i++) {
    const { list, root } = randomTree(1 + i % 15);
    assert.deepEqual(run('morris-inorder', { root: list }), inorder(root));
    const pre = (x) => (x ? [x.v, ...pre(x.l), ...pre(x.r)] : ['#']);
    const { tokens, copy } = run('tree-serialize', { root: list });
    assert.equal(tokens, pre(root).join(' '));
    const same = (x, at) => (x ? at >= 0 && copy[at].v === x.v && same(x.l, copy[at].l) && same(x.r, copy[at].r) : at === -1);
    assert.ok(same(root, copy.length ? 0 : -1));
    const all = []; (function collect(x, up) { if (!x) return; const id = all.length; all.push(up); collect(x.l, id); collect(x.r, id); })(root, -1);
    const d = all.map((_, a) => all.map((_, b) => (a === b ? 0 : all[a] === b || all[b] === a ? 1 : 99)));
    all.forEach((_, k) => all.forEach((_, a) => all.forEach((_, b) => { d[a][b] = Math.min(d[a][b], d[a][k] + d[k][b]); })));
    assert.equal(run('tree-diameter', { root: list }), Math.max(...d.flat()));
  }
  run('tree-diameter', { root: array(31, (i) => i) });
  fails('morris-inorder', { root: array(16, (i) => i) }, 'root');
});

test('trie XOR matches every pair', () => {
  for (const nums of [[0, 0], [31, 0], [7, 7, 7], array(8, (i) => i * 4), ...array(100, () => ints(0, 31, 8, 2))])
    assert.equal(run('trie-xor', { nums }), Math.max(...nums.flatMap((x) => nums.map((y) => x ^ y))));
  fails('trie-xor', { nums: [32, 1] }, 'nums');
});

test('displayed C++ gives the same results as the traces', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-patterns-'));
  try {
    const used = [], body = [], want = [];
    const space = (id) => 'lesson_' + id.replace(/-/g, '_');
    const vec = (a) => 'vector<int>{' + a.join(',') + '}';
    const pairs = (a) => 'vector<pair<int,int>>{' + a.map((x) => `{${x}}`).join(',') + '}';
    const add = (id, input, code, answer) => { if (!used.includes(id)) used.push(id); body.push(`{ using namespace ${space(id)}; ${code} cout<<'\\n'; }`); want.push([id, input, [answer(run(id, input))].flat(9).join(' ')]); };
    const inPlace = { 'shell-sort': ['shellSort', -50, 50, 14], 'radix-sort': ['radixSort', 0, 9999, 14], 'bucket-sort': ['bucketSort', 0, 99, 16], 'dutch-flag': ['sortColors', 0, 2, 24] };
    const id = (x) => x;
    const tree = (x) => (x ? `node(${x.v},${tree(x.l)},${tree(x.r)})` : 'nullptr');
    times(6, () => {
      for (const [name, [fn, low, high, most]] of Object.entries(inPlace)) { const nums = ints(low, high, most); add(name, { nums }, `auto a=${vec(nums)}; ${fn}(a); print(a);`, id); }
      const nums = ints(0, 9, 15), k = 1 + random(Math.min(10, nums.length)), order = mix(array(8, (i) => i + 1)), key = random(1000001), v = `auto a=${vec(nums)};`;
      add('cyclic-sort', { nums: order }, `auto a=${vec(order)}; cyclicSort(a); print(a);`, id);
      const few = ints(0, 1, 9);
      add('majority-vote', { nums: few }, `int x=0; if(majority(${vec(few)},x)) cout<<x; else cout<<"none";`, (r) => r ?? 'none');
      add('next-permutation', { nums }, `${v} cout<<nextPermutation(a)<<' '; print(a);`, (r) => [Number(r.found), r.nums]);
      add('trapping-rain', { nums }, `${v} cout<<trap(a);`, id);
      add('container-water', { nums }, `${v} cout<<maxArea(a);`, id);
      add('histogram-rectangle', { nums }, `${v} cout<<largestRectangle(a);`, id);
      const cols = 1 + random(5), rows = 1 + random(4), flat = ints(0, 9, rows * cols, rows * cols);
      add('spiral-matrix', { nums: flat, cols }, `print(spiral({${array(rows, (r) => '{' + flat.slice(r * cols, r * cols + cols) + '}')}}));`, id);
      add('rotate-array', { nums, k: k * 7 }, `${v} rotateRight(a,${k * 7}); print(a);`, id);
      add('fisher-yates', { nums, seed: key }, `${v} shuffleValues(a,${key}u); print(a);`, id);
      add('reservoir-sampling', { nums, k, seed: key }, `${v} print(sampleStream(a,${k},${key}u));`, id);
      const spans = array(1 + random(8), () => { const a = random(20); return [a, a + 1 + random(4)]; });
      add('merge-intervals', { spans }, `vector<int> o; for(auto x:mergeIntervals(${pairs(spans)})) { o.push_back(x.first); o.push_back(x.second); } print(o);`, id);
      add('meeting-rooms', { spans }, `cout<<meetingRooms(${pairs(spans)});`, id);
      const lists = array(3, () => sorted(ints(-9, 9, 6, 0))), chain = (a) => a.reduceRight((n, x) => `new ListNode{${x},${n}}`, 'nullptr');
      add('merge-k-lists', { a: lists[0], b: lists[1], c: lists[2] }, `vector<int> o; for(auto p=mergeLists({${lists.map(chain).map((s) => `(ListNode*)${s === 'nullptr' ? 'nullptr' : `(${s})`}`)}});p;p=p->next) o.push_back(p->val); print(o);`, id);
      add('running-median', { nums }, `${v} print(medians(a));`, id);
      add('top-k', { nums, k }, `${v} print(largest(a,${k}));`, id);
      const t = randomTree(1 + random(12)), node = 'auto node=[](int v,TreeNode* l,TreeNode* r){auto x=new TreeNode(v);x->left=l;x->right=r;return x;}; auto root=' + tree(t.root) + ';';
      add('morris-inorder', { root: t.list }, `${node} auto once=morris(root); if(morris(root)!=once) cout<<"changed "; print(once);`, id);
      add('tree-diameter', { root: t.list }, `${node} cout<<diameter(root);`, id);
      add('tree-serialize', { root: t.list }, `${node} stringstream s,again; save(root,s); auto copy=load(s); save(copy,again); string w; vector<string> o; while(again>>w) o.push_back(w); print(o);`, (r) => r.tokens);
      const bits = ints(0, 31, 8, 2);
      add('trie-xor', { nums: bits }, `cout<<maximumXor(${vec(bits)});`, id);
    });
    const file = path.join(dir, 'all.cpp'), exe = path.join(dir, 'all.exe');
    writeFileSync(file, '#include <bits/stdc++.h>\nusing namespace std;\ntemplate<class T> void print(const vector<T>& a) { for(size_t i=0;i<a.size();++i) cout<<(i?" ":"")<<a[i]; }\n'
      + used.map((x) => `namespace ${space(x)} {\n${core.byId.get(x).code.lines.join('\n')}\n}`).join('\n') + '\n' + body.map((b, i) => `void case${i}() ${b}`).join('\n') + `\nint main(){${body.map((_, i) => `case${i}();`).join('')}}\n`);
    const built = spawnSync('g++', ['-std=c++14', '-O1', file, '-o', exe], { encoding: 'utf8', timeout: 110000 });
    assert.equal(built.status, 0, (built.stderr || String(built.error)).slice(0, 3000));
    const ran = spawnSync(exe, { encoding: 'utf8', timeout: 20000 });
    assert.equal(ran.status, 0, 'the C++ program crashed');
    const got = ran.stdout.replace(/\r/g, '').split('\n');
    assert.equal(used.length, 23);
    want.forEach(([name, input, text], i) => assert.equal(got[i], text, `${name} ${JSON.stringify(input)}`));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
