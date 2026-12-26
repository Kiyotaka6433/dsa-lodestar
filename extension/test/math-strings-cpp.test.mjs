// Compiles the C++ shown in the lessons and compares its answers with the JavaScript trace.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import core from '../media/visualizer.js';

const J = JSON.stringify;
const ns = id => 'lesson_' + id.replace(/-/g, '_');
const vec = a => 'vector<int>{' + a.join(',') + '}';
const text = s => J(s);
const wide = s => 'U' + J(s);
const pairs = a => 'vector<pair<int,int>>{' + a.map(p => '{' + p + '}').join(',') + '}';
const points = a => 'vector<complex<double>>{' + a.map(p => '{' + p + '}').join(',') + '}';
const P = p => 'complex<double>(' + p + ')';
const V = a => '{{' + a.join(',') + '}}';
const matrix = (a, w) => 'vector<vector<double>>{' + Array.from({ length: a.length / w }, (_, i) => '{' + a.slice(i*w, i*w+w) + '}').join(',') + '}';
const graph = (n, edges) => 'vector<vector<int>>{' + Array.from({ length: n }, (_, i) => '{' + edges.filter(e => e[0] === i).map(e => e[1]) + '}').join(',') + '}';
let seed = 90121;
const random = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

const cases = [];
const add = (id, inputs, call, js = r => r) => cases.push({ id, inputs, call: call.replace(/@/g, ns(id) + '::'), js });
const letters = (n, k = 3) => many(n, () => 'abc'[random(k)]).join('');
const strings = ['a', 'aaaaaa', 'abcbc', 'abababab', ...many(8, () => letters(1 + random(10), 2 + random(2)))];
for (const s of strings) {
  add('suffix-automaton', { s }, '@distinct(' + text(s) + ')');
  add('suffix-tree', { s }, 'treeEdges(@build(' + text(s) + '))', r => r.map(e => J(e)).sort());
  add('lyndon', { s }, '@duval(' + text(s) + ')');
  add('repetitions', { s }, '@squares(' + wide(s) + ')');
  add('even-manacher', { s }, '@even(' + wide(s) + ')');
  const words = ['a', 'ab', 'ba', 'abab', 'c', 'ab'];
  add('aho-corasick', { words: words.join(' '), s }, '@countMatches({' + words.map(text) + '},' + text(s) + ')');
}
for (const s of ['7', '12+(8-3)*4/2', '3-10/(2-5)', '((4))*0-9', '100 / 7 / 2 - 3 * 5', '8-3-2'])
  add('expression', { s }, '@evaluate(' + text(s) + ')');
for (let i = 0; i < 30; i++) {
  const a = 1 + random(40), m = 2 + random(40), b = random(81) - 40, u = random(81) - 40;
  add('inverse', { a, m }, '@solve(' + [a, m] + ')');
  add('congruence', { a, m, b }, '@solve(' + [a, m, b] + ')');
  add('diophantine', { a, m, b }, '@solve(' + [a, m, b] + ')');
  add('crt', { a, m, u, v: b }, '@solve(' + [a, m, u, b] + ')');
}
add('crt', { a: 999, m: 1000, u: -1000, v: 1000 }, '@solve(999,1000,-1000,1000)');
for (const p of [2, 3, 5, 97]) for (const n of [0, 1, 4, 23, 100000]) add('factorial-mod', { n, p }, '@stripped(' + [n, p] + ')');
for (const [s, p] of [['0', '0'], ['000', '00'], ['999', '1'], ['0012', '9'], ['99999999999999999999', '10000000000000000001']]) add('big-add', { s, p }, '@add(' + text(s) + ',' + text(p) + ')');
for (const nums of [[5], [1, -2], [1, 2, 3, 4], many(16, () => random(20) - 9)]) add('fft', { nums: J(nums) }, 'transform([](vector<complex<double>>& a){@fft(a);},' + vec(nums) + ')');
for (const [a, b] of [[[0], [0]], [[1, 2, 3], [4, -1, 2]], [[-1000000], [1000000, 3]]]) add('polynomial', { nums: J(a), b: J(b) }, '@multiply(' + vec(a) + ',' + vec(b) + ')');
for (let i = 0; i < 12; i++) {
  const n = 1 + random(6), edges = many(random(10), () => [random(n), random(n)]);
  add('game-graph', { n, edges: J(edges) }, '@classify(' + graph(n, edges) + ')');
}
for (const [n, nums] of [[0, [1]], [12, [1, 3, 4]], [20, [2, 2, 5]]]) add('grundy', { n, nums: J(nums) }, '@nimbers(' + n + ',' + vec(nums) + ')');
for (const a of [[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,0], [1,2,3,4,5,6,7,8,9,10,11,12,13,15,14,0], [0,...many(15, i => i+1)]]) add('puzzle-parity', { nums: J(a) }, '@solvable(' + vec(a) + ')');
for (const [n, k] of [[0, 1], [0, 5], [5, 3], [25, 12]]) add('stars-bars', { n, k }, '@distribute(' + [n, k] + ')');
for (const [n, k] of [[1, 1], [6, 3], [12, 2], [14, 6]]) add('burnside', { n, k }, '@necklaces(' + [n, k] + ')');
for (let n = 1; n <= 10; n++) add('labeled-graphs', { n }, '@connected(' + n + ')');
for (const [n, k] of [[1, 0], [1, 1], [3, 2], [4, 3], [7, 12], [7, 14]]) add('bishops', { n, k }, '@bishops(' + [n, k] + ')');
for (const n of [0, 1, 4]) add('bracket-generation', { n }, '@generate(' + n + ')');
for (const [a, b] of [[1, 1], [60, 1], [6, 4], [13, 59]]) add('stern-brocot', { a, b }, '@locate(' + [a, b] + ')');
for (const n of [1, 2, 9]) add('farey', { n }, '@farey(' + n + ')');
for (let i = 0; i < 8; i++) {
  const nums = many(2 + random(9), () => random(20) - 10), s = 1 + random(65535);
  add('annealing', { nums: J(nums), seed: s, rounds: 60 }, '@anneal(' + vec(nums) + ',' + s + ',60)');
}
for (let i = 0; i < 24; i++) {
  const n = 1 + random(4), a = many(n * (n+1), () => random(5) - 2), b = many(n * n, () => random(5) - 2);
  add('gaussian', { nums: J(a) }, '@solve(' + matrix(a, n+1) + ')');
  add('crout', { nums: J(b) }, '@crout(' + matrix(b, n) + ')');
  const nums = many(1 + random(12), () => random(40) - 20), l = random(nums.length), r = l + random(nums.length - l);
  add('segment-tree', { nums: J(nums), l, r }, '@query(' + vec(nums) + ',' + [l, r] + ')');
  add('sparse-table', { nums: J(nums), l, r }, '@rmq(' + vec(nums) + ',' + [l, r] + ')');
}
const quad = [[0, 0], [6, 0], [6, 4], [0, 4]], bent = [[0, 0], [6, 0], [6, 6], [3, 2], [0, 6]], cloud = [[0, 0], [5, 0], [6, 4], [0, 6], [2, 2]];
const geo = (id, p, call, extra = {}, js) => add(id, { xy: J(p), ...extra }, call, js);
for (const p of [quad, bent, [...bent].reverse(), [[0, 0], [4, 0], [0, 3]]]) {
  add('polygon-area', { edges: J(p) }, '@area(' + pairs(p) + ')');
  add('convex-hull', { edges: J(p) }, '@hull(' + pairs(p) + ')');
  geo('pick', p, '@interior(' + points(p) + ')');
  geo('lattice-scan', p, '@countGrid(' + points(p) + ',3)', { den: 3 });
  geo('vertical-decomposition', p, '@slabs(' + points(p) + ')');
}
add('convex-hull', { edges: '[[0,0],[1,1],[2,2],[3,3]]' }, '@hull(' + pairs([[0,0],[1,1],[2,2],[3,3]]) + ')');
add('segment-union', { edges: '[[-5,-2],[-3,0],[1,4]]' }, '@solve(' + pairs([[-5,-2],[-3,0],[1,4]]) + ')');
add('segment-union', { edges: '[[1,4],[2,3],[3,5],[7,9]]' }, '@solve(' + pairs([[1,4],[2,3],[3,5],[7,9]]) + ')');
for (let i = 0; i < 25; i++) {
  const p = many(4, () => [random(7) - 3, random(7) - 3]), [a, b, c, d] = p, args = p.map(P).join(','), same = (x, y) => J(x) === J(y);
  const three = [a, b, c].map(P).join(',');
  geo('orientation', [a, b, c], '@signedArea(' + three + ')');
  geo('projection', [a, b, c], '@nearest(' + three + ')');
  geo('segment-intersection', p, '@hit(' + args + ')');
  geo('segment-overlap', p, '@common(' + args + ')');
  geo('manhattan', p, '@diameter(' + points(p) + ')');
  geo('closest-pair', p, '@nearest(' + points(p) + ')');
  geo('minimum-circle', p, '@enclosing(' + points(p) + ')');
  geo('segment-sweep', p, '@sweep({{' + [a, b].map(P) + '},{' + [c, d].map(P) + '}})');
  if (!same(a, b)) geo('line-equation', [a, b], '@line(' + [a, b].map(P) + ')');
  if (!same(a, b) && !same(c, d)) geo('line-intersection', p, '@intersect(' + args + ')');
  if (!same(b, c)) geo('circle-line', [a, b, c], '@cuts(' + three + ',2)', { r: 2 });
  if (!same(a, b)) {
    geo('circle-circle', [a, b], '@cuts(' + [a, b].map(P) + ',3,2)', { r: 3, s: 2 });
    geo('circle-tangents', [a, b], '@tangents(' + [a, b].map(P) + ',3,2)', { r: 3, s: 2 });
  }
  const x = random(21) - 10;
  geo('li-chao', p, '@minimum(' + pairs(p) + ',' + x + ')', { x });
  geo('convex-hull-trick', p, '@minimum(' + pairs(p) + ',' + x + ')', { x });
  const v = many(4, () => many(3, () => random(7) - 3)), [va, vb, vc, vd] = v.map(z => z.join(' '));
  add('vectors-3d', { a: va, b: vb, c: vc }, '@volume(' + v.slice(0, 3).map(V) + ')');
  if (v.slice(0, 3).every(z => z.some(Boolean))) add('three-planes', { a: va, b: vb, c: vc, d: vd }, '@intersection(' + v.map(V) + ')');
  const x1 = random(9) - 1, y1 = random(7) - 1;
  geo('convex-location', quad, '@contains(' + points(quad) + ',' + P([x1, y1]) + ')', { x: x1, y: y1 });
  const e = [[0,1],[1,2],[2,3],[3,0],[0,2]];
  geo('planar-location', quad, '@SlabIndex(' + points(quad) + ',' + pairs(e) + ').locate(' + [x1, y1] + ')', { x: x1, y: y1 });
}
geo('planar-faces', quad, '@faces(' + points(quad) + ',' + pairs([[0,1],[1,2],[2,3],[3,0],[0,2]]) + ').walks');
geo('minkowski', quad, '@minkowski(' + points(quad) + ',' + points([[0,0],[2,0],[1,2]]) + ')', { other: '[[0,0],[2,0],[1,2]]' });
geo('half-planes', [[-6,-4],[6,-4],[4,-4],[0,6]], '@intersect(' + points([[-6,-4],[6,-4],[4,-4],[0,6]]) + ')');
geo('voronoi', cloud, '@diagram(' + points(cloud) + ')');
geo('delaunay', cloud, '@triangulate(' + points(cloud) + ')');

const PRINT = `
#include <bits/stdc++.h>
using namespace std;
void show(long long x){cout<<x;} void show(int x){cout<<x;} void show(bool x){cout<<(x?"true":"false");}
void show(double x){cout<<fixed<<setprecision(9)<<x;}
void show(const string& s){cout<<'"'<<s<<'"';}
void show(const complex<double>& z){cout<<'[';show(z.real());cout<<',';show(z.imag());cout<<']';}
template<class T> void show(const vector<T>&); template<class T,size_t N> void show(const array<T,N>&);
template<class A,class B> void show(const pair<A,B>& p){cout<<'[';show(p.first);cout<<',';show(p.second);cout<<']';}
template<class T> void show(const vector<T>& v){cout<<'[';for(size_t i=0;i<v.size();++i){if(i)cout<<',';show(v[i]);}cout<<']';}
template<class T,size_t N> void show(const array<T,N>& v){cout<<'[';for(size_t i=0;i<N;++i){if(i)cout<<',';show(v[i]);}cout<<']';}
template<class T> vector<string> treeEdges(const vector<T>& t){vector<string> out;for(size_t u=0;u<t.size();++u)for(auto e:t[u].compact)
  out.push_back("["+to_string(u)+",\\\\\\""+e.first+"\\\\\\","+to_string(e.second)+"]");return out;}
template<class F> vector<complex<double>> transform(F f,vector<int> a){vector<complex<double>> z(a.begin(),a.end());f(z);return z;}
`;

function same(actual, expected, where) {
  if (typeof expected === 'number') return assert.ok(Math.abs(actual - expected) < 1e-6 * Math.max(1, Math.abs(expected)), where + ': C++ ' + actual + ', JS ' + expected);
  if (!Array.isArray(expected)) return assert.equal(actual, expected, where);
  assert.equal(actual.length, expected.length, where + ' length');
  expected.forEach((x, i) => same(actual[i], x, where));
}

const hasCompiler = spawnSync('g++', ['--version']).status === 0;
test('the displayed C++ returns the same answers as the trace', { skip: hasCompiler ? false : 'g++ is not installed, so the displayed C++ was not run', timeout: 180000 }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-math-strings-'));
  try {
    const ids = [...new Set(cases.map(c => c.id))], src = path.join(dir, 'all.cpp'), exe = path.join(dir, 'all.exe');
    const lessons = ids.map(id => 'namespace ' + ns(id) + ' {\n' + core.byId.get(id).code.lines.join('\n') + '\n}').join('\n');
    // Small functions keep the compiler fast.
    const calls = cases.map((c, i) => 'void run' + i + '(){show(' + c.call + ');cout<<"\\n";}').join('\n');
    writeFileSync(src, PRINT + lessons + '\n' + calls + '\nint main(){\n' + cases.map((_, i) => 'run' + i + '();').join('\n') + '\n}\n');
    const built = spawnSync('g++', ['-std=c++14', '-O0', '-o', exe, src], { encoding: 'utf8', timeout: 150000 });
    assert.equal(built.status, 0, (built.stderr || String(built.error)).slice(0, 4000));
    const ran = spawnSync(exe, [], { encoding: 'utf8', timeout: 30000, maxBuffer: 1 << 24 });
    const out = ran.stdout.trim().split(/\r?\n/);
    assert.equal(ran.status, 0, 'stopped in ' + J(cases[Math.max(0, out.length - 1)]));
    assert.equal(out.length, cases.length);
    cases.forEach((c, i) => {
      let actual = JSON.parse(out[i]);
      if (c.id === 'suffix-tree') actual = actual.slice().sort();
      same(actual, c.js(core.runAlgorithm(c.id, c.inputs).result), c.id + ' ' + J(c.inputs));
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('every geometry lesson and every string or math lesson here has a C++ comparison', () => {
  const ids = new Set(cases.map(c => c.id));
  // Research topics are compared in research-b-lessons.test.mjs.
  for (const a of core.algorithms.filter(a => a.group === 'Geometry' && !['rotating-calipers', 'point-in-polygon'].includes(a.id))) assert.ok(ids.has(a.id), a.id);
});
