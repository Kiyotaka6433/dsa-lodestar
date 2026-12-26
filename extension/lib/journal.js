// Mistake journal: validation and storage. No VS Code in here.
// File: .journal.json {entries:[{id,slug,problem,created,updated,tags,what,why,fix,case,code,resolved}]}. Fields this version does not know are kept.
'use strict';
const store = require('./store');

const TAGS = ['Off by one', 'Edge case', 'Wrong pattern', 'Overflow', 'Time limit', 'Misread problem', 'Null or empty', 'Wrong data structure', 'Greedy failed', 'State not reset'];
const LIMITS = { what: 200, fix: 1000, why: 3000, case: 4000, code: 20000, tag: 30, tags: 10 };
const NAMES = { what: 'What went wrong', fix: 'The rule', why: 'The reason', case: 'The failing case', code: 'The code' };
const TEXT = Object.keys(NAMES);
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x) => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : '');
const list = (x) => (Array.isArray(x) ? x : []);
const isSlug = (s) => typeof s === 'string' && /^[\w-]{1,200}$/.test(s);

function problemInfo(p) {
  if (!isSlug(p?.slug)) throw new Error('That is not a LeetCode problem.');
  return { slug: p.slug, id: str(p.id).slice(0, 40), title: (str(p.title) || p.slug).slice(0, 200), difficulty: ['Easy', 'Medium', 'Hard'].find((d) => d.toLowerCase() === str(p.difficulty).toLowerCase()) || '' };
}
function cleanTags(tags) {
  const out = [];
  for (const raw of list(tags)) {
    const t = str(raw).replace(/[\s\x00-\x1f]+/g, ' ').trim(), known = TAGS.find((k) => k.toLowerCase() === t.toLowerCase()) || t;
    if (!t || out.some((o) => o.toLowerCase() === known.toLowerCase())) continue;
    if (t.length > LIMITS.tag) throw new Error(`Tags can have at most ${LIMITS.tag} characters.`);
    out.push(known);
  }
  if (out.length > LIMITS.tags) throw new Error(`Use at most ${LIMITS.tags} tags.`);
  return out;
}
/** Checks what the user typed. Too long is an error, never a silent cut. */
function clean(input) {
  const out = {};
  for (const k of TEXT) {
    const s = str(input?.[k]).replace(/\r\n?/g, '\n').replace(/\x00/g, '');
    out[k] = k === 'what' ? s.replace(/\s+/g, ' ').trim() : k === 'code' || k === 'case' ? s.replace(/^\n+|\s+$/g, '') : s.trim();
    if (out[k].length > LIMITS[k]) throw new Error(`${NAMES[k]} is too long: ${out[k].length} of ${LIMITS[k]} characters.`);
  }
  if (!out.what) throw new Error('Write what went wrong first. One short line is enough.');
  return { ...out, tags: cleanTags(input?.tags) };
}

const EMPTY = { entries: [] };
function load(file) {
  const data = store.read(file, EMPTY);
  if (data.entries !== undefined && !Array.isArray(data.entries)) throw new Error(`${file} is damaged, so nothing was changed. Fix or rename that file, then try again.`);
  data.entries ||= [];
  return data;
}
function change(file, fn) { const data = load(file), out = fn(data.entries); store.write(file, data); return out; }
const at = (entries, id) => {
  const i = entries.findIndex((e) => isObj(e) && e.id === id);
  if (i < 0) throw new Error('That mistake is not in the journal any more.');
  return i;
};
const now = () => new Date().toISOString();

/** Creates the entry with this id, or updates it when it exists, so sending the same form twice makes one entry. */
function save(file, id, problem, input, { create = true } = {}) {
  if (typeof id !== 'string' || !/^[\w-]{1,80}$/.test(id)) throw new Error('This entry has no valid id.');
  const fields = clean(input), p = problemInfo(problem), { slug, ...info } = p;
  return change(file, (entries) => {
    const i = entries.findIndex((e) => isObj(e) && e.id === id), t = now();
    if (i < 0) {
      if (!create) throw new Error('That mistake was deleted. Undo the delete first, then save again.');
      const e = { id, slug, problem: info, created: t, updated: t, ...fields, resolved: false };
      entries.push(e);
      return e;
    }
    return Object.assign(entries[i], fields, { slug, problem: { ...(isObj(entries[i].problem) ? entries[i].problem : {}), ...info }, updated: t });
  });
}
const patch = (file, id, fields) => change(file, (entries) => Object.assign(entries[at(entries, id)], fields, { updated: now() }));
const setResolved = (file, id, resolved) => patch(file, id, { resolved: !!resolved });
/** Remembers when a mistake was last revisited, so the oldest ones come first next time. */
const seen = (file, id, resolved) => patch(file, id, { seen: now(), ...(resolved ? { resolved: true } : {}) });
function remove(file, id) { return change(file, (entries) => { const index = at(entries, id); return { index, entry: entries.splice(index, 1)[0] }; }); }
function restore(file, { index, entry }) {
  return change(file, (entries) => { if (!entries.some((e) => isObj(e) && e.id === entry.id)) entries.splice(Math.min(index, entries.length), 0, entry); return entry; });
}

/** Safe shape for the page, whatever is in the file. */
function view(e) {
  const p = isObj(e.problem) ? e.problem : {}, out = { id: str(e.id), slug: isSlug(e.slug) ? e.slug : '', created: str(e.created), updated: str(e.updated), seen: str(e.seen), resolved: e.resolved === true };
  for (const k of TEXT) out[k] = str(e[k]);
  out.tags = list(e.tags).filter((t) => typeof t === 'string' && t);
  out.problem = { slug: out.slug, id: str(p.id), title: str(p.title) || out.slug || 'Unknown problem', difficulty: ['Easy', 'Medium', 'Hard'].includes(p.difficulty) ? p.difficulty : '' };
  return out;
}
/** Newest first. */
function entries(file, slug) {
  return load(file).entries.map((e, i) => [e, i]).filter(([e]) => isObj(e) && e.id && (!slug || e.slug === slug))
    .map(([e, i]) => [view(e), i]).sort(([a, i], [b, j]) => (a.created < b.created ? 1 : a.created > b.created ? -1 : j - i)).map(([e]) => e);
}
function summary(all) {
  const n = new Map();
  for (const e of all) for (const t of new Set(e.tags)) n.set(t, (n.get(t) || 0) + 1);
  return { total: all.length, open: all.filter((e) => !e.resolved).length, topTags: [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8) };
}

/** First failure in a local test report (the text core.report writes), as a starting point for an entry. */
function fromRun(text) {
  if (typeof text !== 'string' || !text) return null;
  if (/^Compile error/.test(text)) return { what: 'It did not compile', case: text.split('\n').slice(1).join('\n').trim() };
  const lines = text.split('\n'), i = lines.findIndex((l) => /^(FAIL|ERROR|CRASH|TIMEOUT)  case \d+/.test(l));
  if (i < 0) return null;
  const [, kind, n] = /^(\w+)  case (\d+)/.exec(lines[i]), rest = lines.slice(i + 1), end = rest.findIndex((l) => !l);
  const part = (k) => (end < 0 ? rest : rest.slice(0, end)).filter((l) => l.startsWith(`  ${k}`)).map((l) => l.slice(7)).join('\n');
  // An error message can run over several lines, so take everything after "got".
  const g = rest.findIndex((l) => l.startsWith('  got  ')), stop = rest.findIndex((l, j) => j > g && (!l || l.startsWith('  log  ')));
  const got = g < 0 ? '' : rest.slice(g, stop < 0 ? undefined : stop).join('\n').slice(7);
  return failure({ kind, input: part('in'), expected: part('want'), actual: got, what: { FAIL: 'Wrong answer', ERROR: 'Runtime error', CRASH: 'Crashed', TIMEOUT: 'Time limit exceeded' }[kind] + ` on local case ${n}` });
}
/** Also takes a stress test failure: {input, expected, actual}. */
function failure(f) {
  if (!isObj(f)) return null;
  const text = (x) => (Array.isArray(x) ? x.map(text).join('\n') : isObj(x) ? JSON.stringify(x) : x === undefined || x === null ? '' : String(x));
  const rows = [['Input', f.input], ['Expected', f.expected ?? f.want], ['Got', f.actual ?? f.got ?? f.message]].map(([k, v]) => [k, text(v).trim()]).filter(([, v]) => v);
  if (!rows.length) return null;
  const late = /time ?(out|limit)/i.test(`${f.kind || ''} ${f.status || ''} ${text(f.actual).slice(0, 80)}`);
  return { what: f.what || 'Wrong answer on a stress test', case: rows.map(([k, v]) => `${k}:\n${v}`).join('\n'), ...(late ? { tags: ['Time limit'] } : {}) };
}
/** Prefilled text is trimmed to fit, because the user did not type it. */
function fit(prefill) {
  const out = {};
  for (const k of TEXT) if (str(prefill?.[k])) { const s = str(prefill[k]); out[k] = s.length > LIMITS[k] ? s.slice(0, LIMITS[k] - 4) + '\n...' : s; }
  if (out.what) out.what = out.what.replace(/\s+/g, ' ').trim();
  out.tags = [];
  for (const t of list(prefill?.tags).slice(0, LIMITS.tags)) out.tags = cleanTags([...out.tags, str(t).slice(0, LIMITS.tag)]);
  return out;
}

function markdown(all, date) {
  const md = (s) => s.replace(/[\\`*_[\]<>#|~]/g, '\\$&'), fence = (s) => { const f = '`'.repeat(Math.max(3, ...[...s.matchAll(/`+/g)].map((m) => m[0].length + 1))); return `${f}\n${s}\n${f}`; };
  const out = ['# Mistake journal', '', `${all.length} ${all.length === 1 ? 'mistake' : 'mistakes'}, copied ${date}`], groups = new Map();
  for (const e of all) groups.set(e.slug, [...(groups.get(e.slug) || []), e]);
  for (const g of groups.values()) {
    const p = g[0].problem;
    out.push('', `## ${md((p.id ? p.id + '. ' : '') + p.title)}${p.difficulty ? ` (${p.difficulty})` : ''}`);
    if (p.slug) out.push('', `https://leetcode.com/problems/${p.slug}/`);
    for (const e of g) {
      out.push('', `### ${md(e.what)}`, '', `${e.resolved ? 'Resolved' : 'Open'}, ${e.created.slice(0, 10)}${e.tags.length ? '. Tags: ' + e.tags.map(md).join(', ') : ''}`);
      if (e.fix) out.push('', `**Rule:** ${md(e.fix)}`);
      if (e.why) out.push('', `**Why:** ${md(e.why)}`);
      if (e.case) out.push('', '**Failing case**', '', fence(e.case));
      if (e.code) out.push('', '**Code**', '', fence(e.code));
    }
  }
  return out.join('\n') + '\n';
}
module.exports = { TAGS, LIMITS, TEXT, isSlug, problemInfo, cleanTags, clean, load, save, setResolved, seen, remove, restore, entries, summary, fromRun, failure, fit, markdown };
