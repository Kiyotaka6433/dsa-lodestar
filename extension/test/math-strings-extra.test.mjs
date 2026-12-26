import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../media/visualizer.js';

const run = (id, input) => core.runAlgorithm(id, input);
const result = (id, input) => run(id, input).result;
const J = JSON.stringify;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const sum = a => a.reduce((s, x) => s + x, 0);
const mod = (x, m) => ((x % m) + m) % m;
const bad = (id, input) => assert.throws(() => run(id, input), core.InputError, id + ' ' + J(input));
const near = (a, b, where) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), where + ': ' + a + ' differs from ' + b);
let seed = 71993;
const random = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const randomText = (n, k) => many(n, () => 'abc'[random(k)]).join('');
const texts = ['a', 'aa', 'aaaaaaa', 'abc', 'cba', 'abababab', ...many(40, () => randomText(1 + random(10), 2 + random(2)))];
const tag = (id, name) => core.byId.get(id).code.tags.get(name);
const vars = s => Object.fromEntries(s.vars);
const last = trace => trace.steps[trace.steps.length - 1];

const IDS = ['suffix-automaton', 'suffix-tree', 'lyndon', 'repetitions', 'even-manacher', 'expression', 'aho-corasick', 'inverse', 'congruence', 'diophantine', 'crt',
  'factorial-mod', 'big-add', 'fft', 'polynomial', 'game-graph', 'grundy', 'puzzle-parity', 'stars-bars', 'burnside', 'labeled-graphs', 'bishops', 'bracket-generation',
  'stern-brocot', 'farey', 'annealing', 'gaussian', 'crout', 'segment-tree', 'sparse-table', ...core.algorithms.filter(a => a.group === 'Geometry').map(a => a.id)];

test('string indexes agree with every substring, factorization and palindrome found by hand', () => {
  for (const s of texts) {
    const n = s.length, subs = new Set();
    for (let i = 0; i < n; i++) for (let j = i + 1; j <= n; j++) subs.add(s.slice(i, j));
    assert.equal(result('suffix-automaton', { s }), subs.size, s);

    const edges = result('suffix-tree', { s }), leaves = [];
    (function walk(u, label) {
      const out = edges.filter(e => e[0] === u);
      if (!out.length) { leaves.push(label); return; }
      assert.ok(out.length > 1 || u === 0);
      assert.equal(new Set(out.map(e => e[1][0])).size, out.length);
      out.forEach(e => walk(e[2], label + e[1]));
    })(0, '');
    assert.deepEqual(leaves.sort(), many(n + 1, i => s.slice(i) + '$').sort());

    const words = result('lyndon', { s });
    assert.equal(words.join(''), s);
    words.forEach((w, i) => {
      for (let j = 1; j < w.length; j++) assert.ok(w < w.slice(j), w);
      if (i) assert.ok(words[i-1] >= w);
    });

    const squares = [];
    for (let w = 1; 2*w <= n; w++) for (let i = 0; i + 2*w <= n; i++) if (s.slice(i, i+w) === s.slice(i+w, i+2*w)) squares.push([i, w]);
    assert.deepEqual(result('repetitions', { s }), squares, s);

    assert.deepEqual(result('even-manacher', { s }), many(n, i => {
      let k = 0;
      while (i-k-1 >= 0 && i+k < n && s[i-k-1] === s[i+k]) k++;
      return k;
    }), s);

    const list = many(1 + random(5), () => randomText(1 + random(4), 2)), hits = [];
    list.forEach((w, id) => { for (let i = 0; i + w.length <= n; i++) if (s.startsWith(w, i)) hits.push(J([id, i])); });
    const trace = run('aho-corasick', { words: list.join(' '), s });
    assert.equal(trace.result, hits.length);
    const found = [];
    for (const step of trace.steps) if (step.line === tag('aho-corasick', 'hit')) {
      const [, id, start] = /^Pattern (\d+) starts at (\d+)\.$/.exec(step.note);
      found.push(J([+id, +start]));
    }
    assert.deepEqual(found.sort(), hits.sort());
    assert.equal(last(trace).view[3].a.length, hits.length);
  }
  for (const id of ['suffix-automaton', 'suffix-tree', 'lyndon', 'aho-corasick']) for (const s of ['', 'A', 'a b']) bad(id, { s });
  assert.deepEqual(result('repetitions', { s: '😀😀' }), [[0, 1]]);
});

test('expressions follow precedence, truncating division and syntax rules', () => {
  function build(depth) {
    if (!depth || !random(4)) { const v = random(20); return { t: String(v), v, p: 3 }; }
    const a = build(depth-1), b = build(depth-1), op = '+-*/'[random(4)], p = '*/'.includes(op) ? 2 : 1;
    if (op === '/' && !b.v) return a;
    return { t: (a.p < p ? '(' + a.t + ')' : a.t) + op + (b.p <= p ? '(' + b.t + ')' : b.t), v: op === '+' ? a.v+b.v : op === '-' ? a.v-b.v : op === '*' ? a.v*b.v : Math.trunc(a.v/b.v), p };
  }
  for (let i = 0; i < 150; i++) {
    const e = build(4);
    if (e.t.length <= 64 && Math.abs(e.v) < 1e6) assert.equal(result('expression', { s: e.t }), e.v || 0, e.t);
  }
  assert.equal(result('expression', { s: ' (3 - 10) / 2 ' }), -3);
  for (const s of ['', ' ', '1+', '*2', '-1', '()', '(1', '1)', '1 2', '2(3)', '1/0', '1/(2-2)', '100000*100000', '1.5']) bad('expression', { s });
});

test('modular equations match a scan of all residues, including noncoprime moduli', () => {
  for (let i = 0; i < 150; i++) {
    const a = 1 + random(24), m = 2 + random(24), b = random(61) - 30, u = random(61) - 30, all = many(m, x => x);
    assert.deepEqual(result('inverse', { a, m }), all.filter(x => a*x % m === 1).slice(0, 1));
    const x = all.filter(x => mod(a*x - b, m) === 0), c = result('congruence', { a, m, b });
    assert.deepEqual(c, x.length ? [x[0], m / x.length] : []);
    const d = result('diophantine', { a, m, b });
    if (x.length) { assert.equal(a*d[0] + m*d[1], b); assert.ok(d.every(Number.isInteger)); } else assert.deepEqual(d, []);
    const fits = many(a*m, x => x).filter(x => mod(x - u, a) === 0 && mod(x - b, m) === 0);
    assert.deepEqual(result('crt', { a, m, u, v: b }), fits.length ? [fits[0], a*m / fits.length] : []);
  }
  assert.deepEqual(result('inverse', { a: 6, m: 9 }), []);
  assert.deepEqual(result('crt', { a: 4, m: 6, u: 1, v: 2 }), []);
  assert.equal(last(run('crt', { a: 4, m: 6, u: 1, v: 2 })).line, tag('crt', 'fail'));
  for (const id of ['inverse', 'congruence', 'diophantine', 'crt']) { bad(id, { m: 1 }); bad(id, { a: 0 }); }
});

test('stripped factorials, long addition, transforms and products match direct arithmetic', () => {
  for (const p of [2, 3, 5, 7, 11]) for (const n of [0, 1, 2, 5, 10, 24, 25, 26, 60]) {
    let f = 1;
    for (let i = 1; i <= n; i++) { let x = i; while (x % p === 0) x /= p; f = f * x % p; }
    assert.equal(result('factorial-mod', { n, p }), f, J({ n, p }));
  }
  for (const p of [1, 4, 91]) bad('factorial-mod', { p });
  for (let i = 0; i < 40; i++) {
    const [s, p] = many(2, () => many(1 + random(30), () => random(3) ? random(10) : 9 * random(2)).join(''));
    assert.equal(result('big-add', { s, p }), String(BigInt(s) + BigInt(p)));
  }
  assert.equal(result('big-add', { s: '000', p: '0' }), '0');
  for (const s of ['-1', '1.5', 'x', '']) bad('big-add', { s });
  for (const n of [1, 2, 4, 8, 16, 32]) {
    const a = many(n, () => random(19) - 9), out = result('fft', { nums: J(a) });
    out.forEach(([re, im], k) => {
      near(re, sum(a.map((x, t) => x * Math.cos(2*Math.PI*k*t/n))), 'real');
      near(im, sum(a.map((x, t) => -x * Math.sin(2*Math.PI*k*t/n))), 'imaginary');
    });
  }
  bad('fft', { nums: '1 2 3' });
  for (let i = 0; i < 20; i++) {
    const a = many(1 + random(6), () => random(13) - 6), b = many(1 + random(6), () => random(13) - 6), c = result('polynomial', { nums: J(a), b: J(b) });
    assert.equal(c.length, a.length + b.length - 1);
    for (const x of [-2, 0, 1, 3]) { const at = q => q.reduceRight((s, v) => s*x + v, 0); assert.equal(at(c) + 0, at(a) * at(b) + 0); }
  }
  bad('polynomial', { nums: '1000001' });
});

test('games match bounded search, subtraction play and puzzle moves', () => {
  for (let i = 0; i < 40; i++) {
    const n = 1 + random(6), edges = many(random(12), () => [random(n), random(n)]);
    // After k rounds: outcome that can be forced within k moves.
    let state = Array(n).fill(0);
    for (let k = 0; k <= 2*n; k++) state = state.map((_, u) => {
      const next = edges.filter(e => e[0] === u).map(e => state[e[1]]);
      return next.some(x => x < 0) ? 1 : next.every(x => x > 0) ? -1 : 0;
    });
    const trace = run('game-graph', { n, edges: J(edges) });
    assert.deepEqual(trace.result, state);
    assert.deepEqual(last(trace).view[1].a, state.map(x => x > 0 ? 'Win' : x < 0 ? 'Loss' : 'Draw'));
    const moves = many(1 + random(4), () => 1 + random(5)), g = [];
    for (let x = 0; x <= 15; x++) { const seen = moves.filter(m => m <= x).map(m => g[x-m]); let v = 0; while (seen.includes(v)) v++; g.push(v); }
    assert.deepEqual(result('grundy', { n: 15, nums: J(moves) }), g);
  }
  assert.deepEqual(result('grundy', { n: 0 }), [0]);
  bad('grundy', { nums: '0' });
  for (let i = 0; i < 12; i++) {
    const a = [...many(15, i => i+1), 0];
    for (let k = 0; k < 60; k++) {
      const z = a.indexOf(0), near4 = [z-4, z+4, ...(z%4 ? [z-1] : []), ...(z%4 < 3 ? [z+1] : [])].filter(j => j >= 0 && j < 16), j = near4[random(near4.length)];
      [a[z], a[j]] = [a[j], a[z]];
    }
    assert.equal(result('puzzle-parity', { nums: J(a) }), true);
    const [x, y] = [a.indexOf(1), a.indexOf(2)];
    [a[x], a[y]] = [a[y], a[x]];
    assert.equal(result('puzzle-parity', { nums: J(a) }), false);
  }
  bad('puzzle-parity', { nums: '1 2 3' });
  bad('puzzle-parity', { nums: J(Array(16).fill(1)) });
});

test('counting lessons match enumeration', () => {
  const split = (n, k) => k === 1 ? 1 : sum(many(n+1, i => split(n-i, k-1)));
  for (let n = 0; n <= 6; n++) for (let k = 1; k <= 5; k++) assert.equal(result('stars-bars', { n, k }), split(n, k));
  for (let n = 1; n <= 6; n++) for (let k = 1; k <= 3; k++) {
    const rings = new Set();
    for (let c = 0; c < k**n; c++) { const s = c.toString(k === 1 ? 2 : k).padStart(n, '0'); rings.add(many(n, r => s.slice(r) + s.slice(0, r)).sort()[0]); }
    assert.equal(result('burnside', { n, k }), rings.size);
  }
  for (let n = 1; n <= 5; n++) {
    const e = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) e.push([i, j]);
    let count = 0;
    for (let mask = 0; mask < 2**e.length; mask++) {
      const seen = new Set([0]);
      for (const u of seen) e.forEach(([a, b], i) => { if (mask >> i & 1) { if (a === u) seen.add(b); if (b === u) seen.add(a); } });
      if (seen.size === n) count++;
    }
    assert.equal(result('labeled-graphs', { n }), count);
  }
  for (let n = 1; n <= 4; n++) {
    const counts = Array(15).fill(0);
    (function place(cell, on) {
      if (cell === n*n) { counts[on.length]++; return; }
      place(cell+1, on);
      const r = Math.floor(cell/n), c = cell % n;
      if (on.every(([x, y]) => Math.abs(x-r) !== Math.abs(y-c))) place(cell+1, [...on, [r, c]]);
    })(0, []);
    for (let k = 0; k <= 14; k++) assert.equal(result('bishops', { n, k }), counts[k], J({ n, k }));
  }
  for (let n = 0; n <= 6; n++) {
    const all = [];
    for (let mask = 0; mask < 4**n; mask++) {
      const s = n ? mask.toString(2).padStart(2*n, '0').replace(/0/g, '(').replace(/1/g, ')') : '';
      let h = 0;
      if ([...s].every(c => (h += c === '(' ? 1 : -1) >= 0) && !h) all.push(s);
    }
    assert.deepEqual(result('bracket-generation', { n }), all);
  }
});

test('fractions and annealing', () => {
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) assert.deepEqual(result('stern-brocot', { a, b }), [a / gcd(a, b), b / gcd(a, b)]);
  for (const n of [1, 2, 5, 12, 25]) {
    const all = [];
    for (let b = 1; b <= n; b++) for (let a = 0; a <= b; a++) if (gcd(a, b) === 1) all.push([a, b]);
    assert.deepEqual(result('farey', { n }), all.sort((x, y) => x[0]*y[1] - y[0]*x[1]));
  }
  for (let i = 0; i < 20; i++) {
    const nums = many(2 + random(8), () => random(30) - 15), input = { nums: J(nums), seed: 1 + random(65535), rounds: 30 }, trace = run('annealing', input);
    const visited = [0];
    for (const s of trace.steps) if (s.line === tag('annealing', 'cool')) visited.push(+vars(s).i);
    for (let k = 1; k < visited.length; k++) assert.ok(Math.abs(visited[k] - visited[k-1]) <= 1);
    assert.equal(nums[trace.result], Math.min(...visited.map(j => nums[j])));
    assert.equal(result('annealing', input), trace.result);
  }
  bad('annealing', { nums: '1' });
});

test('linear systems and determinants, including singular ones', () => {
  const det = m => m.length ? sum(m[0].map((x, j) => (j % 2 ? -x : x) * det(m.slice(1).map(r => r.filter((_, k) => k !== j))))) : 1;
  const rank = m => { // largest nonzero minor
    const pick = (n, k) => k ? many(n, i => i).flatMap(i => pick(i, k-1).map(a => [...a, i])) : [[]];
    for (let k = Math.min(m.length, m[0].length); k; k--) for (const r of pick(m.length, k)) for (const c of pick(m[0].length, k)) if (det(r.map(i => c.map(j => m[i][j])))) return k;
    return 0;
  };
  const kinds = new Set();
  for (let i = 0; i < 120; i++) {
    const n = 1 + random(3), a = many(n, () => many(n+1, () => random(5) - 2)), left = a.map(r => r.slice(0, n));
    const [kind, x] = result('gaussian', { nums: J(a.flat()) }), r = rank(left), expected = r < rank(a) ? 0 : r === n ? 1 : 2;
    assert.equal(kind, expected, J(a)); kinds.add(kind);
    if (kind) a.forEach(row => near(sum(x.map((v, j) => v * row[j])), row[n], J(a)));
    else assert.deepEqual(x, []);
    near(result('crout', { nums: J(left.flat()) }), det(left), J(left));
  }
  assert.equal(kinds.size, 3);
  for (const nums of ['1 2 3', '1 101']) bad('gaussian', { nums });
  for (const nums of ['1 2 3', '101']) bad('crout', { nums });
  // Each finished factorization reproduces the permuted input. The tables show · for 0 and four digits.
  const { view } = last(run('crout')), [a, l, u] = view.map(v => v.rows.map(r => r.map(x => (x === '·' ? 0 : Number(x)))));
  a.forEach((row, i) => row.forEach((x, j) => assert.ok(Math.abs(sum(row.map((_, k) => l[i][k] * u[k][j])) - x) < 0.005, 'LU')));
});

test('range queries match slices', () => {
  for (let i = 0; i < 60; i++) {
    const a = many(1 + random(16), () => i % 4 ? random(41) - 20 : 3), l = random(a.length), r = l + random(a.length - l), input = { nums: J(a), l, r };
    assert.equal(result('segment-tree', input), sum(a.slice(l, r+1)));
    assert.equal(result('sparse-table', input), Math.min(...a.slice(l, r+1)));
  }
  for (const id of ['segment-tree', 'sparse-table']) { bad(id, { nums: '1 2', l: 1, r: 0 }); bad(id, { nums: '1 2', l: 0, r: 2 }); bad(id, { nums: '' }); }
});

test('polygons agree across independent lessons and reject impossible outlines', () => {
  for (let i = 0; i < 60; i++) {
    const p = [...new Set(many(7, () => J([random(13) - 6, random(13) - 6])))].map(JSON.parse), xy = J(p);
    const cross = (a, b, c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
    const corners = p.filter((a, k) => !p.some((b, x) => p.some((c, y) => x !== y && x !== k && y !== k &&
      ((cross(b, c, a) === 0 && (b[0]-a[0])*(c[0]-a[0]) + (b[1]-a[1])*(c[1]-a[1]) <= 0) || p.some((d, z) => z !== k && z !== x && z !== y &&
        cross(b, c, d) !== 0 && [cross(b, c, a), cross(c, d, a), cross(d, b, a)].every((v, _, all) => v * all[0] > 0))))));
    const hull = result('convex-hull', { edges: xy });
    assert.deepEqual(hull.map(String).sort(), corners.map(String).sort(), xy);
    if (hull.length < 3) continue;
    const area = result('polygon-area', { edges: J(hull) }), h = J(hull);
    near(result('vertical-decomposition', { xy: h }), area, h);
    let on = 0, inside = 0;
    for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) {
      const t = hull.map((a, k) => cross(a, hull[(k+1) % hull.length], [x, y])), ok = t.every(v => v >= 0);
      if (ok) { if (t.includes(0)) on++; else inside++; }
      assert.equal(result('convex-location', { xy: h, x, y }), ok, h);
    }
    assert.equal(result('pick', { xy: h }), inside);
    assert.equal(result('lattice-scan', { xy: h, den: 1 }), on + inside);
  }
  const bow = [[0, 0], [2, 2], [2, 0], [0, 2]], flat = [[0, 0], [1, 0], [2, 0]];
  bad('polygon-area', { edges: J(bow) });
  for (const id of ['pick', 'lattice-scan', 'vertical-decomposition']) { bad(id, { xy: J(bow) }); bad(id, { xy: J(flat) }); }
  assert.equal(result('segment-union', { edges: '[[1,10],[2,3],[2,3],[10,12]]' }), 11);
  bad('segment-union', { edges: '[[2,2]]' });
});

test('Delaunay edges and Voronoi cells satisfy their definitions', () => {
  let checked = 0;
  for (let i = 0; i < 40; i++) {
    const p = many(5, () => [random(17) - 8, random(17) - 8]);
    let faces;
    try { faces = result('delaunay', { xy: J(p) }); } catch (e) { assert.ok(e instanceof core.InputError); continue; }
    checked++;
    assert.equal(faces.length, 2*p.length - 2 - result('convex-hull', { edges: J(p) }).length);
    result('voronoi', { xy: J(p) }).forEach((cell, a) => cell.forEach(q => {
      const d = p.map(s => Math.hypot(s[0]-q[0], s[1]-q[1]));
      assert.ok(d[a] <= Math.min(...d) + 1e-6);
    }));
  }
  assert.ok(checked > 5);
});

test('every frame is an independent snapshot with a valid line, note and highlight', () => {
  for (const id of IDS) {
    const a = core.byId.get(id), trace = run(id);
    assert.ok(a.about && a.tip && a.time && a.space, id);
    // A trace ends where the function returns (the transform works in place, so it ends at the closing brace).
    assert.match(a.code.lines[last(trace).line - 1], /\breturn\b|^}/, id);
    const before = trace.steps.map(s => J(s));
    trace.steps.forEach((s, i) => {
      assert.ok(s.note && s.view.length && s.line >= 1 && s.line <= a.code.lines.length, id);
      assert.ok(!/undefined|NaN|\[object/.test(before[i]), id + ' ' + before[i].slice(0, 200));
      // Damaging one frame must not alter another.
      for (const v of s.view) for (const key of ['a', 'c', 'rows', 'nodes', 'edges', 'segments', 'points', 'marks', 'circles', 'focus']) if (Array.isArray(v[key])) v[key].length = 0;
      if (trace.steps[i+1]) assert.equal(J(trace.steps[i+1]), before[i+1], id + ' shares data between steps ' + i + ' and ' + (i+1));
    });
  }
});

test('final pictures show the returned answer', () => {
  const cellsOf = (id, input, i = 0) => { const t = run(id, input); return [last(t).view[i].a, t.result]; };
  for (const [id, i] of [['lyndon', 0], ['even-manacher', 0], ['polynomial', 0], ['congruence', 0], ['crt', 0], ['diophantine', 0], ['inverse', 0], ['grundy', 0]]) {
    const [shown, out] = cellsOf(id, {}, i);
    assert.deepEqual(shown, out.map(String), id);
  }
  assert.equal(cellsOf('big-add')[0].join(''), result('big-add'));
  const tree = run('suffix-tree');
  assert.deepEqual(last(tree).view[0].rows, tree.result.map(r => r.map(String)));
  for (const id of ['suffix-automaton', 'aho-corasick', 'expression', 'factorial-mod', 'stars-bars', 'burnside', 'labeled-graphs', 'bishops', 'segment-tree', 'sparse-table'])
    assert.ok(last(run(id)).note.match(/-?\d+/g).includes(String(result(id))), id + ': ' + last(run(id)).note);
  for (const s of texts) {
    let r = -1;
    for (const step of run('even-manacher', { s }).steps) if (step.line === tag('even-manacher', 'box')) {
      assert.equal(/update/.test(step.note), +vars(step).r > r, s);
      r = +vars(step).r;
    }
  }
});
