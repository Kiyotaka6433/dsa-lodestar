import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../media/visualizer.js';

const encode = JSON.stringify;
const array = (n, make) => Array.from({length:n}, (_,i) => make(i));
const sum = values => values.reduce((s, x) => s + x, 0);
let seed = 77003;
const random = n => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed * n / 4294967296);
};
const raw = input => Object.fromEntries(Object.entries(input).map(([k,v]) => [k, Array.isArray(v) ? encode(v) : v]));
const bad = (id, input) => assert.throws(() => core.runAlgorithm(id, raw(input)), core.InputError, id + encode(input));
const lineTag = (id, s) => [...core.byId.get(id).code.tags].filter(([,line]) => line === s.line).map(([tag]) => tag);
const pretty = x => x === Infinity ? '∞' : x === -Infinity ? '−∞' : String(x);

// Every run also checks the trace: valid lines, ends on a return, and panels that no later step can change.
const owner = new WeakMap();
function run(id, input) {
  const out = core.runAlgorithm(id, input && raw(input)), {steps} = out, code = core.byId.get(id).code.lines;
  steps.forEach((s, i) => {
    assert.ok(s.note && s.view.length && s.line >= 1 && s.line <= code.length, id);
    for (const panel of s.view) for (const part of [panel, panel.a, panel.rows, panel.nodes, ...(panel.rows || [])]) {
      if (!part || typeof part !== 'object') continue;
      assert.ok(!owner.has(part) || owner.get(part) === s, id + ' shares a panel between steps, step ' + i);
      owner.set(part, s);
    }
  });
  assert.match(code[steps.at(-1).line - 1], /return/, id + ' must end on a return');
  return out;
}
const result = (id, input) => run(id, input).result;
const panelRows = s => s.view.flatMap(p => p.a ? [p.a.map(String)] : []);
const showsRow = (trace, values, id) =>
  assert.ok(panelRows(trace.steps.at(-1)).some(a => encode(a) === encode(values.map(pretty))), id + ' final row ' + encode(values));
const showsNumber = (trace, x, id) => {
  const s = trace.steps.at(-1);
  assert.ok(new RegExp('(^|[^0-9.])' + x + '($|[^0-9])').test(s.note + ' ' + s.vars.map(v => v[1]).join(' ')), id + ' final note ' + s.note + ' vs ' + x);
};

const graph = (n, m, loops = true) => array(m, () => [random(n), random(n)]).filter(([a,b]) => loops || a !== b);
const subsets = n => array(1 << n, mask => array(n, i => i).filter(i => mask >> i & 1));
function reach(n, edges, s, both = false, removed = new Set()) {
  const seen = new Set(removed.has(s) ? [] : [s]);
  for (let again = true; again;) {
    again = false;
    for (const [a,b] of edges) for (const [u,v] of both ? [[a,b],[b,a]] : [[a,b]])
      if (seen.has(u) && !seen.has(v) && !removed.has(v)) { seen.add(v); again = true; }
  }
  return seen;
}
const parts = (n, edges) => new Set(array(n, i => Math.min(...reach(n, edges, i, true)))).size;
const minCut = (n, edges, w, s, t, both = false) => Math.min(...subsets(n).filter(x => x.includes(s) && !x.includes(t))
  .map(x => sum(edges.map(([a,b], i) => x.includes(a) && !x.includes(b) || both && x.includes(b) && !x.includes(a) ? w[i] : 0))));
const tree = n => array(n, i => i ? random(i) : 0);
const ancestors = (p, u) => { const out = [u]; while (u) out.push(u = p[u]); return out; };
const slowLca = (p, u, v) => ancestors(p, u).find(x => ancestors(p, v).includes(x));
const slowPath = (p, u, v) => {
  const l = slowLca(p, u, v), up = x => ancestors(p, x).slice(0, ancestors(p, x).indexOf(l));
  return [...up(u), l, ...up(v)];
};
function cheapestWalks(n, edges, w, s, most) {   // best cost with at most `most` edges
  let d = array(n, i => i === s ? 0 : Infinity);
  for (let k = 0; k < most; k++) { const next = d.slice(); edges.forEach(([a,b], i) => { next[b] = Math.min(next[b], d[a] + w[i]); }); d = next; }
  return d;
}

test('nonnegative shortest paths agree with bounded walks', () => {
  for (let trial = 0; trial < 60; trial++) {
    const n = 1 + random(7), edges = graph(n, random(13)), weights = edges.map(() => random(trial % 3 ? 8 : 2));
    const expected = cheapestWalks(n, edges, weights, 0, n);
    for (const id of ['sparse-dijkstra', 'pape']) {
      const trace = run(id, {n, edges, weights});
      assert.deepEqual(trace.result, expected, id + encode({n, edges, weights}));
      showsRow(trace, expected, id);
    }
  }
  for (const id of ['sparse-dijkstra', 'pape']) {
    assert.deepEqual(result(id, {n:1, edges:[], weights:[]}), [0]);
    bad(id, {n:2, edges:[[0,1]], weights:[-1]});
    bad(id, {n:2, edges:[[0,2]], weights:[1]});
    bad(id, {n:2, edges:[[0,1]], weights:[]});
  }
});

test('Floyd–Warshall and cycle recovery handle negative edges', () => {
  let cycles = 0;
  for (let trial = 0; trial < 80; trial++) {
    const n = 1 + random(5), edges = graph(n, random(9)), weights = edges.map(() => random(12) - 3);
    const input = {n, edges, weights};
    const onCycle = array(n, i => i).filter(i => {     // cheapest closed walk with 1..n edges
      let d = array(n, j => j === i ? 0 : Infinity);
      for (let k = 0; k < n; k++) {
        const next = Array(n).fill(Infinity);
        edges.forEach(([a,b], e) => { next[b] = Math.min(next[b], d[a] + weights[e]); });
        if (next[i] < 0) return true;
        d = next;
      }
      return false;
    });
    const expected = array(n, i => cheapestWalks(n, edges, weights, i, n).map((x, j) =>
      onCycle.some(c => reach(n, edges, i).has(c) && reach(n, edges, c).has(j)) ? -Infinity : x));
    const trace = run('floyd-warshall', input);
    assert.deepEqual(trace.result, expected, encode(input));
    const table = trace.steps.at(-1).view[0];
    assert.deepEqual(table.rows.map(r => (r.cells || r).map(x => String(x?.v ?? x))), expected.map(r => r.map(pretty)));

    const found = run('negative-cycle', input), c = found.result;
    assert.equal(c.length > 0, onCycle.length > 0, encode(input));
    if (!c.length) continue;
    cycles++;
    assert.equal(c[0], c.at(-1));
    assert.equal(new Set(c).size, c.length - 1);
    assert.ok(sum(c.slice(1).map((v, i) => Math.min(...edges.flatMap(([a,b], e) => a === c[i] && b === v ? [weights[e]] : [])))) < 0);
    showsRow(found, c, 'negative-cycle');
  }
  assert.ok(cycles > 5);
  assert.deepEqual(result('negative-cycle', {n:1, edges:[[0,0]], weights:[-1]}), [0,0]);
  assert.deepEqual(result('negative-cycle', {n:2, edges:[[0,1],[1,0]], weights:[2,-2]}), []);
  assert.deepEqual(result('floyd-warshall', {n:1, edges:[[0,0]], weights:[-1]}), [[-Infinity]]);
  assert.deepEqual(result('floyd-warshall', {n:2, edges:[], weights:[]}), [[0,Infinity],[Infinity,0]]);
});

test('fixed-length walks agree with listing every walk', () => {
  for (let trial = 0; trial < 40; trial++) {
    const n = 1 + random(4), edges = graph(n, random(6)), weights = edges.map(() => random(9) - 4), k = random(5);
    const count = Array(n).fill(0), cost = Array(n).fill(Infinity);
    (function walk(u, left, total) {
      if (!left) { count[u]++; cost[u] = Math.min(cost[u], total); return; }
      edges.forEach(([a,b], i) => { if (a === u) walk(b, left - 1, total + weights[i]); });
    })(0, k, 0);
    for (const [id, expected] of [['fixed-walk-count', count], ['fixed-walk-cost', cost]]) {
      const trace = run(id, {n, edges, weights, k});
      assert.deepEqual(trace.result, expected);
      showsRow(trace, expected, id);
    }
  }
  bad('fixed-walk-count', {k:-1});
});

test('all maximum-flow lessons equal the smallest cut and leave no residual path', () => {
  for (let trial = 0; trial < 60; trial++) {
    const n = 2 + random(4), edges = graph(n, random(10)), weights = edges.map(() => random(7));
    const expected = minCut(n, edges, weights, 0, n - 1);
    for (const id of ['dinic', 'push-relabel', 'preflow', 'mpm', 'ford-fulkerson']) {
      const trace = run(id, {n, edges, weights});
      assert.equal(trace.result, expected, id + encode({n, edges, weights}));
      showsNumber(trace, expected, id);
      const cap = trace.steps.at(-1).view.find((v) => v.rows && /residual/i.test(v.title || v.label || v.name || '')).rows.map(r => (r.cells || r).map(x => Number(x?.v ?? x)));
      const left = cap.flatMap((r, i) => r.flatMap((x, j) => x > 0 ? [[i,j]] : []));
      assert.ok(cap.flat().every(x => x >= 0));
      assert.ok(!reach(n, left, 0).has(n - 1), id + ' residual path left');
      const before = sum(edges.map(([a,b], i) => a !== b && b === n - 1 ? weights[i] : 0) ) - sum(edges.map(([a,b], i) => a !== b && a === n - 1 ? weights[i] : 0));
      const after = sum(cap.map((r, i) => i === n - 1 ? 0 : r[n - 1])) - sum(cap[n - 1].filter((_, j) => j < n - 1));
      assert.equal(before - after, 2 * expected, id + ' residual matrix disagrees with the flow');
    }
  }
  for (const id of ['dinic', 'push-relabel', 'preflow', 'mpm', 'ford-fulkerson']) {
    bad(id, {n:1, edges:[], weights:[]});
    bad(id, {n:2, edges:[[0,1]], weights:[-1]});
    assert.equal(result(id, {n:2, edges:[[0,1],[0,1]], weights:[2,3]}), 5);
    assert.equal(result(id, {n:3, edges:[], weights:[]}), 0);
  }
  bad('ford-fulkerson', {n:2, edges:[[0,1]], weights:[9]});
});

test('global edge cuts, contracted cuts and separating vertices agree with subsets', () => {
  for (let trial = 0; trial < 60; trial++) {
    const n = 2 + random(4), edges = graph(n, random(11)), weights = edges.map(() => random(6));
    const cut = w => Math.min(...array(n - 1, t => minCut(n, edges, w, 0, t + 1, true)));
    for (const [id, expected] of [['edge-connectivity', cut(edges.map(() => 1))], ['stoer-wagner', cut(weights)]]) {
      const trace = run(id, {n, edges, weights});
      assert.equal(trace.result, expected, id + encode({n, edges, weights}));
      showsNumber(trace, expected, id);
    }
    let best = n - 1;
    for (const gone of subsets(n)) if (gone.length < best) {
      const rest = array(n, i => i).filter(i => !gone.includes(i));
      if (reach(n, edges, rest[0], true, new Set(gone)).size < rest.length) best = gone.length;
    }
    const trace = run('vertex-connectivity', {n, edges});
    assert.equal(trace.result, best, encode({n, edges}));
    showsNumber(trace, best, 'vertex-connectivity');
  }
  for (const id of ['edge-connectivity', 'stoer-wagner', 'vertex-connectivity']) bad(id, {n:1, edges:[], weights:[]});
  bad('stoer-wagner', {n:2, edges:[[0,1]], weights:[-1]});
});

function flows(edges, lower, upper, visit) {
  const f = [];
  (function next(i) {
    if (i === edges.length) return visit(f);
    for (f[i] = lower[i]; f[i] <= upper[i]; f[i]++) next(i + 1);
  })(0);
}
const surplus = (n, edges, f) => { const b = Array(n).fill(0); edges.forEach(([u,v], i) => { b[u] -= f[i]; b[v] += f[i]; }); return b; };

test('lower bounds and minimum-cost flows agree with every integral flow', () => {
  let yes = 0, no = 0;
  for (let trial = 0; trial < 60; trial++) {
    const n = 1 + random(4), edges = graph(n, random(6)), weights = edges.map(() => random(4)), lower = weights.map(x => random(x + 1));
    let expected = false;
    flows(edges, lower, weights, f => { expected ||= surplus(n, edges, f).every(x => !x); });
    assert.equal(result('flow-demands', {n, edges, weights, lower}), expected, encode({n, edges, weights, lower}));
    if (expected) yes++; else no++;
  }
  assert.ok(yes > 5 && no > 5);
  bad('flow-demands', {n:2, edges:[[0,1]], weights:[1], lower:[2]});
  bad('flow-demands', {n:2, edges:[[0,1]], weights:[1], lower:[]});

  for (let trial = 0; trial < 60; trial++) {
    const n = 2 + random(3), edges = graph(n, random(7)), weights = edges.map(() => random(3)), costs = edges.map(() => random(5)), goal = 1 + random(4);
    let best = [0, 0];
    flows(edges, edges.map(() => 0), weights, f => {
      const b = surplus(n, edges, f), sent = b[n-1];
      if (sent < 0 || sent > goal || b.slice(1, -1).some(Boolean)) return;
      const price = sum(f.map((x, i) => x * costs[i]));
      if (sent > best[0] || sent === best[0] && price < best[1]) best = [sent, price];
    });
    const trace = run('min-cost-flow', {n, edges, weights, costs, goal});
    assert.deepEqual(trace.result, best, encode({n, edges, weights, costs, goal}));
    best.forEach(x => showsNumber(trace, x, 'min-cost-flow'));
    const shown = trace.steps.at(-1).view[1].a.map(Number), b = surplus(n, edges, shown);
    assert.deepEqual([b[n-1], sum(shown.map((x, i) => x * costs[i]))], best);
    assert.ok(b.slice(1, -1).every(x => !x) && shown.every((x, i) => x >= 0 && x <= weights[i]));
  }
  bad('min-cost-flow', {costs:[1]});
});

test('assignment equals the best permutation', () => {
  const best = (a, i = 0, used = []) => i === a.length ? 0 : Math.min(...a[i].map((x, j) => used.includes(j) ? Infinity : x + best(a, i + 1, [...used, j])));
  for (let trial = 0; trial < 60; trial++) {
    const n = 1 + random(4), a = array(n, () => array(n, () => trial % 4 ? random(21) - 10 : random(2)));
    const trace = run('hungarian', {nums:a.flat()}), expected = best(a) || 0;
    assert.equal(trace.result, expected, encode(a));
    showsNumber(trace, expected, 'hungarian');
    const workers = trace.steps.at(-1).view[1].a.map(Number).slice(1);
    assert.equal(new Set(workers).size, n);
    assert.equal(sum(workers.map((w, j) => a[w-1][j])), expected);
  }
  bad('hungarian', {nums:[1,2,3]});
  bad('hungarian', {nums:[10001]});
});

test('tree lessons agree with direct ancestor and distance calculations', () => {
  for (let trial = 0; trial < 50; trial++) {
    const n = 1 + random(12), p = tree(n), u = random(n), v = random(n), path = slowPath(p, u, v), ctx = encode({p, u, v});
    const edges = p.slice(1).map((x, i) => [x, i + 1]);

    const heavy = run('heavy-light', {nums:p, u, v}), last = heavy.steps.at(-1);
    const order = last.view.find(x => x.label === 'Linear order').a.map(Number);
    assert.deepEqual(heavy.result.flatMap(([l,r]) => order.slice(l, r + 1)).sort((a,b) => a-b), path.slice().sort((a,b) => a-b), ctx);
    assert.ok(heavy.result.length <= 2 * Math.floor(Math.log2(n)) + 1);
    assert.deepEqual(last.view.find(x => x.label === 'Inclusive intervals').a, heavy.result.map(x => x.join('–')));

    const central = run('centroid-decomposition', {nums:p}), up = central.result;
    showsRow(central, up, 'centroid-decomposition');
    assert.equal(up.filter(x => x < 0).length, 1);
    const removed = new Set();
    (function check(c) {
      const size = reach(n, edges, c, true, removed).size;
      removed.add(c);
      const kids = up.flatMap((x, i) => x === c ? [i] : []);
      const comps = kids.map(k => reach(n, edges, k, true, removed));
      assert.ok(comps.every(x => 2 * x.size <= size), ctx);
      assert.equal(sum(comps.map(x => x.size)), size - 1);
      kids.forEach(check);
    })(up.indexOf(-1));

    const painted = run('tree-painting', {nums:p});
    const expected = array(n, i => n + sum(array(n, j => slowPath(p, i, j).length - 1)));
    assert.deepEqual(painted.result, expected);
    showsRow(painted, expected, 'tree-painting');

    const queries = array(random(6), () => [random(n), random(n)]), offline = run('tarjan-lca', {nums:p, edges:queries});
    assert.deepEqual(offline.result, queries.map(([a,b]) => slowLca(p, a, b)));
    showsRow(offline, offline.result, 'tarjan-lca');
    const constant = run('fcb-lca', {nums:p, u, v});
    assert.equal(constant.result, slowLca(p, u, v), ctx);
    showsNumber(constant, constant.result, 'fcb-lca');

    if (n === 1) continue;
    const toggles = array(1 + random(7), () => 1 + random(n - 1)), colored = new Set();
    const counts = toggles.map(x => {
      if (!colored.delete(x)) colored.add(x);
      return path.filter(y => y !== slowLca(p, u, v) && colored.has(y)).length;
    });
    const toggled = run('painted-path', {nums:p, toggles, u, v});
    assert.deepEqual(toggled.result, counts, ctx);
    showsRow(toggled, counts, 'painted-path');
  }
  assert.deepEqual(result('painted-path', {nums:[0], toggles:[], u:0, v:0}), []);
  for (const id of ['heavy-light', 'centroid-decomposition', 'tree-painting', 'tarjan-lca', 'fcb-lca', 'painted-path']) {
    bad(id, {nums:[0,2,1]});
    bad(id, {nums:[1]});
  }
  bad('heavy-light', {nums:[0,0], u:2, v:0});
  bad('fcb-lca', {nums:[0,0], u:0, v:2});
  bad('tarjan-lca', {nums:[0,0], edges:[[0,2]]});
  bad('painted-path', {nums:[0,0], toggles:[2], u:0, v:1});
  bad('painted-path', {nums:[0,0], toggles:[0], u:0, v:1});
});

test('constant-time LCA and Cartesian minimum answer every pair', () => {
  for (const p of [[0,0,1,2,3,4,5,6,7], [0,0,0,0,0,0,0,0], tree(11)])
    for (let u = 0; u < p.length; u++) for (let v = 0; v < p.length; v++)
      assert.equal(result('fcb-lca', {nums:p, u, v}), slowLca(p, u, v), encode({p, u, v}));
  for (let trial = 0; trial < 12; trial++) {
    const a = array(1 + random(9), () => random(5) - 2);
    for (let l = 0; l < a.length; l++) for (let r = l; r < a.length; r++) {
      const trace = run('cartesian-rmq', {nums:a, l, r}), least = Math.min(...a.slice(l, r + 1));
      assert.equal(trace.result, a.indexOf(least, l), encode({a, l, r}));
      showsNumber(trace, trace.result, 'cartesian-rmq');
    }
  }
  bad('cartesian-rmq', {nums:[1,2], l:1, r:0});
  bad('cartesian-rmq', {nums:[1,2], l:0, r:2});
});

test('online bridges and strong orientations agree with edge removal and all orientations', () => {
  let possible = 0;
  for (let trial = 0; trial < 70; trial++) {
    const n = 1 + random(5), edges = graph(n, random(8));
    const expected = edges.map((_, i) => {
      const prefix = edges.slice(0, i + 1);
      return prefix.filter((_, j) => parts(n, prefix.filter((_, k) => k !== j)) > parts(n, prefix)).length;
    });
    const trace = run('online-bridges', {n, edges});
    assert.deepEqual(trace.result, expected, encode({n, edges}));
    showsRow(trace, expected, 'online-bridges');
    const green = trace.steps.at(-1).view[0].edges.filter(e => e.c === 'ok').length;
    assert.equal(green, expected.at(-1) ?? 0);

    const strong = list => array(n, i => i).every(i => reach(n, list, i).size === n);
    const exists = subsets(edges.length).some(flip => strong(edges.map(([a,b], i) => flip.includes(i) ? [b,a] : [a,b])));
    const oriented = run('strong-orientation', {n, edges}).result;
    assert.equal(oriented !== null, exists, encode({n, edges}));
    if (!oriented) continue;
    possible++;
    assert.ok(strong(oriented));
    oriented.forEach(([a,b], i) => assert.deepEqual([a,b].sort(), edges[i].slice().sort()));
  }
  assert.ok(possible > 5);
  assert.deepEqual(result('online-bridges', {n:2, edges:[[0,1],[0,1]]}), [1,0]);
  assert.deepEqual(result('strong-orientation', {n:1, edges:[]}), []);
});

test('implication components and condensed graphs agree with exhaustive logic and reachability', () => {
  let conflicts = 0;
  for (let trial = 0; trial < 60; trial++) {
    const n = 1 + random(4), nums = array(2 * (1 + random(8)), () => (1 + random(n)) * (random(2) ? 1 : -1));
    const ok = a => array(nums.length / 2, i => i).every(i => [nums[2*i], nums[2*i+1]].some(x => a[Math.abs(x)-1] === Number(x > 0)));
    const exists = array(1 << n, m => array(n, i => m >> i & 1)).some(ok), answer = result('two-sat', {n, nums});
    if (exists) assert.ok(answer.length === n && ok(answer), encode({n, nums}));
    else { conflicts++; assert.deepEqual(answer, [], encode({n, nums})); }
  }
  assert.ok(conflicts > 3);
  assert.equal(result('two-sat', {n:2, nums:[]}).length, 2);
  bad('two-sat', {n:2, nums:[1]}); bad('two-sat', {n:2, nums:[1,3]}); bad('two-sat', {n:2, nums:[0,1]});
  for (let trial = 0; trial < 50; trial++) {
    const n = 1 + random(6), edges = graph(n, random(11)), trace = run('condensation', {n, edges}), out = trace.result;
    const c = trace.steps.at(-1).view[0].nodes.map(x => Number(x.tag.slice(1)));
    for (let u = 0; u < n; u++) for (let v = 0; v < n; v++)
      assert.equal(c[u] === c[v], reach(n, edges, u).has(v) && reach(n, edges, v).has(u), encode({n, edges}));
    assert.equal(out.length, new Set(c).size);
    out.forEach((list, i) => {
      assert.deepEqual(list.slice().sort(), [...new Set(edges.filter(([a,b]) => c[a] === i && c[b] !== i).map(([,b]) => c[b]))].sort());
      assert.ok(list.every(j => j > i));
    });
    assert.equal(trace.steps.at(-1).view[1].edges.length, sum(out.map(x => x.length)));
  }
});

test('adjacency traversals follow input order and show the queue and stack', () => {
  for (let trial = 0; trial < 50; trial++) {
    const n = 1 + random(7), edges = graph(n, random(13)), start = random(n), next = u => edges.filter(e => e[0] === u).map(e => e[1]);
    const deep = [];
    (function visit(u) { if (deep.includes(u)) return; deep.push(u); next(u).forEach(visit); })(start);
    const wide = [start];
    for (const u of wide) for (const v of next(u)) if (!wide.includes(v)) wide.push(v);
    for (const [id, expected] of [['graph-bfs', wide], ['graph-dfs', deep]]) {
      const trace = run(id, {n, edges, start});
      assert.deepEqual(trace.result, expected);
      showsRow(trace, expected, id);
      assert.equal(trace.steps.at(-1).view[2].a.length, 0);
    }
    const distance = run('graph-bfs', {n, edges, start}).steps.at(-1).view[1].a.map(Number);
    assert.deepEqual(distance, cheapestWalks(n, edges, edges.map(() => 1), start, n).map(x => x === Infinity ? -1 : x));
  }
  for (const id of ['graph-bfs', 'graph-dfs']) bad(id, {n:2, edges:[], start:2});
});

test('spanning tree counts and the next distinct weight agree with every edge subset', () => {
  for (let trial = 0; trial < 60; trial++) {
    const n = 1 + random(5), edges = graph(n, random(9)), weights = edges.map(() => random(5) - 1);
    const trees = subsets(edges.length).filter(x => x.length === n - 1 && parts(n, x.map(i => edges[i])) === 1);
    const count = run('kirchhoff', {n, edges});
    assert.equal(count.result, trees.length, encode({n, edges}));
    if (n > 1 && count.result) showsNumber(count, trees.length, 'kirchhoff');
    const costs = [...new Set(trees.map(x => sum(x.map(i => weights[i]))))].sort((a,b) => a-b);
    const second = run('second-mst', {n, edges, weights});
    assert.equal(second.result, costs[1] ?? null, encode({n, edges, weights}));
    if (second.result !== null) showsNumber(second, second.result, 'second-mst');
  }
  assert.equal(result('kirchhoff', {n:4, edges:[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]]}), 16);
});

test('Prüfer codes decode to the original tree', () => {
  for (let trial = 0; trial < 50; trial++) {
    const n = 2 + random(8), name = array(n, i => i).sort(() => random(3) - 1);
    const edges = tree(n).slice(1).map((x, i) => random(2) ? [name[x], name[i+1]] : [name[i+1], name[x]]);
    const trace = run('prufer', {n, edges}), code = trace.result, left = new Set(array(n, i => i)), decoded = [];
    assert.equal(code.length, n - 2);
    code.forEach((v, i) => {
      const leaf = Math.min(...[...left].filter(x => !code.slice(i).includes(x)));
      decoded.push([leaf, v]); left.delete(leaf);
    });
    decoded.push([...left]);
    const key = list => list.map(e => e.slice().sort((a,b) => a-b).join()).sort();
    assert.deepEqual(key(decoded), key(edges));
    showsRow(trace, code, 'prufer');
  }
  assert.deepEqual(result('prufer', {n:2, edges:[[1,0]]}), []);
  bad('prufer', {n:3, edges:[[0,1]]});
  bad('prufer', {n:4, edges:[[0,1],[1,2],[2,0]]});
  bad('prufer', {n:1, edges:[]});
});

test('Euler trails use every edge once and exist exactly when a search finds one', () => {
  let found = 0;
  for (let trial = 0; trial < 120; trial++) {
    const n = 1 + random(5), edges = graph(n, random(8));
    const search = (u, used) => used.length === edges.length || edges.some(([a,b], i) => !used.includes(i) && (a === u && search(b, [...used, i]) || b === u && search(a, [...used, i])));
    const exists = array(n, i => i).some(i => search(i, [])), trace = run('euler-path', {n, edges}), trail = trace.result;
    assert.equal(trail.length > 0, exists, encode({n, edges}));
    if (!exists) continue;
    found++;
    const key = list => list.map(e => e.slice().sort().join()).sort();
    assert.deepEqual(key(trail.slice(1).map((v, i) => [trail[i], v])), key(edges));
    showsRow(trace, trail, 'euler-path');
  }
  assert.ok(found > 10);
  const steps = run('euler-path').steps, tags = steps.map(s => lineTag('euler-path', s)[0]);
  for (const tag of ['degree', 'edge', 'skip', 'pop', 'done']) assert.ok(tags.includes(tag), tag);
  assert.ok(tags.indexOf('pop') < tags.lastIndexOf('edge'), 'the default example backtracks before finishing');
});

test('default traces reach every important line and their notes fit the highlighted code', () => {
  const fits = {
    'sparse-dijkstra': {pop:/^Extract/, skip:/cheaper route/, test:/^Compare/, relax:/^Queue/},
    'negative-cycle': {pass:/relaxation pass/, relax:/predecessor/, walk:/^Step back/, take:/predecessor/, done:/^Reverse/},
    'fixed-walk-cost': {edge:/walk/, layer:/^Finish layer/},
    dinic: {phase:/level graph/, level:/^Assign level/, try:/^Follow/, send:/^Return/, increase:/^Augment/, stop:/No residual path/},
    'flow-demands': {reserve:/^Reserve/, balance:/imbalance/, send:/^Return/, done:/can be routed/},
    'min-cost-flow': {relax:/^Use the/, limit:/^Bound/, push:/^Adjust/, total:/^Add/},
    'push-relabel': {push:/^Move/, lift:/^Raise vertex/}, preflow: {push:/^Move/, lift:/^Raise vertex/},
    'ford-fulkerson': {enter:/^Visit/, try:/^Try/, push:/^Augment/, back:/Backtrack/},
    mpm: {potential:/potential/, route:/^Pu(ll|sh)/, remove:/^Remove/},
    hungarian: {visit:/^Explore/, slack:/^Improve/, shift:/^Adjust/, match:/^Assign/},
    'online-bridges': {test:/^Insert/, add:/joins two components/, cover:/cycle/, record:/^Record/},
    'strong-orientation': {enter:/^Discover/, orient:/^Orient/, back:/back edge/},
    pape: {pop:/^Relax/, back:/^Append/, front:/Revisit/},
    'graph-bfs': {visit:/^Visit/, append:/queue/}, 'graph-dfs': {visit:/^Visit/, append:/^Descend/, back:/^Return/},
    'euler-path': {degree:/degree/, edge:/^Traverse/, skip:/already used/, pop:/^Append/, done:/trail/},
  };
  for (const [id, notes] of Object.entries(fits)) {
    const {steps} = run(id);
    for (const [tag, pattern] of Object.entries(notes)) {
      const mine = steps.filter(s => lineTag(id, s).includes(tag));
      assert.ok(mine.length, id + ' never reaches ' + tag);
      mine.forEach(s => assert.match(s.note, pattern, id + ' ' + tag));
    }
  }
  assert.equal(result('flow-demands'), true);
});
