import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT, loadExtension, makeProblem } from './tools/mock-vscode.mjs';
const require = createRequire(import.meta.url), core = require(path.join(ROOT, 'lib/core.js')), lib = require(path.join(ROOT, 'lib/contest.js'));
const MIN = 60000, T0 = Date.now();
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const set = (n = 3) => ['a', 'b', 'c'].slice(0, n).map((slug, i) => ({ slug, id: String(i + 1), title: slug.toUpperCase(), difficulty: ['Easy', 'Medium', 'Hard'][i] }));
const make = (minutes = 60, n = 3) => lib.create({ title: 'Contest 1', minutes, problems: set(n), now: T0 });

/** A workspace with its own temp folder, a clock we can move and stub neighbours. Never touches the network. */
function world(t, { problems = 2, answers = {}, dir, at = T0 } = {}) {
  const root = dir || mkdtempSync(path.join(tmpdir(), 'dsa-contest-'));
  if (!dir) t.after(() => rmSync(root, { recursive: true, force: true }));
  if (!dir) for (let i = 0; i < problems; i++) makeProblem(core, root, { id: String(i + 1), slug: ['two-sum', 'three-sum', 'four-sum'][i], title: ['Two Sum', 'Three Sum', 'Four Sum'][i], difficulty: ['Easy', 'Medium', 'Hard'][i] });
  const ext = loadExtension({ problems: root, answers }), host = ext.api.host, clock = { t: at }, calls = { remind: [], openFor: [] };
  host.now = () => clock.t;
  // The extension does not hand back the promise of a page message, so catch it here.
  let pending; const panel = host.panel; host.panel = (o) => panel({ ...o, onMessage: (m, h) => (pending = (async () => o.onMessage(m, h))()) });
  const real = { fetchProblem: core.fetchProblem, listProblems: core.listProblems };
  core.fetchProblem = async () => { throw new Error('offline'); }; core.listProblems = async () => { throw new Error('offline'); };
  t.after(() => Object.assign(core, real));
  host.features.review = { due: () => [], remind: (s) => calls.remind.push(s) };
  host.features.journal = { openFor: (p, pre) => calls.openFor.push([p, pre]) };
  const file = path.join(root, '.contests.json');
  const w = { root, ext, host, clock, calls, file, core, feature: host.features.contest, data: () => JSON.parse(readFileSync(file, 'utf8')), send: async (m) => { pending = null; ext.panel('dsaContest').send(m); await pending?.catch(() => {}); await wait(0); }, last: (type) => ext.panel('dsaContest').posted.findLast((m) => m.type === type), errors: () => ext.messages.filter((m) => m[0] === 'showErrorMessage').map((m) => m[1]) };
  w.open = async () => { await ext.run('dsa.contest'); await w.send({ type: 'ready' }); return w; };
  w.start = async (slugs = ['two-sum', 'three-sum'], minutes = 60) => { await w.open(); await w.send({ type: 'start', minutes, problems: slugs.map((slug) => ({ slug })) }); return w; };
  return w;
}

test('scoring: penalty only on accepted problems, finish time is last accepted plus 5 minutes each', () => {
  const c = make();
  assert.equal(lib.record(c, 'a', 'wrong', T0 + 2 * MIN), null);
  assert.equal(lib.record(c, 'a', 'accepted', T0 + 10 * MIN), null);
  assert.equal(lib.record(c, 'b', 'accepted', T0 + 30 * MIN), null);
  lib.record(c, 'c', 'wrong', T0 + 40 * MIN); lib.record(c, 'c', 'wrong', T0 + 41 * MIN);
  const s = lib.score(c);
  assert.deepEqual([s.points, s.max, s.solved, s.finish], [8, 15, 2, 35 * MIN]);
  assert.deepEqual(s.problems.map((p) => [p.letter, p.wrong, p.attempts, p.time]), [['A', 1, 2, 10 * MIN], ['B', 0, 1, 30 * MIN], ['C', 2, 2, null]]);
});
test('wrong or accepted after accepted is ignored; undo takes back one step at a time', () => {
  const c = make();
  lib.record(c, 'a', 'wrong', T0 + 1); lib.record(c, 'a', 'accepted', T0 + 2);
  assert.match(lib.record(c, 'a', 'wrong', T0 + 3), /already accepted/); assert.match(lib.record(c, 'a', 'accepted', T0 + 3), /already accepted/);
  assert.equal(lib.undo(c, 'a', T0 + 4).type, 'accepted'); assert.equal(lib.score(c).solved, 0);
  assert.equal(lib.record(c, 'a', 'wrong', T0 + 5), null); assert.equal(lib.score(c).problems[0].wrong, 2);
  lib.undo(c, 'a', T0 + 6); lib.undo(c, 'a', T0 + 6); assert.equal(lib.undo(c, 'a', T0 + 6), null);
});
test('the boundary: one ms before the end counts, the end itself does not', () => {
  const c = make();
  assert.equal(lib.record(c, 'a', 'accepted', c.endsAt - 1), null);
  assert.match(lib.record(c, 'b', 'accepted', c.endsAt), /Time is up/); assert.equal(lib.undo(c, 'a', c.endsAt), null);
  assert.equal(lib.remaining(c, c.endsAt + 9e9), 0); assert.equal(lib.remaining(c, T0 - 9e9), 60 * MIN); // system clock moved back
  lib.record(c, 'b', 'wrong', T0 - 9e9); assert.equal(c.problems[1].events[0].at, T0);
});
test('zero solved, warnings, clock text and comparison', () => {
  const c = make(), s = lib.score(c); assert.deepEqual([s.points, s.finish, s.solved], [0, null, 0]);
  assert.equal(lib.warning(c, T0 + 49 * MIN), null); assert.equal(lib.warning(c, T0 + 50 * MIN), 10); assert.equal(lib.warning(c, T0 + 51 * MIN), null); assert.equal(lib.warning(c, T0 + 59 * MIN), 1); assert.equal(lib.warning(c, T0 + 59.5 * MIN), null);
  const late = make(); assert.equal(lib.warning(late, T0 + 59.5 * MIN), 1); assert.equal(lib.warning(late, T0 + 59.6 * MIN), null); // slept through the first one
  assert.equal(lib.warning(make(10), T0 + 1), null);
  assert.equal(lib.clock(90 * MIN), '1:30:00'); assert.equal(lib.clock(59001), '01:00'); assert.equal(lib.clock(0), '00:00');
  const later = { ...make(), id: 'later', startedAt: T0 + 1 }; lib.record(later, 'a', 'accepted', T0 + 5 * MIN);
  assert.equal(lib.compare([c, later], c), null);
  const k = lib.compare([later, c], later); assert.deepEqual([k.count, k.delta, k.best, k.record], [1, 20, 0, true]);
});
test('setup checks', () => {
  const ok = [{ slug: 'two-sum' }];
  for (const minutes of [4, 301, 30.5, 'x', undefined, NaN]) assert.throws(() => lib.checkSetup({ minutes, problems: ok }), /5 to 300/);
  for (const minutes of [5, 300]) assert.equal(lib.checkSetup({ minutes, problems: ok }).minutes, minutes);
  assert.throws(() => lib.checkSetup({ minutes: 60, problems: [] }), /at least one/);
  assert.throws(() => lib.checkSetup({ minutes: 60, problems: Array.from({ length: 9 }, (_, i) => ({ slug: 'p' + i })) }), /at most 8/);
  assert.throws(() => lib.checkSetup({ minutes: 60, problems: [...ok, ...ok] }), /twice/);
  assert.throws(() => lib.checkSetup({ minutes: 60, problems: [{ slug: '../evil' }] }), /not valid/);
  for (const points of [0, 101, 2.5, 'a']) assert.throws(() => lib.checkSetup({ minutes: 60, problems: [{ slug: 'x', points }] }), /Points/);
});

test('start, events, solved list, early end needs confirmation, history is restored exactly', async (t) => {
  const w = await world(t, { answers: { showWarningMessage: [undefined, 'End contest'] } }).start();
  assert.equal(w.feature.active().problems.length, 2); assert.equal(w.last('state').active.problems[1].points, 5);
  w.clock.t += 5 * MIN; await w.send({ type: 'wrong', slug: 'two-sum' });
  w.clock.t += 5 * MIN; await w.send({ type: 'accepted', slug: 'two-sum' }); await w.send({ type: 'accepted', slug: 'two-sum' });
  assert.ok(w.host.readProgress().solved['two-sum']); assert.equal(w.data().active.problems[0].events.length, 2);
  assert.match(w.ext.status.at(-1).text, /50:00 {2}1\/2/); assert.equal(w.ext.status.at(-1).command, 'dsa.contest');
  await w.send({ type: 'end' }); assert.ok(w.feature.active(), 'cancel keeps it running');
  await w.send({ type: 'end' }); assert.equal(w.feature.active(), null);
  const h = w.data().history[0]; assert.deepEqual([h.reason, h.endedAt - h.startedAt], ['early', 10 * MIN]);
  assert.equal(w.feature.summary().last.finish, 15 * MIN); assert.equal(w.ext.status.at(-1).shown, false);
  const text = readFileSync(w.file, 'utf8'), again = await world(t, { dir: w.root, at: w.clock.t }).open();
  assert.equal(again.last('state').history[0].points, 3); assert.equal(readFileSync(w.file, 'utf8'), text);
});
test('restart in the middle keeps the end time and the events', async (t) => {
  const w = await world(t).start(); w.clock.t += MIN; await w.send({ type: 'wrong', slug: 'three-sum' });
  const ends = w.data().active.endsAt, again = await world(t, { dir: w.root, at: T0 + 20 * MIN }).open();
  await wait(); const a = again.last('state').active;
  assert.equal(a.endsAt, ends); assert.equal(a.problems[1].wrong, 1); assert.match(again.ext.status.at(-1).text, /40:00/);
});
test('time runs out while VS Code is closed: finishes at the real end and shows the result', async (t) => {
  const w = await world(t).start(), id = w.data().active.id;
  const again = world(t, { dir: w.root, at: T0 + 500 * MIN }); await wait();
  const h = again.data().history[0]; assert.equal(again.data().active, null); assert.deepEqual([h.id, h.reason, h.endedAt], [id, 'time', h.endsAt]);
  await again.open(); assert.equal(again.last('finished').id, id);
});
test('late events are not counted and the contest finishes once', async (t) => {
  const w = await world(t).start(); w.clock.t = w.data().active.endsAt;
  await w.send({ type: 'accepted', slug: 'two-sum' }); w.feature.tick(); w.feature.tick();
  assert.equal(w.data().history.length, 1); assert.equal(w.feature.summary().last.solved, 0); assert.equal(w.host.readProgress().solved['two-sum'], undefined);
});
test('warns once at 10 and 1 minutes, also after a restart', async (t) => {
  const w = await world(t).start(), warned = (x) => x.ext.messages.filter((m) => m[0] === 'showWarningMessage').map((m) => m[1]);
  w.clock.t += 50 * MIN; w.feature.tick(); w.feature.tick(); assert.deepEqual(warned(w), ['10 minutes left in Contest 1.']);
  const again = world(t, { dir: w.root, at: T0 + 52 * MIN }); await wait(); again.feature.tick(); assert.deepEqual(warned(again), []);
  again.clock.t = T0 + 59 * MIN; again.feature.tick(); again.feature.tick(); assert.deepEqual(warned(again), ['Last minute in Contest 1.']);
});
test('failed fetch: names the problem and does not start', async (t) => {
  const w = await world(t).start(['two-sum', 'word-ladder']);
  assert.equal(w.feature.active(), null); assert.equal(existsSync(w.file), false);
  assert.deepEqual(w.last('failed').failed, [{ slug: 'word-ladder', why: 'offline' }]); assert.ok(w.last('idle'));
});
test('double click on start makes one contest, and a second start is refused', async (t) => {
  const w = await world(t).open(), m = { type: 'start', minutes: 30, problems: [{ slug: 'two-sum' }] };
  await Promise.all([w.send(m), w.send(m)]); const { id } = w.data().active;
  await w.send(m); assert.equal(w.data().active.id, id); assert.match(w.errors().at(-1), /already running/); assert.equal(w.data().history.length, 0);
});
test('existing code is kept and reported', async (t) => {
  const w = world(t), dir = w.host.dirOf('two-sum'), f = path.join(dir, 'solution.cpp');
  const fresh = await w.open(); assert.deepEqual(fresh.last('state').local.map((p) => p.work), [false, false]);
  const mine = readFileSync(f, 'utf8').replace('return {};', 'return {}; // mine'); writeFileSync(f, mine);
  await w.start(); assert.equal(readFileSync(f, 'utf8'), mine);
  assert.match(w.last('notice').text, /Two Sum already had your code/); assert.deepEqual(w.data().active.problems.map((p) => !!p.kept), [true, false]);
});
test('damaged file: shown, never overwritten, start refused', async (t) => {
  for (const bad of ['{oops', '{"active":{"id":1},"history":[]}', '{"active":null,"history":{}}']) {
    const w = world(t); writeFileSync(w.file, bad); await w.start(['two-sum']);
    assert.match(w.last('state').error, /damaged/); assert.match(w.errors().at(-1), /damaged/); assert.equal(readFileSync(w.file, 'utf8'), bad);
    assert.equal(w.feature.active(), null); assert.equal(w.feature.summary().total, 0);
  }
});
test('undo keeps the solved record, says so, and accepting again does not repeat it', async (t) => {
  const w = await world(t).start(); let marks = 0; const real = w.host.markSolved; w.host.markSolved = (d) => { marks++; real(d); };
  await w.send({ type: 'accepted', slug: 'two-sum' }); await w.send({ type: 'undo', slug: 'two-sum' });
  assert.match(w.last('notice').text, /stays in your solved list/); assert.equal(w.last('state').active.solved, 0);
  await w.send({ type: 'accepted', slug: 'two-sum' }); assert.equal(marks, 1); assert.equal(w.last('state').active.solved, 1);
});
test('"Accepted, mark solved" elsewhere counts for the running contest', async (t) => {
  const w = await world(t).start(); w.clock.t += 7 * MIN; w.host.markSolved(w.host.dirOf('three-sum'));
  assert.equal(w.last('state').active.problems[1].time, 7 * MIN); assert.equal(w.last('state').active.problems[1].events.length, 1);
});
test('local tests: real run, compile error, and a run that ends too late', async (t) => {
  const w = await world(t).start(), f = core.addLanguage(w.host.dirOf('two-sum'), 'python'), code = readFileSync(f, 'utf8'); // the newest file is the one that runs
  writeFileSync(f, code.replace('return []', 'return [0, 1]'));
  await w.send({ type: 'tests', slug: 'two-sum' }); let p = w.last('state').active.problems[0];
  assert.deepEqual([p.tests.passed, p.tests.total, p.testing], [1, 1, false]);
  writeFileSync(f, code.replace('return []', 'return [1, 5]')); await w.send({ type: 'tests', slug: 'two-sum' });
  p = w.last('state').active.problems[0]; assert.deepEqual([p.tests.passed, p.tests.total, p.tests.lang], [0, 1, 'python']); assert.match(p.detail, /want {2}\[0,1\]/);
  const real = core.runTests; core.runTests = async () => { throw Object.assign(new Error('Compile error'), { detail: 'oops was not declared' }); };
  await w.send({ type: 'tests', slug: 'two-sum' }); p = w.last('state').active.problems[0]; assert.equal(p.tests.compile, true); assert.match(p.detail, /oops/);
  core.runTests = async () => { w.clock.t = T0 + 61 * MIN; return { results: [{ status: 'pass', input: [] }] }; };
  try { await w.send({ type: 'tests', slug: 'three-sum' }); } finally { core.runTests = real; }
  w.feature.tick(); assert.equal(w.data().history[0].problems[1].tests, null);
});
test('search: exact number first, Premium marked, SQL left out, offline explained', async (t) => {
  const w = await world(t).open();
  await w.send({ type: 'search', q: '15', seq: 4 }); assert.match(w.last('found').error, /did not answer/); assert.equal(w.last('found').seq, 4);
  core.listProblems = async () => ({ total: 3, questions: [{ id: '150', slug: 'x', title: 'X', difficulty: 'Easy' }, { id: '15', slug: '3sum', title: '3Sum', difficulty: 'MEDIUM', paidOnly: true }, { id: '175', slug: 'sql', title: 'SQL', difficulty: 'Easy', topicTags: [{ slug: 'database' }] }] });
  await w.send({ type: 'search', q: '15', seq: 5 }); assert.deepEqual(w.last('found').items.map((x) => [x.slug, x.premium, x.difficulty]), [['3sum', true, 'Medium'], ['x', false, 'Easy']]);
});
test('surprise: chosen difficulty and topic, no solved, Premium or repeated ones, local when offline', async (t) => {
  const w = await world(t).open(), ask = []; w.host.random = () => 0;
  await w.send({ type: 'surprise', counts: { Easy: 1, Hard: 1 }, topic: 'array', have: [] });
  assert.deepEqual(w.last('surprise').items.map((x) => x.slug), ['two-sum']); assert.match(w.last('surprise').text, /did not answer.*1 Hard/);
  w.host.markSolved(w.host.dirOf('two-sum'));
  core.listProblems = async (o) => { ask.push(o); return { total: 4, questions: ['two-sum', 'taken', 'paid', 'good'].map((slug, i) => ({ id: String(i), slug, title: slug, difficulty: 'Easy', paidOnly: slug === 'paid' })) }; };
  await w.send({ type: 'surprise', counts: { Easy: 2 }, topic: 'array', have: ['taken'] });
  assert.deepEqual(w.last('surprise').items.map((x) => x.slug), ['good']); assert.deepEqual(ask[0].filters, { difficulty: 'EASY', tags: ['array'] });
});
test('next steps: record mistake, review, upsolve; hostile messages do nothing', async (t) => {
  const w = await world(t, { answers: { showWarningMessage: ['End contest'] } }).start(); await w.send({ type: 'wrong', slug: 'three-sum' }); await w.ext.run('dsa.contestEnd');
  const { id } = w.data().history[0]; await w.send({ type: 'mistake', slug: 'three-sum', id });
  assert.equal(w.calls.openFor[0][0].slug, 'three-sum'); assert.match(w.calls.openFor[0][1].what, /Not solved in Contest 1, 1 wrong attempt/);
  await w.send({ type: 'remind', slug: 'two-sum' }); assert.deepEqual(w.calls.remind, ['two-sum']);
  await w.send({ type: 'open', slug: 'three-sum' }); assert.match(w.ext.opened.at(-1), /three_sum/);
  const n = w.ext.opened.length, text = readFileSync(w.file, 'utf8');
  for (const m of [{ type: 'open', slug: '../../x' }, { type: 'open' }, { type: 'constructor' }, { type: 'accepted', slug: 'two-sum' }, { type: 'mistake', slug: 'zzz', id: 'q' }, {}]) await w.send(m);
  assert.equal(w.ext.opened.length, n); assert.equal(readFileSync(w.file, 'utf8'), text);
  await w.ext.run('dsa.contestEnd'); assert.match(w.errors().at(-1), /No contest is running/);
});
test('no problems folder set: silent at start-up and in the background, the command opens the page with the default folder', async () => {
  const ext = loadExtension({ problems: '' }); await wait(); ext.api.features.contest.tick();
  assert.deepEqual(ext.messages, []); await ext.run('dsa.contest');
  assert.equal(ext.messages.find((m) => m[0] === 'showErrorMessage'), undefined); assert.ok(ext.panel('dsaContest'));
});
test('unknown fields survive a change', async (t) => {
  const w = await world(t).start(), d = w.data(); d.extra = 1; d.active.note = 'x'; d.history.push({ future: true }); writeFileSync(w.file, JSON.stringify(d));
  await w.send({ type: 'wrong', slug: 'two-sum' }); const e = w.data(); assert.deepEqual([e.extra, e.active.note, e.history[0]], [1, 'x', { future: true }]); assert.equal(w.last('state').history.length, 0);
});
