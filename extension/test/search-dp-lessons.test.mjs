import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

// DSA_VISUALIZER lets the same tests run on a merged temporary copy.
const core = createRequire(import.meta.url)(process.env.DSA_VISUALIZER ? path.resolve(process.env.DSA_VISUALIZER) : '../media/visualizer.js');
const J = JSON.stringify;
const text = v => typeof v === 'string' ? v : typeof v === 'number' ? String(v) : J(v);
const run = (id, input) => core.runAlgorithm(id, Object.fromEntries(Object.entries(input).map(([k, v]) => [k, text(v)])));
const result = (id, input) => run(id, input).result;
const array = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const sum = a => a.reduce((x, y) => x + y, 0);
let seed = 77123;
const random = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const between = (a, b) => a + random(b - a + 1);
const some = a => a[random(a.length)];
const masks = a => array(1 << a.length, m => a.filter((_, i) => m >> i & 1));
const sorted = a => a.map(J).sort();
const board = (r, c, letters) => array(r, () => array(c, () => some(letters)).join(''));
const ids = ['subsets', 'permutations', 'combination-sum', 'word-search', 'sudoku', 'house-robber', 'stock-states', 'word-break', 'palindrome-subsequence', 'matrix-chain', 'sum-over-subsets', 'meet-middle', 'egg-drop', 'islands', 'multi-source-bfs', 'bidirectional-bfs', 'a-star', 'huffman', 'jump-game', 'gas-station', 'answer-search', 'tree-dp', 'dag-longest-path'];
// All-pairs distances by repeated relaxation; independent of any queue.
function relaxAll(n, arcs, start) {
  const d = Array(n).fill(Infinity); d[start] = 0;
  for (let i = 0; i < n; i++) for (const [a, b, w = 1] of arcs) d[b] = Math.min(d[b], d[a] + w);
  return d;
}
function gridArcs(g, enter = () => 1) {
  const C = g[0].length, out = [];
  g.forEach((row, r) => [...row].forEach((v, c) => {
    if (v === '#') return;
    for (const [y, x] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) if (g[y]?.[x] && g[y][x] !== '#') out.push([r * C + c, y * C + x, enter(g[y][x])]);
  }));
  return out;
}

test('defaults run in 5 to 200 steps with tips', () => {
  for (const id of ids) {
    const lesson = core.byId.get(id); assert.ok(lesson, id);
    const n = core.runAlgorithm(id).steps.length;
    assert.ok(n >= 5 && n <= 200, id + ' has ' + n + ' steps');
    assert.ok(lesson.tip.length > 40, id);
  }
});

test('subsets, permutations and combination sum agree with enumeration', () => {
  for (let t = 0; t < 25; t++) {
    const nums = array(between(1, 4), () => between(-2, 3));
    assert.deepEqual(sorted(result('subsets', { nums })), sorted(masks(nums)));
    const orders = new Set();
    for (let code = 0; code < nums.length ** nums.length; code++) {
      const at = nums.map((_, i) => Math.floor(code / nums.length ** i) % nums.length);
      if (new Set(at).size === nums.length) orders.add(J(at.map(i => nums[i])));
    }
    assert.deepEqual(sorted(result('permutations', { nums })), [...orders].sort());
    const set = [...new Set(array(between(1, 4), () => between(2, 7)))], target = between(1, 14), found = [];
    const counts = set.map(() => 0);
    for (;;) {
      if (sum(set.map((x, i) => x * counts[i])) === target) found.push(set.flatMap((x, i) => Array(counts[i]).fill(x)).sort((a, b) => a - b));
      let i = 0; while (i < set.length && ++counts[i] > target / set[i]) counts[i++] = 0;
      if (i === set.length) break;
    }
    assert.deepEqual(sorted(result('combination-sum', { nums: set, target })), sorted(found));
  }
});

test('word search and sudoku agree with full enumeration', () => {
  for (let t = 0; t < 60; t++) {
    const g = board(between(1, 3), between(1, 4), 'AB'), L = between(1, 5), s = array(L, () => some('AB')).join('');
    let paths = g.flatMap((row, r) => [...row].map((_, c) => [[r, c]]));
    for (let i = 1; i < L; i++) paths = paths.flatMap(p => g.flatMap((row, r) => [...row].map((_, c) => [r, c])).filter(([r, c]) => Math.abs(r - p.at(-1)[0]) + Math.abs(c - p.at(-1)[1]) === 1 && !p.some(q => q[0] === r && q[1] === c)).map(q => [...p, q]));
    assert.equal(result('word-search', { board: g.join('/'), s }), paths.some(p => p.map(([r, c]) => g[r][c]).join('') === s));
  }
  const rows = []; for (const a of '1234') for (const b of '1234') for (const c of '1234') for (const d of '1234') if (new Set(a + b + c + d).size === 4) rows.push(a + b + c + d);
  const good = [];
  for (const a of rows) for (const b of rows) for (const c of rows) for (const d of rows) {
    const g = [a, b, c, d];
    if ([0, 1, 2, 3].every(k => new Set(g.map(r => r[k])).size === 4 && new Set([0, 1, 2, 3].map(j => g[(k >> 1) * 2 + (j >> 1)][k % 2 * 2 + j % 2])).size === 4)) good.push(g.join('/'));
  }
  assert.equal(good.length, 288);
  let impossible = 0;
  for (let t = 0; t < 60; t++) {
    const base = [...some(good)].map(v => v === '/' ? v : random(3) ? '.' : v);
    if (t % 3 === 0) { const i = some(array(19, i => i).filter(i => base[i] === '.')); if (i !== undefined) base[i] = some('1234'); }
    const fits = good.filter(g => base.every((v, i) => v === '.' || v === g[i])), input = { board: base.join('') };
    let got; try { got = result('sudoku', input); } catch (e) { assert.match(e.message, /clues repeat/); assert.equal(fits.length, 0); continue; }
    if (fits.length) assert.ok(fits.includes(got)); else { impossible++; assert.equal(got, null); }
  }
  assert.ok(impossible > 0);
  assert.equal(result('sudoku', { board: '..../..../..../....' }) !== null, true);
});

test('linear and interval DPs agree with exhaustive choices', () => {
  const lps = s => Math.max(...masks([...s]).filter(a => a.join('') === a.slice().reverse().join('')).map(a => a.length));
  const chain = d => d.length < 3 ? 0 : Math.min(...array(d.length - 2, i => i + 1).map(k => chain([...d.slice(0, k), ...d.slice(k + 1)]) + d[k - 1] * d[k] * d[k + 1]));
  for (let t = 0; t < 50; t++) {
    const a = array(between(1, 8), () => random(10));
    assert.equal(result('house-robber', { nums: a }), Math.max(...array(1 << a.length, m => m & m >> 1 ? 0 : sum(a.filter((_, i) => m >> i & 1)))));
    let best = 0;
    (function trade(i, held, profit) { if (i >= a.length) { if (held === null) best = Math.max(best, profit); return; } trade(i + 1, held, profit); if (held === null) trade(i + 1, a[i], profit); else trade(i + 2, null, profit + a[i] - held); })(0, null, 0);
    assert.equal(result('stock-states', { nums: a }), best);
    const s = array(between(1, 9), () => some('abc')).join(''); assert.equal(result('palindrome-subsequence', { s }), lps(s));
    const words = array(between(1, 5), () => array(between(1, 3), () => some('ab')).join('')), long = array(between(1, 9), () => some('ab')).join('');
    const split = result('word-break', { s: long, words }), possible = new RegExp('^(' + words.join('|') + ')+$').test(long);
    assert.equal(split.length > 0, possible); if (possible) { assert.equal(split.join(''), long); assert.ok(split.every(w => words.includes(w))); }
    const dims = array(between(2, 7), () => between(1, 9)), [cost, how] = result('matrix-chain', { nums: dims });
    assert.equal(cost, chain(dims));
    // Multiply the printed parentheses out: the plan must have the stated cost.
    let at = 0, spent = 0;
    const read = () => { if (how[at] !== '(') { const i = how.charCodeAt(at++) - 65; return [dims[i], dims[i + 1]]; } at++; const x = read(), y = read(); at++; assert.equal(x[1], y[0]); spent += x[0] * x[1] * y[1]; return [x[0], y[1]]; };
    assert.deepEqual(read(), [dims[0], dims.at(-1)]); assert.equal(spent, cost); assert.equal(at, how.length);
  }
});

test('subset sums, meet in the middle and egg drop agree with definitions', () => {
  for (let t = 0; t < 40; t++) {
    const f = array(2 ** between(1, 4), () => between(-9, 9));
    assert.deepEqual(result('sum-over-subsets', { nums: f }), f.map((_, m) => sum(f.filter((_, s) => (s & m) === s))));
    const nums = array(between(1, 8), () => random(20)), limit = random(sum(nums) + 5);
    assert.equal(result('meet-middle', { nums, limit }), Math.max(...masks(nums).map(sum).filter(x => x <= limit)));
  }
  const memo = {}, eggs = (e, f) => f === 0 ? 0 : e === 1 ? f : memo[e + ',' + f] ??= 1 + Math.min(...array(f, k => Math.max(eggs(e - 1, k), eggs(e, f - k - 1))));
  for (let e = 1; e <= 5; e++) for (const f of [1, 2, 3, 7, 10, 31, 32, 60]) assert.equal(result('egg-drop', { eggs: e, floors: f }), eggs(e, f));
});

test('grid and graph searches agree with repeated relaxation', () => {
  for (let t = 0; t < 40; t++) {
    const R = between(1, 5), C = between(1, 6), g = board(R, C, '01'), land = g.map(r => r.replace(/0/g, '#')), arcs = gridArcs(land);
    const roots = new Set(); land.join('').split('').forEach((v, i) => { if (v !== '#') roots.add(relaxAll(R * C, arcs, i).findIndex(x => x < Infinity)); });
    assert.equal(result('islands', { board: g.join('/') }), roots.size);
    const map = board(R, C, 'S..#'); map[0] = 'S' + map[0].slice(1);
    const all = map.join(''), from = [...all].flatMap((v, i) => v === 'S' ? [relaxAll(R * C, gridArcs(map), i)] : []);
    assert.deepEqual(result('multi-source-bfs', { board: map.join('/') }).flat(), [...all].map((_, i) => { const d = Math.min(...from.map(x => x[i])); return d === Infinity ? -1 : d; }));
    const cells = [...board(1, R * C + 2, '...#259')[0]], a = random(cells.length); let b = random(cells.length - 1); if (b >= a) b++;
    cells[a] = 'S'; cells[b] = 'E'; const W = cells.length % 3 === 0 ? 3 : cells.length % 2 === 0 ? 2 : cells.length;
    const maze = array(cells.length / W, r => cells.slice(r * W, r * W + W).join('')), d = relaxAll(cells.length, gridArcs(maze, v => +v || 1), a)[b];
    assert.equal(result('a-star', { grid: maze.join('\n') }), d === Infinity ? -1 : d);
    const n = between(1, 9), edges = array(random(12), () => [random(n), random(n)]), s = random(n), goal = random(n), hops = relaxAll(n, edges.flatMap(([x, y]) => [[x, y], [y, x]]), s)[goal];
    assert.equal(result('bidirectional-bfs', { n, edges, s, goal }), hops === Infinity ? -1 : hops);
    const dag = n < 2 ? [] : array(random(12), () => { const x = random(n - 1); return [x, between(x + 1, n - 1)]; }), weights = dag.map(() => between(-5, 9));
    const longest = u => Math.max(0, ...dag.map(([x, y], i) => x === u ? weights[i] + longest(y) : 0));
    assert.equal(result('dag-longest-path', { n, edges: dag, weights }), Math.max(...array(n, longest)));
    const tree = array(n - 1, i => random(2) ? [random(i + 1), i + 1] : [i + 1, random(i + 1)]), w = array(n, () => random(10));
    assert.equal(result('tree-dp', { nums: w, edges: tree }), Math.max(...array(1 << n, m => tree.some(([x, y]) => m >> x & 1 && m >> y & 1) ? 0 : sum(w.filter((_, i) => m >> i & 1)))));
  }
});

test('greedy lessons and answer search agree with brute force', () => {
  const merge = a => a.length < 2 ? 0 : Math.min(...a.flatMap((x, i) => a.slice(i + 1).map((y, j) => x + y + merge([...a.filter((_, k) => k !== i && k !== i + 1 + j), x + y]))));
  for (let t = 0; t < 50; t++) {
    const s = array(between(1, 12), () => some('aab cd')).join(''), code = result('huffman', { s }), freq = {}; for (const ch of s) freq[ch] = (freq[ch] || 0) + 1;
    const w = Object.values(freq), bits = sum(Object.keys(freq).map(ch => freq[ch] * code[ch].length)), all = Object.values(code);
    assert.equal(bits, w.length === 1 ? s.length : merge(w)); assert.ok(all.every((x, i) => all.every((y, j) => i === j || !y.startsWith(x))));
    const a = array(between(1, 8), () => random(4)), jumps = relaxAll(a.length, a.flatMap((x, i) => array(x, k => [i, i + k + 1]).filter(e => e[1] < a.length)), 0).at(-1);
    assert.equal(result('jump-game', { nums: a }), jumps === Infinity ? -1 : jumps);
    const gas = a, cost = a.map(() => random(4)), works = a.map((_, st) => { let tank = 0; return a.every((_, k) => { const i = (st + k) % a.length; tank += gas[i] - cost[i]; return tank >= 0; }); });
    const start = result('gas-station', { nums: gas, cost }); if (works.includes(true)) assert.ok(works[start]); else assert.equal(start, -1);
    const nums = array(between(1, 7), () => between(1, 9)), days = between(1, 8);
    let best = Infinity; for (let m = 0; m < 1 << nums.length - 1; m++) { const loads = [0]; nums.forEach((x, i) => { loads[loads.length - 1] += x; if (m >> i & 1 && i < nums.length - 1) loads.push(0); }); if (loads.length <= days) best = Math.min(best, Math.max(...loads)); }
    assert.equal(result('answer-search', { nums, days }), best);
  }
});

test('invalid input is explained and names the field', () => {
  for (const [id, input, field, message] of [
    ['combination-sum', { nums: '2 2', target: 4 }, 'nums', /once/], ['word-search', { board: 'AB/C', s: 'A' }, 'board', /Row 2/], ['word-search', { board: 'AB', s: 'A1' }, 's', /letters/],
    ['sudoku', { board: '11../..../..../....' }, 'board', /repeat/], ['sudoku', { board: '1../...' }, 'board', /4 rows/], ['word-break', { s: 'Ab', words: 'a' }, 's', /lowercase/],
    ['matrix-chain', { nums: '4' }, 'nums', /two dimensions/], ['sum-over-subsets', { nums: '1 2 3' }, 'nums', /2, 4, 8/], ['islands', { board: '12' }, 'board', /not allowed/],
    ['multi-source-bfs', { board: '..' }, 'board', /source/], ['bidirectional-bfs', { n: 2, edges: '[[0,1]]', s: 0, goal: 5 }, 'goal', /0 to 1/], ['gas-station', { nums: '1 2', cost: '1' }, 'cost', /each/],
    ['tree-dp', { nums: '1 2 3', edges: '[[0,1]]' }, 'edges', /exactly 2/], ['tree-dp', { nums: '1 2 3', edges: '[[0,1],[1,0]]' }, 'edges', /connect/],
    ['dag-longest-path', { n: 2, edges: '[[0,1],[1,0]]', weights: '1 1' }, 'edges', /cycle/], ['dag-longest-path', { n: 2, edges: '[[0,1]]', weights: '' }, 'weights', /each/], ['house-robber', { nums: '1 -2' }, 'nums', /below/],
  ]) assert.throws(() => run(id, input), e => e.name === 'InputError' && e.field === field && message.test(e.message), id + ' ' + J(input));
});

test('displayed C++ gives the same results as the traces', { skip: spawnSync('g++', ['--version']).status !== 0 }, () => {
  const lit = v => Array.isArray(v) ? '{' + v.map(lit).join(',') + '}' : typeof v === 'string' ? J(v) : String(v), VI = a => 'vector<int>' + lit(a), VS = a => 'vector<string>' + lit(a);
  const calls = [], expect = [], add = (id, call, input, shape = x => x) => { calls.push(`show(lesson_${id.replace(/-/g, '_')}::${call}); cout << '\\n';`); expect.push(J(shape(result(id, input)))); };
  const adj = (n, edges) => 'vector<vector<int>>' + lit(array(n, i => edges.flatMap(([a, b]) => a === i ? [b] : b === i ? [a] : [])));
  for (let t = 0; t < 6; t++) {
    const nums = array(between(1, 4), () => random(4)), a = array(between(1, 8), () => random(9)), pos = a.map(x => x + 1), s = array(between(1, 9), () => some('abc')).join('');
    add('subsets', `subsets(${VI(nums)})`, { nums }); add('permutations', `permutations(${VI(nums)})`, { nums });
    const target = between(1, 14); add('combination-sum', `combinationSum({5,2,3},${target})`, { nums: [5, 2, 3], target });
    const g = board(3, 3, 'AB'), w = array(4, () => some('AB')).join(''); add('word-search', `wordExists(${VS(g)},${J(w)})`, { board: g.join('/'), s: w }, Number);
    const clue = ['1...', '..3.', '.4..', t % 2 ? '...2' : '....']; add('sudoku', `solved(${VS(clue)})`, { board: clue.join('/') }, x => x ? x.split('/') : []);
    add('house-robber', `rob(${VI(a)})`, { nums: a }); add('stock-states', `maxProfit(${VI(a)})`, { nums: a }); add('palindrome-subsequence', `longestPalindrome(${J(s)})`, { s });
    add('word-break', `wordBreak(${J(s)},${VS(['a', 'ab', 'bc', 'c', 'ba'])})`, { s, words: ['a', 'ab', 'bc', 'c', 'ba'] });
    const dims = [...pos.slice(0, 7), 3]; add('matrix-chain', `matrixChain(${VI(dims)})`, { nums: dims });
    const f = array(8, () => between(-5, 9)); add('sum-over-subsets', `subsetSums(${VI(f)})`, { nums: f });
    const limit = random(30); add('meet-middle', `bestSum(${VI(a)},${limit})`, { nums: a, limit }); add('egg-drop', `fewestDrops(${t % 5 + 1},${10 * t + 1})`, { eggs: t % 5 + 1, floors: 10 * t + 1 });
    const land = board(4, 5, '01'); add('islands', `countIslands(${VS(land)})`, { board: land.join('/') });
    const map = board(4, 5, '..#S'); map[0] = 'S....'; add('multi-source-bfs', `nearest(${VS(map)})`, { board: map.join('/') });
    const n = 7, edges = array(8, () => [random(n), random(n)]); add('bidirectional-bfs', `shortestPath(${adj(n, edges)},0,6)`, { n, edges, s: 0, goal: 6 });
    const maze = board(4, 5, '..#59'); maze[0] = 'S' + maze[0].slice(1); maze[3] = maze[3].slice(1) + 'E'; add('a-star', `aStar(${VS(maze)},{0,0},{3,4})`, { grid: maze.join('\n') });
    add('huffman', `huffman(${J(s)})`, { s }, x => Object.keys(x).sort().map(k => [k, x[k]]));
    add('jump-game', `fewestJumps(${VI(nums)})`, { nums }); const cost = a.map(() => random(8)); add('gas-station', `startStation(${VI(a)},${VI(cost)})`, { nums: a, cost });
    add('answer-search', `smallestCapacity(${VI(pos)},${t + 1})`, { nums: pos, days: t + 1 });
    const tree = array(a.length - 1, i => [random(i + 1), i + 1]); add('tree-dp', `independentSet(${adj(a.length, tree)},${VI(a)})`, { nums: a, edges: tree });
    const dag = array(8, () => { const x = random(6); return [x, between(x + 1, 6)]; }), weights = dag.map(() => between(-4, 9));
    add('dag-longest-path', `longestPath(vector<vector<lesson_dag_longest_path::Edge>>${lit(array(7, i => dag.flatMap(([x, y], k) => x === i ? [[y, weights[k]]] : [])))})`, { n: 7, edges: dag, weights });
  }
  const helpers = `void show(long long x) { cout << x; }
void show(int x) { cout << x; }
void show(bool x) { cout << x; }
void show(char x) { cout << '"' << x << '"'; }
void show(const string& x) { cout << '"' << x << '"'; }
template<class A, class B> void show(const pair<A, B>& p) { cout << '['; show(p.first); cout << ','; show(p.second); cout << ']'; }
template<class C> auto show(const C& c) -> decltype(c.begin(), void()) { cout << '['; bool first = true; for (const auto& x : c) { if (!first) cout << ','; first = false; show(x); } cout << ']'; }`;
  const dir = mkdtempSync(path.join(os.tmpdir(), 'dsa-search-dp-'));
  try {
    const source = path.join(dir, 'main.cpp'), exe = path.join(dir, 'main.exe');
    const code = ids.map(id => `namespace lesson_${id.replace(/-/g, '_')} {\n${core.byId.get(id).code.lines.join('\n')}\n${id === 'sudoku' ? 'vector<string> solved(vector<string> b) { return solve(b) ? b : vector<string>(); }' : ''}\n}`).join('\n');
    writeFileSync(source, `#include <bits/stdc++.h>\nusing namespace std;\n${code}\n${helpers}\nint main() {\n${calls.join('\n')}\n}\n`);
    const built = spawnSync('g++', ['-std=c++14', source, '-o', exe], { encoding: 'utf8', timeout: 100000 }); assert.equal(built.status, 0, built.stderr);
    const ran = spawnSync(exe, [], { encoding: 'utf8', timeout: 10000 }); assert.equal(ran.status, 0, ran.stderr);
    const lines = ran.stdout.trim().split(/\r?\n/); assert.equal(lines.length, expect.length);
    lines.forEach((line, i) => assert.equal(line, expect[i], calls[i]));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
