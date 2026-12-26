// Stress testing: random cases, the user's solution against a reference solution. No VS Code in here.
//
// Reproducible by design: case k depends only on (seed, k, settings). Its generator is mulberry32 started from a mix of
// the seed and k, so any single case can be made again without the ones before it. Sizes grow over the first RAMP cases.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const core = require('./core');
const store = require('./store');

const RAMP = 150, INT = 2 ** 31, SAFE = Number.MAX_SAFE_INTEGER;
const REFS = { java: path.join('reference', 'Reference.java'), cpp: 'reference.cpp', python: 'reference.py' };
const LEAVES = ['integer', 'long', 'double', 'boolean', 'character', 'string'];
const LINKS = { index: 'an index into', element: 'an element of', pair: 'a sum of two elements of', length: 'the length of', upto: '1 to the length of', below: '0 to one less than', to: '1 to' };
const COMPARE = ['exact', 'outer', 'any'], ROLES = ['any', 'adds', 'removes', 'needs'];
const letters = (a, b) => Array.from({ length: b.charCodeAt(0) - a.charCodeAt(0) + 1 }, (_, i) => String.fromCharCode(a.charCodeAt(0) + i)).join('');
const LOWER = letters('a', 'z'), UPPER = letters('A', 'Z'), DIGITS = letters('0', '9');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- random numbers ----------
function rng(seed, k) {
  let a = (seed ^ Math.imul(k + 1, 0x9E3779B9)) >>> 0;
  a = Math.imul(a ^ (a >>> 16), 0x85EBCA6B); a = Math.imul(a ^ (a >>> 13), 0xC2B2AE35); a ^= a >>> 16;
  const next = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (t ^ (t >>> 14)) >>> 0; };
  const unit = () => ((next() >>> 5) * 67108864 + (next() >>> 6)) / 9007199254740992;
  const int = (lo, hi) => clamp(lo + Math.floor(unit() * (hi - lo + 1)), lo, hi);
  const shuffle = (v) => { for (let i = v.length - 1; i > 0; i--) { const j = int(0, i); [v[i], v[j]] = [v[j], v[i]]; } return v; };
  return { int, unit, chance: (p) => unit() < p, pick: (v) => v[int(0, v.length - 1)], shuffle };
}

// ---------- what a parameter looks like ----------
function shapeOf(type) {
  let t = String(type).replace(/\s/g, ''), dims = 0;
  for (;;) { const l = /^list<(.*)>$/.exec(t); if (l) { t = l[1]; dims++; } else if (t.endsWith('[]')) { t = t.slice(0, -2); dims++; } else break; }
  if (t === 'ListNode') return { leaf: 'integer', dims: dims + 1, node: t, ok: dims < 2 };
  if (t === 'TreeNode') return { leaf: 'integer', dims: 1, node: t, ok: !dims };
  return { leaf: t, dims, node: '', ok: LEAVES.includes(t) && dims < 3 };
}
function blank({ name, type }) {
  const { leaf, dims, node, ok } = shapeOf(type);
  return { name, type, leaf, dims, node, ok, len: [1, 1000], inner: [1, 1000], chars: [1, 1000], val: [-1000, 1000], alphabet: LOWER, order: 'any', distinct: false, permutation: false, matrix: 'free', rows: 'any', bst: false, lenAs: '', link: '' };
}
const bounds = (s) => (s.leaf === 'integer' ? [-INT, INT - 1] : [-SAFE, SAFE]);

// ---------- reading the constraints of the statement ----------
function num(t) {
  const m = /^(-?)(?:(\d+(?:\.\d+)?)\*)?(\d+(?:\.\d+)?)(?:\^(\d+))?([+-]\d+)?$/.exec(t.replace(/\s/g, ''));
  return m ? (m[1] ? -1 : 1) * (m[2] || 1) * m[3] ** (m[4] || 1) + +(m[5] || 0) : null;
}
/** Fills specs from the statement. Returns the lines it could not use and promises random inputs may break. */
function readConstraints(html, specs) {
  const text = core.htmlToText(html || '').replace(/`/g, '').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[−–]/g, '-').replace(/\u00a0/g, ' ');
  const at = text.search(/^\s*Constraints\s*:?/mi), tail = at < 0 ? text : text.slice(at).replace(/^\s*Constraints\s*:?/i, '');
  let lines = tail.split(/^\s*Follow[ -]?up/mi)[0].split('\n').map((l) => l.trim()).filter((l) => at >= 0 || l.startsWith('- ')).map((l) => l.replace(/^- */, '').replace(/\.$/, '').trim()).filter(Boolean);
  const by = new Map(specs.map((s) => [s.name, s])), alias = new Map(), rowNames = new Map(), used = new Set();
  const arrays = specs.filter((s) => s.dims && !s.node), nodes = specs.filter((s) => s.node);
  for (const m of text.matchAll(/\b(\w+)\[\w+\]\s*=\s*[[(]([^\])]+)[\])]/g)) {
    const s = by.get(m[1]), names = m[2].split(',').map((x) => x.trim());
    if (s?.dims === 2 && names.every((x) => /^[A-Za-z]\w*$/.test(x))) { s.inner = [names.length, names.length]; names.forEach((x) => rowNames.set(x, s)); }
  }
  function resolve(raw) {
    const e = raw.trim().replace(/\.(size|length)\(\)/, '.length');
    if (alias.has(e)) return alias.get(e);
    if (rowNames.has(e)) return [{ s: rowNames.get(e), f: 'val' }];
    if (/^Node\.val$/i.test(e)) return nodes.map((s) => ({ s, f: 'val' }));
    const m = /^(\w+?)(_i)?((?:\[[^\]]+\])*)(\.length)?$/.exec(e), s = m && by.get(m[1]);
    if (!s) return [];
    const depth = (m[3].match(/\[/g) || []).length + (m[2] ? 1 : 0);
    if (!m[4]) return depth === s.dims && !['string', 'character', 'boolean'].includes(s.leaf) ? [{ s, f: 'val' }] : [];
    return depth === s.dims ? (s.leaf === 'string' ? [{ s, f: 'chars' }] : []) : [{ s, f: depth ? 'inner' : 'len' }];
  }
  const lenLike = (r) => r.f === 'len' || (r.f === 'chars' && !r.s.dims);
  // Equalities first: they name the sizes used by the other lines.
  for (const l of lines) {
    if (!l.includes('==') || /[<>]/.test(l)) continue;
    const parts = l.split('==').map((x) => x.trim()), n = parts.map(num).find((x) => x != null), sym = parts.find((x) => /^[A-Za-z]\w*$/.test(x) && !resolve(x).some((r) => r.f !== 'val'));
    const got = parts.filter((x) => x !== sym).flatMap(resolve).filter((r) => r.f !== 'val');
    if (!got.length || parts.some((x) => x !== sym && num(x) == null && !resolve(x).length)) continue;
    used.add(l);
    if (n != null) got.forEach((r) => { r.s[r.f] = [n, n]; });
    const scalar = by.get(sym);
    if (scalar && !scalar.dims && scalar.leaf === 'integer' && lenLike(got[0])) scalar.link = `length:${got[0].s.name}`;
    if (sym) alias.set(sym, [...(alias.get(sym) || []), ...got]);
    if (!sym && n == null) tie(got);
  }
  function tie(got) {
    const lens = got.filter(lenLike);
    for (const r of lens.slice(1)) if (r.s !== lens[0].s) r.s.lenAs = lens[0].s.name;
    for (const r of got) if (r.f === 'inner') r.s.matrix = got.some((x) => x.s === r.s && x.f === 'len') ? 'square' : r.s.matrix === 'square' ? 'square' : 'rect';
  }
  for (const [sym, got] of alias) { tie(got); if (by.get(sym)?.link) alias.delete(sym), alias.set(sym, [...got, { s: by.get(sym), f: 'val' }]); }
  for (const l of lines) {
    if (!/<|>/.test(l) || l.includes('==')) continue;
    let p = l.split(/(<=|>=|<|>)/).map((x) => x.trim());
    if (p.length < 3) continue;
    if (p[1].startsWith('>')) p = p.reverse().map((x) => x.replace('>', '<'));
    if (p.some((x, i) => i % 2 && x.startsWith('>'))) continue;
    let done = 0, names = 0;
    const list = (x) => x.split(/,| and /).map((y) => y.trim()).filter(Boolean);
    for (let i = 0; i < p.length; i += 2) {
      if (num(p[i]) != null) continue;
      let lo = null, hi = null, strictLo = 0, strictHi = 0, j = i;
      while (j > 0 && lo == null) { if (p[j - 1] === '<') strictLo = 1; j -= 2; lo = num(p[j]); }
      j = i;
      while (j < p.length - 1 && hi == null) { if (p[j + 1] === '<') strictHi = 1; j += 2; hi = num(p[j]); }
      const last = p[p.length - 1], end = hi == null && i < p.length - 1 ? resolve(last) : [], endSpec = by.get(last);
      for (const name of list(p[i])) {
        names++;
        const got = resolve(name);
        // The size at the end of "1 <= k <= nums.length" is a limit, not something to set.
        if (i === p.length - 1 && i > 0 && got.length && lo != null && p.length > 3) { done++; continue; }
        for (const { s, f } of got) {
          const r = [...s[f]], d = s.leaf === 'double' && f === 'val' ? .01 : 1;
          if (lo != null) r[0] = lo + strictLo * d;
          if (hi != null) r[1] = hi - strictHi * d;
          if (r[0] > r[1]) r[1] = Math.max(r[0], hi ?? r[0]);
          s[f] = r;
          if (f === 'val' && hi == null && s.leaf === 'integer') {
            const len = end.find(lenLike);
            if (endSpec && !endSpec.dims && endSpec.leaf === 'integer' && endSpec !== s) { if (!s.link) s.link = `${strictHi ? 'below' : 'to'}:${last}`; r[1] = Math.max(r[1], endSpec.val[1]); }
            else if (len && len.s !== s && !s.link) s.link = `${strictHi ? 'index' : 'upto'}:${len.s.name}`;
            else { names++; }
          }
        }
        if (got.length) done++;
      }
      // "0 <= start_i <= end_i": each row goes up.
      const a = rowNames.get(p[i]), b = i + 2 < p.length && rowNames.get(p[i + 2]);
      if (a && a === b && a.inner[0] === 2) a.rows = p[i + 1] === '<' ? 'strict' : 'asc';
    }
    if (done && done === names) used.add(l);
  }
  const named = (l, from) => { const f = from.filter((s) => new RegExp(`\\b${s.name}\\b`).test(l)); return f.length ? f : /\bNode\.val\b|\blists?\b|\btree\b|\bnodes?\b/i.test(l) && nodes.length ? nodes.filter((s) => from.includes(s)) : from.length === 1 ? from : []; };
  for (const l of lines) {
    const hit = (list, fn) => { if (list.length) { list.forEach(fn); used.add(l); } };
    const nodesIn = /number of (?:the )?nodes.*?\[\s*([^,\]]+),\s*([^\]]+)\]/i.exec(l);
    if (nodesIn && num(nodesIn[1]) != null && num(nodesIn[2]) != null) hit(nodes, (s) => { s[s.dims === 2 ? 'inner' : 'len'] = [num(nodesIn[1]), num(nodesIn[2])]; });
    const seq = [...arrays, ...nodes.filter((s) => s.node === 'ListNode')];
    const up = /(sorted|strictly).{0,30}(non-decreasing|ascending|increasing)/i.test(l), down = /(sorted|strictly).{0,30}(non-increasing|descending|decreasing)/i.test(l) && !up;
    if (up || down) hit(named(l, seq), (s) => { if (s.dims === 2) { if (up && !/row|column/i.test(l) && new RegExp(`${s.name}\\[\\w+\\]`).test(l)) s.rows = /strictly/i.test(l) ? 'strict' : 'asc'; else if (up) s.order = 'asc'; } else { s.order = up ? 'asc' : 'desc'; if (/strictly/i.test(l)) s.distinct = true; } });
    else if (/\b(sorted)\b/i.test(l) && /list/i.test(l)) hit(named(l, nodes), (s) => { s.order = 'asc'; });
    if (/\b(unique|distinct|no (duplicate|repeated))\b/i.test(l) && !/answer|solution/i.test(l)) hit(named(l, [...arrays, ...nodes]), (s) => { s.distinct = true; });
    if (/binary search tree/i.test(l)) hit(nodes.filter((s) => s.node === 'TreeNode'), (s) => { s.bst = true; });
    if (/\bis a permutation\b/i.test(l)) hit(named(l, arrays.filter((s) => s.dims === 1)), (s) => { s.permutation = true; });
    const ne = /^(\w+)\s*!=\s*(\w+)$/.exec(l);
    if (ne && rowNames.get(ne[1]) && rowNames.get(ne[1]) === rowNames.get(ne[2])) hit([rowNames.get(ne[1])], (s) => { if (s.rows === 'any') s.rows = 'distinct'; });
    if (/\b(consists?|contains?|is|are|either|made up)\b/i.test(l) && !/[<>]=?/.test(l.replace(/'.'/g, ''))) {
      const chars = specs.filter((s) => s.leaf === 'string' || s.leaf === 'character');
      let set = [...l.matchAll(/['"‘“](\S)['"’”]/g)].map((m) => m[1]).join('');
      if (/lower-?\s?case/i.test(l)) set += LOWER; if (/upper-?\s?case/i.test(l)) set += UPPER;
      if (/letters?|alphanumeric/i.test(l) && !/lower-?\s?case|upper-?\s?case/i.test(l)) set += LOWER + UPPER;
      if (/1-9/.test(l)) set += DIGITS.slice(1); else if (/digits?|alphanumeric/i.test(l)) set += DIGITS;
      if (/parenthes[ei]s/i.test(l) && !/[()]/.test(set)) set += '()';
      if (set || /printable/i.test(l)) { if (/spaces?\b/i.test(l)) set += ' '; if (/symbols|printable/i.test(l)) set += LOWER + DIGITS + '!#%.-'; hit(named(l, chars), (s) => { s.alphabet = alphabetOf(set); }); }
      const ints = /\bis (?:either )?((?:-?\d+, )*-?\d+),? or (-?\d+)$/.exec(l);
      if (ints) { const v = [...ints[1].split(', ').map(Number), +ints[2]].sort((a, b) => a - b); if (v.at(-1) - v[0] === v.length - 1) hit(named(l, specs.filter((s) => s.leaf === 'integer')), (s) => { s.val = [v[0], v.at(-1)]; }); }
    }
  }
  for (const s of specs) for (const f of ['len', 'inner', 'chars', 'val']) { const [a, b] = f === 'val' ? bounds(s) : [0, 1e7]; s[f] = [clamp(s[f][0], a, b), clamp(s[f][1], a, b)]; if (s[f][0] > s[f][1]) s[f][1] = s[f][0]; }
  // "Exactly one solution" that adds up to target: a random target would nearly never have one.
  const goal = by.get('target'), nums = specs.filter((s) => s.dims === 1 && !s.node && s.leaf === 'integer');
  if (goal && !goal.dims && !goal.link && nums.length === 1 && /exactly one solution/i.test(text) && /add up to/i.test(text) && /two numbers/i.test(text)) goal.link = `pair:${nums[0].name}`;
  const promise = /guarantee|exactly one|only one|is valid|are valid|always (be )?valid|non-?empty stack|at least one element/i;
  const promises = [...new Set([...lines.filter((l) => promise.test(l)), ...text.slice(0, at < 0 ? undefined : at).split(/(?<=[.!?])\s+|\n/).map((x) => x.trim()).filter((x) => promise.test(x) && x.length < 300)])];
  const many = /return any\b(?! order)|any of them|any valid|multiple (valid )?(answers|solutions)|more than one (valid )?answer/i.test(text);
  return { missed: lines.filter((l) => !used.has(l) && !promises.includes(l)), promises, many, anyOrder: /\bany order\b/i.test(text), nonEmpty: /non-?empty|at least one element/i.test(text), found: used.size };
}
const alphabetOf = (s) => [...new Set(String(s).replace(/[^ -~]/g, ''))].join('');

/** Everything the page needs to know about a problem: its parameters with guessed limits, and what could not be read. */
function describe(problem, html) {
  const meta = problem.meta, design = !!meta.classname, params = [];
  const raw = design ? [...(meta.constructor?.params || []), ...(meta.methods || []).flatMap((m) => m.params || [])] : meta.params || [];
  for (const p of raw) if (!design || !params.some((s) => s.name === p.name && s.type === p.type)) params.push(blank(p));
  const read = readConstraints(html, params), bad = params.find((s) => !s.ok || (design && s.node));
  let unsupported = '';
  if (bad) unsupported = `Random cases cannot be made for "${bad.name}" (${bad.type})${design ? ' in a class design problem' : ''}. The normal runner still works.`;
  else if (!design && !params.length) unsupported = 'This problem has no input, so there is nothing to randomise.';
  else if (design && !meta.methods?.length) unsupported = 'LeetCode does not list the methods of this class, so call sequences cannot be made.';
  if (design) for (const s of params) { s.link = ''; s.lenAs = ''; }
  const roles = Object.fromEntries((design ? meta.methods || [] : []).map((m) => [m.name, !read.nonEmpty ? 'any' : /^(push|add|insert|offer|enqueue)/i.test(m.name) ? 'adds' : /^(pop|poll|remove|dequeue)/i.test(m.name) ? 'removes' : /^(top|peek|getMin|getMax|findMedian|front)/i.test(m.name) ? 'needs' : 'any']));
  const defaults = { count: 500, seed: 1, size: 10, min: -20, max: 20, limit: 2000, compare: read.anyOrder ? 'any' : 'exact', extreme: false, skip: read.promises.length > 0, params, roles };
  return { design, unsupported, defaults, missed: read.missed, promises: read.promises, many: read.many };
}

// ---------- settings: everything from the page or from disk goes through here ----------
const fail = (m) => { throw new Error(m); };
function whole(v, lo, hi, what) { const n = typeof v === 'string' && v.trim() ? Number(v) : v; if (!Number.isInteger(n) || n < lo || n > hi) fail(`${what} must be a whole number from ${lo} to ${hi}.`); return n; }
function range(v, base, lo, hi, what, decimals) {
  if (!Array.isArray(v) || v.length !== 2) return base;
  const [a, b] = v.map((x) => (decimals ? (Number.isFinite(+x) && x !== '' ? clamp(+x, lo, hi) : fail(`${what} must be a number.`)) : whole(x, lo, hi, what)));
  if (a > b) fail(`${what}: the smallest (${a}) is larger than the largest (${b}).`);
  return [a, b];
}
function sanitize(raw, info) {
  const d = info.defaults, r = raw && typeof raw === 'object' ? raw : {}, one = (v, list, base) => (list.includes(v) ? v : base);
  const out = {
    count: whole(r.count ?? d.count, 1, 20000, 'Cases'), seed: whole(r.seed ?? d.seed, 0, 4294967295, 'Seed'), size: whole(r.size ?? d.size, 1, 2000, 'Largest size'),
    min: whole(r.min ?? d.min, -SAFE, SAFE, 'Smallest value'), max: whole(r.max ?? d.max, -SAFE, SAFE, 'Largest value'), limit: whole(r.limit ?? d.limit, 100, 60000, 'Time limit'),
    compare: one(r.compare, COMPARE, d.compare), extreme: typeof r.extreme === 'boolean' ? r.extreme : d.extreme, skip: typeof r.skip === 'boolean' ? r.skip : d.skip,
    roles: Object.fromEntries(Object.entries(d.roles).map(([m, x]) => [m, one(Object.hasOwn(r.roles || {}, m) ? r.roles[m] : x, ROLES, x)]))
  };
  if (out.min > out.max) fail(`The smallest value (${out.min}) is larger than the largest value (${out.max}).`);
  out.params = d.params.map((s) => {
    const x = (Array.isArray(r.params) && r.params.find((p) => p && p.name === s.name && p.type === s.type)) || {}, b = bounds(s), n = `"${s.name}"`;
    const c = { ...s, len: range(x.len, s.len, 0, 1e7, `Length of ${n}`), inner: range(x.inner, s.inner, 0, 1e7, `Row length of ${n}`), chars: range(x.chars, s.chars, 0, 1e7, `Text length of ${n}`), val: range(x.val, s.val, ...b, `Values of ${n}`, s.leaf === 'double'),
      alphabet: typeof x.alphabet === 'string' ? alphabetOf(x.alphabet) : s.alphabet, order: one(x.order, ['any', 'asc', 'desc'], s.order), matrix: one(x.matrix, ['free', 'rect', 'square'], s.matrix), rows: one(x.rows, ['any', 'asc', 'strict', 'distinct'], s.rows) };
    for (const f of ['distinct', 'permutation', 'bst']) if (typeof x[f] === 'boolean') c[f] = x[f];
    if (!c.alphabet && ['string', 'character'].includes(s.leaf)) fail(`Give at least one letter to use for ${n}.`);
    const other = (name) => d.params.find((p) => p.name === name && p !== s);
    for (const f of ['lenAs', 'link']) if (typeof x[f] === 'string') c[f] = x[f];
    if (info.design) c.lenAs = c.link = '';
    if (c.lenAs && (!(s.dims || s.leaf === 'string') || !sized(other(c.lenAs)))) c.lenAs = '';
    if (c.link) { const [k, name] = c.link.split(':'), o = other(name); if (!linkFits(k, s, o)) c.link = ''; }
    return c;
  });
  order(out.params);
  for (const s of out.params) if (s.dims === 2 && s.matrix === 'square' && Math.max(s.len[0], s.inner[0]) > Math.min(s.len[1], s.inner[1])) fail(`"${s.name}" cannot be square: its row count and row length limits do not overlap.`);
  return out;
}
const sized = (o) => !!o && o.node !== 'TreeNode' && (o.dims > 0 || o.leaf === 'string');
function linkFits(kind, s, o) {
  if (!o || s.node || !Object.hasOwn(LINKS, kind)) return false;
  if (kind === 'below' || kind === 'to') return s.leaf === 'integer' && !o.dims && o.leaf === 'integer';
  if (kind === 'element') return o.dims > 0 && o.leaf === s.leaf;
  if (kind === 'pair') return ['integer', 'long'].includes(s.leaf) && o.dims > 0 && ['integer', 'long'].includes(o.leaf);
  return s.leaf === 'integer' && sized(o) && (kind === 'index' || !s.dims);
}
/** Parameters in the order they must be made: a linked one comes after the one it depends on. */
function order(params) {
  const done = [], busy = new Set(), visit = (s) => {
    if (!s || done.includes(s)) return;
    if (busy.has(s)) fail(`"${s.name}" depends on itself through its links. Remove one of them.`);
    busy.add(s);
    for (const n of [s.lenAs, s.link.split(':')[1]]) if (n) visit(params.find((p) => p.name === n));
    done.push(s);
  };
  params.forEach(visit);
  return done;
}

// ---------- making cases ----------
const sizeOf = (v) => v.length;
const flat = (v) => (Array.isArray(v) ? v.flat(2).filter((x) => x !== null) : [v]);
const cmp = (a, b) => { if (Array.isArray(a)) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; } return a.length - b.length; } return a < b ? -1 : a > b ? 1 : 0; };
const numeric = (s) => ['integer', 'long', 'double'].includes(s.leaf);
function pickLength(r, [a, b], st, grow) { const top = Math.max(a, Math.min(b, st.size)); return r.int(a, a + Math.ceil((top - a) * grow)); }
/** The values one case may use. Half of the cases use a narrow window, which gives many equal values. */
function windowOf(s, r, st, wide) {
  let [lo, hi] = s.val;
  if (wide) return [lo, hi];
  const w = st.max - st.min;
  let a = Math.max(lo, st.min), b = Math.min(hi, st.max);
  if (a > b) { if (lo > st.max) { a = lo; b = Math.min(hi, lo + w); } else { b = hi; a = Math.max(lo, hi - w); } }
  if (r.chance(.5) && Number.isInteger(a) && Number.isInteger(b)) { const n = r.int(0, Math.min(b - a, st.size + 2)); a = r.int(a, b - n); b = a + n; }
  return [a, b];
}
function maker(st, r, grow, env = {}) {
  const wide = st.extreme && r.chance(.3), wins = new Map(), sets = new Map();
  const win = (s) => { if (!wins.has(s)) wins.set(s, windowOf(s, r, st, wide)); return wins.get(s); };
  const chars = (s) => { if (!sets.has(s)) { const all = [...s.alphabet]; sets.set(s, r.chance(.6) ? r.shuffle(all).slice(0, r.int(1, Math.min(4, all.length))) : all); } return sets.get(s); };
  function linked(s) {
    const [k, name] = s.link.split(':'), x = env[name];
    if (k === 'index') return r.int(0, Math.max(0, sizeOf(x) - 1));
    if (k === 'length') return sizeOf(x);
    if (k === 'upto') return r.int(Math.min(1, sizeOf(x)), sizeOf(x));
    if (k === 'below') return r.int(0, Math.max(0, x - 1));
    if (k === 'to') return r.int(Math.min(1, x), Math.max(1, x));
    const f = flat(x);
    if (k === 'element') return f.length ? r.pick(f) : undefined;
    if (f.length < 2) return undefined;
    const i = r.int(0, f.length - 1), j = r.int(0, f.length - 2), v = f[i] + f[j < i ? j : j + 1];
    return s.leaf === 'integer' ? clamp(v, -INT, INT - 1) : v;
  }
  function leaf(s, [lo, hi]) {
    if (s.link) { const v = linked(s); if (v !== undefined) return v; }
    if (s.leaf === 'boolean') return r.chance(.5);
    if (s.leaf === 'character') return r.pick(chars(s));
    if (s.leaf === 'string') { const n = !s.dims && s.lenAs ? sizeOf(env[s.lenAs]) : pickLength(r, s.chars, st, grow), c = chars(s); return Array.from({ length: n }, () => r.pick(c)).join(''); }
    if (wide && r.chance(.4)) return r.pick([lo, hi]);
    return s.leaf === 'double' ? clamp(Math.round((lo + r.unit() * (hi - lo)) * 100) / 100, lo, hi) : r.int(lo, hi);
  }
  /** n values, all different when asked. Fewer than n only when that many do not exist and `least` allows it. */
  function many(s, n, distinct, make, least = n) {
    if (!distinct) return Array.from({ length: n }, make);
    const seen = new Set(), out = [];
    for (let tries = 0; out.length < n && tries < 60 * (n + 1); tries++) { const v = make(tries), k = JSON.stringify(v); if (!seen.has(k)) { seen.add(k); out.push(v); } }
    if (out.length < least) fail(`Could not make ${least} different values for "${s.name}". Allow more values or a shorter length.`);
    return out;
  }
  function line(s, n, distinct, least) {
    if (!distinct || !['integer', 'long'].includes(s.leaf) || s.link) {
      let c = 0; // widen the letters and text length little by little when the first choice has too few combinations
      return many(s, n, distinct, () => { if (distinct && ++c > 20 && !s.link) { sets.set(s, [...s.alphabet]); if (s.leaf === 'double') return leaf(s, s.val); if (c > 200 && s.leaf === 'string') return Array.from({ length: r.int(s.chars[0], Math.max(s.chars[0], Math.min(s.chars[1], st.size + 2))) }, () => r.pick([...s.alphabet])).join(''); } return leaf(s, win(s)); }, least);
    }
    let [lo, hi] = win(s);
    n = Math.min(n, s.val[1] - s.val[0] + 1);
    if (n < least) fail(`"${s.name}" needs ${least} different values, but only ${s.val[1] - s.val[0] + 1} are allowed.`);
    if (hi - lo + 1 < n) { hi = Math.min(s.val[1], lo + n - 1); lo = Math.max(s.val[0], hi - n + 1); }
    if (hi - lo < 4 * n) return r.shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, n);
    return many(s, n, true, () => leaf(s, [lo, hi]));
  }
  function value(s) {
    if (!s.dims) return leaf(s, win(s));
    const fixed = !!s.lenAs;
    let n = fixed ? sizeOf(env[s.lenAs]) : pickLength(r, s.len, st, grow), v;
    if (s.node === 'TreeNode') return grown(s, n);
    if (s.dims === 1) {
      if (s.permutation && numeric(s)) return r.shuffle(Array.from({ length: n }, (_, i) => s.val[0] + i));
      v = line(s, n, s.distinct, fixed ? n : s.len[0]);
    } else {
      let cols = pickLength(r, s.inner, st, grow);
      if (s.matrix === 'square') { const lim = [Math.max(s.len[0], s.inner[0]), Math.min(s.len[1], s.inner[1])]; if (!fixed) n = pickLength(r, lim, st, grow); cols = n; }
      const row = () => { const c = s.matrix === 'free' ? pickLength(r, s.inner, st, grow) : cols, x = line(s, c, s.rows === 'strict' || s.rows === 'distinct', s.matrix === 'free' ? s.inner[0] : c); return s.rows === 'asc' || s.rows === 'strict' ? x.sort(cmp) : x; };
      v = many(s, n, s.distinct, row, fixed ? n : s.len[0]);
    }
    if (s.order !== 'any') { v.sort(cmp); if (s.order === 'desc') v.reverse(); }
    return v;
  }
  function grown(s, n) {
    if (!n) return [];
    const vals = line(s, n, s.distinct || s.bst, s.len[0]), root = {}, open = [[root, 'l'], [root, 'r']], all = [root], chain = r.chance(.25);
    while (all.length < vals.length) { const [p, side] = open.splice(chain ? r.int(Math.max(0, open.length - 2), open.length - 1) : r.int(0, open.length - 1), 1)[0], x = {}; p[side] = x; all.push(x); open.push([x, 'l'], [x, 'r']); }
    const target = s.bst ? inorder(root) : all;
    if (s.bst) vals.sort(cmp);
    target.forEach((x, i) => { x.v = vals[i]; });
    return treeOut(root);
  }
  return { value };
}
function inorder(t) { const out = [], st = []; while (t || st.length) { while (t) { st.push(t); t = t.l; } t = st.pop(); out.push(t); t = t.r; } return out; }
function treeOut(root) {
  const out = [], q = [root];
  for (let i = 0; i < q.length; i++) { const x = q[i]; out.push(x ? x.v : null); if (x) q.push(x.l, x.r); }
  while (out.length && out.at(-1) === null) out.pop();
  return out;
}
function treeIn(a) {
  if (!a.length || a[0] === null) return null;
  const root = { v: a[0] }, q = [root];
  for (let i = 1, j = 0; i < a.length; j++) for (const side of ['l', 'r']) { if (i < a.length && a[i] !== null) q.push(q[j][side] = { v: a[i] }); i++; }
  return root;
}
/** Case k as plain values. For class design problems: { ops, args }. */
function makeCase(problem, st, k) {
  const r = rng(st.seed, k), grow = Math.min(1, (k + 1) / RAMP);
  if (!problem.meta.classname) { const env = {}, m = maker(st, r, grow, env); for (const s of order(st.params)) env[s.name] = m.value(s); return st.params.map((s) => env[s.name]); }
  const meta = problem.meta, m = maker(st, r, grow), args = (p) => (p || []).map((x) => m.value(specOf(st, x)));
  const ops = [meta.classname], list = [args(meta.constructor?.params)];
  let held = 0;
  for (let n = r.int(1, Math.max(1, Math.ceil(st.size * 2 * grow))); n > 0; n--) {
    const can = meta.methods.filter((x) => held > 0 || !['removes', 'needs'].includes(st.roles[x.name]));
    if (!can.length) break;
    const x = r.pick(can), role = st.roles[x.name];
    held += role === 'adds' ? 1 : role === 'removes' ? -1 : 0;
    ops.push(x.name); list.push(args(x.params));
  }
  return { ops, args: list };
}
const specOf = (st, p) => st.params.find((s) => s.name === p.name && s.type === p.type);
const text = (s, v) => (Array.isArray(v) ? '[' + v.map((x) => text(s, x)).join(',') + ']' : v === null ? 'null' : s.leaf === 'double' ? (Number.isInteger(v) ? v.toFixed(1) : String(v)) : typeof v === 'number' ? String(v + 0) : JSON.stringify(v));
/** The input lines of a case, written the way LeetCode shows them. */
function toLines(problem, st, c) {
  if (!problem.meta.classname) return st.params.map((s, i) => text(s, c[i]));
  const ps = (i) => (i ? problem.meta.methods.find((m) => m.name === c.ops[i]).params : problem.meta.constructor?.params) || [];
  return [JSON.stringify(c.ops), '[' + c.args.map((a, i) => '[' + a.map((v, j) => text(specOf(st, ps(i)[j]), v)).join(',') + ']').join(',') + ']'];
}

// ---------- checking a case against the limits (used while shrinking) ----------
function valid(problem, st, c) {
  if (problem.meta.classname) {
    let held = 0;
    for (let i = 0; i < c.ops.length; i++) {
      const m = i ? problem.meta.methods.find((x) => x.name === c.ops[i]) : problem.meta.constructor, role = i ? st.roles[c.ops[i]] : 'any';
      if ((role === 'removes' || role === 'needs') && !held) return false;
      held += role === 'adds' ? 1 : role === 'removes' ? -1 : 0;
      if (!(m?.params || []).every((p, j) => fits(specOf(st, p), c.args[i][j], {}))) return false;
    }
    return true;
  }
  const env = Object.fromEntries(st.params.map((s, i) => [s.name, c[i]]));
  return st.params.every((s) => fits(s, env[s.name], env));
}
function fits(s, v, env) {
  const inside = (n, [a, b]) => n >= a && n <= b, uniq = (a) => new Set(a.map((x) => JSON.stringify(x))).size === a.length, up = (a, strict) => a.every((x, i) => !i || (strict ? cmp(a[i - 1], x) < 0 : cmp(a[i - 1], x) <= 0));
  if (s.lenAs && sizeOf(v) !== sizeOf(env[s.lenAs])) return false;
  const [k, name] = s.link.split(':'), x = env[name], sum = k === 'pair' ? flat(x) : [];
  const ok = (e) => {
    if (s.leaf === 'string') return (s.lenAs && !s.dims) || inside(e.length, s.chars) ? [...e].every((c) => s.alphabet.includes(c)) : false;
    if (s.leaf === 'character') return s.alphabet.includes(e);
    if (!numeric(s)) return true;
    if (k === 'index') return e >= 0 && e < Math.max(1, sizeOf(x));
    if (k === 'length') return e === sizeOf(x);
    if (k === 'upto') return e >= Math.min(1, sizeOf(x)) && e <= sizeOf(x);
    if (k === 'below') return e >= 0 && e < Math.max(1, x);
    if (k === 'to') return e >= Math.min(1, x) && e <= Math.max(1, x);
    if (k === 'element') { const f = flat(x); return !f.length ? inside(e, s.val) : f.includes(e); }
    if (k === 'pair') return sum.length < 2 ? inside(e, s.val) : sum.some((a, i) => sum.some((b, j) => i !== j && a + b === e));
    return s.permutation || inside(e, s.val);
  };
  if (!s.dims) return ok(v);
  if (s.node === 'TreeNode') { const f = flat(v); return inside(f.length, s.len) && f.every(ok) && (!(s.distinct || s.bst) || uniq(f)) && (!s.bst || up(inorder(treeIn(v)).map((n) => n.v), true)); }
  if (!s.lenAs && !inside(v.length, s.len)) return false;
  if (s.dims === 1 && s.permutation && numeric(s)) return [...v].sort(cmp).every((e, i) => e === s.val[0] + i);
  if (!flat(v).every(ok) || (s.distinct && !uniq(v)) || (s.order === 'asc' && !up(v)) || (s.order === 'desc' && !up([...v].reverse()))) return false;
  if (s.dims === 1) return true;
  if (s.matrix === 'square' && v.some((row) => row.length !== v.length)) return false;
  if (s.matrix === 'rect' && v.some((row) => row.length !== v[0].length)) return false;
  return v.every((row) => inside(row.length, s.inner) && (s.rows === 'any' || uniq(row) || s.rows === 'asc') && (s.rows === 'asc' ? up(row) : s.rows !== 'strict' || up(row, true)));
}

// ---------- smaller versions of a failing case ----------
const cuts = (n) => { const out = []; for (let w = Math.ceil(n / 2); w >= 1; w = w === 1 ? 0 : Math.ceil(w / 2)) for (let i = 0; i < n; i += w) out.push([i, Math.min(n, i + w)]); return out; };
const without = (v, [a, b]) => (typeof v === 'string' ? v.slice(0, a) + v.slice(b) : [...v.slice(0, a), ...v.slice(b)]);
const toward = (v, lo, hi) => { const zero = clamp(0, lo, hi), out = new Set([zero, clamp(1, lo, hi), Math.trunc(v / 2), v - Math.sign(v)]); return [...out].filter((x) => Math.abs(x) < Math.abs(v) && x >= lo && x <= hi || (x === zero && x !== v && Math.abs(x) <= Math.abs(v))); };
function* smallerLeaf(s, v) {
  if (s.leaf === 'string') { for (const c of cuts(v.length)) yield without(v, c); const a = s.alphabet[0]; for (let i = 0; i < v.length; i++) if (v[i] !== a) yield v.slice(0, i) + a + v.slice(i + 1); }
  else if (s.leaf === 'character') { if (v !== s.alphabet[0]) yield s.alphabet[0]; } else if (s.leaf === 'boolean') { if (v) yield false; } else yield* toward(v, ...s.val);
}
function* smallerValue(s, v) {
  if (!s.dims) { yield* smallerLeaf(s, v); return; }
  if (s.node === 'TreeNode') {
    const nodesOf = () => { const t = treeIn(v), all = []; const q = [t]; for (const x of q) if (x) { all.push(x); q.push(x.l, x.r); } return [t, all]; }, n = nodesOf()[1].length;
    for (let i = 0; i < n; i++) for (const how of ['cut', 'l', 'r']) {
      const [t, all] = nodesOf(), x = all[i], by = how === 'cut' ? undefined : x[how];
      if (how !== 'cut' && !by) continue;
      if (x === t) { yield by ? treeOut(by) : []; continue; }
      const p = all.find((y) => y.l === x || y.r === x); p[p.l === x ? 'l' : 'r'] = by; yield treeOut(t);
    }
    for (let i = 0; i < v.length; i++) if (v[i] !== null) for (const y of toward(v[i], ...s.val)) yield v.with(i, y);
    return;
  }
  for (const c of cuts(v.length)) yield without(v, c);
  if (s.dims === 2) {
    const cols = Math.max(0, ...v.map((r) => r.length));
    if (s.matrix === 'square') for (let i = 0; i < v.length; i++) yield without(v, [i, i + 1]).map((r) => without(r, [i, i + 1]));
    if (s.matrix === 'rect') for (const c of cuts(cols)) yield v.map((r) => without(r, c));
    if (s.matrix === 'free') for (let i = 0; i < v.length; i++) for (const c of cuts(v[i].length)) yield v.with(i, without(v[i], c));
    for (let i = 0; i < v.length; i++) for (let j = 0; j < v[i].length; j++) for (const y of smallerLeaf(s, v[i][j])) yield v.with(i, v[i].with(j, y));
  } else {
    for (let i = 0; i < v.length; i++) for (const y of smallerLeaf(s, v[i])) yield v.with(i, y);
    if (numeric(s) && v.length) { const d = Math.min(...v) - clamp(0, ...s.val); if (d > 0) yield v.map((x) => x - d); }
  }
}
function* smaller(problem, st, c) {
  if (problem.meta.classname) {
    const n = c.ops.length - 1;
    for (const [a, b] of cuts(n)) yield { ops: without(c.ops, [a + 1, b + 1]), args: without(c.args, [a + 1, b + 1]) };
    for (let i = 0; i <= n; i++) { const ps = (i ? problem.meta.methods.find((m) => m.name === c.ops[i]).params : problem.meta.constructor?.params) || []; for (let j = 0; j < ps.length; j++) for (const y of smallerValue(specOf(st, ps[j]), c.args[i][j])) yield { ops: c.ops, args: c.args.with(i, c.args[i].with(j, y)) }; }
    return;
  }
  const at = (n) => st.params.findIndex((s) => s.name === n);
  // Parameters of equal length lose the same positions together.
  for (const s of st.params) {
    const mates = st.params.filter((x) => x.lenAs === s.name);
    if (mates.length) for (const cut of cuts(sizeOf(c[at(s.name)]))) yield repair(st, c.map((v, i) => (st.params[i] === s || mates.includes(st.params[i]) ? without(v, cut) : v)));
  }
  for (let i = 0; i < c.length; i++) for (const y of smallerValue(st.params[i], c[i])) yield repair(st, c.with(i, y));
}
/** After a cut: lengths, indexes and permutations follow the smaller input. */
function repair(st, c) {
  const env = Object.fromEntries(st.params.map((s, i) => [s.name, c[i]])), out = [...c];
  st.params.forEach((s, i) => {
    const [k, name] = s.link.split(':'), x = env[name], fix = (e) => (k === 'length' ? sizeOf(x) : k === 'index' ? clamp(e, 0, Math.max(0, sizeOf(x) - 1)) : k === 'upto' ? clamp(e, Math.min(1, sizeOf(x)), sizeOf(x)) : k === 'below' ? clamp(e, 0, Math.max(0, x - 1)) : k === 'to' ? clamp(e, Math.min(1, x), Math.max(1, x)) : e);
    if (['length', 'index', 'upto', 'below', 'to'].includes(k)) out[i] = Array.isArray(c[i]) ? c[i].map((e) => (Array.isArray(e) ? e.map(fix) : fix(e))) : fix(c[i]);
    if (s.permutation && s.dims === 1 && numeric(s)) { const sorted = [...c[i]].sort(cmp); out[i] = c[i].map((e) => s.val[0] + sorted.indexOf(e)); }
  });
  return out;
}

// ---------- comparing answers ----------
/** Reads an answer but keeps every number as text, so 64-bit results are compared exactly. */
function readAnswer(t) {
  const tokens = String(t).match(/"(?:[^"\\]|\\.)*"|[[\],]|[^\s[\],"]+/g) || []; let i = 0;
  const one = () => {
    const x = tokens[i++];
    if (x === '[') { const out = []; while (i < tokens.length && tokens[i] !== ']') { if (tokens[i] === ',') { i++; continue; } out.push(one()); } i++; return out; }
    if (x?.startsWith('"')) { try { return { s: JSON.parse(x) }; } catch { return { s: x.slice(1, -1) }; } }
    return { n: String(x).toLowerCase() };
  };
  return one();
}
function sameAnswer(a, b, { compare = 'exact', type = '' } = {}) {
  const float = /double|float/.test(type), many = /ListNode|TreeNode/.test(type) && shapeOf(type).dims > (/TreeNode/.test(type) ? 0 : 1) && /\[\]|list</.test(type);
  const fix = (v) => (!Array.isArray(v) && v.n === 'null' && /^(ListNode|TreeNode)$/.test(type) ? [] : many && Array.isArray(v) ? v.map((x) => (x.n === 'null' ? [] : x)) : v);
  const key = (v) => (Array.isArray(v) ? '[' + v.map(key).join(',') + ']' : v.s !== undefined ? JSON.stringify(v.s) : v.n);
  const sorted = (v, deep) => (Array.isArray(v) ? (deep ? v.map((x) => sorted(x, true)) : [...v]).sort((x, y) => { const p = +x.n, q = +y.n; if (p === p && q === q && x.n && y.n && p !== q) return p - q; const k = key(x), l = key(y); return k < l ? -1 : k > l ? 1 : 0; }) : v);
  const eq = (x, y) => {
    if (Array.isArray(x) || Array.isArray(y)) return Array.isArray(x) && Array.isArray(y) && x.length === y.length && x.every((e, i) => eq(e, y[i]));
    if (x.s !== undefined || y.s !== undefined) return x.s === y.s;
    if (x.n === y.n) return true;
    if (/^-?\d+$/.test(x.n) && /^-?\d+$/.test(y.n) && !float) return BigInt(x.n) === BigInt(y.n);
    const p = Number(x.n), q = Number(y.n);
    return p === q || (float && Math.abs(p - q) <= 1e-5 * Math.max(1, Math.abs(q)));
  };
  let x = fix(readAnswer(a)), y = fix(readAnswer(b));
  if (compare !== 'exact') { x = sorted(x, compare === 'any'); y = sorted(y, compare === 'any'); }
  return eq(x, y);
}
const answerType = (meta) => (meta.classname ? ((meta.methods || []).some((m) => /double/.test(m.return?.type)) ? 'double' : '') : meta.return?.type === 'void' ? meta.params[meta.output?.paramindex ?? 0]?.type : meta.return?.type) || '';

// ---------- the reference solution ----------
const home = (dir) => path.join(dir, '.lc', 'stress');
const refFile = (dir, lang) => path.join(dir, REFS[lang]);
const bare = (code, lang) => (lang === 'python' ? code.replace(/#.*$/gm, '').replace(/\bpass\b/g, '') : code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')).replace(/\s+/g, '');
/** True while the file still holds only LeetCode's empty template. */
function isStub(problem, lang, file) {
  const src = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''), snip = problem.snippets[core.LANGS[lang].slug] || '';
  let code; try { code = core.submission(src); } catch { code = src; }
  code = bare(code, lang);
  return !code || code === bare(snip, lang);
}
/** Creates the reference file when it is missing. Never touches an existing one. */
function createReference(dir, lang) {
  if (!Object.hasOwn(REFS, lang)) fail('Unknown language.');
  const file = refFile(dir, lang);
  if (fs.existsSync(file)) return { file, created: false };
  fs.mkdirSync(home(dir), { recursive: true });
  const box = fs.mkdtempSync(path.join(home(dir), 'new-'));
  try {
    fs.mkdirSync(path.join(box, '.lc'));
    fs.copyFileSync(path.join(dir, '.lc', 'problem.json'), path.join(box, '.lc', 'problem.json'));
    const c = lang === 'python' ? '#' : '//';
    const src = fs.readFileSync(core.addLanguage(box, lang), 'utf8').replace(/^package\s+([\w.]+);/m, 'package $1.reference;')
      .replace(new RegExp(`^.*${core.START}`, 'm'), (l) => `${c} REFERENCE for stress testing: write a simple version you trust, even if it is slow.\n${c} Throw an exception for an input that the problem does not allow.\n${l}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, src, { flag: 'wx' });
  } finally { fs.rmSync(box, { recursive: true, force: true }); }
  return { file, created: true };
}

// ---------- compiling and running both sides ----------
/** The compiled helpers are shared with the normal runner through a folder link, so nothing is compiled twice. */
function shareHelpers(dir) {
  const real = path.join(path.dirname(dir), 'lc'), link = path.join(home(dir), 'lc');
  fs.mkdirSync(real, { recursive: true }); fs.mkdirSync(home(dir), { recursive: true });
  try {
    const s = fs.lstatSync(link, { throwIfNoEntry: false });
    if (s && !s.isSymbolicLink()) return;
    if (s) { let to = ''; try { to = fs.realpathSync(link); } catch { /* the target moved */ } if (to === fs.realpathSync(real)) return; fs.unlinkSync(link); }
    fs.symlinkSync(real, link, 'junction');
  } catch { /* without a link the helpers are simply compiled here */ }
}
const boxOf = (dir, side) => path.join(home(dir), side);
function clear(dir, side) {
  try { fs.rmSync(boxOf(dir, side), { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }); } catch { fail('The last stress test files are still in use. Wait a moment and try again. If another VS Code window is testing this problem, stop it there.'); }
}
async function prepare(dir, side, lang, source, cppCompiler) {
  const box = boxOf(dir, side), info = path.join(box, '.lc'), name = core.LANGS[lang].file;
  clear(dir, side);
  fs.mkdirSync(info, { recursive: true });
  fs.copyFileSync(path.join(dir, '.lc', 'problem.json'), path.join(info, 'problem.json'));
  let src = fs.readFileSync(source, 'utf8').replace(/^\uFEFF/, '');
  // The class lives in a private package named after its folder. Line numbers stay the same.
  if (lang === 'java') src = /^[ \t]*package\s+[\w.]+\s*;/m.test(src) ? src.replace(/^[ \t]*package\s+[\w.]+\s*;/m, `package ${side};`) : `package ${side}; ${src}`;
  fs.writeFileSync(path.join(box, name), src);
  fs.writeFileSync(path.join(box, 'tests.txt'), '0\n=> ?\n');
  const shown = path.relative(dir, source), tidy = (t) => String(t).replaceAll(path.join(box, name), shown).replaceAll(path.join(box, name).replace(/\\/g, '/'), shown).replace(/[^\s"(]*[\\/]\.\.[\\/]solution\.cpp/g, shown);
  try { return { ...(await core.build(box, lang, { cppCompiler })), box, tidy, lang, name: shown }; } catch (e) { if (e.detail) e.detail = tidy(e.detail); throw Object.assign(e, { side }); }
}
/** Ends a program that this module started, with anything it started itself. */
function kill(p) {
  if (p.exitCode !== null || p.signalCode !== null || !p.pid) return;
  if (process.platform !== 'win32') { p.kill('SIGKILL'); return; }
  spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on('error', () => p.kill()).on('exit', () => p.kill());
}
/** Runs all inputs in one process. onResult(i, {status, text, log, ms}) is called as answers arrive. */
function launch(b, inputs, limit, onResult) {
  fs.writeFileSync(b.casesFile ||= b.args.find((a) => path.basename(a) === 'cases.txt'), inputs.map((l) => '#CASE\n' + l.join('\n') + '\n').join(''));
  const p = spawn(b.cmd, b.args, { cwd: b.box, env: { ...process.env, ...b.env }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let got = 0, buf = '', log = '', err = '', why = '', timer, killed = false;
  const stop = (w) => { if (!killed) { killed = true; why = w; clearTimeout(timer); kill(p); } };
  const arm = (extra = 0) => { clearTimeout(timer); if (!killed) timer = setTimeout(() => stop('timeout'), limit + extra); };
  arm(3000);
  p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
  p.stdout.on('data', (d) => {
    if (killed) return;
    buf += d;
    for (let i; (i = buf.indexOf('\n')) >= 0 && !killed;) {
      const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1);
      const m = /^@@CASE (\d+) ([\d.]+) (OK|ERR) (.*)$/.exec(line);
      if (!m || +m[1] !== got) { if (log.length < 4000) log += line.slice(0, 1000) + '\n'; continue; }
      let t = m[4]; if (m[3] === 'ERR') { try { t = JSON.parse(t); } catch { /* keep the raw text */ } t = b.tidy(t); }
      const r = { status: m[3] === 'OK' ? 'ok' : 'error', text: t, log: log.trim(), ms: +m[2] };
      log = ''; if (++got === inputs.length) clearTimeout(timer); else arm();
      onResult(got - 1, r);
    }
    if (buf.length > 3e7) stop('output');
  });
  p.stderr.on('data', (d) => { if (err.length < 20000) err += d; });
  const done = new Promise((resolve, reject) => {
    p.on('error', (e) => { clearTimeout(timer); reject(new Error(`Could not start ${b.cmd}: ${e.message}`)); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (got < inputs.length && why !== 'stop') onResult(got, why === 'timeout' ? { status: 'timeout', text: `No answer after ${limit} ms.`, log: log.trim(), ms: null, dead: true }
        : { status: 'crash', text: why === 'output' ? 'It printed far too much text.' : b.tidy(err.trim().slice(-3000)) || `The program stopped with exit code ${code} (often a bad index, a null pointer or endless recursion).`, log: log.trim(), ms: null, dead: true });
      resolve({ code, why, err: b.tidy(err.trim().slice(-3000)) });
    });
  });
  return { stop: () => stop('stop'), done };
}
/** Starts a side once without cases. Antivirus checks of a new program, and mistakes that stop it from loading, show up here and not as a slow first case. */
async function warm(b, signal) {
  const h = launch(b, [], 60000, () => {}), halt = () => h.stop();
  signal?.addEventListener('abort', halt); if (signal?.aborted) halt();
  try { const r = await h.done; if (r.why === 'timeout') fail(`${b.name} did not start within a minute.`); if (r.code && !r.why) throw Object.assign(new Error('Could not load'), { detail: r.err || `It stopped with exit code ${r.code} before the first case.`, side: path.basename(b.box) }); } finally { signal?.removeEventListener('abort', halt); }
}
/** Runs both sides together. visit(i, reference, mine) returns true to stop. Resolves to the number of cases looked at. */
async function together(sides, inputs, limit, signal, visit) {
  const res = [[], []]; let at = 0, end = false, runs = [];
  const halt = () => { end = true; runs.forEach((r) => r.stop()); };
  const step = () => { while (!end && res[0][at] && res[1][at]) { const [a, b] = [res[0][at], res[1][at]]; at++; if (visit(at - 1, a, b) || a.dead || b.dead) halt(); } };
  if (signal?.aborted) return 0;
  signal?.addEventListener('abort', halt);
  try {
    runs = sides.map((b, s) => launch(b, inputs, limit, (i, r) => { res[s][i] = r; step(); }));
    if (end) runs.forEach((r) => r.stop());
    const all = await Promise.allSettled(runs.map((r) => r.done.catch((e) => { halt(); throw e; })));
    const bad = all.find((x) => x.status === 'rejected'); if (bad) throw bad.reason;
  } finally { signal?.removeEventListener('abort', halt); }
  return at;
}
function judge(ref, mine, st, type) {
  if (ref.status !== 'ok') return { kind: 'reference', why: ref.status, text: ref.text };
  if (mine.status !== 'ok') return { kind: mine.status };
  return sameAnswer(mine.text, ref.text, { compare: st.compare, type }) ? null : { kind: 'fail' };
}

let last = Promise.resolve(); // compiling cannot be interrupted, so the next run waits for a stopped one
/**
 * Compiles both sides once, then runs growing batches until something differs.
 * Resolves to { kind: 'pass' | 'fail' | 'error' | 'crash' | 'timeout' | 'reference' | 'compile' | 'stopped', ... }.
 * `replay` is a saved failure: its own input is tried first.
 */
async function run(o) {
  const before = last; let free; last = new Promise((r) => { free = r; });
  await before;
  try { return await go(o); } finally { free(); }
}
async function go({ dir, lang, ref, settings: st, cppCompiler, onProgress = () => {}, signal, replay, shrinkMs = 8000 }) {
  const problem = core.readProblem(dir), type = answerType(problem.meta), started = Date.now(), base = { seed: st.seed, total: st.count };
  const mineFile = path.join(dir, core.LANGS[lang].file), theirs = refFile(dir, ref);
  if (!fs.existsSync(mineFile)) fail(`There is no ${core.LANGS[lang].label} solution for this problem yet.`);
  if (!fs.existsSync(theirs)) fail('Create the reference solution first.');
  if (isStub(problem, ref, theirs)) fail(`The reference (${REFS[ref]}) is still the empty template. Write a simple solution you trust in it, even a slow one.`);
  if (isStub(problem, lang, mineFile)) fail(`Your solution (${core.LANGS[lang].file}) is still the empty template.`);
  const stopped = (done, extra) => ({ ...base, kind: 'stopped', done, ms: Date.now() - started, ...extra });
  if (signal?.aborted) return stopped(0);
  onProgress({ phase: 'compile', done: 0, total: st.count });
  let sides;
  shareHelpers(dir);
  try {
    try {
      const a = () => prepare(dir, 'reference', ref, theirs, cppCompiler), b = () => prepare(dir, 'mine', lang, mineFile, cppCompiler);
      if (lang === ref) { const x = await a(); if (signal?.aborted) return stopped(0); sides = [x, await b()]; } else { const two = await Promise.allSettled([a(), b()]), bad = two.find((x) => x.status === 'rejected'); if (bad) throw bad.reason; sides = two.map((x) => x.value); }
      for (const b of sides) await warm(b, signal);
    } catch (e) { if (e.detail) return { ...base, kind: 'compile', side: e.side === 'mine' ? 'solution' : 'reference', file: e.side === 'mine' ? core.LANGS[lang].file : REFS[ref], detail: e.detail, done: 0 }; throw e; }
    if (signal?.aborted) return stopped(0);

    const warnings = [];
    // The reference should agree with the answers already in tests.txt.
    let known = []; try { known = core.readTests(dir).filter((c) => c.expected && c.expected !== '?').slice(0, 20); } catch { /* no tests.txt */ }
    if (known.length) {
      const h = launch(sides[0], known.map((c) => c.input), st.limit, (i, r) => { if (!warnings.length && (r.status !== 'ok' || !sameAnswer(r.text, known[i].expected, { compare: st.compare, type }))) warnings.push(`Check the reference: for ${known[i].input.join(' , ').slice(0, 200)} it ${r.status === 'ok' ? `answers ${r.text.slice(0, 200)}` : 'fails'}, but tests.txt expects ${known[i].expected.slice(0, 200)}.`); });
      const halt = () => h.stop(); signal?.addEventListener('abort', halt); await h.done; signal?.removeEventListener('abort', halt);
      if (signal?.aborted) return stopped(0);
    }
    const describeRun = (v, i, input, r, m) => ({ ...base, kind: v.kind, why: v.why, case: i + 1, input, expected: r.status === 'ok' ? r.text : '', actual: m.status === 'ok' || v.kind !== 'reference' ? m.text : '', message: v.text || '', log: (v.kind === 'reference' ? r : m).log, warnings });
    if (replay) {
      let hit; await together(sides, [replay.input], st.limit, signal, (_, r, m) => { const v = judge(r, m, st, type); if (v) hit = describeRun(v, replay.case - 1, replay.input, r, m); });
      if (hit) return { ...hit, replayed: 'fails', done: 0, ms: Date.now() - started };
      if (signal?.aborted) return stopped(0);
    }
    let next = 0, size = 20, skipped = 0, found = null, tick = 0; const running = Date.now();
    while (next < st.count && !found) {
      const from = next, cases = Array.from({ length: Math.min(size, st.count - from) }, (_, i) => makeCase(problem, st, from + i)), inputs = cases.map((c) => toLines(problem, st, c));
      const seen = await together(sides, inputs, st.limit, signal, (i, r, m) => {
        const v = judge(r, m, st, type);
        if (v?.kind === 'reference' && v.why === 'error' && st.skip) skipped++;
        else if (v) { found = { ...describeRun(v, from + i, inputs[i], r, m), value: cases[i] }; return true; }
        if (Date.now() - tick > 80) { tick = Date.now(); onProgress({ phase: 'run', done: from + i + 1, total: st.count, skipped, ms: tick - running }); }
        return false;
      });
      next = from + seen; size = Math.min(250, size * 2);
      if (signal?.aborted && !found) return stopped(next, { skipped, warnings });
      if (!seen) fail('The programs ended without an answer. Try again.');
    }
    const end = () => ({ skipped, ms: Date.now() - started });
    if (!found) return { ...base, kind: 'pass', done: next, warnings, replayed: replay ? 'fixed' : undefined, ...end() };
    const { value, ...first } = found;
    if (found.kind === 'reference') return { ...first, done: found.case - 1, ...end() };
    onProgress({ phase: 'shrink', done: found.case, total: st.count, skipped });
    const small = await shrink(problem, st, sides, type, first, value, signal, shrinkMs);
    return { ...first, ...small, done: found.case - 1, original: first.input, language: lang, reference: ref, ...end() };
  } finally { for (const s of ['mine', 'reference']) try { clear(dir, s); } catch { /* cleared at the next start */ } }
}
/** Tries smaller inputs, many per process, while they still fail in the same way. */
async function shrink(problem, st, sides, type, first, value, signal, budget) {
  const until = Date.now() + budget;
  let best = null, cur = value;
  const attempt = async (list) => {
    let hit = null;
    const inputs = list.map((c) => toLines(problem, st, c));
    const n = await together(sides, inputs, st.limit, signal, (i, r, m) => { if (judge(r, m, st, type)?.kind !== first.kind) return false; hit = { value: list[i], input: inputs[i], expected: r.text, actual: m.text, log: m.log }; return true; });
    return { hit, n };
  };
  const alone = await attempt([value]);
  if (!alone.hit) return signal?.aborted ? {} : { alone: false }; // only fails after other cases: something is kept between them
  best = alone.hit;
  for (let better = true; better && Date.now() < until && !signal?.aborted;) {
    better = false;
    const seen = new Set([JSON.stringify(cur)]); let list = [], size = 12;
    const flush = async () => { while (list.length && !better && Date.now() < until && !signal?.aborted) { const { hit, n } = await attempt(list); if (hit) { best = hit; cur = hit.value; better = true; } else list = list.slice(Math.max(1, n)); } list = []; size = Math.min(150, size * 2); };
    for (const c of smaller(problem, st, cur)) {
      const k = JSON.stringify(c); if (seen.has(k) || !valid(problem, st, c)) continue;
      seen.add(k); list.push(c);
      if (list.length >= size) { await flush(); if (better || Date.now() >= until || signal?.aborted) break; }
    }
    if (!better) await flush();
  }
  const { value: _, ...out } = best;
  return out;
}

// ---------- saved failures, settings and tests.txt ----------
const failuresDir = (dir) => path.join(home(dir), 'failures');
function saveFailure(dir, out, settings, now = new Date()) {
  const p = core.readProblem(dir), z = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${z(now.getMonth() + 1)}-${z(now.getDate())}_${z(now.getHours())}${z(now.getMinutes())}${z(now.getSeconds())}`;
  fs.mkdirSync(failuresDir(dir), { recursive: true });
  let file; for (let i = 0; !file || fs.existsSync(path.join(failuresDir(dir), file)); i++) file = `${stamp}_seed${out.seed}_case${out.case}${i ? '_' + i : ''}.json`;
  const rec = { seed: out.seed, case: out.case, kind: out.kind, input: out.input, expected: out.expected, actual: out.actual, original: out.original, alone: out.alone, log: out.log, language: out.language, reference: out.reference, date: now.toISOString(), problem: { id: p.id, slug: p.slug, title: p.title }, settings };
  store.write(path.join(failuresDir(dir), file), rec);
  return { file, ...rec };
}
/** Newest first. A damaged file is left out, never deleted. */
function failures(dir, limit = 50) {
  let names = []; try { names = fs.readdirSync(failuresDir(dir)).filter((f) => /^[\w-]+\.json$/.test(f)); } catch { return []; }
  const out = [];
  for (const file of names.sort().reverse()) { if (out.length >= limit) break; try { const r = store.read(path.join(failuresDir(dir), file), {}); if (Array.isArray(r.input) && r.input.every((x) => typeof x === 'string') && Number.isInteger(r.case)) out.push({ file, ...r }); } catch { /* skip */ } }
  return out.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
const lastFailure = (dir) => failures(dir, 1)[0] || null;
const loadSettings = (dir) => { try { return store.read(path.join(home(dir), 'settings.json'), {}); } catch { return {}; } };
function saveSettings(dir, data) { fs.mkdirSync(home(dir), { recursive: true }); store.write(path.join(home(dir), 'settings.json'), data); }
/** Adds a failure at the end of tests.txt unless the same input is there. Returns its number and the number of cases. */
function addToTests(dir, f) {
  const file = path.join(dir, 'tests.txt'), old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '', cases = old ? core.readTests(dir) : [];
  const key = (l) => JSON.stringify(l.map((x) => { try { return JSON.stringify(JSON.parse(x)); } catch { return x.trim(); } }));
  const at = cases.findIndex((c) => key(c.input) === key(f.input));
  if (at >= 0) return { added: false, number: at + 1, total: cases.length };
  const lines = old.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')), eol = old.includes('\r\n') ? '\r\n' : '\n';
  const open = lines.length && !lines.at(-1).startsWith('=>') ? '=> ?\n' : ''; // finish a last case that has no answer line
  fs.appendFileSync(file, `${old && !old.endsWith('\n') ? '\n' : ''}${open}\n# stress test, seed ${f.seed}, case ${f.case}\n${f.input.join('\n')}\n=> ${f.expected || '?'}\n`.replace(/\n/g, eol));
  return { added: true, number: cases.length + 1, total: cases.length + 1 };
}

module.exports = { REFS, LINKS, RAMP, rng, shapeOf, describe, readConstraints, sanitize, linkFits, makeCase, toLines, valid, smaller, sameAnswer, createReference, refFile, isStub, run, saveFailure, failures, last: lastFailure, loadSettings, saveSettings, addToTests, sized, home };
