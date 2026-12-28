import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const guide = require('../media/visualizer-guide.js'), links = require('../media/visualizer-links.js');
const { algorithms, byId } = require('../media/visualizer.js');
const read = (name) => readFileSync(new URL('../media/' + name, import.meta.url), 'utf8');
const ids = algorithms.map((a) => a.id);
const inStages = (stages) => stages.flatMap((s) => guide.lessonsOf(s).map((l) => l.id));

test('the roadmap holds every lesson exactly once, and needs only earlier stages', () => {
  const stages = guide.roadmap(ids);
  assert.deepEqual(inStages(stages).sort(), [...ids].sort());
  assert.deepEqual(stages.filter((s) => s.id === 'more').flatMap((s) => guide.lessonsOf(s)), [], 'lessons without a stage');
  stages.forEach((s, i) => {
    assert.ok(s.what && s.why && s.gate && guide.lessonsOf(s, true).length, s.id);
    for (const n of s.needs) assert.ok(stages.findIndex((x) => x.id === n) < i && stages.some((x) => x.id === n), s.id + ' needs ' + n);
  });
  const named = guide.STAGES.flatMap((s) => s.parts.flatMap(([, t]) => t.split(' ').map((x) => x.replace('*', ''))));
  assert.equal(new Set(named).size, named.length);
  assert.deepEqual(named.filter((id) => !byId.has(id)), []);
});

test('unknown lessons go to "More", missing ones disappear', () => {
  const stages = guide.roadmap(['merge', 'brand-new']);
  assert.deepEqual(inStages(stages), ['merge', 'brand-new']);
  assert.equal(stages.at(-1).id, 'more');
});

test('progress counts ticks, and "Continue" is the first lesson without one', () => {
  const stages = guide.roadmap(ids);
  assert.deepEqual(guide.next(stages, new Set(), true), { stage: 'arrays', id: 'linear-search' });
  const known = new Set(['linear-search', 'insertion', 'not-a-lesson']);
  assert.equal(guide.progress(stages, known, true).done, 2);
  assert.equal(guide.progress(stages, known, false).total, ids.length);
  assert.equal(guide.next(stages, known, true).id, 'merge');
  assert.equal(guide.next(stages, known, false).id, 'bubble');
  assert.equal(guide.next(stages, new Set(ids), false), null);
});

test('every path of the pattern tree ends in real lessons with a reason and a warning', () => {
  const met = new Set();
  const walk = (id, depth) => {
    const n = guide.FINDER[id];
    assert.ok(n, id);
    assert.ok(depth < 6, id + ' is too deep, or a loop');
    met.add(id);
    if (n.options) { assert.ok(n.ask); for (const [text, to] of n.options) { assert.ok(text); walk(to, depth + 1); } return; }
    assert.ok(n.check && n.lessons.length, id);
    for (const [lesson, why] of n.lessons) assert.ok(byId.has(lesson) && why, id + ': ' + lesson);
  };
  walk('start', 0);
  assert.deepEqual(Object.keys(guide.FINDER).filter((k) => !met.has(k)), []);
});

test('limits: the arithmetic of the bounds', () => {
  const big = Object.fromEntries(guide.GROWTH.map((g) => [g.id, guide.largest(g)]));
  assert.deepEqual([big.fact, big.nexp, big.exp, big.half, big.cube, big.sq, big.nroot, big.lin], [11, 22, 26, 42, 464, 1e4, 215443, 1e8]);
  assert.ok(big.nlog > 4.5e6 && big.nlog < 4.6e6);
  assert.equal(big.log, Infinity);
  assert.deepEqual([8, 8.5, 9.1].map(guide.verdict), ['fits', 'tight', 'slow']);
  assert.deepEqual([18, 2e5, 1e8, 9.99e6].map((x) => guide.count(Math.log10(x))), ['18', '2·10⁵', '10⁸', '10⁷']);
  assert.deepEqual([4, 7, 8, 10, 16].map(guide.time), ['under 1 ms', '100 ms', '1 second', '1.7 minutes', '3.2 years']);
  const n = { '2e5': 2e5, '10^5': 1e5, '200 000': 2e5, '2*10^5': 2e5, '2·10^5': 2e5, 20: 20, '10^18': 1e18 };
  for (const [text, want] of Object.entries(n)) assert.equal(guide.readN(text), want, text);
  for (const text of ['', 'x', '0', '-3', '1e19', '210^5', 'e5']) assert.equal(guide.readN(text), null, text);
  for (const l of guide.LIMITS) for (const id of l.lessons) assert.ok(byId.has(id), id);
});

test('master theorem: three cases, the log cases, and the inputs it refuses', () => {
  const bound = (...x) => guide.master(...x).bound;
  assert.equal(bound(2, 2, 1), 'n log n');
  assert.equal(bound(1, 2, 0), 'log n');
  assert.equal(bound(3, 2, 1), 'n^{1.585}');
  assert.equal(bound(7, 2, 2), 'n^{2.807}');
  assert.equal(bound(2, 2, 2), 'n^{2}');
  assert.equal(bound(2, 2, 1, 1), 'n log^{2} n');
  assert.equal(bound(2, 2, 1, -1), 'n log log n');
  assert.equal(bound(2, 2, 1, -2), 'n');
  assert.equal(bound(1, 2, 1, 1), 'n log n');
  for (const x of [[0.5, 2, 1], [2, 1, 1], [2, 2, -1], [NaN, 2, 1]]) assert.ok(guide.master(...x).error);
  const pushes = guide.pushes(9);
  assert.deepEqual([pushes, pushes.reduce((a, b) => a + b)], [[1, 2, 3, 1, 5, 1, 1, 1, 9], 24]);
});

test('every lesson name is known to the extension', () => { for (const a of algorithms) assert.equal(links.names[a.id], a.name); });

test('no markup from text, no network, palette colours only, no filler words', () => {
  const js = read('visualizer-guide.js');
  assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|setAttribute\('style'|fetch\(|\beval\b/);
  assert.doesNotMatch(js + read('visualizer-tree.js') + read('visualizer-pages.js'), /\b(clearly|obviously|it can be shown)\b|\u2014/i);
  assert.doesNotMatch(read('visualizer-guide.css'), /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|url\(/i);
});

test('every C++ fragment compiles, and the corrected ones do what they say', (t) => {
  if (spawnSync('g++', ['--version']).status !== 0) { t.skip('g++ was not found'); return; }
  const wrap = (name, code) => `namespace ${name} {\n${code}\n}\n`;
  const src = '#include <bits/stdc++.h>\nusing namespace std;\n' + guide.COST.filter((c) => c.code).map((c) => wrap('cost_' + c.id, c.code)).join('') +
    guide.TRAPS.map((x) => wrap('bad_' + x.id, x.bad) + wrap('good_' + x.id, x.good)).join('') + guide.IDIOMS.map((x, i) => wrap('idiom' + i, x.code)).join('') + `
#define CHECK(x) if (!(x)) { cout << #x << endl; return 1; }
int main() {
  CHECK(cost_loops::pairs(16) == 50);
  CHECK(good_overflow::area(50000, 50000) == 2500000000LL && good_overflow::middle(INT_MAX - 1, INT_MAX) == INT_MAX - 1);
  vector<int> a(40, 3); a[7] = 9; good_order::sortDown(a); CHECK(a[0] == 9 && a[39] == 3);
  CHECK(good_unsigned::lastPair({}) == 0 && good_unsigned::lastPair({1, 5, 4}) == 9);
  map<int, int> m{{1, 0}, {2, 0}, {3, 4}}; good_erase::dropZeros(m); CHECK(m.size() == 1);
  vector<int> b{5}; b.shrink_to_fit(); CHECK(good_reference::addTwice(b) == 7 && b[1] == 5);
  unordered_map<int, int> s{{1, 1}}; CHECK(good_lookup::known(s, 1) && !good_lookup::known(s, 2) && s.size() == 1);
  CHECK(good_shift::bit(40) == 1099511627776LL && good_shift::slot(-7, 5) == 3);
  CHECK(good_empty::closeAll(")(()") == 1);
  CHECK((idiom0::cheapestFirst({{5, 1}, {2, 2}}) == vector<int>{2, 1}));
  vector<pair<string, int>> w{{"b", 1}, {"a", 1}, {"c", 2}}; idiom1::rankWords(w); CHECK(w[0].first == "c" && w[1].first == "a");
  int out = 0; CHECK(idiom2::countEqual({1, 2, 2, 3}, 2) == 2 && idiom2::closestBelow({1, 4}, 4, out) && out == 1 && !idiom2::closestBelow({4}, 4, out));
  CHECK(idiom3::distinctCells({{1, -2}, {1, -2}, {-2, 1}}) == 2);
  CHECK(idiom4::sumAll() == 6);
}
`;
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-guide-'));
  try {
    const cpp = path.join(dir, 'guide.cpp'), exe = path.join(dir, 'guide.exe');
    writeFileSync(cpp, src);
    const built = spawnSync('g++', ['-std=c++14', cpp, '-o', exe], { encoding: 'utf8', timeout: 120000 });
    assert.equal(built.status, 0, built.stderr);
    const ran = spawnSync(exe, [], { input: '3 1 2 3\n', encoding: 'utf8', timeout: 20000 });
    assert.equal(ran.status, 0, ran.stdout + ran.stderr);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
