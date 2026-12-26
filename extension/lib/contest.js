// Contest rules: scoring, events and checks. No VS Code, no files, no clock of its own.
'use strict';
const MIN = 60000, PENALTY = 5 * MIN, MAX = 8;
const POINTS = { Easy: 3, Medium: 5, Hard: 7 };
const TOPICS = [['array', 'Arrays'], ['hash-table', 'Hashing'], ['string', 'Strings'], ['two-pointers', 'Two pointers'], ['sliding-window', 'Sliding window'], ['prefix-sum', 'Prefix sum'], ['binary-search', 'Binary search'], ['sorting', 'Sorting'], ['stack', 'Stack'], ['monotonic-stack', 'Monotonic stack'], ['linked-list', 'Linked list'], ['tree', 'Trees'], ['heap-priority-queue', 'Heap'], ['backtracking', 'Backtracking'], ['graph', 'Graphs'], ['union-find', 'Union-find'], ['trie', 'Trie'], ['dynamic-programming', 'Dynamic programming'], ['greedy', 'Greedy'], ['bit-manipulation', 'Bit manipulation'], ['math', 'Math']];
const NOT_CODE = new Set(['database', 'shell', 'concurrency']); // cannot be solved in the local judge
const letter = (i) => String.fromCharCode(65 + i);
const isSlug = (s) => typeof s === 'string' && /^[a-z0-9][a-z0-9-]{0,199}$/.test(s);
/** LeetCode writes EASY in some answers and Easy in others. */
const level = (d) => { const s = String(d || ''), n = s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); return POINTS[n] ? n : 'Medium'; };

/** Checks what the setup page asks for. Returns { minutes, picks:[{slug, points}] } or throws a plain message. */
function checkSetup(m) {
  const minutes = Number(m?.minutes);
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 300) throw new Error('Choose a duration from 5 to 300 minutes.');
  const list = m.problems;
  if (!Array.isArray(list) || !list.length) throw new Error('Choose at least one problem.');
  if (list.length > MAX) throw new Error(`A contest has at most ${MAX} problems.`);
  const seen = new Set(), picks = [];
  for (const p of list) {
    if (!isSlug(p?.slug)) throw new Error('One of the chosen problems is not valid. Remove it and add it again.');
    if (seen.has(p.slug)) throw new Error(`"${p.slug}" is in the set twice. Remove one of them.`);
    seen.add(p.slug);
    const points = p.points == null || p.points === '' ? null : Number(p.points);
    if (points !== null && (!Number.isInteger(points) || points < 1 || points > 100)) throw new Error('Points must be a whole number from 1 to 100.');
    picks.push({ slug: p.slug, points });
  }
  return { minutes, picks };
}
function create({ title, minutes, problems, now }) {
  return {
    id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, title, minutes, startedAt: now, endsAt: now + minutes * MIN,
    warned: [10, 1].filter((w) => minutes <= w),
    problems: problems.map((p) => ({ slug: p.slug, id: p.id, title: p.title, difficulty: level(p.difficulty), points: p.points ?? POINTS[level(p.difficulty)], ...(p.kept ? { kept: true } : {}), tests: null, events: [] }))
  };
}
const num = Number.isFinite;
const valid = (c) => !!c && typeof c === 'object' && typeof c.id === 'string' && num(c.startedAt) && num(c.endsAt) && c.endsAt > c.startedAt && Array.isArray(c.problems) && c.problems.length > 0
  && c.problems.every((p) => p && isSlug(p.slug) && num(p.points) && Array.isArray(p.events) && p.events.every((e) => e && num(e.at) && typeof e.type === 'string'));
/** The last moment is not part of the contest: at endsAt exactly the time is up. */
const isOver = (c, now) => now >= c.endsAt;
const remaining = (c, now) => Math.min(c.endsAt - c.startedAt, Math.max(0, c.endsAt - now));
const accepted = (p) => p.events.find((e) => e.type === 'accepted');
const find = (c, slug) => c.problems.find((p) => p.slug === slug);

/** Adds 'accepted' or 'wrong'. Returns null when it counted, otherwise the reason it was ignored. */
function record(c, slug, type, now) {
  const p = find(c, slug);
  if (!p) return 'That problem is not in this contest.';
  if (type !== 'accepted' && type !== 'wrong') return 'Unknown result.';
  if (isOver(c, now)) return 'Time is up, so this was not counted.';
  if (accepted(p)) return `${p.title} is already accepted.`;
  p.events.push({ type, at: Math.max(now, c.startedAt, ...p.events.map((e) => e.at)) });
  return null;
}
/** Takes back the newest result of one problem and returns it, or null. */
function undo(c, slug, now) {
  const p = find(c, slug);
  return !p || isOver(c, now) || !p.events.length ? null : p.events.pop();
}
/** What to warn about now: 10, 1 or null. Marks it, so each warning comes once. */
function warning(c, now) {
  const left = remaining(c, now), done = (c.warned ||= []);
  const due = [10, 1].filter((w) => left > 0 && left <= w * MIN && !done.includes(w));
  done.push(...due);
  return due.length ? Math.min(...due) : null;
}
function score(c) {
  let points = 0, max = 0, solved = 0, last = 0, wrongs = 0, passed = 0, cases = 0;
  const problems = c.problems.map((p, i) => {
    const ok = accepted(p), before = p.events.filter((e) => e.type === 'wrong' && (!ok || e.at <= ok.at)).length;
    max += p.points;
    if (p.tests && !p.tests.compile) { passed += p.tests.passed || 0; cases += p.tests.total || 0; }
    if (ok) { solved++; points += p.points; wrongs += before; last = Math.max(last, ok.at - c.startedAt); }
    return { ...p, letter: letter(i), solved: !!ok, time: ok ? ok.at - c.startedAt : null, wrong: before, attempts: before + (ok ? 1 : 0), events: p.events.map((e) => ({ type: e.type, at: e.at - c.startedAt })) };
  });
  return { problems, points, max, solved, count: problems.length, wrongs, finish: solved ? last + wrongs * PENALTY : null, passed, cases };
}
const share = (s) => (s.max ? Math.round((s.points / s.max) * 100) : 0);
/** Everything the page needs to draw one contest. */
function view(c) {
  const s = score(c);
  return { id: c.id, title: String(c.title || 'Contest'), minutes: Math.round((c.endsAt - c.startedAt) / MIN), startedAt: c.startedAt, endsAt: c.endsAt, endedAt: c.endedAt ?? null, reason: c.reason ?? null, ...s, percent: share(s) };
}
/** Compares a finished contest with the ones that started before it. */
function compare(history, c) {
  const before = history.filter((h) => h.id !== c.id && h.startedAt < c.startedAt).sort((a, b) => a.startedAt - b.startedAt);
  if (!before.length) return null;
  const me = view(c), last = view(before.at(-1)), all = before.map((h) => share(score(h))), best = Math.max(...all);
  return { count: before.length, last: { title: last.title, percent: last.percent, solved: last.solved, count: last.count, finish: last.finish }, delta: me.percent - last.percent, best, average: Math.round(all.reduce((a, b) => a + b, 0) / all.length), record: me.percent > best };
}
/** Random pick without repeats. random() gives 0 to 1. */
function sample(list, n, random = Math.random) {
  const a = [...list], out = [];
  while (a.length && out.length < n) out.push(a.splice(Math.min(a.length - 1, Math.floor(random() * a.length)), 1)[0]);
  return out;
}
function clock(ms) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), two = (n) => String(n).padStart(2, '0');
  return `${h ? h + ':' : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}
/** True when the solution differs from LeetCode's empty starting code. */
function hasWork(code, snippet) {
  const tidy = (s) => String(s || '').replace(/\s+/g, '').replace(/pass$/, '');
  return tidy(code) !== tidy(snippet);
}

module.exports = { MIN, PENALTY, MAX, POINTS, TOPICS, NOT_CODE, letter, isSlug, level, checkSetup, create, valid, isOver, remaining, accepted, find, record, undo, warning, score, view, compare, sample, clock, hasWork };
