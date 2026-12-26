// Graph, tree, geometry, game and hashing lessons against independent brute force, plus the displayed C++ itself.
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
const ids = ['boruvka', 'tarjan-scc', 'biconnected', 'tree-isomorphism', 'johnson-apsp', 'stable-matching', 'hopcroft-karp', 'konig-cover', 'path-cover',
  'graph-coloring', 'hamiltonian-path', 'de-bruijn', 'rotating-calipers', 'point-in-polygon', 'alpha-beta', 'set-hashing'];
let seed = 424242;
const random = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const array = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const longest = {}, checks = [];
function result(id, input) {
  const text = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? JSON.stringify(v) : String(v)]));
  const { steps, result: out } = core.runAlgorithm(id, text);
  longest[id] = Math.max(longest[id] || 0, steps.length);
  for (const s of steps) for (const p of s.view) if (p.t === 'net') for (const n of p.nodes) assert.ok(n.x >= 0 && n.x <= p.w && n.y >= 0 && n.y <= p.h, id + ' draws outside its panel');
  return JSON.parse(JSON.stringify(out, (_, v) => (v === Infinity ? 'inf' : v)));
}
const cppOf = (v) => (Array.isArray(v) ? '{' + v.map(cppOf).join(',') + '}' : v === 'inf' ? '(1LL<<60)' : String(v));
const keep = (id, trial, type, expression, expected) => { if (trial < 12) checks.push(`{ using namespace L_${id.replace(/-/g, '_')}; ${type} want=${cppOf(expected)}; if(!((${expression})==want)) { puts("${id} ${trial}"); return 1; } }`); };
const rejects = (id, input) => assert.throws(() => result(id, input), core.InputError, id + ' ' + JSON.stringify(input));
const graph = (n, m, pair = () => [random(n), random(n)]) => array(m, pair);
const simple = (n, chance) => { const e = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (random(100) < chance) e.push(random(2) ? [i, j] : [j, i]); return shuffle(e); };
const lists = (n, e, both) => { const g = array(n, () => []); for (const [u, v] of e) { g[u].push(v); if (both) g[v].push(u); } return g; };
const reach = (n, e, from, skip = -1) => { const g = lists(n, e), seen = new Set([from]); for (const u of seen) for (const v of g[u]) if (v !== skip) seen.add(v); return seen; };
const VV = 'vector<vector<int>>', normal = (groups) => groups.map((c) => [...c].sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
const permutations = (a) => (a.length ? a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])) : [[]]);
const structs = (e, w) => '{' + e.map(([u, v], i) => `{${u},${v},${w[i]}}`).join(',') + '}';

test('default examples take 5 to 200 steps', () => {
  for (const id of ids) {
    const { steps } = core.runAlgorithm(id);
    assert.ok(steps.length >= 5 && steps.length <= 200, id + ' ' + steps.length);
  }
});

test('Boruvka matches a scan of all edge subsets', () => {
  for (let t = 0; t < 80; t++) {
    const n = 1 + random(5), edges = n < 2 ? [] : graph(n, random(9)), weights = edges.map(() => random(6));
    let best = Infinity;
    for (let m = 0; m < 1 << edges.length; m++) {
      const used = edges.filter((_, i) => m >> i & 1);
      if (used.length === n - 1 && reach(n, used.flatMap(([a, b]) => [[a, b], [b, a]]), 0).size === n) best = Math.min(best, weights.reduce((s, w, i) => s + (m >> i & 1 ? w : 0), 0));
    }
    const got = result('boruvka', { n, edges, weights });
    assert.equal(got, best === Infinity ? -1 : best);
    keep('boruvka', t, 'long long', `spanning(${n},${structs(edges, weights)})`, got);
  }
});

test('strong components and blocks match reachability', () => {
  for (let t = 0; t < 150; t++) {
    const n = 1 + random(8), edges = graph(n, random(16)), r = array(n, (v) => reach(n, edges, v));
    const want = array(n, (u) => array(n, (v) => v).filter((v) => r[u].has(v) && r[v].has(u))).filter((c, u) => c[0] === u), got = result('tarjan-scc', { n, edges });
    assert.deepEqual(normal(got), want);
    keep('tarjan-scc', t, VV, `components(${VV}${cppOf(lists(n, edges))})`, got);
    const e = n < 2 ? [] : graph(n, random(12), () => { const a = random(n); return [a, (a + 1 + random(n - 1)) % n]; }), p = e.map((_, i) => i);
    const root = (x) => (p[x] === x ? x : root(p[x])), both = e.flatMap(([a, b]) => [[a, b], [b, a]]);
    e.forEach((x, i) => e.forEach((y, j) => { for (const v of x) if (y.includes(v) && reach(n, both, x[0] + x[1] - v, v).has(y[0] + y[1] - v)) p[root(i)] = root(j); }));
    const groups = new Map(); e.forEach((_, i) => { const k = root(i); groups.set(k, [...(groups.get(k) || []), i]); });
    const blocks = result('biconnected', { n, edges: e });
    assert.deepEqual(normal(blocks), normal([...groups.values()]));
    keep('biconnected', t, VV, `blocks(${n},${cppOf(e)})`, blocks);
  }
  rejects('biconnected', { n: 2, edges: [[1, 1]] });
});

test('tree isomorphism matches all relabellings', () => {
  const tree = (n) => { const name = shuffle(array(n, (i) => i)); return shuffle(array(n - 1, (i) => [name[random(i + 1)], name[i + 1]])); };
  const key = (e, p) => e.map(([a, b]) => [p[a], p[b]].sort().join()).sort().join(' ');
  let equal = 0;
  for (let t = 0; t < 120; t++) {
    const n = 1 + random(6), a = tree(n), b = t % 9 ? tree(n) : tree(n + 1), k = key(b, array(n + 1, (i) => i));
    const want = a.length === b.length && permutations(array(n, (i) => i)).some((p) => key(a, p) === k), got = result('tree-isomorphism', { a, b });
    assert.equal(got, want); equal += want;
    keep('tree-isomorphism', t, 'bool', `same(${VV}${cppOf(lists(a.length + 1, a, true))},${VV}${cppOf(lists(b.length + 1, b, true))})`, got);
  }
  assert.ok(equal > 20 && equal < 110);
  result('tree-isomorphism', { a: array(9, (i) => [i, i + 1]), b: array(9, (i) => [0, i + 1]) });
  rejects('tree-isomorphism', { a: [[0, 1], [1, 0]], b: [] }); rejects('tree-isomorphism', { a: [[0, 5]], b: [] });
});

test('Johnson matches Floyd-Warshall and reports negative cycles', () => {
  for (let t = 0; t < 150; t++) {
    const n = 1 + random(6), edges = graph(n, random(15)), weights = edges.map(() => random(12) - 2), d = array(n, (i) => array(n, (j) => (i === j ? 0 : Infinity)));
    edges.forEach(([u, v], i) => { d[u][v] = Math.min(d[u][v], weights[i]); });
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) d[i][j] = Math.min(d[i][j], d[i][k] + d[k][j]);
    const want = d.some((r, i) => r[i] < 0) ? [] : d.map((r) => r.map((x) => (x === Infinity ? 'inf' : x))), got = result('johnson-apsp', { n, edges, weights });
    assert.deepEqual(got, want);
    keep('johnson-apsp', t, 'vector<vector<long long>>', `allPairs(${n},${structs(edges, weights)})`, got);
  }
});

test('stable matching is the proposers\' best stable outcome', () => {
  for (let t = 0; t < 80; t++) {
    const n = 1 + random(5), side = () => array(n, () => shuffle(array(n, (i) => i))), A = side(), B = side();
    const stable = permutations(array(n, (i) => i)).filter((m) => m.every((r, p) => A[p].slice(0, A[p].indexOf(r)).every((x) => B[x].indexOf(m.indexOf(x)) < B[x].indexOf(p))));
    const got = result('stable-matching', { n, a: A.flat(), b: B.flat() });
    assert.ok(stable.some((m) => String(m) === String(got)));
    for (const m of stable) m.forEach((r, p) => assert.ok(A[p].indexOf(got[p]) <= A[p].indexOf(r)));
    keep('stable-matching', t, 'vector<int>', `match(${VV}${cppOf(A)},${VV}${cppOf(B)})`, got);
  }
  rejects('stable-matching', { n: 2, a: [0, 0, 0, 1], b: [0, 1, 0, 1] }); rejects('stable-matching', { n: 2, a: [0, 1], b: [0, 1, 0, 1] });
});

test('matching, cover and path cover match exhaustive search', () => {
  const most = (e, i = 0, a = 0, b = 0) => (i === e.length ? 0 : Math.max(most(e, i + 1, a, b), a >> e[i][0] & 1 || b >> e[i][1] & 1 ? 0 : 1 + most(e, i + 1, a | 1 << e[i][0], b | 1 << e[i][1])));
  for (let t = 0; t < 120; t++) {
    const left = 1 + random(6), right = 1 + random(6), edges = graph(0, random(13), () => [random(left), random(right)]), size = most(edges), g = VV + cppOf(lists(left, edges));
    assert.equal(result('hopcroft-karp', { left, right, edges }), size);
    keep('hopcroft-karp', t, 'int', `matching(${g},${right})`, size);
    const cover = result('konig-cover', { left, right, edges });
    assert.equal(cover.length, size); assert.ok(edges.every(([u, v]) => cover.includes(u) || cover.includes(left + v)));
    keep('konig-cover', t, 'vector<int>', `cover(${g},${right})`, cover);
    const n = 1 + random(7), dag = simple(n, 40).map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).slice(0, 13), paths = result('path-cover', { n, edges: dag });
    assert.equal(paths.length, n - most(dag)); assert.deepEqual(paths.flat().sort((a, b) => a - b), array(n, (i) => i));
    for (const p of paths) p.slice(1).forEach((v, i) => assert.ok(dag.some(([a, b]) => a === p[i] && b === v)));
    keep('path-cover', t, VV, `cover(${VV}${cppOf(lists(n, dag))})`, paths);
  }
  rejects('path-cover', { n: 2, edges: [[0, 1], [1, 0]] }); rejects('hopcroft-karp', { left: 1, right: 1, edges: [[0, 1]] });
});

test('colouring and Hamiltonian path match exhaustive search', () => {
  for (let t = 0; t < 150; t++) {
    const n = 1 + random(6), k = 1 + random(4), edges = simple(n, 30 + random(70)), c = result('graph-coloring', { n, edges, k });
    const good = (x) => edges.every(([u, v]) => x[u] !== x[v]), can = array(k ** n, (m) => array(n, (i) => Math.floor(m / k ** i) % k)).some(good);
    assert.equal(c.length > 0, can); if (can) assert.ok(c.length === n && good(c) && c.every((x) => x >= 0 && x < k));
    keep('graph-coloring', t, 'vector<int>', `colour(${VV}${cppOf(lists(n, edges, true))},${k})`, c);
    const e = graph(n, random(14)), has = (a, b) => e.some(([u, v]) => u === a && v === b), ok = (p) => p.slice(1).every((v, i) => has(p[i], v)), h = result('hamiltonian-path', { n, edges: e });
    assert.equal(h.length > 0, permutations(array(n, (i) => i)).some(ok)); if (h.length) assert.ok(ok(h) && new Set(h).size === n);
    keep('hamiltonian-path', t, 'vector<int>', `hamilton(${n},${cppOf(e)})`, h);
  }
  assert.deepEqual(result('graph-coloring', { n: 7, edges: [[3, 4], [3, 5], [3, 6], [4, 5], [4, 6], [5, 6]], k: 3 }), []);
});

test('De Bruijn sequences contain every word once', () => {
  let t = 0;
  for (const [k, n] of [[2, 2], [2, 3], [2, 4], [3, 2], [3, 3]]) {
    const s = result('de-bruijn', { k, n });
    assert.equal(s.length, k ** n); assert.equal(new Set(s.map((_, i) => array(n, (j) => s[(i + j) % s.length]).join(''))).size, k ** n);
    keep('de-bruijn', t++, 'vector<int>', `sequence(${k},${n})`, s);
  }
  rejects('de-bruijn', { k: 3, n: 4 });
});

test('geometry matches all pairs and summed angles', () => {
  for (let t = 0; t < 300; t++) {
    const span = 2 + random(9), all = shuffle(array(span * (span + 1), (i) => [i % span - 1, Math.floor(i / span) - 1])), edges = all.slice(0, 3 + random(Math.min(13, all.length - 3)));
    const best = Math.max(...edges.flatMap(([a, b]) => edges.map(([c, d]) => (a - c) ** 2 + (b - d) ** 2)));
    assert.equal(result('rotating-calipers', { edges }), best);
    keep('rotating-calipers', t, 'long long', `farthest(${cppOf(edges)})`, best);
    const x = random(span) - 1, y = random(span) - 1; let angle = 0, edge = false;
    edges.forEach(([a, b], i) => {
      const [c, d] = edges[(i + 1) % edges.length], s = (a - x) * (d - y) - (b - y) * (c - x), dot = (a - x) * (c - x) + (b - y) * (d - y);
      if (s === 0 && dot <= 0) edge = true; angle += Math.atan2(s, dot);
    });
    const want = edge ? 0 : Math.round(angle / Math.PI / 2) ? 1 : -1;
    assert.equal(result('point-in-polygon', { edges, x, y }), want);
    keep('point-in-polygon', t, 'int', `locate(${cppOf(edges)},{${x},${y}})`, want);
  }
  rejects('rotating-calipers', { edges: [[0, 0], [0, 0], [1, 1]] });
});

test('alpha-beta equals plain minimax and set hashes equal real sets', () => {
  const plain = (a, big) => (a.length === 1 ? a[0] : Math[big ? 'max' : 'min'](plain(a.slice(0, a.length / 2), !big), plain(a.slice(a.length / 2), !big)));
  for (let t = 0; t < 150; t++) {
    const nums = array(2 << random(4), () => random(20) - 9), want = plain(nums, true);
    assert.equal(result('alpha-beta', { nums }), want);
    keep('alpha-beta', t, 'int', `solve(${cppOf(nums)})`, want);
    const a = array(1 + random(14), () => random(4) - 1), b = array(1 + random(14), () => random(4) - 1), set = (x, i) => String([...new Set(x.slice(0, i + 1))].sort());
    const same = array(Math.min(a.length, b.length), (i) => Number(set(a, i) === set(b, i)));
    assert.deepEqual(result('set-hashing', { a, b }), same);
    keep('set-hashing', t, 'vector<int>', `equalPrefixes(${cppOf(a)},${cppOf(b)})`, same);
  }
  rejects('alpha-beta', { nums: [1, 2, 3] });
});

test('the displayed C++ gives the same answers', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-research-b-'));
  try {
    const source = path.join(dir, 'all.cpp'), exe = path.join(dir, 'all.exe');
    const code = ids.map((id) => `namespace L_${id.replace(/-/g, '_')} {\n${core.algorithms.find((a) => a.id === id).code.lines.join('\n')}\n}`).join('\n');
    writeFileSync(source, `#include <bits/stdc++.h>\nusing namespace std;\n${code}\nint main() {\n${checks.join('\n')}\nputs("ok");\n}\n`);
    const built = spawnSync('g++', ['-std=c++14', '-D_GLIBCXX_ASSERTIONS', source, '-o', exe], { encoding: 'utf8', timeout: 120000 });
    assert.equal(built.status, 0, (built.stderr || String(built.error)).slice(0, 2500));
    assert.equal(spawnSync(exe, { encoding: 'utf8', timeout: 20000 }).stdout.trim(), 'ok');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('no tested input needs more than 200 steps', () => {
  for (const [id, n] of Object.entries(longest)) assert.ok(n <= 200, id + ' took ' + n);
});
