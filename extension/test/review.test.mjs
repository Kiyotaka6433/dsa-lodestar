import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadExtension, makeProblem, ROOT } from './tools/mock-vscode.mjs';
const require = createRequire(import.meta.url), R = require('../lib/review.js'), core = require('../lib/core.js');
const TODAY = new Date().toLocaleDateString('en-CA'), ago = (n) => R.addDays(TODAY, -n);
const rec = (title, date, extra) => ({ id: '1', title, difficulty: 'Easy', date, ...extra });

function setup(t, { solved, review, answers, notes = true } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'dsa-review-')), problems = path.join(dir, 'problems'), vault = path.join(dir, 'notes');
  mkdirSync(problems); if (notes) mkdirSync(path.join(vault, 'LeetCode'), { recursive: true });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const P = path.join(problems, '.progress.json'), Q = path.join(problems, '.review.json');
  if (solved !== undefined) writeFileSync(P, typeof solved === 'string' ? solved : JSON.stringify({ solved }));
  if (review !== undefined) writeFileSync(Q, typeof review === 'string' ? review : JSON.stringify(review));
  const ext = loadExtension({ problems, notes: notes ? vault : '', answers }), f = ext.api.features.review;
  const open = async () => { await ext.run('dsa.review'); return ext.panel('dsaReview'); }, state = () => ext.panel('dsaReview').posted.at(-1);
  const send = async (m) => { ext.panel('dsaReview').send(m); await new Promise((r) => setTimeout(r, 15)); return state(); };
  return { dir, problems, vault, P, Q, ext, f, open, state, send, cards: () => JSON.parse(readFileSync(Q, 'utf8')).cards, errors: () => ext.messages.filter((m) => m[0] === 'showErrorMessage').map((m) => m[1]) };
}

test('dates: month and year ends, leap days, invalid text', () => {
  assert.equal(R.addDays('2026-12-31', 1), '2027-01-01'); assert.equal(R.addDays('2028-02-28', 1), '2028-02-29'); assert.equal(R.addDays('2027-02-28', 1), '2027-03-01'); assert.equal(R.addDays('2028-02-29', 365), '2029-02-28');
  assert.equal(R.daysBetween('2026-03-01', '2026-04-01'), 31); assert.equal(R.daysBetween('2026-01-02', '2026-01-01'), -1);
  for (const d of ['2027-02-29', '2026-13-01', '2026-1-1', '', null, 20260101, '2026-01-01T00:00']) assert.equal(R.isDate(d), false, String(d));
});
test('dates do not depend on the time zone or daylight saving', () => {
  const code = `const R=require(${JSON.stringify(path.join(ROOT, 'lib', 'review.js'))});let d='2026-01-01',n=0;while(d<'2028-12-31'){const e=R.addDays(d,1);if(!(e>d)||R.daysBetween(d,e)!==1)throw d;d=e;n++}console.log(n)`;
  for (const TZ of ['America/New_York', 'Europe/London', 'Asia/Kolkata', 'Pacific/Apia', 'America/Sao_Paulo']) assert.equal(spawnSync(process.execPath, ['-e', code], { env: { ...process.env, TZ }, encoding: 'utf8' }).stdout.trim(), '1095', TZ);
});
test('scheduler: first steps, growth, ordering, limits, no mutation', () => {
  let c = R.cardOf(null, '2026-01-01', '2026-01-05');
  assert.equal(c.due, '2026-01-02'); assert.deepEqual(R.intervals(c, '2026-01-05'), { again: 1, hard: 2, good: 4, easy: 7 });
  const frozen = JSON.stringify(c), g = R.grade(c, 'good', '2026-01-05');
  assert.equal(JSON.stringify(c), frozen);
  assert.deepEqual({ ...g }, { due: '2026-01-09', interval: 4, ease: 2.5, reps: 1, lapses: 0, last: '2026-01-05', history: [{ date: '2026-01-05', grade: 'good' }] });
  assert.deepEqual(R.intervals(g, '2026-01-09'), { again: 1, hard: 5, good: 10, easy: 13 });
  const bad = R.grade(g, 'again', '2026-01-09');
  assert.deepEqual([bad.interval, bad.reps, bad.lapses, bad.ease, bad.due], [1, 0, 1, 2.3, '2026-01-10']);
  let day = '2026-01-01'; c = R.cardOf(null, '2025-12-31', day);
  for (let i = 0; i < 40; i++) { const n = R.intervals(c, day); assert.ok(n.again <= n.hard && n.hard <= n.good && n.good <= n.easy && n.easy <= R.MAX_INTERVAL); if (n.easy < R.MAX_INTERVAL) assert.ok(n.hard < n.good && n.good < n.easy); c = R.grade(c, ['good', 'easy', 'hard'][i % 3], day); assert.ok(c.ease >= 1.3 && c.ease <= 3); day = c.due; }
  assert.equal(c.interval, 365); assert.throws(() => R.grade(c, 'perfect', day), /Choose/);
});
test('an early review never shortens on Good, and a late one grows from the planned interval', () => {
  const c = { ...R.cardOf(null, '2026-01-01', '2026-01-01'), reps: 4, interval: 30, last: '2026-03-01', due: '2026-03-31' };
  assert.deepEqual(R.intervals(c, '2026-03-04'), { again: 1, hard: 4, good: 30, easy: 31 });
  assert.equal(R.intervals(c, '2026-09-01').good, 75); assert.equal(R.intervals(c, '2026-02-01').again, 1);
});
test('damaged card fields get defaults and unknown fields stay', () => {
  const c = R.cardOf({ due: 'soon', interval: -4, ease: 'x', reps: 1.5, history: 'no', mine: 7 }, '2026-01-01', '2026-02-01');
  assert.deepEqual([c.due, c.interval, c.ease, c.reps, c.history.length, c.mine], ['2026-01-02', 1, 2.5, 0, 0, 7]);
  for (const x of [null, 5, 'x', []]) assert.equal(R.cardOf(x, 'bad', '2026-02-01').due, '2026-02-01');
});
test('forecast has 14 days, puts overdue cards on today and leaves paused ones out', () => {
  const solved = { a: rec('A', '2026-01-01'), b: rec('B', '2026-02-10'), c: rec('C', '2026-01-01'), d: rec('D', '2030-01-01') };
  const rows = R.build(solved, { c: { paused: true } }, '2026-02-10'), f = R.forecast(rows, '2026-02-10');
  assert.equal(f.length, 14); assert.deepEqual(f.slice(0, 2).map((d) => d.count), [1, 1]); assert.equal(f.reduce((a, d) => a + d.count, 0), 2);
  assert.deepEqual(R.summary(rows), { due: 1, upcoming: 2, total: 4, next: { slug: 'a', id: '1', title: 'A', difficulty: 'Easy', due: '2026-01-02' } });
});

test('empty: nothing solved, no files written', async (t) => {
  const x = setup(t); await x.open();
  const s = await x.send({ type: 'ready' });
  assert.deepEqual([s.items, s.due, s.error], [[], [], undefined]); assert.equal(existsSync(x.Q), false); assert.equal(existsSync(x.P), false);
  assert.deepEqual(x.f.due(), []); assert.equal(x.f.summary().next, null); assert.equal(x.f.remind('nope'), false);
  await x.ext.run('dsa.reviewNext'); assert.match(x.ext.messages.at(-1)[1], /Nothing to review yet/);
});
test('grade, duplicate and stale messages, undo, records untouched', async (t) => {
  const x = setup(t, { solved: { a: rec('A', ago(9), { mine: 'keep' }) }, review: { other: 1, cards: { a: { due: ago(1), note: 'keep' }, gone: { due: 'x', z: 1 } } } }), before = readFileSync(x.P, 'utf8');
  await x.open(); const page = x.ext.panel('dsaReview'), m = { type: 'grade', slug: 'a', grade: 'good', seen: 0 };
  page.send(m); page.send(m); let s = await x.send(m);
  assert.equal(x.cards().a.history.length, 1); assert.equal(x.cards().a.due, R.addDays(TODAY, 4)); assert.equal(x.cards().a.note, 'keep'); assert.deepEqual(x.cards().gone, { due: 'x', z: 1 }); assert.equal(JSON.parse(readFileSync(x.Q)).other, 1);
  assert.equal(s.due.length, 0); assert.equal(s.undo.grade, 'good');
  const { token } = s.undo; s = await x.send({ type: 'undo', token });
  assert.equal(x.cards().a.history.length, 0); assert.equal(x.cards().a.due, ago(1)); assert.equal(s.undo, null); assert.equal(s.due.length, 1);
  await x.send({ type: 'undo', token }); assert.equal(x.cards().a.history.length, 0);
  assert.equal(readFileSync(x.P, 'utf8'), before); assert.deepEqual(x.errors(), []);
});
test('undo is refused when the card changed after the grade', async (t) => {
  const x = setup(t, { solved: { a: rec('A', ago(9)) } }); await x.open();
  const { undo } = await x.send({ type: 'grade', slug: 'a', grade: 'easy', seen: 0 });
  const s = await x.send({ type: 'date', slug: 'a', date: R.addDays(TODAY, 2) }); assert.equal(s.undo, null);
  await x.send({ type: 'undo', token: undo.token }); assert.equal(x.cards().a.history.length, 1); assert.match(x.errors()[0], /grade was kept/);
});
test('snooze, pick a date, pause, resume, bring forward', async (t) => {
  const x = setup(t, { solved: { a: rec('A', ago(9)) } }); await x.open();
  let s = await x.send({ type: 'snooze', slug: 'a' }); assert.equal(s.items[0].due, R.addDays(TODAY, 1)); assert.equal(s.items[0].reviews, 0);
  s = await x.send({ type: 'date', slug: 'a', date: R.addDays(TODAY, 40) }); assert.equal(s.items[0].due, R.addDays(TODAY, 40)); await x.send({ type: 'snooze', slug: 'a' }); assert.equal(x.cards().a.due, R.addDays(TODAY, 40));
  assert.equal(x.f.remind('a'), true); assert.equal(x.f.due()[0].due, TODAY);
  s = await x.send({ type: 'pause', slug: 'a', paused: true }); assert.equal(s.items[0].status, 'paused'); await x.send({ type: 'grade', slug: 'a', grade: 'good', seen: 0 }); assert.equal(x.cards().a.history.length, 0);
  await x.ext.run('dsa.reviewNext'); assert.match(x.ext.messages.at(-1)[1], /paused/);
  s = await x.send({ type: 'pause', slug: 'a', paused: false }); assert.equal(s.items[0].status, 'due'); assert.deepEqual(x.errors(), []);
});
test('bad messages change nothing', async (t) => {
  const x = setup(t, { solved: { a: rec('A', ago(9)) } }); await x.open();
  for (const m of [{ type: 'grade', slug: 'a', grade: 'x', seen: 0 }, { type: 'grade', slug: 'zz', grade: 'good', seen: 0 }, { type: 'grade', slug: 'constructor', grade: 'good', seen: 0 }, { type: 'grade', grade: 'good' }, { type: 'date', slug: 'a', date: '2027-02-30' }, { type: 'date', slug: 'a', date: ago(1) }, { type: 'open', slug: '../x' }, { type: 'perDay', n: 0 }, { type: 'perDay', n: '9' }, { type: 'pause', slug: 'a', paused: 'yes' }, { type: 'toString' }, { type: 'grade', slug: 'a', grade: 'good' }, {}]) await x.send(m);
  assert.equal(existsSync(x.Q), false); assert.equal(x.errors().length, 9);
});
test("today's set size is saved without touching the cards", async (t) => {
  const x = setup(t, { solved: { a: rec('A', ago(9)) }, review: { cards: { a: { due: ago(3), k: 1 } }, extra: true } }); await x.open();
  assert.equal(x.state().perDay, 5); assert.equal((await x.send({ type: 'perDay', n: 8 })).perDay, 8);
  assert.deepEqual(JSON.parse(readFileSync(x.Q)), { cards: { a: { due: ago(3), k: 1 } }, extra: true, perDay: 8 });
});
test('damaged files: clear error and nothing overwritten', async (t) => {
  for (const [review, solved] of [['{"cards": {', { a: rec('A', ago(3)) }], ['{"cards": [1]}', { a: rec('A', ago(3)) }], [undefined, '{oops']]) {
    const x = setup(t, { solved, review }), before = review && readFileSync(x.Q, 'utf8'); await x.open();
    assert.match(x.state().error, /damaged, so nothing was changed/);
    for (const m of [{ type: 'grade', slug: 'a', grade: 'good', seen: 0 }, { type: 'perDay', n: 9 }]) await x.send(m);
    assert.ok(x.errors().length); if (review) assert.equal(readFileSync(x.Q, 'utf8'), before); else assert.equal(readFileSync(x.P, 'utf8'), solved);
    assert.deepEqual(x.f.due(), []); assert.match(x.f.summary().error, /damaged/);
  }
});
test('odd records: missing fields, future dates, deleted folder', async (t) => {
  const x = setup(t, { solved: { a: null, b: { title: 'B' }, c: rec('C', '2099-05-31'), d: { id: 7, title: 'D: x?', date: ago(1) } }, notes: false }); await x.open();
  const s = x.state(); assert.equal(s.items.length, 4); assert.deepEqual(s.due.toSorted(), ['a', 'b', 'd']); assert.equal(s.items[2].due, '2099-06-01'); assert.equal(s.items[0].title, 'a'); assert.equal(s.items[3].local, false);
  await x.send({ type: 'note', slug: 'd' }); assert.match(x.errors()[0], /no note/);
});
test('solving again: new card for tomorrow, a due card waits for a grade', async (t) => {
  const x = setup(t, { solved: { b: rec('B', ago(20)), 'two-sum': rec('Two Sum', ago(9)) } });
  const one = makeProblem(core, x.problems).dir, two = makeProblem(core, x.problems, { id: '2', slug: 'new-one', title: 'New One' }).dir; await x.open();
  x.ext.api.markSolved(two); assert.equal(x.cards()['new-one'].due, R.addDays(TODAY, 1));
  x.ext.api.markSolved(one); let s = x.state(); assert.equal(s.due[0], 'two-sum'); assert.ok(s.items.find((i) => i.slug === 'two-sum').again); assert.equal(x.cards()['two-sum'].history.length, 0);
  s = await x.send({ type: 'grade', slug: 'two-sum', grade: 'hard', seen: 0 }); s = await x.send({ type: 'undo', token: s.undo.token }); assert.equal(s.due[0], 'two-sum');
  assert.deepEqual(s.items.find((i) => i.slug === 'two-sum').topics, ['Array', 'Hash Table']);
});
test('reviewNext and the card open the local problem; the note opens; no solution text is sent', async (t) => {
  const x = setup(t, { solved: { 'two-sum': rec('Two Sum', ago(9)) } }), { dir } = makeProblem(core, x.problems); writeFileSync(path.join(x.vault, 'LeetCode', '0001 Two Sum.md'), 'SECRET');
  await x.ext.run('dsa.reviewNext'); assert.ok(x.ext.opened.at(-1).startsWith(dir));
  await x.open(); assert.equal(x.state().items[0].note, true); await x.send({ type: 'open', slug: 'two-sum' }); assert.ok(x.ext.opened.at(-1).startsWith(dir));
  await x.send({ type: 'note', slug: 'two-sum' }); assert.match(x.ext.opened.at(-1), /0001 Two Sum\.md$/);
  assert.doesNotMatch(JSON.stringify(x.ext.panel('dsaReview').posted), /SECRET|class Solution|vector<int>/);
});
test('past mistakes come from the journal, and a broken journal does not stop the page', async (t) => {
  const x = setup(t, { solved: { a: rec('A', ago(9)) } }), calls = [];
  x.ext.api.features.journal = { entries: () => [{ slug: 'a', what: 'Off by one', why: 'w', fix: 'f', tags: ['bounds'], created: `${ago(2)}T12:00:00`, code: 'HIDDEN' }], openFor: (p) => calls.push(p) };
  await x.open(); assert.deepEqual(x.state().items[0].mistakes, [{ what: 'Off by one', why: 'w', fix: 'f', tags: ['bounds'], resolved: false, date: ago(2) }]);
  await x.send({ type: 'mistake', slug: 'a' }); assert.equal(calls[0].slug, 'a'); assert.deepEqual(calls[0].tags, []);
  x.ext.api.features.journal.entries = () => { throw new Error('journal broken'); }; assert.equal((await x.send({ type: 'ready' })).journalError, 'journal broken'); assert.equal(x.state().items.length, 1);
});
test('500 records stay fast', async (t) => {
  const solved = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`p-${i}`, rec(`P ${i}`, ago(i), { id: String(i) })])), x = setup(t, { solved }), a = performance.now(); await x.open();
  assert.equal(x.state().items.length, 500); assert.equal(x.state().due.length, 499); assert.equal(x.state().due[0], 'p-499'); assert.ok(performance.now() - a < 1500);
});
