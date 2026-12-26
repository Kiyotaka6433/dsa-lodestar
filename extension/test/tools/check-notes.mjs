// node test/tools/check-notes.mjs notes.json [visualizer.js]   Checks shape, length, banned filler and that every worked input really runs.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './mock-vscode.mjs';
export function checkNotes(notes, core) {
  const bad = [], text = (s, a = 8, b = 1400) => typeof s === 'string' && s.trim().length >= a && s.length <= b && !/—|<\/?(?:p|br|b|i|em|strong|code|pre|span|div|ul|ol|li|sup|sub|a|h\d|table|script|style|img)(?:\s[^<>]*)?>|\$\$|\\frac|\\sum/i.test(s), list = (v, lo, hi, ok) => Array.isArray(v) && v.length >= lo && v.length <= hi && v.every(ok);
  for (const [id, n] of Object.entries(notes)) {
    const fail = (m) => bad.push(`${id}: ${m}`), a = core.byId.get(id); if (!a) { fail('no such lesson'); continue; }
    for (const k of ['idea', 'proof', 'cost']) if (!text(n[k], 25)) fail(k);
    if (!list(n.when, 2, 4, (s) => text(s))) fail('when');
    if (!list(n.traps, 2, 4, (s) => text(s))) fail('traps');
    if (!list(n.derive, 3, 7, (d) => d && text(d.text) && (d.math === undefined || text(d.math, 2)))) fail('derive');
    if (!list(n.breaks, 1, 3, (d) => d && text(d.if, 3) && text(d.then))) fail('breaks');
    if (!list(n.recall, 3, 5, (d) => d && text(d.q, 12) && text(d.a, 2))) fail('recall');
    if (n.compare && !(list(n.compare.head, 2, 5, (s) => typeof s === 'string') && list(n.compare.rows, 1, 8, (r) => list(r, n.compare.head.length, n.compare.head.length, (s) => typeof s === 'string')))) fail('compare');
    if (!list(n.related, 1, 5, (r) => core.byId.has(r) && r !== id)) fail('related ' + n.related);
    const keys = new Set(a.fields.map((f) => f.key)), w = n.worked;
    if (!w || !list(w.steps, 3, 10, (s) => text(s, 3)) || !text(String(w.result ?? ''), 1) || !w.inputs || Object.entries(w.inputs).some(([k, v]) => !keys.has(k) || typeof v !== 'string')) fail('worked');
    else try { core.runAlgorithm(id, w.inputs); } catch (e) { fail('worked input: ' + e.message); }
    // The first tab is for somebody who has never heard of the topic. The plain sorts keep their short notes.
    const s = n.start, plain = ['bubble', 'insertion', 'selection', 'merge', 'quick', 'heapsort'].includes(id);
    if (!s) { if (!plain && !process.env.NOTES_DRAFT) fail('no start part'); } else {
      if (!text(s.ask, 60, 700) || !text(s.slow, 60, 700) || !text(s.trick, 80, 900) || !text(s.use, 30, 400)) fail('start: ask, slow, trick or use');
      if (!list(s.words, 0, 5, (d) => d && text(d.term, 1, 40) && text(d.means, 8, 220))) fail('start words');
      if (!s.walk || !list(s.walk.steps, 3, 7, (t) => text(t, 12, 420)) || !s.walk.inputs || !Object.keys(s.walk.inputs).length || Object.entries(s.walk.inputs).some(([k, v]) => !keys.has(k) || typeof v !== 'string')) fail('start walk');
      else try { core.runAlgorithm(id, s.walk.inputs); } catch (e) { fail('walk input: ' + e.message); }
      const long = JSON.stringify(s).split(/\s+/).length; if (long < 170 || long > 380) fail('start has ' + long + ' words, wanted 170 to 380');
    }
    const all = JSON.stringify(n), words = all.split(/\s+/).length; if (words < 190 || words > 1080) fail(words + ' words');
    const filler = /\b(clearly|obviously|it can be shown|exercise (to|for) the reader)\b/i.exec(all); if (filler) fail('filler: ' + filler[0]);
  }
  return bad;
}
if (process.argv[1]?.endsWith('check-notes.mjs')) {
  // Without a file it checks every note source in content/notes.
  const core = createRequire(import.meta.url)(path.join(ROOT, 'media', 'visualizer.js')), dir = path.join(ROOT, '..', 'content', 'notes');
  const files = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => path.join(dir, f));
  let count = 0, bad = [];
  for (const f of files) { const notes = JSON.parse(readFileSync(f, 'utf8')); count += Object.keys(notes).length; bad.push(...checkNotes(notes, core).map((b) => path.basename(f) + ': ' + b)); }
  for (const b of bad) console.log('FAIL', b);
  console.log(`${count} notes checked, ${bad.length} problems`); process.exitCode = bad.length ? 1 : 0;
}
