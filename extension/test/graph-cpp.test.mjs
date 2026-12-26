import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import core from '../media/visualizer.js';

// Runs the C++ shown in each graph lesson and compares its answers with the interactive version.
const encode = JSON.stringify, CASES = 14;
const array = (n, make) => Array.from({length:n}, (_,i) => make(i));
let seed = 90121;
const random = n => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed * n / 4294967296);
};
const raw = input => Object.fromEntries(Object.entries(input).map(([k,v]) => [k, Array.isArray(v) ? encode(v) : v]));

const ints = a => 'vector<int>{' + a.join(',') + '}';
const list = (type, name, items) => `vector<${type}> ${name};` + items.map(x => `${name}.push_back({${x}});`).join('');
const pairs = (name, e) => list('pair<int,int>', name, e.map(x => x.join(',')));
const arcs = ({edges, weights}) => list('Edge', 'e', edges.map((x, i) => [...x, weights[i]].join(',')));
const matrix = m => `vector<vector<int>> m;` + m.map(r => `m.push_back(${ints(r)});`).join('');
const links = ({n, edges, weights}, both) => `vector<vector<${weights ? 'pair<int,int>' : 'int'}>> g(${n});` + edges.map(([a,b], i) => {
  const to = v => weights ? `{${v},${weights[i]}}` : v;
  return `g[${a}].push_back(${to(b)});` + (both ? `g[${b}].push_back(${to(a)});` : '');
}).join('');
const caps = ({n, edges, weights}, both) => {
  const m = array(n, () => Array(n).fill(0));
  edges.forEach(([a,b], i) => { m[a][b] += weights[i]; if (both) m[b][a] += weights[i]; });
  return matrix(m);
};
const graph = (low, high, top, base = 0) => i => {
  const n = low + random(high - low + 1), edges = array(i ? random(11) : 0, () => [random(n), random(n)]);
  return top === undefined ? {n, edges} : {n, edges, weights: edges.map(() => base + random(top))};
};
const parents = (low = 1) => { const n = low + random(11); return array(n, i => i ? random(i) : 0); };
const query = () => { const nums = parents(); return {nums, u: random(nums.length), v: random(nums.length)}; };
const plain = graph(1, 6), flow = graph(2, 6, 7), signed = graph(1, 6, 12, -3);
const flowCall = name => [flow, x => `${caps(x)} show(${name}(m));`];
const lca = [query, x => `show(lca(${ints(x.nums)},${x.u},${x.v}));`];

const lessons = {
  'sparse-dijkstra': [graph(1, 7, 8), x => `${links(x)} show(shortest(g));`],
  pape: [graph(1, 7, 8), x => `${links(x)} show(pape(g));`],
  'negative-cycle': [signed, x => `${arcs(x)} show(cycle(${x.n},e));`],
  'floyd-warshall': [signed, x => `${arcs(x)} show(allPairs(${x.n},e));`],
  'second-mst': [graph(1, 5, 6, -1), x => `${arcs(x)} show(second(${x.n},e));`],
  'fixed-walk-count': [i => ({...plain(i), k: random(6)}), x => `${arcs({...x, weights: x.edges.map(() => 0)})} show(walks(${x.n},e,${x.k}));`],
  'fixed-walk-cost': [i => ({...signed(i), k: random(6)}), x => `${arcs(x)} show(walks(${x.n},e,${x.k}));`],
  dinic: [flow, x => `${caps(x)} show(flow(m,0,${x.n - 1}));`],
  'push-relabel': flowCall('preflow'), preflow: flowCall('preflow'), mpm: flowCall('mpm'), 'ford-fulkerson': flowCall('augment'),
  'edge-connectivity': [graph(2, 6), x => `${pairs('e', x.edges)} show(connectivity(${x.n},e));`],
  'vertex-connectivity': [graph(2, 5), x => `${pairs('e', x.edges)} show(connectivity(${x.n},e));`],
  'stoer-wagner': [flow, x => `${caps(x, true)} show(cut(m));`],
  'flow-demands': [i => { const g = graph(1, 5, 4)(i); return {...g, lower: g.weights.map(w => random(w + 1) && random(2))}; },
    x => `${list('array<int,4>', 'e', x.edges.map((e, i) => `{${[...e, x.lower[i], x.weights[i]]}}`))} show(feasible(${x.n},e));`],
  'min-cost-flow': [i => { const g = graph(2, 5, 4)(i); return {...g, costs: g.edges.map(() => random(6)), goal: 1 + random(6)}; },
    x => `${list('Arc', 'e', x.edges.map((e, i) => [...e, x.weights[i], x.costs[i]].join(',')))} show(cheapest(${x.n},e,${x.goal}));`],
  hungarian: [() => { const n = 1 + random(5); return {nums: array(n * n, () => random(21) - 8)}; },
    x => { const n = Math.sqrt(x.nums.length); return `${matrix(array(n, i => x.nums.slice(i * n, i * n + n)))} show(assignment(m));`; }],
  'heavy-light': [query, x => `show(split(${ints(x.nums)},${x.u},${x.v}));`],
  'centroid-decomposition': [() => ({nums: parents()}), x => `show(decompose(${ints(x.nums)}));`],
  'tree-painting': [() => ({nums: parents()}), x => `show(scores(${ints(x.nums)}));`],
  'tarjan-lca': [() => { const nums = parents(), n = nums.length; return {nums, edges: array(random(6), () => [random(n), random(n)])}; },
    x => `${pairs('q', x.edges)} show(offline(${ints(x.nums)},q));`],
  'fcb-lca': lca,
  'painted-path': [() => { const nums = parents(2), n = nums.length; return {nums, toggles: array(random(8), () => 1 + random(n - 1)), u: random(n), v: random(n)}; },
    x => `show(painted(${ints(x.nums)},${ints(x.toggles)},${x.u},${x.v}));`],
  'online-bridges': [plain, x => `${pairs('e', x.edges)} show(bridges(${x.n},e));`],
  'strong-orientation': [i => i % 2 ? plain(i) : {n: 3, edges: [[0,1],[2,1],[0,2],[1,0]].slice(0, 1 + random(4))},
    x => `${pairs('e', x.edges)} if(orient(${x.n},e)) show(e); else cout<<"null";`],
  'two-sat': [() => { const n = 1 + random(5); return {n, nums: array(2 * random(9), () => (1 + random(n)) * (random(2) ? 1 : -1))}; },
    x => `${pairs('e', array(x.nums.length / 2, i => x.nums.slice(2 * i, 2 * i + 2)))} show(solve(${x.n},e));`],
  condensation: [plain, x => `${links(x)} show(condense(g));`],
  'cartesian-rmq': [() => { const nums = array(1 + random(10), () => random(7) - 3), l = random(nums.length); return {nums, l, r: l + random(nums.length - l)}; },
    x => `show(rmq(${ints(x.nums)},${x.l},${x.r}));`],
  'graph-bfs': [i => { const g = plain(i); return {...g, start: random(g.n)}; }, x => `${links(x)} show(bfs(g,${x.start}));`],
  'graph-dfs': [i => { const g = plain(i); return {...g, start: random(g.n)}; }, x => `${links(x)} show(dfs(g,${x.start}));`],
  kirchhoff: [plain, x => `${pairs('e', x.edges)} show(treeCount(${x.n},e));`],
  prufer: [() => { const p = parents(2); return {n: p.length, edges: p.slice(1).map((x, i) => [i + 1, x])}; }, x => `${links(x, true)} show(encode(g));`],
  'euler-path': [plain, x => `${pairs('e', x.edges)} show(trail(${x.n},e));`],
};

// The C++ versions use large sentinels where the lesson shows infinity.
const same = (id, x) => encode(x, (_, v) => v === Infinity ? 'inf' : v === -Infinity ? '-inf' : v)
  .replace(/"/g, '').replace(/^null$/, id === 'second-mst' ? 'inf' : 'null');

const compiler = spawnSync('g++', ['--version'], {encoding: 'utf8'});
test('displayed C++ gives the same answers as every graph lesson',
  {skip: compiler.status === 0 ? false : 'g++ is not installed, so the displayed C++ was not run'}, () => {
    const expected = [], calls = [];
    let blocks = '';
    for (const [id, [make, call]] of Object.entries(lessons)) {
      const name = 'lesson_' + id.replace(/-/g, '_');
      blocks += `namespace ${name} {\n${core.byId.get(id).code.lines.join('\n')}\n`;
      for (let i = 0; i < CASES; i++) {
        const input = make(i);
        expected.push([id, input, same(id, core.runAlgorithm(id, raw(input)).result)]);
        blocks += `void test${i}() { ${call(input)} cout<<'\\n'; }\n`;
        calls.push(`${name}::test${i}();`);
      }
      blocks += '}\n';
    }
    const source = `#include <bits/stdc++.h>
using namespace std;
void show(long long x) { if(x>=1000000000) cout<<"inf"; else if(x<=-1000000000) cout<<"-inf"; else cout<<x; }
void show(int x) { show((long long)x); }
void show(bool x) { cout<<(x?"true":"false"); }
template<class A,class B> void show(const pair<A,B>& p) { cout<<'['; show(p.first); cout<<','; show(p.second); cout<<']'; }
template<class T> void show(const vector<T>& a) { cout<<'['; for(size_t i=0;i<a.size();++i) { if(i) cout<<','; show(a[i]); } cout<<']'; }
${blocks}int main() { ${calls.join('\n')} }\n`;
    const dir = mkdtempSync(path.join(tmpdir(), 'dsa-graph-cpp-'));
    try {
      const file = path.join(dir, 'all.cpp'), exe = path.join(dir, 'all.exe');
      writeFileSync(file, source);
      const built = spawnSync('g++', ['-std=c++14', '-D_GLIBCXX_DEBUG', file, '-o', exe], {encoding: 'utf8', timeout: 240000});
      assert.equal(built.status, 0, (built.stderr || String(built.error)).slice(0, 4000));
      const ran = spawnSync(exe, [], {encoding: 'utf8', timeout: 30000});
      const lines = ran.stdout.replace(/\r/g, '').split('\n');
      expected.forEach(([id, input, answer], i) => assert.equal(lines[i], answer, id + ' ' + encode(input) + ' ' + ran.stderr));
      assert.equal(ran.status, 0, ran.stderr);
    } finally { rmSync(dir, {recursive: true, force: true}); }
  });
