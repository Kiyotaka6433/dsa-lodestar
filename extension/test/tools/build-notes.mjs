// node test/tools/build-notes.mjs   Joins ../content/notes/*.json into media/visualizer-notes-data.js, only when every note passes the checks.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './mock-vscode.mjs';
import { checkNotes } from './check-notes.mjs';
const SITE = [path.join(ROOT, '..', 'docs'), path.join(ROOT, '..', '..', 'dsa-visualizer', 'docs')].filter((d) => existsSync(path.join(d, 'index.html'))).slice(0, 1); // the website, the source of these pages
const core = createRequire(import.meta.url)(path.join(ROOT, 'media', 'visualizer.js')), dir = path.join(ROOT, '..', 'content', 'notes'), all = {}, bad = [];
for (const f of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
  const part = JSON.parse(readFileSync(path.join(dir, f), 'utf8'));
  for (const id of Object.keys(part)) if (all[id]) bad.push(`${id}: written twice, again in ${f}`); else all[id] = part[id];
  const b = checkNotes(part, core); bad.push(...b.map((x) => `${f} ${x}`)); console.log(f, Object.keys(part).length, 'notes,', b.length, 'problems');
}
const missing = core.algorithms.map((a) => a.id).filter((id) => !all[id]);
if (bad.length) console.log(bad.slice(0, 40).join('\n')); console.log(`${core.algorithms.length - missing.length} of ${core.algorithms.length} lessons have a note`, missing.length ? 'missing: ' + missing.join(' ') : '');
if (process.argv.includes('--write')) {
  if (bad.length) { console.log('not written'); process.exit(1); }
  const rows = core.algorithms.filter((a) => all[a.id]).map((a) => `${JSON.stringify(a.id)}: ${JSON.stringify(all[a.id]).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ')}`);
  for (const to of [path.join(ROOT, 'media'), ...SITE]) writeFileSync(path.join(to, 'visualizer-notes-data.js'), `/* Topic notes. Made by test/tools/build-notes.mjs */\nwindow.DSA_NOTES = {\n${rows.join(',\n')}\n};\n`); console.log('written');
}
