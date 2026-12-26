// Compressed trees, dynamic forests, cuts, schedules and window lessons against independent brute force, plus the displayed C++ itself.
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
const ids = ['virtual-tree', 'kruskal-reconstruction', 'link-cut-tree', 'steiner-tree', 'functional-graph', 'block-cut-tree', 'critical-path', 'project-selection',
  'graph-girth', 'segment-tree-beats', 'sqrt-queries', 'sliding-median', 'sliding-mode'];
let seed = 20261225;
const random = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const array = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = random(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const longest = {}, checks = [], perLesson = {};
function run(id, input) {
  const text = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? JSON.stringify(v) : String(v)]));
  const { steps, result: out } = core.runAlgorithm(id, text);
  longest[id] = Math.max(longest[id] || 0, steps.length);
  for (const s of steps) {
    assert.ok(!/undefined|NaN|Infinity|\[object/.test(JSON.stringify([s.note, s.vars, s.view])), id + ' shows a broken value: ' + s.note);
    for (const p of s.view) if (p.t === 'net') {
      for (const n of p.nodes) assert.ok(n.x >= 0 && n.x <= p.w && n.y >= 0 && n.y <= p.h, id + ' draws outside its panel');
      for (const e of p.edges) assert.ok(p.nodes[e.a] && p.nodes[e.b], id + ' draws an edge to a missing node');
    }
  }
  return { steps, out: JSON.parse(JSON.stringify(out)) };
}
const result = (id, input) => run(id, input).out;
const cppOf = (v) => (Array.isArray(v) ? '{' + v.map(cppOf).join(',') + '}' : String(v));
const keep = (id, type, expression, expected) => {
  const t = perLesson[id] = (perLesson[id] || 0) + 1;
  if (t <= 25) checks.push(`{ using namespace L_${id.replace(/-/g, '_')}; ${type} want=${cppOf(expected)}; if(!((${expression})==want)) { puts("${id} ${t}"); return 1; } }`);
};
const rejects = (id, input) => assert.throws(() => result(id, input), core.InputError, id + ' ' + JSON.stringify(input));
const graph = (n, m) => (n < 2 ? [] : array(m, () => { const a = random(n); return [a, (a + 1 + random(n - 1)) % n]; }));
const lists = (n, e, both) => { const g = array(n, () => []); for (const [u, v] of e) { g[u].push(v); if (both) g[v].push(u); } return g; };
const reach = (n, e, from, skip = -1) => { const g = lists(n, e, true), seen = new Set([from]); for (const u of seen) for (const v of g[u]) if (v !== skip) seen.add(v); return seen; };
const family = (n) => array(n, (i) => (i ? (random(3) ? random(i) : i - 1) : 0));
const above = (p, v) => { const out = [v]; while (v) out.push(v = p[v]); return out; };
const apart = (p, a, b) => { const x = above(p, a), y = above(p, b), m = x.find((v) => y.includes(v)); return x.indexOf(m) + y.indexOf(m); };
const structs = (e, w) => '{' + e.map(([u, v], i) => `{${u},${v},${w[i]}}`).join(',') + '}';
const VV = 'vector<vector<int>>', VP = 'vector<pair<int,int>>', VI = 'vector<int>', VL = 'vector<long long>', byText = (a) => a.map(String).sort();

test('default examples take 8 to 50 steps', () => {
  for (const id of ids) { const { steps } = core.runAlgorithm(id); assert.ok(steps.length >= 8 && steps.length <= 50, id + ' ' + steps.length); }
});

test('virtual tree equals the closure under common ancestors', () => {
  for (let t = 0; t < 250; t++) {
    const p = family(1 + random(16)), marks = array(1 + random(10), () => random(p.length));
    const keepers = new Set(marks.flatMap((a) => marks.map((b) => above(p, a).find((v) => above(p, b).includes(v)))));
    const want = [...keepers].map((v) => [above(p, v).slice(1).find((x) => keepers.has(x)), v]).filter(([a]) => a !== undefined);
    const got = result('virtual-tree', { nums: p, marks });
    assert.deepEqual(byText(got), byText(want)); assert.ok(keepers.size <= 2 * new Set(marks).size - 1);
    keep('virtual-tree', VP, `virtualTree(${cppOf(p)},${cppOf(marks)})`, got);
  }
  rejects('virtual-tree', { nums: [0, 0], marks: [2] }); rejects('virtual-tree', { nums: [0, 2, 0], marks: [0] }); rejects('virtual-tree', { nums: [0], marks: [] });
});

test('bottleneck path matches trying every edge limit', () => {
  for (let t = 0; t < 250; t++) {
    const n = 1 + random(8), edges = array(random(17), () => [random(n), random(n)]), weights = edges.map(() => random(9)), u = random(n), v = random(n);
    const limit = array(10, (i) => i).find((x) => reach(n, edges.filter((_, i) => weights[i] <= x), u).has(v)), want = u === v ? 0 : limit === undefined ? -1 : limit;
    assert.equal(result('kruskal-reconstruction', { n, edges, weights, u, v }), want);
    keep('kruskal-reconstruction', 'int', `bottleneck(${n},${structs(edges, weights)},${u},${v})`, want);
  }
  rejects('kruskal-reconstruction', { n: 2, edges: [[0, 1]], weights: [1], u: 0, v: 2 }); rejects('kruskal-reconstruction', { n: 2, edges: [[0, 1]], weights: [], u: 0, v: 1 });
});

test('link-cut tree matches a plain edge list', () => {
  let cuts = 0, sums = 0;
  for (let t = 0; t < 500; t++) {
    const n = 1 + random(8), nums = array(n, () => random(20)), ops = [], want = []; let edges = [];
    const start = random(3) ? shuffle(array(n - 1, (i) => [random(i + 1), i + 1])) : [];
    for (let k = 0; k < 10; k++) {
      let [u, v] = [random(n), random(n)], word = ['link', 'link', 'cut', 'path'][random(4)];
      if (start.length && random(5)) { [u, v] = start.pop(); word = 'link'; } else if (word === 'cut' && edges.length && random(4)) [u, v] = shuffle(edges[random(edges.length)].slice());
      const together = reach(n, edges, u).has(v), same = ([a, b]) => (a === u && b === v) || (a === v && b === u);
      if (word === 'link') { want.push(together ? 0 : 1); if (!together) edges.push([u, v]); }
      else if (word === 'cut') { const hit = edges.some(same); want.push(Number(hit)); cuts += hit; edges = edges.filter((e) => !same(e)); }
      else {
        const walk = (x, from) => { if (x === v) return nums[x]; for (const y of lists(n, edges, true)[x]) if (y !== from) { const s = walk(y, x); if (s >= 0) return s + nums[x]; } return -1; };
        want.push(walk(u, -1)); sums += together;
      }
      ops.push([word, u, v]);
    }
    const { steps, out } = run('link-cut-tree', { nums, ops: ops.map((o) => o.join(' ')).join(', ') });
    assert.deepEqual(out, want);
    assert.equal(steps[steps.length - 1].view[0].edges.length, edges.length);
    keep('link-cut-tree', VL, `[&]{ LinkCut f(${cppOf(nums)}); ${VL} o; ${ops.map(([w, u, v]) => `o.push_back(f.${w}(${u},${v}));`).join(' ')} return o; }()`, want);
  }
  assert.ok(cuts > 100 && sums > 100);
  // A long chain accessed at both ends is the heaviest shape for this size.
  result('link-cut-tree', { nums: array(8, () => 1), ops: [...array(7, (i) => `link ${i} ${i + 1}`), 'path 0 7', 'path 7 0', 'path 3 4'].join(',') });
  for (const ops of ['', 'link 0', 'join 0 1', 'link 0 9', 'link 0 -1', array(11, () => 'path 0 1').join(',')]) rejects('link-cut-tree', { nums: [1, 2], ops });
});

test('Steiner tree matches a scan of all edge subsets', () => {
  for (let t = 0; t < 150; t++) {
    const n = 1 + random(7), edges = graph(n, random(10)), weights = edges.map(() => random(8)), marks = shuffle(array(n, (i) => i)).slice(0, 1 + random(4)); let want = Infinity;
    for (let m = 0; m < 1 << edges.length; m++) {
      const seen = reach(n, edges.filter((_, i) => m >> i & 1), marks[0]);
      if (marks.every((v) => seen.has(v))) want = Math.min(want, weights.reduce((s, w, i) => s + (m >> i & 1 ? w : 0), 0));
    }
    if (want === Infinity) want = -1;
    const { steps, out } = run('steiner-tree', { n, edges, weights, marks });
    assert.equal(out, want);
    if (want >= 0) {
      const green = steps[steps.length - 1].view[0].edges.map((e, i) => (e.c === 'ok' ? i : -1)).filter((i) => i >= 0), seen = reach(n, green.map((i) => edges[i]), marks[0]);
      assert.equal(green.reduce((s, i) => s + weights[i], 0), want); assert.ok(marks.every((v) => seen.has(v)));
    }
    keep('steiner-tree', 'long long', `steiner(${n},${structs(edges, weights)},${cppOf(marks)})`, want);
  }
  const all = array(16, (i) => [i % 8, (i * 3 + 1) % 8]); result('steiner-tree', { n: 8, edges: all, weights: all.map((_, i) => 16 - i), marks: [0, 2, 5, 7] });
  rejects('steiner-tree', { n: 2, edges: [], weights: [], marks: [0, 0] }); rejects('steiner-tree', { n: 2, edges: [], weights: [], marks: [2] });
});

test('functional graph matches direct walking', () => {
  for (let t = 0; t < 250; t++) {
    const n = 1 + random(12), f = array(n, () => random(n)), s = random(n), k = [random(4), random(60), random(1000000001), 1000000000][random(4)];
    let v = s; const seen = new Map(), walk = []; while (!seen.has(v)) { seen.set(v, walk.length); walk.push(v); v = f[v]; }
    const tail = seen.get(v), last = k < walk.length ? walk[k] : walk[tail + (k - tail) % (walk.length - tail)];
    const onRing = array(n, (i) => i).filter((i) => { let x = f[i]; for (let j = 0; j < n && x !== i; j++) x = f[x]; return x === i; });
    const got = result('functional-graph', { nums: f, s, k });
    assert.equal(got.last, last); assert.deepEqual(got.cycles.flat().sort((a, b) => a - b), onRing);
    for (const c of got.cycles) c.forEach((x, i) => assert.equal(f[x], c[(i + 1) % c.length]));
    keep('functional-graph', VV, `solve(${cppOf(f)},${s},${k}).cycles`, got.cycles); keep('functional-graph', 'int', `solve(${cppOf(f)},${s},${k}).last`, last);
  }
  rejects('functional-graph', { nums: [0, 2], s: 0, k: 1 }); rejects('functional-graph', { nums: [0], s: 1, k: 1 });
});

test('block-cut tree matches vertex removal', () => {
  for (let t = 0; t < 250; t++) {
    const n = 1 + random(10), edges = graph(n, random(random(2) ? 19 : 11)), got = result('block-cut-tree', { n, edges });
    const parts = (skip) => { const left = new Set(array(n, (i) => i).filter((v) => v !== skip)); let c = 0; for (const v of left) { c++; for (const x of reach(n, edges, v, skip)) left.delete(x); } return c; };
    const alone = (v) => !edges.some((e) => e.includes(v)), cuts = array(n, (i) => i).filter((v) => !alone(v) && parts(v) > parts(-1));
    // Two edges share a block when they are linked by a chain of common vertices that survive removing any single vertex between them.
    const id = edges.map((_, i) => i), root = (x) => (id[x] === x ? x : root(id[x]));
    edges.forEach((x, i) => edges.forEach((y, j) => { for (const v of x) if (y.includes(v) && reach(n, edges, x[0] + x[1] - v, v).has(y[0] + y[1] - v)) id[root(i)] = root(j); }));
    const groups = new Map(); edges.forEach((e, i) => groups.set(root(i), new Set([...(groups.get(root(i)) || []), ...e])));
    const want = [...groups.values()].map((s) => [...s]).concat(array(n, (i) => i).filter(alone).map((v) => [v])), tidy = (b) => byText(b.map((x) => x.slice().sort((a, c) => a - c)));
    assert.deepEqual(tidy(got.blocks), tidy(want));
    assert.deepEqual(byText(got.edges), byText(got.blocks.flatMap((b, i) => b.filter((v) => cuts.includes(v)).map((v) => [i, v]))));
    // Forest with one tree for each component of the graph.
    assert.equal(got.blocks.length + cuts.length - got.edges.length, parts(-1));
    keep('block-cut-tree', VV, `build(${VV}${cppOf(lists(n, edges, true))}).blocks`, got.blocks); keep('block-cut-tree', VP, `build(${VV}${cppOf(lists(n, edges, true))}).edges`, got.edges);
  }
  rejects('block-cut-tree', { n: 2, edges: [[1, 1]] });
});

test('critical path matches longest chains and delayed tasks', () => {
  let cycles = 0;
  for (let t = 0; t < 250; t++) {
    const n = 1 + random(12), time = array(n, () => random(9)), name = shuffle(array(n, (i) => i));
    const edges = graph(n, random(25)).map(([a, b]) => (t % 5 ? [name[Math.min(a, b)], name[Math.max(a, b)]] : [a, b])), g = lists(n, edges), into = lists(n, edges.map(([a, b]) => [b, a]));
    const loops = array(n, (i) => i).some((s) => { const seen = new Set(g[s]); for (const u of seen) for (const v of g[u]) seen.add(v); return seen.has(s); });
    const got = result('critical-path', { nums: time, edges });
    if (loops) { cycles++; assert.deepEqual(got, { total: -1, start: [], slack: [] }); } else {
      const plan = (w) => { const at = (v) => Math.max(0, ...into[v].map((u) => at(u) + w[u])); return array(n, at); }, length = (w) => Math.max(...plan(w).map((x, v) => x + w[v]));
      assert.equal(got.total, length(time)); assert.deepEqual(got.start, plan(time));
      // Slack is the largest extra duration that leaves the project length alone.
      got.slack.forEach((s, v) => { const later = (x) => time.map((w, i) => (i === v ? w + x : w)); assert.equal(length(later(s)), got.total); assert.equal(length(later(s + 1)), got.total + 1); });
    }
    for (const [type, key] of [['int', 'total'], [VI, 'start'], [VI, 'slack']]) keep('critical-path', type, `schedule(${cppOf(time)},${VV}${cppOf(g)}).${key}`, got[key]);
  }
  assert.ok(cycles > 10); rejects('critical-path', { nums: [1], edges: [[0, 1]] }); rejects('critical-path', { nums: [-1], edges: [] });
});

test('project selection matches all closed subsets', () => {
  for (let t = 0; t < 250; t++) {
    const n = 1 + random(8), profit = array(n, () => random(21) - (t % 3 ? 11 : 6)), need = graph(n, random(random(2) ? 17 : 7)); let best = 0, least = null;
    for (let m = 0; m < 1 << n; m++) {
      if (need.some(([a, b]) => m >> a & 1 && !(m >> b & 1))) continue;
      const sum = profit.reduce((s, x, i) => s + (m >> i & 1 ? x : 0), 0);
      if (sum > best) { best = sum; least = m; } else if (sum === best) least = least === null ? m : least & m;
    }
    const got = result('project-selection', { nums: profit, edges: need });
    // The smallest optimal set is unique: optimal closed sets are closed under intersection.
    assert.deepEqual(got, { best, take: array(n, (i) => i).filter((i) => least >> i & 1) });
    keep('project-selection', 'long long', `choose(${cppOf(profit)},${VP}${cppOf(need)}).best`, best); keep('project-selection', VI, `choose(${cppOf(profit)},${VP}${cppOf(need)}).take`, got.take);
  }
  rejects('project-selection', { nums: [1], edges: [[0, 0]] }); rejects('project-selection', { nums: [1], edges: [[0, 1]] });
});

test('girth matches removing each edge and finding a detour', () => {
  for (let t = 0; t < 300; t++) {
    const n = 1 + random(8), edges = graph(n, random(13)); let want = Infinity;
    edges.forEach(([a, b], skip) => {
      const d = array(n, (i) => (i === a ? 0 : Infinity));
      for (let r = 0; r < n; r++) edges.forEach(([x, y], i) => { if (i !== skip) { d[y] = Math.min(d[y], d[x] + 1); d[x] = Math.min(d[x], d[y] + 1); } });
      want = Math.min(want, d[b] + 1);
    });
    if (want === Infinity) want = -1;
    const { steps, out } = run('graph-girth', { n, edges }), view = steps[steps.length - 1].view[0];
    assert.equal(out, want);
    const green = view.edges.filter((e) => e.c === 'ok');
    assert.equal(green.length, Math.max(0, want));
    for (let v = 0; v < n; v++) assert.ok([0, 2].includes(green.filter((e) => e.a === v || e.b === v).length));
    keep('graph-girth', 'int', `girth(${n},${VP}${cppOf(edges)})`, want);
  }
  result('graph-girth', { n: 8, edges: [...array(8, (i) => [i, (i + 1) % 8]), [0, 4], [1, 5], [2, 6], [3, 7]] }); rejects('graph-girth', { n: 2, edges: [[0, 0]] });
});

test('segment tree beats matches a plain array', () => {
  for (let t = 0; t < 400; t++) {
    const n = 1 + random(8), nums = array(n, () => random(21) - 6), a = nums.slice(), want = [], ops = array(1 + random(6), (k) => {
      const [l, r] = random(3) ? [random(n), random(n)].sort((x, y) => x - y) : [0, n - 1];
      if (random(5) < 2) { want.push(a.slice(l, r + 1).reduce((s, x) => s + x, 0)); return ['sum', l, r]; }
      const x = random(3) ? 14 - k * 3 : random(21) - 6; for (let i = l; i <= r; i++) a[i] = Math.min(a[i], x); return ['min', l, r, x];
    });
    assert.deepEqual(result('segment-tree-beats', { nums, ops: ops.map((o) => o.join(' ')).join(', ') }), want);
    keep('segment-tree-beats', VL, `run(${cppOf(nums)},{${ops.map((o) => `{${o[0] === 'min'},${o[1]},${o[2]},${o[3] || 0}}`).join(',')}})`, want);
  }
  // Alternating partial caps that force descents.
  result('segment-tree-beats', { nums: [8, 1, 7, 2, 6, 3, 5, 4], ops: 'min 1 6 7, min 1 6 6, min 1 6 5, min 1 6 4, min 1 6 3, min 1 6 2' });
  for (const ops of ['min 0 1', 'min 1 0 3', 'sum 0 2', 'max 0 1 2', 'sum -1 0']) rejects('segment-tree-beats', { nums: [1, 2], ops });
});

test('rebuilding every sqrt(q) marks matches direct distances', () => {
  for (let t = 0; t < 300; t++) {
    const p = family(1 + random(16)), n = p.length, marked = [], want = [], often = 1 + random(3);
    const ops = array(1 + random(16), () => { const v = random(n); if (random(4) < often) { marked.push(v); return ['mark', v]; } const d = Math.min(...marked.map((x) => apart(p, v, x))); want.push(d === Infinity ? -1 : d); return ['ask', v]; });
    assert.deepEqual(result('sqrt-queries', { nums: p, ops: ops.map((o) => o.join(' ')).join(', ') }), want);
    keep('sqrt-queries', VI, `nearest(${cppOf(p)},{${ops.map((o) => `{${o[0] === 'mark'},${o[1]}}`).join(',')}})`, want);
  }
  result('sqrt-queries', { nums: [0, 0, 1], ops: 'mark 0,mark 1,mark 2,' + array(13, () => 'ask 2').join(',') });
  for (const ops of ['ask', 'ask 3', 'mark -1', 'ask 1 2']) rejects('sqrt-queries', { nums: [0, 0, 1], ops });
});

test('sliding median and mode match sorting each window', () => {
  for (let t = 0; t < 250; t++) {
    const nums = array(1 + random(20), () => random(t % 2 ? 5 : 30) - 3), n = nums.length, k = t % 7 ? 1 + random(n) : [1, n][random(2)], windows = array(n - k + 1, (i) => nums.slice(i, i + k));
    const middle = windows.map((w) => w.slice().sort((a, b) => a - b)[Math.floor((k - 1) / 2)]);
    const common = windows.map((w) => { const c = (x) => w.filter((y) => y === x).length, most = Math.max(...w.map(c)); return Math.min(...w.filter((x) => c(x) === most)); });
    assert.deepEqual(result('sliding-median', { nums, k }), middle); assert.deepEqual(result('sliding-mode', { nums, k }), common);
    keep('sliding-median', VI, `medians(${cppOf(nums)},${k})`, middle); keep('sliding-mode', VI, `modes(${cppOf(nums)},${k})`, common);
  }
  for (const id of ['sliding-median', 'sliding-mode']) { rejects(id, { nums: [1, 2], k: 3 }); rejects(id, { nums: [1], k: 0 }); rejects(id, { nums: [], k: 1 }); }
});

test('the displayed C++ gives the same answers', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-research-c-'));
  try {
    const source = path.join(dir, 'all.cpp'), exe = path.join(dir, 'all.exe');
    const code = ids.map((id) => `namespace L_${id.replace(/-/g, '_')} {\n${core.algorithms.find((a) => a.id === id).code.lines.join('\n')}\n}`).join('\n');
    writeFileSync(source, `#include <bits/stdc++.h>\nusing namespace std;\n${code}\nint main() {\n${checks.join('\n')}\nputs("ok");\n}\n`);
    const built = spawnSync('g++', ['-std=c++14', '-D_GLIBCXX_ASSERTIONS', source, '-o', exe], { encoding: 'utf8', timeout: 240000 });
    assert.equal(built.status, 0, (built.stderr || String(built.error)).slice(0, 2500));
    assert.equal(spawnSync(exe, { encoding: 'utf8', timeout: 20000 }).stdout.trim(), 'ok');
    assert.ok(ids.every((id) => perLesson[id] >= 25));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('no tested input needs 200 steps', () => {
  for (const [id, n] of Object.entries(longest)) assert.ok(n < 200, id + ' took ' + n);
  if (process.env.DSA_SHOW_STEPS) console.log(longest);
});
