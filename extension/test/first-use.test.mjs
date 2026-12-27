// What someone meets in the first minutes: no folder yet, no compiler, the first home screen.
import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
import { loadExtension, makeProblem, ROOT } from './tools/mock-vscode.mjs';
const require = createRequire(import.meta.url), core = require(path.join(ROOT, 'lib/core.js')), store = require(path.join(ROOT, 'lib/store.js'));
const base = mkdtempSync(path.join(tmpdir(), 'dsa-first-')); test.after(() => rmSync(base, { recursive: true, force: true }));

test('the first save makes the problems folder', () => {
  const f = path.join(base, 'not', 'there', 'x.json'); store.write(f, { a: 1 }); assert.ok(existsSync(f));
});
test('a compiler that cannot start is reported as something to install', async () => {
  const problems = path.join(base, 'p1'); mkdirSync(problems);
  const { dir } = makeProblem(core, problems), broken = path.join(base, 'g++.exe'); writeFileSync(broken, 'not a program');
  await assert.rejects(core.build(dir, 'cpp', { cppCompiler: broken }), (e) => e.setup?.lang === 'cpp' && /^https:/.test(e.setup.url) && /Install it/.test(e.message));
});
test('the home screen explains the first problem, and stops once there is one', async () => {
  const problems = path.join(base, 'p2'); mkdirSync(problems);
  const ext = loadExtension({ problems }); ext.api.problemsView.dailyItem = { id: '1', title: 'A & <b>', difficulty: 'EASY', slug: 'a' };
  await ext.run('dsa.home'); let html = ext.panel('dsaHome').webview.html;
  assert.match(html, /Your first problem/); assert.match(html, /look\.css/); assert.doesNotMatch(html, /<b>\./); assert.match(html, /A &#38; &#60;b&#62;/);
  makeProblem(core, problems); await ext.run('dsa.home'); html = ext.panel('dsaHome').webview.html;
  assert.doesNotMatch(html, /Your first problem/); assert.match(html, /Continue/);
});
test('Match VS Code sets the chosen theme, or the light and dark ones when VS Code follows the system', async () => {
  const problems = path.join(base, 'p4'); mkdirSync(problems);
  const pick = (name) => (items) => items.find((x) => x.label === name), choose = async (name, config = {}) => { const ext = loadExtension({ problems, config, answers: { showQuickPick: [pick(name)] } }); await ext.run('dsa.theme'); return ext.settings; };
  assert.equal((await choose('Lodestar Dark')).colorTheme, 'Lodestar Dark');
  const auto = await choose('Lodestar Light', { autoDetectColorScheme: true }); assert.equal(auto.preferredLightColorTheme, 'Lodestar Light'); assert.equal(auto.colorTheme, undefined);
  assert.equal((await choose('nothing')).colorTheme, undefined);
  const ext = loadExtension({ problems }); ext.api.problemsView.dailyItem = { id: '1', title: 'A', difficulty: 'EASY', slug: 'a' }; await ext.run('dsa.home');
  assert.match(ext.panel('dsaHome').webview.html, /data-command="dsa\.theme"/);
});
test('the Evangelion look keeps its own pages', async () => {
  const problems = path.join(base, 'p3'); mkdirSync(problems);
  const ext = loadExtension({ problems, config: { look: 'evangelion' } }); ext.api.problemsView.dailyItem = { id: '1', title: 'A', difficulty: 'EASY', slug: 'a' };
  await ext.run('dsa.home'); const html = ext.panel('dsaHome').webview.html;
  assert.doesNotMatch(html, /look\.css/); assert.match(html, /RECOGNISED/); assert.match(html, /data-command="dsa\.look"/);
});
