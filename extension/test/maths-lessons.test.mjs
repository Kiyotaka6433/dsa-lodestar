import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// DSA_VISUALIZER may name a merged copy while new lessons are still separate files.
const core = createRequire(import.meta.url)(process.env.DSA_VISUALIZER ? path.resolve(process.env.DSA_VISUALIZER) : '../media/visualizer.js');
const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
let seed = 90217;
const random = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return Math.floor(seed * n / 4294967296); };
const pick = a => a[random(a.length)];
const list = (n, high, low = 0) => range(0, n).map(() => low + random(high - low));
function result(id, input) {
  const text = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, Array.isArray(v) ? v.join(' ') : String(v)]));
  const run = core.runAlgorithm(id, text);
  assert.ok(run.steps.length >= 1 && run.steps.length <= 200, id + ' used ' + run.steps.length + ' steps for ' + JSON.stringify(text));
  for (const s of run.steps) assert.doesNotMatch(s.note, /undefined|NaN/, id);
  return run.result;
}
const same = (id, input, expected) => assert.deepEqual(result(id, input), expected, id + ' ' + JSON.stringify(input));
const refuses = (id, input, field) => assert.throws(() => result(id, input), e => e instanceof core.InputError && e.field === field, id + ' ' + JSON.stringify(input));
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const prime = n => n > 1 && range(2, n).every(d => d * d > n || n % d);
const slowPower = (a, e, m) => { let r = 1 % m; for (let i = 0; i < e; i++) r = r * a % m; return r; };
const coprimeModuli = () => {
  const out = [];
  for (let i = 0; i < 20 && out.length < 4; i++) { const m = 2 + random(18); if (out.every(x => gcd(x, m) === 1)) out.push(m); }
  return out;
};
const pairs = singles => {
  const values = [];
  while (values.length < singles + 4) { const x = random(256); if (!values.includes(x)) values.push(x); }
  const all = values.concat(values.slice(singles));
  for (let i = all.length - 1; i; i--) { const j = random(i + 1); [all[i], all[j]] = [all[j], all[i]]; }
  return { nums: all, answer: values.slice(0, singles).sort((a, b) => a - b) };
};

test('Garner matches a direct search for the remainders', () => {
  for (let i = 0; i < 60; i++) {
    const moduli = coprimeModuli(), nums = moduli.map(m => random(m));
    let x = 0;
    while (moduli.some((m, j) => x % m !== nums[j])) x++;
    same('garner', { moduli, nums }, x);
  }
  same('garner', { moduli: [97, 96, 95, 91, 89, 83], nums: [96, 95, 94, 90, 88, 82] }, 97 * 96 * 95 * 91 * 89 * 83 - 1);
  refuses('garner', { moduli: [4, 6], nums: [1, 1] }, 'moduli');
  refuses('garner', { moduli: [3, 5], nums: [1] }, 'nums');
  refuses('garner', { moduli: [3, 5], nums: [3, 1] }, 'nums');
});

test('primitive roots, logarithms and roots match exhaustive powers', () => {
  for (const p of range(2, 44)) {
    if (!prime(p)) { refuses('primitive-root', { p }, 'p'); continue; }
    same('primitive-root', { p }, range(1, p).find(g => new Set(range(0, p - 1).map(e => slowPower(g, e, p))).size === p - 1));
  }
  for (let i = 0; i < 300; i++) {
    const m = 2 + random(i < 200 ? 60 : 999), b = random(m);
    let a = 1 + random(m);
    while (gcd(a, m) !== 1) a = 1 + random(m);
    let x = 0, value = 1 % m;
    while (x < m && value !== b) { value = value * a % m; x++; }
    same('discrete-log', { a, b, m }, x < m ? x : -1);
  }
  refuses('discrete-log', { a: 6, b: 1, m: 9 }, 'a');
  for (let i = 0; i < 200; i++) {
    const p = pick(range(2, 62).filter(prime)), k = 1 + random(60), a = random(61);
    same('discrete-root', { k, a, p }, range(0, p).filter(x => slowPower(x, k, p) === a % p));
  }
  refuses('discrete-root', { k: 2, a: 1, p: 9 }, 'p');
});

test('word-level modular methods match BigInt arithmetic', () => {
  for (let i = 0; i < 300; i++) {
    const n = 3 + 2 * random(499), a = random(1000), b = random(1000);
    same('montgomery', { a, b, n }, a * b % n);
    const x = 1 + 2 * random(512), y = i < 100 ? random(6) : random(1000);
    let expected = BigInt(a);
    expected = expected * BigInt(x) ** BigInt(y) % 1024n;
    same('factoring-exponentiation', { a, x, y }, Number(expected));
  }
  same('factoring-exponentiation', { a: 7, x: 1023, y: 1000000000 }, 7);
  refuses('montgomery', { a: 1, b: 1, n: 8 }, 'n');
  refuses('factoring-exponentiation', { a: 1, x: 6, y: 3 }, 'x');
});

test('primality tests and factors match trial division', () => {
  for (const n of [...range(0, 700), 2047, 999983, 999999, 1000000, 252601, ...list(100, 1000000)]) same('miller-rabin', { n }, prime(n));
  for (let i = 0; i < 100; i++) {
    const n = 5 + random(2000), bases = list(3, n - 1, 2);
    same('fermat-test', { n, bases }, bases.every(a => slowPower(a, n - 1, n) === 1));
  }
  same('fermat-test', { n: 561, bases: [2, 5, 7] }, true);
  same('fermat-test', { n: 561, bases: [3] }, false);
  refuses('fermat-test', { n: 5, bases: [4] }, 'bases');
  for (const n of [...range(4, 400), ...list(200, 5001, 400)]) if (!prime(n)) { const d = result('pollard-rho', { n }); assert.ok(d > 1 && d < n && n % d === 0, 'rho ' + n); }
  refuses('pollard-rho', { n: 13 }, 'n');
});

test('products match BigInt and direct convolution', () => {
  for (let i = 0; i < 100; i++) {
    const a = list(1 + random(7), 10).join(''), b = list(1 + random(7), 10).join('');
    same('big-multiply', { a, b }, String(BigInt(a) * BigInt(b)));
    const p = list(1 + random(4), 257), q = list(1 + random(4), 257), out = Array(p.length + q.length - 1).fill(0);
    p.forEach((x, j) => q.forEach((y, k) => { out[j + k] = (out[j + k] + x * y) % 257; }));
    same('ntt', { a: p, b: q }, out);
  }
  same('big-multiply', { a: '9999999', b: '9999999' }, '99999980000001');
  refuses('big-multiply', { a: '-2', b: '3' }, 'a');
  refuses('ntt', { a: [257], b: [1] }, 'a');
});

test('sieves match their definitions', () => {
  for (const n of range(1, 41)) same('totient-sieve', { n }, range(0, n + 1).map(i => range(1, i + 1).filter(x => gcd(x, i) === 1).length));
  for (const n of range(1, 37)) same('mobius', { n }, range(0, n + 1).map(i => {
    if (!i || range(2, i + 1).some(d => i % (d * d) === 0)) return 0;
    return range(2, i + 1).filter(d => prime(d) && i % d === 0).length % 2 ? -1 : 1;
  }));
  for (let i = 0; i < 100; i++) {
    const low = i < 30 ? 1 + i : 1 + random(9900), high = low + random(60);
    same('segmented-sieve', { low, high }, range(low, high + 1).filter(prime));
  }
  refuses('segmented-sieve', { low: 5, high: 4 }, 'high');
  refuses('segmented-sieve', { low: 1, high: 61 }, 'high');
});

test('recurrences and binomials match direct computation', () => {
  for (let i = 0; i < 100; i++) {
    const k = 1 + random(3), coef = list(k, 20000), init = list(k, 20000), n = random(80), f = init.map(BigInt);
    while (f.length <= n) f.push(coef.reduce((s, c, j) => s + BigInt(c) * f[f.length - 1 - j], 0n) % 10007n);
    same('matrix-recurrence', { coef, init, n }, Number(f[n] % 10007n));
  }
  refuses('matrix-recurrence', { coef: [1, 1], init: [1], n: 3 }, 'init');
  const triangle = [];
  for (const i of range(0, 121)) triangle.push(range(0, i + 1).map(j => j && j < i ? triangle[i - 1][j - 1] + triangle[i - 1][j] : 1n));
  for (let i = 0; i < 300; i++) {
    const p = pick([2, 3, 5, 7, 11, 13]), n = random(121), k = random(125);
    same('lucas', { n, k, p }, k > n ? 0 : Number(triangle[n][k] % BigInt(p)));
  }
  same('lucas', { n: 0, k: 0, p: 2 }, 1);
  refuses('lucas', { n: 5, k: 2, p: 9 }, 'p');
});

test('bit methods match subset enumeration and counting', () => {
  for (let i = 0; i < 80; i++) {
    const nums = list(1 + random(9), i % 2 ? 256 : 16);
    let reach = new Set([0]);
    for (const x of nums) reach = new Set([...reach, ...[...reach].map(y => x ^ y)]);
    same('xor-basis', { nums }, Math.max(...reach));
    const one = pairs(1), two = pairs(2);
    same('single-number', { nums: one.nums }, one.answer[0]);
    same('two-singles', { nums: two.nums }, two.answer);
  }
  same('single-number', { nums: [0] }, 0);
  same('two-singles', { nums: [0, 255] }, [0, 255]);
  refuses('single-number', { nums: [1, 1, 1] }, 'nums');
  refuses('two-singles', { nums: [1, 1] }, 'nums');
  refuses('xor-basis', { nums: [256] }, 'nums');
});

const hasCompiler = spawnSync('g++', ['--version']).status === 0;
test('displayed C++ returns the traced results', { skip: !hasCompiler && 'g++ is not installed' }, () => {
  const vec = v => 'vector<int>{' + v.join(',') + '}', str = s => 'string("' + s + '")';
  const calls = {
    garner: i => `garner(${vec(i.moduli)},${vec(i.nums)})`,
    'primitive-root': i => `primitiveRoot(${i.p})`,
    'discrete-log': i => `discreteLog(${i.a},${i.b},${i.m})`,
    'discrete-root': i => `discreteRoots(${i.k},${i.a},${i.p})`,
    montgomery: i => `Montgomery(${i.n}).multiply(${i.a},${i.b})`,
    'factoring-exponentiation': i => `FactorPower().power(${i.a},${i.x},${i.y})`,
    'fermat-test': i => `probablyPrime(${i.n},${vec(i.bases)})`,
    'miller-rabin': i => `isPrime(${i.n})`,
    'pollard-rho': i => `findFactor(${i.n})`,
    'big-multiply': i => `multiply(${str(i.a)},${str(i.b)})`,
    ntt: i => `multiply(${vec(i.a)},${vec(i.b)})`,
    'totient-sieve': i => `totients(${i.n})`,
    'segmented-sieve': i => `primesInRange(${i.low},${i.high})`,
    'matrix-recurrence': i => `recurrence(${vec(i.coef)},${vec(i.init)},${i.n})`,
    lucas: i => `lucas(${i.n},${i.k},${i.p})`,
    mobius: i => `mobius(${i.n})`,
    'xor-basis': i => `maximumXor(${vec(i.nums)})`,
    'single-number': i => `singleNumber(${vec(i.nums)})`,
    'two-singles': i => `twoSingles(${vec(i.nums)})`,
  };
  const make = {
    garner: () => { const moduli = coprimeModuli(); return { moduli, nums: moduli.map(m => random(m)) }; },
    'primitive-root': () => ({ p: pick(range(2, 44).filter(prime)) }),
    'discrete-log': () => { const m = pick(range(2, 1000).filter(prime)); return { a: 1 + random(m - 1), b: random(m), m }; },
    'discrete-root': () => ({ k: 1 + random(60), a: random(61), p: pick(range(2, 62).filter(prime)) }),
    montgomery: () => ({ a: random(1000), b: random(1000), n: 3 + 2 * random(499) }),
    'factoring-exponentiation': () => ({ a: random(1024), x: 1 + 2 * random(512), y: random(1000000000) }),
    'fermat-test': () => pick([{ n: 561, bases: [2, 5, 7] }, { n: 341, bases: [2] }, { n: 341, bases: [2, 3] }, { n: 101, bases: [2, 99] }]),
    'miller-rabin': () => ({ n: random(1000001) }),
    'pollard-rho': () => ({ n: pick(range(4, 5001).filter(n => !prime(n))) }),
    'big-multiply': () => ({ a: list(1 + random(7), 10).join(''), b: list(1 + random(7), 10).join('') }),
    ntt: () => ({ a: list(1 + random(4), 257), b: list(1 + random(4), 257) }),
    'totient-sieve': () => ({ n: 1 + random(40) }),
    'segmented-sieve': () => { const low = 1 + random(500); return { low, high: low + random(60) }; },
    'matrix-recurrence': () => { const k = 1 + random(3); return { coef: list(k, 20000), init: list(k, 20000), n: random(1000001) }; },
    lucas: () => ({ n: random(1000000000), k: random(1000000), p: pick([2, 3, 5, 7, 11, 13]) }),
    mobius: () => ({ n: 1 + random(36) }),
    'xor-basis': () => ({ nums: list(1 + random(12), 256) }),
    'single-number': () => ({ nums: pairs(1).nums }),
    'two-singles': () => ({ nums: pairs(2).nums }),
  };
  const expected = [], body = [];
  const code = Object.keys(calls).map(id => {
    const space = 'l_' + id.replace(/-/g, '_');
    for (let t = 0; t < 15; t++) {
      const input = t ? make[id]() : null, algo = core.byId.get(id);
      const values = input || Object.fromEntries(algo.fields.map(f => [f.key, f.type === 'ints' ? f.def.split(' ') : f.def]));
      const r = result(id, values);
      expected.push(id + ' ' + [].concat(r).map(x => x === true ? 1 : x === false ? 0 : x).join(' '));
      body.push(`{ using namespace ${space}; cout<<"${id}"; put(${calls[id](values)}); }`);
    }
    return `namespace ${space} {\n${core.byId.get(id).code.lines.join('\n')}\n}`;
  });
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-maths-'));
  try {
    const file = path.join(dir, 'main.cpp'), exe = path.join(dir, 'main.exe');
    writeFileSync(file, `#include <bits/stdc++.h>
using namespace std;
template<class T> void put(const T& x) { cout<<' '<<x<<'\\n'; }
template<class T> void put(const vector<T>& v) { if(v.empty()) cout<<' '; for(auto& x:v) cout<<' '<<x; cout<<'\\n'; }
void put(const pair<int,int>& p) { cout<<' '<<p.first<<' '<<p.second<<'\\n'; }
${code.join('\n')}
int main() {\n${body.join('\n')}\n}\n`);
    const built = spawnSync('g++', ['-std=c++14', '-o', exe, file], { encoding: 'utf8' });
    assert.equal(built.status, 0, built.stderr);
    const ran = spawnSync(exe, [], { encoding: 'utf8', timeout: 20000 });
    assert.equal(ran.status, 0, 'exit ' + ran.status);
    assert.deepEqual(ran.stdout.trim().split(/\r?\n/).map(s => s.trim()), expected.map(s => s.trim()));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
