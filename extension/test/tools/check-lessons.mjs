// node test/tools/check-lessons.mjs [part.js ...]   Adds lesson parts to a temporary copy, runs every new lesson and compiles all displayed C++14.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from './mock-vscode.mjs';
const MARK = '    /* ---------- "My test case" ---------- */', require = createRequire(import.meta.url), dir = mkdtempSync(path.join(tmpdir(), 'dsa-lessons-'));
let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); };
try {
  const base = readFileSync(path.join(ROOT, 'media', 'visualizer.js'), 'utf8'), parts = process.argv.slice(2);
  if (base.split(MARK).length !== 2) throw new Error('marker missing');
  const f = path.join(dir, 'visualizer.js');
  writeFileSync(f, base.replace(MARK, () => parts.map((p) => readFileSync(p, 'utf8').trim()).join('\n\n') + '\n\n' + MARK));
  const old = new Set(require(path.join(ROOT, 'media', 'visualizer.js')).algorithms.map((a) => a.id)), c = require(f);
  const mine = parts.length ? c.algorithms.filter((a) => !old.has(a.id)) : c.algorithms;
  if (new Set(c.algorithms.map((a) => a.id)).size !== c.algorithms.length) fail('duplicate lesson id');
  for (const a of mine) try {
    const { steps } = c.runAlgorithm(a.id), used = new Set(steps.map((s) => s.line));
    if (steps.length < 3 || steps.length > 400) fail(a.id, 'default example has', steps.length, 'steps');
    if (!a.tip || !a.about || !a.time || !a.space || !a.fields.length) fail(a.id, 'needs tip, about, time, space and an editable field');
    if (used.size < 2) fail(a.id, 'highlights only', used.size, 'code line');
    for (const s of steps) if (!s.note || !s.view.length || !(s.line >= 1 && s.line <= a.code.lines.length)) { fail(a.id, 'has a step without note, picture or valid line'); break; }
    if (/\bpublic class\b|System\.out|ArrayList|\bnew int\[/.test(a.code.lines.join('\n'))) fail(a.id, 'shows Java');
  } catch (e) { fail(a.id, e.message); }
  const cpp = path.join(dir, 'all.cpp');
  writeFileSync(cpp, '#include <bits/stdc++.h>\nusing namespace std;\n' + mine.map((a) => `namespace lesson_${a.id.replace(/-/g, '_')} {\n${a.code.lines.join('\n')}\n}`).join('\n') + '\nint main(){}\n');
  const r = spawnSync('g++', ['-std=c++14', '-fsyntax-only', '-Wall', '-Wno-unused', cpp], { encoding: 'utf8', timeout: 100000 });
  if (r.status !== 0) fail('C++', (r.stderr || String(r.error)).slice(0, 3000)); else if (r.stderr) console.log(r.stderr.slice(0, 1500));
  console.log(`${mine.length} lessons checked, ${bad} problems`);
} finally { rmSync(dir, { recursive: true, force: true }); }
process.exitCode = bad ? 1 : 0;
