// The four practice features working together inside the real extension.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadExtension, makeProblem, ROOT } from './tools/mock-vscode.mjs';
const require = createRequire(import.meta.url), core = require('../lib/core.js'), store = require('../lib/store.js'), manifest = require('../package.json');
const setup = (t, solved) => {
  const base = mkdtempSync(path.join(tmpdir(), 'dsa-practice-')), problems = path.join(base, 'problems'), notes = path.join(base, 'notes');
  mkdirSync(problems); mkdirSync(notes); t.after(() => rmSync(base, { recursive: true, force: true }));
  if (solved) writeFileSync(path.join(problems, '.progress.json'), JSON.stringify(solved));
  return { base, problems, notes };
};
test('store: missing, damaged and normal files', (t) => {
  const { problems } = setup(t), f = path.join(problems, 'x.json');
  assert.deepEqual(store.read(f, { a: 1 }), { a: 1 });
  store.update(f, { a: 1 }, (d) => { d.a = 2; }); assert.deepEqual(store.read(f, {}), { a: 2 });
  for (const bad of ['', '{', '[]', 'null']) { writeFileSync(f, bad); assert.throws(() => store.update(f, {}, () => {}), /damaged/); assert.equal(readFileSync(f, 'utf8'), bad); }
  assert.deepEqual(readdirSync(problems), ['x.json']);
});
test('every command in the manifest is registered once, and every key is free', (t) => {
  const ext = loadExtension(setup(t));
  for (const c of manifest.contributes.commands) assert.ok(ext.handlers.has(c.command), c.command);
  const keys = manifest.contributes.keybindings.map((k) => k.key); assert.equal(new Set(keys).size, keys.length);
  for (const k of manifest.contributes.keybindings) assert.ok(ext.handlers.has(k.command), k.command);
});
test('marking solved keeps old records and unknown fields, and queues the problem', (t) => {
  const old = { extra: 7, solved: { 'three-sum': { id: '15', title: '3Sum', difficulty: 'Medium', date: '2026-12-01', mine: true } } }, dirs = setup(t, old), ext = loadExtension(dirs);
  const { dir } = makeProblem(core, dirs.problems);
  ext.api.markSolved(dir); ext.api.markSolved(dir);
  const now = JSON.parse(readFileSync(path.join(dirs.problems, '.progress.json')));
  assert.equal(now.extra, 7); assert.deepEqual(now.solved['three-sum'], old.solved['three-sum']); assert.equal(now.solved['two-sum'].title, 'Two Sum');
  assert.equal(ext.api.features.review.summary().total, 2); assert.equal(ext.api.features.review.summary().due, 1);
  assert.ok(ext.status.some((b) => b.shown && /1 to review/.test(b.text)));
});
test('a damaged solved file is refused and left alone', (t) => {
  const dirs = setup(t); writeFileSync(path.join(dirs.problems, '.progress.json'), '{"solved":'); const ext = loadExtension(dirs), { dir } = makeProblem(core, dirs.problems);
  assert.throws(() => ext.api.markSolved(dir), /damaged/); assert.equal(readFileSync(path.join(dirs.problems, '.progress.json'), 'utf8'), '{"solved":');
});
test('home shows the four doors, the due count, and escapes titles', async (t) => {
  const dirs = setup(t, { solved: { x: { id: '1', title: '<img src=x>', difficulty: 'Easy', date: '2026-01-01' } } }), ext = loadExtension(dirs);
  ext.api.problemsView.dailyItem = { id: '1', title: '<b>x</b>', difficulty: 'EASY', slug: 'x', day: '2026-01-01' };
  await ext.run('dsa.home'); const html = ext.panel('dsaHome').webview.html;
  for (const c of ['dsa.review', 'dsa.journal', 'dsa.contest', 'dsa.stress']) assert.ok(html.includes(`data-command="${c}"`), c);
  assert.match(html, /door hot" data-command="dsa.review"><b>1</); assert.ok(!html.includes('<img src=x>') && !html.includes('<b>x</b>'));
});
test('all four pages open, obey the page policy and send their state', async (t) => {
  const dirs = setup(t, { solved: { 'two-sum': { id: '1', title: 'Two Sum', difficulty: 'Easy', date: '2026-12-01' } } }), ext = loadExtension(dirs), { file } = makeProblem(core, dirs.problems);
  await ext.vscode.window.showTextDocument({ fsPath: file });
  for (const [cmd, id] of [['dsa.review', 'dsaReview'], ['dsa.journal', 'dsaJournal'], ['dsa.contest', 'dsaContest'], ['dsa.stress', 'dsaStress']]) {
    await ext.run(cmd); const p = ext.panel(id); assert.ok(p, id);
    const html = p.webview.html, js = readFileSync(path.join(ROOT, 'media', /media\/(\w+\.js)/.exec(html)[1]), 'utf8'), css = readFileSync(path.join(ROOT, 'media', id.slice(3).toLowerCase() + '.css'), 'utf8');
    assert.ok(!/\sstyle\s*=|\son[a-z]+\s*=/i.test(html), id + ' inline code'); assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|\beval\(|fetch\(/.test(js), id); assert.ok(!/https?:|@import/.test(css), id);
    p.send({ type: 'ready' }); await new Promise((r) => setTimeout(r, 150)); assert.ok(p.posted.some((m) => m.type === 'state'), id + ' state');
    for (const bad of [null, 5, {}, { type: 'nope' }, { type: '__proto__' }]) p.send(bad);
    const n = ext.panels.length; await ext.run(cmd); assert.equal(ext.panels.length, n, id + ' opens twice');
  }
});
test('without a problems folder nothing complains at start-up', async (t) => {
  const ext = loadExtension({ ...setup(t), problems: '' }); await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(ext.messages.filter((m) => m[0] === 'showErrorMessage' || m[0] === 'output'), []);
});
test('lessons and problems link both ways', async (t) => {
  const dirs = setup(t), ext = loadExtension(dirs), { file } = makeProblem(core, dirs.problems);
  await ext.vscode.window.showTextDocument({ fsPath: file });
  await ext.run('dsa.statement'); const html = ext.panel('dsaStatement').webview.html; assert.match(html, /data-lesson="[a-z0-9-]+"/);
  ext.panel('dsaStatement').send({ lesson: 'two-pointers' }); await new Promise((r) => setTimeout(r, 400));
  assert.ok(ext.panel('dsaVisualizer').posted.some((m) => m.type === 'lesson' && m.id === 'two-pointers'));
  // Only a problem from the lists may be opened from the page.
  const asked = [], real = ext.api.core.fetchProblem; t.after(() => { ext.api.core.fetchProblem = real; }); ext.api.core.fetchProblem = async (slug) => { asked.push(slug); throw new Error('offline'); };
  for (const slug of ['../x', 'constructor', 5, 'longest-happy-prefix']) ext.panel('dsaVisualizer').send({ type: 'practice', slug });
  await new Promise((r) => setTimeout(r, 200)); assert.deepEqual(asked, ['longest-happy-prefix']);
});
