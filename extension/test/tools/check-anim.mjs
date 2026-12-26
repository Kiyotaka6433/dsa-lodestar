// node test/tools/check-anim.mjs changed-visualizer.js [id id ...]   Compares lessons with media/visualizer.js: same listing, fields and results, sound steps and arrows.
import { createRequire } from 'node:module'; import { existsSync, readFileSync, readdirSync } from 'node:fs'; import path from 'node:path'; import { isDeepStrictEqual as same } from 'node:util'; import { ROOT } from './mock-vscode.mjs';
const req = createRequire(import.meta.url), base = req(path.join(ROOT, 'media', 'visualizer.js')), next = req(path.resolve(process.argv[2])), only = new Set(process.argv.slice(3)), bad = [], notes = {}; let changed = 0, plain = [];
const dir = path.join(ROOT, '..', 'content', 'notes'); if (existsSync(dir)) for (const f of readdirSync(dir)) if (f.endsWith('.json')) try { Object.assign(notes, JSON.parse(readFileSync(path.join(dir, f), 'utf8'))); } catch { /* somebody is writing it */ }
const text = (v) => JSON.stringify(v, (k, x) => (x === Infinity ? 'inf' : x === -Infinity ? '-inf' : typeof x === 'bigint' ? x + 'n' : x instanceof Map ? [...x] : x instanceof Set ? [...x] : x));
const run = (core, id, raw) => { try { return core.runAlgorithm(id, raw); } catch (e) { return { error: e.message, crash: !(e instanceof core.InputError) }; } };
for (const a of base.algorithms) {
  const b = next.byId.get(a.id), fail = (m) => { if (bad.length < 80) bad.push(a.id + ': ' + m); }; if (!b) { fail('is gone'); continue; }
  if (!same(a.code.lines, b.code.lines)) fail('the C++ listing changed'); if (text(a.fields) !== text(b.fields) || a.name !== b.name || a.time !== b.time || a.space !== b.space) fail('fields, name or costs changed');
  // the example, both note examples, and the example's lists turned round
  const turn = Object.fromEntries(a.fields.map((f) => [f.key, typeof f.def === 'string' && /^-?\d+([ ,]+-?\d+)+$/.test(f.def.trim()) ? f.def.trim().split(/[ ,]+/).reverse().join(' ') : f.def]));
  let touched = false;
  for (const raw of [{}, notes[a.id]?.worked?.inputs, notes[a.id]?.start?.walk?.inputs, turn].filter(Boolean)) {
    const x = run(base, a.id, raw), y = run(next, a.id, raw);
    if (y.crash) { fail('crash: ' + y.error); continue; } if (Boolean(x.error) !== Boolean(y.error)) { fail('input ' + text(raw) + ': ' + (x.error || 'worked') + ' -> ' + (y.error || 'works')); continue; }
    if (x.error) continue; if (text(x.result) !== text(y.result)) fail('another result for ' + text(raw)); if (text(x.steps) !== text(y.steps)) touched = true;
    if (y.steps.length > 900) fail(y.steps.length + ' steps are too many');
    for (const [i, s] of y.steps.entries()) {
      if (!s.note || /undefined|NaN|\[object/.test([s.note, s.why, ...(s.math || [])].join(' '))) { fail(`step ${i} caption: ${s.note} | ${s.why}`); break; }
      if (s.note.length > 130 || (s.why || '').length > 260 || (s.math || []).length > 3 || (s.math || []).some((m) => m.length > 110)) { fail(`step ${i} caption is too long`); break; } if (/—/.test(s.note + (s.why || ''))) { fail(`step ${i}: em dash`); break; }
      const has = (p, id) => (p.t === 'net' ? +id < p.nodes.length : p.t === 'geometry' ? +id < p.points.length : p.rows ? (([r, c]) => p.rows[r]?.[c] !== undefined)(id.split(',')) : +id >= 0 && +id < p.a.length);
      const wrong = s.view.flatMap((p, k) => [...(p.arcs || []).filter((q) => !has(p, q.to) || !has(s.view[q.on ?? k] || { a: [] }, q.from)).map((q) => `arrow ${q.from}>${q.to}`), ...(p.spans || []).filter((q) => q.from < 0 || q.to >= p.a.length).map((q) => `bracket ${q.from}..${q.to}`)]); if (wrong.length) { fail(`step ${i} (${text(raw)}): ${wrong[0]} points at nothing`); break; }
    }
  }
  if (touched) { changed++; if (only.size && !only.has(a.id)) fail('changed, but it is not on your list'); } else if (only.has(a.id)) plain.push(a.id);
}
for (const m of bad) console.log('FAIL', m); console.log(`${changed} lessons changed, ${bad.length} problems` + (plain.length ? '. Unchanged from your list: ' + plain.join(' ') : '')); process.exitCode = bad.length ? 1 : 0;
