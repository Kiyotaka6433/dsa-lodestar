// String, advanced DP and offline range lessons against independent brute force, plus the displayed C++ itself.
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
let seed = 424242;
const random = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const between = (a, b) => a + random(b - a + 1);
const array = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const word = (n, k = 2) => array(n, () => 'abc'[random(k)]).join('');
const rows = (a) => a.map((r) => r.join(' ')).join(' / ');
const pair = (n) => { const l = random(n); return [l, between(l, n - 1)]; };
const total = (a) => a.reduce((x, y) => x + y, 0);
const S = JSON.stringify, vec = (a) => `vector<int>{${a}}`;
const arrays = (k, a) => `vector<array<int,${k}>>{${a.map((r) => `{{${r}}}`)}}`;

// Each entry: random input for the lesson, brute force answer, matching C++ call and expected C++ value.
const cases = {
  'minimal-rotation': () => {
    const s = word(between(1, 20)), turn = (i) => s.slice(i) + s.slice(0, i), all = array(s.length, turn);
    return [{ s }, all.indexOf([...all].sort()[0]), `minimalRotation(${S(s)})`];
  },
  horspool: () => {
    const s = word(between(6, 20)), p = word(between(1, 6)), want = array(s.length, (i) => i).filter((i) => s.startsWith(p, i));
    return [{ s, p }, want, `horspool(${S(s)},${S(p)})`, vec(want)];
  },
  'palindromic-tree': () => {
    const s = word(between(1, 16), 3), map = new Map();
    for (let e = 1; e <= s.length; e++) for (let b = 0; b < e; b++) { const t = s.slice(b, e); if (t === [...t].reverse().join('')) map.set(t, (map.get(t) || 0) + 1); }
    const sort = (a) => [...a].sort((x, y) => (x[0] < y[0] ? -1 : 1));
    return [{ s }, sort(map), `[]{auto r=palindromes(${S(s)}); sort(r.begin(),r.end()); return r;}()`, `vector<pair<string,int>>{${sort(map).map((q) => `{${S(q[0])},${q[1]}}`)}}`, sort];
  },
  'common-substring': () => {
    const s = word(between(1, 12), 3), t = word(between(1, 12), 3);
    let best = '';
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j <= s.length; j++) if (j - i > best.length && t.includes(s.slice(i, j))) best = s.slice(i, j);
    return [{ s, t }, best, `commonSubstring(${S(s)},${S(t)})`, `string(${S(best)})`];
  },
  'distinct-subsequences': () => {
    const s = word(between(1, 12)), t = word(between(1, 8)), ways = (i, j) => (j === t.length ? 1 : i === s.length ? 0 : ways(i + 1, j) + (s[i] === t[j] ? ways(i + 1, j + 1) : 0));
    return [{ s, t }, ways(0, 0), `countWays(${S(s)},${S(t)})`];
  },
  'regex-matching': () => {
    const s = word(between(1, 8)), p = array(between(1, 5), () => 'ab.'[random(3)] + (random(2) ? '*' : '')).join(''), want = new RegExp('^(?:' + p + ')$').test(s);
    return [{ s, p }, want, `matches(${S(s)},${S(p)})`];
  },
  'burst-balloons': () => {
    const nums = array(between(1, 6), () => random(9));
    const go = (a) => Math.max(0, ...a.map((x, i) => (a[i - 1] ?? 1) * x * (a[i + 1] ?? 1) + go(a.filter((_, j) => j !== i))));
    return [{ nums }, go(nums), `burst(${vec(nums)})`];
  },
  'lis-reconstruct': () => {
    const nums = array(between(1, 11), () => between(-6, 6));
    let best = 0;
    for (let m = 0; m < 1 << nums.length; m++) { const a = nums.filter((_, i) => m >> i & 1); if (a.length > best && a.every((x, i) => !i || a[i - 1] < x)) best = a.length; }
    const check = (r) => { let at = -1; for (const x of r) { at = nums.indexOf(x, at + 1); assert.ok(at >= 0); } assert.ok(r.every((x, i) => !i || r[i - 1] < x)); return r.length; };
    return [{ nums }, best, `(int)longestIncreasing(${vec(nums)}).size()`, best, check];
  },
  rerooting: () => {
    const n = between(2, 14), name = array(n, (i) => i);
    for (let i = n - 1; i; i--) { const j = random(i + 1); [name[i], name[j]] = [name[j], name[i]]; }
    const edges = array(n - 1, (i) => [name[i + 1], name[random(i + 1)]]), g = array(n, () => []);
    edges.forEach(([a, b]) => { g[a].push(b); g[b].push(a); });
    const go = (v, p, d) => d + total(g[v].filter((x) => x !== p).map((x) => go(x, v, d + 1))), want = array(n, (v) => go(v, -1, 0));
    return [{ edges }, want, `distanceSums(vector<vector<int>>{${g.map((x) => `{${x}}`)}})`, vec(want)];
  },
  'slope-trick': () => {
    const nums = array(between(1, 8), () => random(9));
    let d = array(9, () => 0);
    for (const x of nums) { let low = Infinity; d = d.map((v, y) => (low = Math.min(low, v)) + Math.abs(x - y)); }
    const want = Math.min(...d);
    const check = ([cost, b]) => { assert.ok(b.every((x, i) => !i || b[i - 1] <= x)); assert.equal(total(b.map((x, i) => Math.abs(x - nums[i]))), cost); return cost; };
    return [{ nums }, want, `makeNonDecreasing(${vec(nums)}).first`, want, check];
  },
  'aliens-trick': () => {
    const nums = array(between(1, 12), () => between(-9, 9)), k = between(1, 6);
    const go = (i, left) => { if (i >= nums.length) return 0; let best = go(i + 1, left), s = 0; if (left) for (let j = i; j < nums.length; j++) { s += nums[j]; if (s > 0) best = Math.max(best, s + go(j + 1, left - 1)); } return best; };
    return [{ nums, k }, go(0, k), `bestSubarrays(${vec(nums)},${k})`];
  },
  'prefix-2d': () => {
    const R = between(1, 8), C = between(1, 10), a = array(R, () => array(C, () => between(-9, 9))), [r1, r2] = pair(R), [c1, c2] = pair(C);
    return [{ grid: rows(a), q: [r1, c1, r2, c2].join(' ') }, total(a.slice(r1, r2 + 1).flatMap((r) => r.slice(c1, c2 + 1))), `rectangleSum(vector<vector<int>>{${a.map((r) => `{${r}}`)}},${r1},${c1},${r2},${c2})`];
  },
  'difference-2d': () => {
    const R = between(1, 8), C = between(1, 10), ops = array(between(1, 8), () => { const [a, c] = pair(R), [b, d] = pair(C); return [a, b, c, d, between(-9, 9)]; }), g = array(R, () => Array(C).fill(0));
    for (const [a, b, c, d, v] of ops) for (let i = a; i <= c; i++) for (let j = b; j <= d; j++) g[i][j] += v;
    return [{ rows: R, cols: C, ops: rows(ops) }, g, `paint(${R},${C},${arrays(5, ops)})`, `vector<vector<long long>>{${g.map((r) => `vector<long long>{${r}}`)}}`];
  },
  'rectangle-union': () => {
    const rects = array(between(1, 8), () => { const x = random(10), y = random(10); return [x, y, between(x + 1, 12), between(y + 1, 12)]; });
    let want = 0;
    for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) want += rects.some((r) => r[0] <= x && x < r[2] && r[1] <= y && y < r[3]);
    return [{ rects: rows(rects) }, want, `unionArea(${arrays(4, rects)})`];
  },
  cdq: () => {
    const pts = array(between(1, 14), () => [between(1, 7), between(1, 7)]), want = pts.map((p, i) => pts.slice(0, i).filter((q) => q[0] <= p[0] && q[1] <= p[1]).length);
    return [{ pts: rows(pts) }, want, `earlierBelow(${arrays(3, pts.map((p, i) => [...p, i]))})`, vec(want)];
  },
  'parallel-binary-search': () => {
    const n = between(1, 12), ops = array(between(1, 12), () => [random(n), random(6)]), qs = array(between(1, 6), () => [...pair(n), between(1, 20)]);
    const want = qs.map(([l, r, x]) => { for (let t = 1; t <= ops.length; t++) if (total(ops.slice(0, t).map((o) => (o[0] >= l && o[0] <= r ? o[1] : 0))) >= x) return t; return -1; });
    return [{ n, ops: rows(ops), qs: rows(qs) }, want, `firstTimes(${n},vector<pair<int,int>>{${ops.map((o) => `{${o}}`)}},${arrays(3, qs)})`, vec(want)];
  },
};
const ids = Object.keys(cases), saved = [];
const run = (id, input) => {
  const { steps, result } = core.runAlgorithm(id, Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? S(v) : String(v)])));
  assert.ok(steps.length <= 200, id + ' took ' + steps.length + ' steps for ' + S(input));
  return result;
};

for (const id of ids) test(id + ' agrees with brute force', () => {
  const { steps } = core.runAlgorithm(id);
  assert.ok(steps.length >= 5 && steps.length <= 200, String(steps.length));
  const lines = core.algorithms.find((a) => a.id === id).code.lines;
  assert.ok(lines.length && !lines.join('').includes('//@'));
  for (let i = 0; i < 80; i++) {
    const [input, want, call, cpp, view = (x) => x] = cases[id]();
    assert.deepEqual(view(run(id, input)), want, S(input));
    if (i < 12) saved.push(`{ using namespace lesson_${id.replace(/-/g, '_')}; check(${call}, ${cpp ?? S(want)}, ${S(id)}); }`);
  }
});

test('largest inputs stay within 200 steps', () => {
  const same = 'a'.repeat(20);
  const big = [['minimal-rotation', { s: same }], ['horspool', { s: same, p: 'aaaaaa' }], ['horspool', { s: same, p: 'a' }], ['palindromic-tree', { s: 'a'.repeat(16) }],
    ['common-substring', { s: 'a'.repeat(12), t: 'a'.repeat(12) }], ['distinct-subsequences', { s: 'a'.repeat(12), t: 'a'.repeat(8) }], ['regex-matching', { s: 'a'.repeat(11), p: 'a*a*a*a*a*a' }],
    ['burst-balloons', { nums: array(8, () => 100) }], ['lis-reconstruct', { nums: array(18, (i) => i) }], ['rerooting', { edges: array(13, (i) => [i, i + 1]) }],
    ['slope-trick', { nums: array(18, (i) => 1000 - i) }], ['aliens-trick', { nums: array(12, () => 50), k: 1 }], ['aliens-trick', { nums: array(12, (i) => (i % 2 ? -50 : 50)), k: 1 }],
    ['prefix-2d', { grid: rows(array(8, () => Array(10).fill(9))), q: '0 0 7 9' }], ['difference-2d', { rows: 8, cols: 10, ops: rows(array(8, () => [0, 0, 7, 9, 1])) }],
    ['rectangle-union', { rects: rows(array(8, (i) => [i, i, i + 9, i + 9])) }], ['cdq', { pts: rows(array(14, () => [20, 20])) }],
    ['parallel-binary-search', { n: 12, ops: rows(array(12, () => [0, 1])), qs: rows(array(6, (i) => [0, 11, 2 * i + 1])) }]];
  for (const [id, input] of big) run(id, input);
});

test('invalid input gets a helpful error', () => {
  const bad = [['minimal-rotation', { s: 'Ab' }], ['horspool', { s: 'ab', p: 'abc' }], ['palindromic-tree', { s: 'a b' }], ['common-substring', { s: 'a1' }], ['distinct-subsequences', { t: '?' }],
    ['regex-matching', { p: '*a' }], ['regex-matching', { p: 'a**' }], ['burst-balloons', { nums: [101] }], ['lis-reconstruct', { nums: [] }], ['rerooting', { edges: [[0, 1], [0, 1]] }],
    ['rerooting', { edges: [[0, 5]] }], ['rerooting', { edges: [[0, 0]] }], ['slope-trick', { nums: [-1] }], ['aliens-trick', { nums: [51] }], ['prefix-2d', { grid: '1 2 / 3' }], ['prefix-2d', { q: '0 0 9 9' }],
    ['prefix-2d', { q: '0 0' }], ['prefix-2d', { grid: '/' }], ['difference-2d', { ops: '2 0 1 0 5' }], ['rectangle-union', { rects: '1 1 1 4' }], ['rectangle-union', { rects: '1 1 x 4' }], ['cdq', { pts: '0 1' }],
    ['parallel-binary-search', { ops: '6 1' }], ['parallel-binary-search', { qs: '3 2 1' }]];
  for (const [id, input] of bad) assert.throws(() => run(id, input), core.InputError, id + ' ' + S(input));
});

test('the displayed C++ gives the same answers', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-research-a-'));
  try {
    const src = path.join(dir, 'a.cpp'), exe = path.join(dir, 'a.exe');
    writeFileSync(src, '#include <bits/stdc++.h>\nusing namespace std;\n' + ids.map((id) => `namespace lesson_${id.replace(/-/g, '_')} {\n${core.algorithms.find((a) => a.id === id).code.lines.join('\n')}\n}`).join('\n')
      + '\nint bad=0; template<class A,class B> void check(const A& a,const B& b,const char* id){ if(!(a==b)) { ++bad; cout<<id<<" differs\\n"; } }\nint main(){\n' + saved.join('\n') + '\nreturn bad!=0; }\n');
    const c = spawnSync('g++', ['-std=c++14', src, '-o', exe], { encoding: 'utf8', timeout: 100000 });
    assert.equal(c.status, 0, (c.stderr || String(c.error)).slice(0, 2500));
    const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 20000 });
    assert.equal(r.status, 0, r.stdout.slice(0, 1000));
    assert.equal(saved.length, ids.length * 12);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
