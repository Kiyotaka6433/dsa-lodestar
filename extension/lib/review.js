// Spaced repetition for solved problems. Pure and deterministic: the caller passes today's local date.
//
// A date is the text 'YYYY-MM-DD'. Arithmetic counts calendar days in UTC, where every day has 24 hours, so
// daylight saving, month ends and leap days cannot shift a result.
//
// The scheduler is a small SM-2 variant:
//   first review (or the first one after Again)   Again 1 day, Hard 2, Good 4, Easy 7
//   later reviews, i = interval, e = ease         Again 1 day, Hard i*1.2, Good i*e, Easy i*e*1.3
// Every success is at least one day longer than the weaker grade, up to MAX_INTERVAL.
// Ease starts at 2.5: Again -0.2, Hard -0.15, Easy +0.15, kept between 1.3 and 3.
// A card reviewed early grows from the days that really passed, but Good and Easy never shorten its interval.
'use strict';
const GRADES = ['again', 'hard', 'good', 'easy'];
const MAX_INTERVAL = 365, DAY = 86400000, PER_DAY = 5;
const EASE = { again: -0.2, hard: -0.15, good: 0, easy: 0.15 }, FIRST = { again: 1, hard: 2, good: 4, easy: 7 };

const ms = (d) => { const [y, m, day] = d.split('-').map(Number); return Date.UTC(y, m - 1, day); };
const text = (t) => new Date(t).toISOString().slice(0, 10);
const isDate = (d) => typeof d === 'string' && /^[12]\d{3}-\d\d-\d\d$/.test(d) && Number.isFinite(ms(d)) && text(ms(d)) === d;
const addDays = (d, n) => text(ms(d) + n * DAY);
const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const count = (n, min, fallback) => (Number.isInteger(n) && n >= min ? n : fallback);

/** A usable card from whatever is stored (possibly nothing). Unknown fields stay; unusable values get defaults. */
function cardOf(stored, solvedDate, today) {
  const c = isObject(stored) ? stored : {}, last = isDate(c.last) ? c.last : null, interval = Math.min(count(c.interval, 1, 1), MAX_INTERVAL);
  const natural = last ? addDays(last, interval) : isDate(solvedDate) ? addDays(solvedDate, 1) : today;
  return {
    ...c, due: isDate(c.due) ? c.due : natural, interval, ease: Number.isFinite(c.ease) ? Math.min(3, Math.max(1.3, c.ease)) : 2.5,
    reps: count(c.reps, 0, 0), lapses: count(c.lapses, 0, 0), last, history: Array.isArray(c.history) ? c.history : []
  };
}
/** Days until the next review for each grade. */
function intervals(card, today) {
  if (!card.reps) return { ...FIRST };
  const passed = card.last ? Math.max(1, daysBetween(card.last, today)) : card.interval, early = passed < card.interval, i = Math.min(card.interval, passed);
  const cap = (n) => Math.min(MAX_INTERVAL, Math.round(n)), floor = early ? card.interval : 0;
  const hard = cap(Math.max(i + 1, i * 1.2)), good = cap(Math.max(hard + 1, i * card.ease, floor)), easy = cap(Math.max(good + 1, i * card.ease * 1.3));
  return { again: 1, hard, good, easy };
}
/** The card after a grade. The given card is not changed. */
function grade(card, g, today) {
  if (!GRADES.includes(g)) throw new Error('Choose Again, Hard, Good or Easy.');
  const interval = intervals(card, today)[g], failed = g === 'again';
  return {
    ...card, interval, due: addDays(today, interval), ease: Math.min(3, Math.max(1.3, Math.round((card.ease + EASE[g]) * 100) / 100)),
    reps: failed ? 0 : card.reps + 1, lapses: card.lapses + (failed ? 1 : 0), last: today, history: [...card.history, { date: today, grade: g }]
  };
}

/** One row per solved record. again: slugs solved again today and still waiting for a grade. */
function build(solved, cards, today, again = new Set()) {
  return Object.entries(solved).map(([slug, r]) => {
    r = isObject(r) ? r : {};
    const card = cardOf(Object.hasOwn(cards, slug) ? cards[slug] : null, r.date, today), history = card.history.filter((h) => isDate(h?.date) && GRADES.includes(h.grade));
    const natural = card.last ? addDays(card.last, card.interval) : isDate(r.date) ? addDays(r.date, 1) : card.due;
    const status = card.paused === true ? 'paused' : card.due <= today ? 'due' : 'upcoming';
    return {
      slug, id: String(r.id ?? ''), title: String(r.title || slug), difficulty: ['Easy', 'Medium', 'Hard'].includes(r.difficulty) ? r.difficulty : '', solved: isDate(r.date) ? r.date : null,
      due: card.due, status, late: Math.max(0, daysBetween(card.due, today)), interval: card.interval, reviews: card.history.length, lapses: card.lapses, last: card.last,
      lastGrade: history.at(-1)?.grade || null, doneToday: history.some((h) => h.date === today), again: status === 'due' && again.has(slug), early: card.due < natural, next: intervals(card, today)
    };
  });
}
/** Solved again first, then cards the user brought forward, then the longest overdue. */
const dueOrder = (rows) => rows.filter((r) => r.status === 'due').sort((a, b) => b.again - a.again || b.early - a.early || a.due.localeCompare(b.due) || a.title.localeCompare(b.title) || a.slug.localeCompare(b.slug));
function forecast(rows, today, days = 14) {
  const out = Array.from({ length: days }, (_, i) => ({ date: addDays(today, i), count: 0 }));
  for (const r of rows) if (r.status !== 'paused') { const i = Math.max(0, daysBetween(today, r.due)); if (i < days) out[i].count++; }
  return out;
}
/** next is the first due card, or else the nearest upcoming one. */
function summary(rows) {
  const due = dueOrder(rows), up = rows.filter((r) => r.status === 'upcoming').sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title)), n = due[0] || up[0];
  return { due: due.length, upcoming: up.length, total: rows.length, next: n ? { slug: n.slug, id: n.id, title: n.title, difficulty: n.difficulty, due: n.due } : null };
}
const perDay = (n) => (Number.isInteger(n) && n >= 1 && n <= 50 ? n : PER_DAY);
module.exports = { GRADES, MAX_INTERVAL, PER_DAY, isDate, isObject, addDays, daysBetween, cardOf, intervals, grade, build, dueOrder, forecast, summary, perDay };
