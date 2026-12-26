import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadExtension, makeProblem } from './tools/mock-vscode.mjs';
const require = createRequire(import.meta.url), J = require('../lib/journal.js');
const tick = () => new Promise((r) => setTimeout(r, 15));

async function setup(t, { answers = {}, journal, notesMissing = false, open = true } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'dsa-journal-')), problems = path.join(root, 'problems'), notes = path.join(root, 'notes'), file = path.join(problems, '.journal.json');
  mkdirSync(problems); if (!notesMissing) mkdirSync(notes);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  if (journal !== undefined) writeFileSync(file, typeof journal === 'string' ? journal : JSON.stringify(journal));
  const ext = loadExtension({ problems, notes, answers }), made = makeProblem(ext.api.core, problems);
  if (open) await ext.vscode.window.showTextDocument(made.file);
  const page = () => ext.panel('dsaJournal'), send = async (type, m = {}) => { page().send({ type, ...m }); await tick(); };
  const last = (type) => page().posted.findLast((m) => m.type === type), read = () => JSON.parse(readFileSync(file, 'utf8')).entries;
  const begin = async () => { await ext.run('dsa.journalAdd'); await send('ready'); return last('form').draft; };
  const add = async (fields) => { const d = await begin(); await send('save', { id: d.id, draft: { ...d, ...fields } }); return d.id; };
  return { ...ext, root, problems, notes, file, made, page, send, last, read, begin, add, feature: ext.api.features.journal };
}
const old = (id, more = {}) => ({ id, slug: 'gone', problem: { id: '9', title: 'Gone Problem', difficulty: 'Hard', extra: 7 }, created: '2026-01-01T00:00:00.000Z', updated: '2026-01-01T00:00:00.000Z', tags: ['Overflow'], what: 'old one', why: '', fix: 'use long', resolved: false, mood: 'bad', ...more });

test('add, edit, resolve, reopen, delete with confirmation, undo in the same place', async (t) => {
  const x = await setup(t, { journal: { version: 3, entries: [old('a'), old('b')] } });
  const id = await x.add({ what: ' Off  by one\n', fix: 'lo < hi', tags: ['off by one', 'Mine', 'mine'] });
  assert.equal(x.last('saved').id, id);
  let e = x.read()[2];
  assert.deepEqual([e.what, e.tags, e.slug, e.problem, e.resolved], ['Off by one', ['Off by one', 'Mine'], 'two-sum', { id: '1', title: 'Two Sum', difficulty: 'Easy' }, false]);
  await x.send('edit', { id: 'a' });
  const d = x.last('form').draft;
  assert.equal(d.edit, true);
  await x.send('save', { id: 'a', draft: { ...d, what: 'changed' } });
  e = x.read()[0];
  assert.deepEqual([e.what, e.mood, e.problem.extra, e.created], ['changed', 'bad', 7, '2026-01-01T00:00:00.000Z'], 'unknown fields stay');
  assert.equal(JSON.parse(readFileSync(x.file)).version, 3);
  await x.send('resolve', { id: 'a', resolved: true }); assert.equal(x.read()[0].resolved, true);
  await x.send('resolve', { id: 'a', resolved: false }); assert.equal(x.read()[0].resolved, false);
  const before = x.read();
  await x.send('delete', { id: 'a' }); assert.equal(x.read().length, 3, 'needs confirmation');
  await x.send('delete', { id: 'a', confirmed: true }); assert.equal(x.read().length, 2);
  assert.equal(x.last('state').undo, 'changed');
  await x.send('undo'); assert.deepEqual(x.read(), before);
  assert.equal(x.last('state').undo, null);
  assert.deepEqual(x.feature.summary(), { total: 3, open: 3, topTags: [['Overflow', 2], ['Mine', 1], ['Off by one', 1]] });
  assert.equal(x.feature.entries('two-sum').length, 1);
  assert.equal(x.feature.entries()[0].id, id, 'newest first');
});

test('sending the same form twice makes one entry', async (t) => {
  const x = await setup(t), d = await x.begin(), m = { type: 'save', id: d.id, draft: { ...d, what: 'once' } };
  x.page().send(m); x.page().send(m); await tick();
  await x.send('save', m);
  assert.equal(x.read().length, 1);
  assert.equal(x.last('failed'), undefined);
});

test('limits are errors, not silent cuts, and a refused save keeps the draft', async (t) => {
  const x = await setup(t), d = await x.begin();
  await x.send('save', { id: d.id, draft: { ...d, what: '   ', fix: 'kept' } });
  assert.match(x.last('failed').message, /what went wrong/i);
  await x.send('save', { id: d.id, draft: { ...d, what: 'a', fix: 'x'.repeat(J.LIMITS.fix + 1) } });
  assert.match(x.last('failed').message, /too long: 1001 of 1000/);
  assert.equal(existsSync(x.file), false);
  assert.throws(() => J.clean({ what: 'a', tags: ['x'.repeat(31)] }), /at most 30/);
  assert.throws(() => J.clean({ what: 'a', tags: Array.from({ length: 11 }, (_, i) => 't' + i) }), /at most 10/);
});

test('a damaged file is refused and left alone, the draft survives closing the page and saves later', async (t) => {
  for (const bad of ['{"entries": [', '[]', '{"entries":{"a":1}}']) {
    const x = await setup(t, { journal: bad }), d = await x.begin();
    await x.send('draft', { id: d.id, dirty: true, draft: { ...d, what: 'my words' } });
    await x.send('save', { id: d.id, draft: { ...d, what: 'my words' } });
    assert.match(x.last('failed').message, /damaged/);
    assert.match(x.last('state').error, /damaged/);
    assert.equal(readFileSync(x.file, 'utf8'), bad);
    assert.deepEqual([x.feature.summary().total, x.feature.entries()], [0, []]);
    x.page().dispose();
    writeFileSync(x.file, '{"entries":[]}');
    await x.run('dsa.journal'); await x.send('ready');
    assert.equal(x.last('form').draft.what, 'my words');
    await x.send('save', { id: d.id, draft: x.last('form').draft });
    assert.equal(x.read()[0].what, 'my words');
  }
});

test('openFor fills an empty form and never replaces typed text', async (t) => {
  const x = await setup(t), p = { slug: 'two-sum', id: '1', title: 'Two Sum', difficulty: 'Easy' };
  x.feature.openFor(p, { what: 'w'.repeat(500), case: 'c1', tags: ['Time limit'] }); await x.send('ready');
  const d = x.last('form').draft;
  assert.ok(d.what.length <= J.LIMITS.what); assert.deepEqual(d.tags, ['Time limit']);
  await x.send('draft', { id: d.id, dirty: true, draft: { ...d, what: 'typed', case: '' } });
  x.feature.openFor(p, { what: 'other', case: 'c2' });
  const again = x.last('form').draft;
  assert.deepEqual([again.id, again.what, again.case], [d.id, 'typed', 'c2']);
  assert.throws(() => x.feature.openFor({ slug: '../x' }), /not a LeetCode problem/);
});

test('the last local failure and the current code are filled in', async (t) => {
  const x = await setup(t), core = x.api.core;
  const run = { lang: 'cpp', results: [{ input: ['[1]', '2'], expected: '[0,1]', actual: '[]', status: 'fail', ms: 1, log: '' }, { input: ['[1]'], expected: '1', actual: 'line one\nline two', status: 'crash', ms: null, log: 'noise' }] };
  x.api.host.lastRun = () => core.report(run);
  const d = await x.begin();
  assert.equal(d.what, 'Wrong answer on local case 1');
  assert.equal(d.case, 'Input:\n[1]\n2\nExpected:\n[0,1]\nGot:\n[]');
  run.results.shift();
  assert.match(J.fromRun(core.report(run)).case, /line one\nline two$/);
  assert.equal(J.fromRun('C++: 1 of 1 passed\n\nPASS  case 1'), null);
  assert.equal(J.fromRun('Compile error\nx.cpp:1: bad').case, 'x.cpp:1: bad');
  assert.equal(J.failure({ input: ['1'], expected: 2, actual: 3 }).case, 'Input:\n1\nExpected:\n2\nGot:\n3');
  await x.send('attach', { id: d.id });
  assert.match(x.last('code').code, /^class Solution/); assert.doesNotMatch(x.last('code').code, /@lc/);
});

test('without an open problem the user picks one, and an entry outlives its folder', async (t) => {
  const x = await setup(t, { open: false, journal: { entries: [old('a')] }, answers: { showQuickPick: [(rows) => rows.find((r) => r.problem.slug === 'gone'), undefined] } });
  await x.run('dsa.journalAdd'); await x.send('ready');
  const d = x.last('form').draft;
  assert.equal(d.problem.title, 'Gone Problem'); assert.equal(x.last('form').canAttach, false);
  await x.send('save', { id: d.id, draft: { ...d, what: 'again' } });
  assert.equal(x.read()[1].slug, 'gone');
  assert.deepEqual([x.last('state').problems.gone.local, x.last('state').problems.gone.note], [false, 'no']);
  await x.send('note', { slug: 'gone' });
  assert.ok(existsSync(path.join(x.notes, 'LeetCode', '0009 Gone Problem.md')));
  rmSync(x.made.dir, { recursive: true });
  await x.send('resolve', { id: 'a', resolved: true }); assert.equal(x.read()[0].resolved, true);
});

test('an existing note is opened and stays byte identical, and nothing is made before the click', async (t) => {
  const x = await setup(t); await x.add({ what: 'a' });
  assert.deepEqual(readdirSync(x.notes), []);
  assert.equal(x.last('state').problems['two-sum'].note, 'no');
  const f = path.join(x.notes, 'LeetCode', '0001 Two Sum.md'), bytes = Buffer.from('\ufeffmy note\r\n  \r\n');
  mkdirSync(path.dirname(f)); writeFileSync(f, bytes);
  await x.send('note', { slug: 'two-sum' });
  assert.equal(x.opened.at(-1), f); assert.deepEqual(readFileSync(f), bytes);
  assert.equal(x.last('state').problems['two-sum'].note, 'yes');
});

test('a missing notes folder is explained and not created', async (t) => {
  const x = await setup(t, { notesMissing: true }); await x.add({ what: 'a' });
  assert.equal(x.last('state').problems['two-sum'].note, 'folder');
  await x.send('note', { slug: 'two-sum' });
  assert.match(x.last('toast').text, /notes folder does not exist/); assert.equal(existsSync(x.notes), false);
});

test('revisit: got it resolves, still shaky asks the review queue', async (t) => {
  const x = await setup(t, { journal: { entries: [old('a'), old('b')] } }), asked = [];
  x.api.features.review = { remind: (s) => { asked.push(s); return true; } };
  x.feature.revisit('gone'); await x.send('ready');
  assert.equal(x.last('revisit').slug, 'gone');
  await x.send('seen', { id: 'a', got: true }); await x.send('seen', { id: 'b', got: false });
  assert.deepEqual(x.read().map((e) => e.resolved), [true, false]); assert.ok(x.read()[1].seen);
  await x.send('review', { slug: 'gone' });
  assert.deepEqual(asked, ['gone', 'gone']);
});

test('HTML and long text travel as plain text, and the Markdown copy is safe', async (t) => {
  const x = await setup(t), html = '<img src=x onerror=alert(1)>', long = 'a'.repeat(J.LIMITS.case - 4);
  await x.add({ what: html, case: '```\n' + long, code: '````', tags: [html.slice(0, 20)] });
  assert.equal(x.last('state').entries[0].what, html);
  assert.ok(!x.page().webview.html.includes('onerror'));
  assert.doesNotMatch(readFileSync(new URL('../media/journal.js', import.meta.url), 'utf8'), /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  await x.send('copy', { ids: x.last('state').entries.map((e) => e.id) });
  const md = x.messages.findLast((m) => m[0] === 'clipboard')[1];
  assert.match(md, /### \\<img src=x onerror=alert\(1\)\\>/); assert.match(md, /\n````\n```\n/); assert.match(md, /\n`````\n````\n`````/);
});

test('bad messages and odd records do no harm', async (t) => {
  const x = await setup(t, { journal: { entries: [null, 5, { id: 'z', what: 3, tags: 'no', slug: '../../x', problem: null }, old('a')] } });
  await x.run('dsa.journal'); await x.send('ready');
  assert.equal(x.last('state').entries.length, 2);
  for (const m of [{ type: 'constructor' }, { type: 7 }, { type: 'save', id: {} }, { type: 'save', id: 'nope', draft: { what: 'x' } }, { type: 'draft', id: 'nope', draft: 5 }, { type: 'open', slug: '../../x' }, { type: 'note', slug: ['x'] }, { type: 'delete', id: 'nope', confirmed: true }]) { x.page().send(m); await tick(); }
  await x.send('resolve', { id: 'a', resolved: true });
  assert.deepEqual(x.read().slice(0, 2), [null, 5]); assert.equal(x.read().length, 4); assert.equal(x.read()[2].slug, '../../x');
});
