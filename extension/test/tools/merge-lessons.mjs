// node test/tools/merge-lessons.mjs part.js ...   Adds finished lesson fragments to media/visualizer.js once each.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './mock-vscode.mjs';
const MARK = '    /* ---------- "My test case" ---------- */', file = path.join(ROOT, 'media', 'visualizer.js');
for (const p of process.argv.slice(2)) {
  const s = readFileSync(file, 'utf8'), tag = `    /* === ${path.basename(p, '.js')} lessons === */`;
  if (s.split(MARK).length !== 2) throw new Error('marker missing');
  if (s.includes(tag)) { console.log('already merged', p); continue; }
  writeFileSync(file, s.replace(MARK, () => `${tag}\n${readFileSync(p, 'utf8').replace(/\r\n/g, '\n').trimEnd()}\n\n${MARK}`)); console.log('merged', p);
}
