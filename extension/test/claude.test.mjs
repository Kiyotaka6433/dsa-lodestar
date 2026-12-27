// The Claude buttons: where a question goes, and what is in it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module';
import { loadExtension, makeProblem, ROOT } from './tools/mock-vscode.mjs';
const require = createRequire(import.meta.url), core = require(path.join(ROOT, 'lib/core.js')), prompts = require(path.join(ROOT, 'lib/prompts.js')), base = mkdtempSync(path.join(os.tmpdir(), 'dsa-claude-')); let n = 0;
test.after(() => rmSync(base, { recursive: true, force: true }));
async function start(o = {}) {
  const problems = path.join(base, 'p' + n++); mkdirSync(problems); const { dir, file } = makeProblem(core, problems), sent = [];
  const ext = loadExtension({ problems, ...o, extensions: o.code ? { 'anthropic.claude-code': { activate: async () => { if (o.code === 'broken') throw new Error('no'); } } } : {} });
  ext.handlers.set('claude-vscode.sidebar.open', (x) => { sent.push(x.prompt); }); await ext.vscode.window.showTextDocument({ fsPath: file }); ext.opened.length = 0;
  const asked = () => ext.messages.filter((m) => m[0] === 'showQuickPick').length, copied = () => ext.messages.filter((m) => m[0] === 'clipboard').map((m) => m[1]);
  return { ext, dir, file, sent, asked, copied };
}
const choose = (label) => ({ showQuickPick: [(items) => items.find((x) => x.label === label)] });
const web = (t) => { assert.deepEqual(t.ext.opened, ['https://claude.ai/new']); assert.equal(t.copied().length, 1); assert.ok(t.ext.messages.some((m) => /^Question copied\. Paste it into Claude with (Ctrl|Cmd)\+V\.$/.test(m[1]))); assert.equal(t.sent.length, 0); };

test('without Claude Code it goes to claude.ai: no question, no warning', async () => { const t = await start({ config: { claude: 'claude-code' } }); await t.ext.run('dsa.ask.hint'); web(t); assert.equal(t.asked(), 0); assert.ok(!t.ext.messages.some((m) => /Warning|Error/.test(m[0]))); });
test('with Claude Code it asks once, Claude Code first, and remembers', async () => {
  const t = await start({ code: true, answers: { showQuickPick: [(items) => items[0]] } }); await t.ext.run('dsa.ask.hint'); await t.ext.run('dsa.ask.bug');
  assert.equal(t.asked(), 1); assert.equal(t.sent.length, 2); assert.equal(t.ext.settings.claude, 'claude-code'); assert.deepEqual(t.ext.opened, []); assert.equal(t.copied().length, 0);
});
test('Claude AI can be chosen, and closing the question means claude.ai', async () => {
  for (const answers of [choose('Claude AI'), {}]) { const t = await start({ code: true, answers }); await t.ext.run('dsa.ask.explain'); web(t); assert.equal(t.ext.settings.claude, 'claude.ai'); await t.ext.run('dsa.ask.hint'); assert.equal(t.asked(), 1); }
});
test('a Claude Code that does not open falls back to claude.ai', async () => { const t = await start({ code: 'broken', config: { claude: 'claude-code' } }); await t.ext.run('dsa.ask.bug'); web(t); });
test('claude.ai questions hold no folder names, and edge cases come back ready to paste', () => {
  const dir = path.join(os.homedir(), 'my (dsa)', 'p1'), d = { problem: { id: 1, title: 'A', difficulty: 'Easy', tags: [], url: 'u' }, language: 'C++', file: path.join(dir, 'solution.cpp'), testsFile: path.join(dir, 'tests.txt'), statement: 's', code: 'int x;', question: 'Why?', folders: [dir, os.homedir()], results: path.join(dir, 'solution.cpp') + ':3: error\n' + dir.replace(/\\/g, '/') + '/lc.hpp:1: note' };
  for (const { id } of prompts.KINDS) { const text = prompts.build(id, d, true), low = text.toLowerCase(); assert.ok(!low.includes(path.basename(os.homedir()).toLowerCase()) && !low.includes('my (dsa)'), id); assert.match(text, /File: solution\.cpp\n/); assert.match(text, /solution\.cpp:3: error\nlc\.hpp:1: note/); assert.doesNotMatch(text + prompts.build(id, d), /Level:|250|INTUITION|undefined/); }
  assert.match(prompts.build('edge', d, true), /one code block that I can paste at the end of my tests\.txt[^]*"=> expected"/); assert.ok(prompts.build('edge', d).includes('Append the cases to ' + d.testsFile));
  assert.match(prompts.build('hint', d, true), /ONE hint[^]*do not give the solution/); assert.doesNotMatch(prompts.build('hint', d, true), /then why it works/);
  for (const id of ['explain', 'ask']) assert.match(prompts.build(id, d, true), /plain words first, then a small example by hand, then why it works/);
});
