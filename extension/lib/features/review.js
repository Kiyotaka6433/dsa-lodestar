// The review queue: every solved problem comes back on a schedule. .progress.json is only read here.
'use strict';
const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');
const R = require('../review');

const BODY = `<div class="page review">
<div id="error" class="card fault" role="alert" hidden></div>
<div id="main" hidden>
<header class="top"><div class="count"><b id="count">0</b><div><p class="label">Review queue</p><h1 id="headline"></h1><p id="sub" class="muted"></p></div></div>
<div class="set" id="setBox"><div class="row spread"><p class="label">Today's set</p><div class="step" role="group" aria-label="Cards per day"><button class="btn" id="less" aria-label="Fewer cards per day">&minus;</button><output id="cap"></output><button class="btn" id="more" aria-label="More cards per day">+</button></div></div><div id="cells" class="cells" role="img"></div><p id="setText" class="muted"></p></div></header>
<div id="undo" class="undo" role="status" hidden></div>
<section id="flow" aria-label="Card to review"></section>
<section id="ahead"><div class="row spread"><h2>Next 14 days</h2><p class="muted" id="aheadText"></p></div><div id="days" class="days"></div></section>
<section id="all"><div class="row spread"><h2>All completed</h2><p class="muted" id="shown" aria-live="polite"></p></div>
<div class="filters"><label>Search<input id="q" type="search" placeholder="Title or number" autocomplete="off"></label><label>Status<select id="fStatus"><option value="">Any</option><option value="due">Due</option><option value="upcoming">Upcoming</option><option value="new">Never reviewed</option><option value="mistakes">With mistakes</option><option value="paused">Paused</option></select></label><label>Difficulty<select id="fDiff"><option value="">Any</option><option>Easy</option><option>Medium</option><option>Hard</option></select></label><label>Topic<select id="fTopic"><option value="">Any</option></select></label><label>Sort<select id="sort"><option value="due">Next review</option><option value="solved">Recently solved</option><option value="title">Title</option><option value="id">Number</option><option value="difficulty">Difficulty</option><option value="reviews">Most reviewed</option><option value="lapses">Most forgotten</option></select></label></div>
<table><thead><tr><th scope="col">Problem</th><th scope="col">Difficulty</th><th scope="col">Solved</th><th scope="col">Reviews</th><th scope="col">Next review</th><th scope="col">Action</th></tr></thead><tbody id="rows"></tbody></table><div class="row" id="tail"></div></section>
</div></div>`;

module.exports = (host) => {
  const { store, vscode } = host, file = () => host.file('.review.json');
  let page, undo = null, tokens = 0, again = { date: '', slugs: new Set() };
  const busy = new Set();

  function solvedRecords() {
    const f = host.file('.progress.json'), { solved = {} } = store.read(f, { solved: {} });
    if (!R.isObject(solved)) throw new Error(`${f} is damaged, so nothing was changed. Fix or rename that file, then try again.`);
    return solved;
  }
  function schedule() {
    const data = store.read(file(), { cards: {} });
    data.cards ??= {};
    if (!R.isObject(data.cards)) throw new Error(`${file()} is damaged, so nothing was changed. Fix or rename that file, then try again.`);
    return data;
  }
  const waiting = () => (again.date === host.today() ? again.slugs : new Set());
  const rows = () => R.build(solvedRecords(), schedule().cards, host.today(), waiting());

  /** Changes one card and saves. fn returns the new card, or null to leave everything as it is. */
  function change(slug, fn) {
    const solved = solvedRecords(), data = schedule();
    if (typeof slug !== 'string' || !Object.hasOwn(solved, slug)) throw new Error('That problem is not in your solved list.');
    const before = R.cardOf(Object.hasOwn(data.cards, slug) ? data.cards[slug] : null, solved[slug]?.date, host.today()), after = fn(before);
    if (!after) return false;
    data.cards[slug] = after;
    store.write(file(), data);
    return { before, after };
  }

  const locals = new Map(); // problem.json path -> {m, problem}
  /** slug -> {dir, problem} for every problem folder. One scan, because dirOf() for each of 500 cards is slow. */
  function folders() {
    const out = new Map();
    let names = [];
    try { names = fs.readdirSync(host.problemsRoot()); } catch { /* no folder yet */ }
    for (const n of names) {
      const dir = path.join(host.problemsRoot(), n), f = path.join(dir, '.lc', 'problem.json');
      try {
        const m = fs.statSync(f).mtimeMs;
        if (locals.get(f)?.m !== m) locals.set(f, { m, problem: host.core.readProblem(dir) });
        const { problem } = locals.get(f);
        if (!out.has(problem.slug)) out.set(problem.slug, { dir, problem });
      } catch { /* not a problem folder */ }
    }
    return out;
  }
  const noteFile = (r) => { try { return host.notes.notePath(host.notesRoot(), { id: r.id, title: r.title }); } catch { return null; } };
  const localDay = (t) => { const d = new Date(t); return R.isDate(t) ? t : Number.isNaN(+d) ? '' : d.toLocaleDateString('en-CA'); };

  function state() {
    const all = rows(), dirs = folders(), mistakes = new Map(), noted = new Set();
    let journalError = '';
    try { for (const e of host.features.journal?.entries?.() || []) { if (!mistakes.has(e.slug)) mistakes.set(e.slug, []); mistakes.get(e.slug).push(e); } } catch (e) { journalError = e.message; }
    try { for (const f of fs.readdirSync(path.join(host.notesRoot(), 'LeetCode'))) noted.add(f.toLowerCase()); } catch { /* no notes yet */ }
    const str = (x) => (typeof x === 'string' ? x : '');
    const items = all.map((r) => {
      const f = noteFile(r), mine = mistakes.get(r.slug) || [];
      return {
        ...r, topics: (dirs.get(r.slug)?.problem.tags || []).map((t) => t.name), local: dirs.has(r.slug), note: !!f && noted.has(path.basename(f).toLowerCase()), mistakeCount: mine.length,
        mistakes: mine.slice(0, 5).map((e) => ({ what: str(e.what), why: str(e.why), fix: str(e.fix), tags: Array.isArray(e.tags) ? e.tags.map(String) : [], resolved: !!e.resolved, date: localDay(e.created) }))
      };
    });
    const last = undo && canUndo() ? { token: undo.token, slug: undo.slug, title: undo.title, grade: undo.grade, due: undo.after.due } : null;
    return { type: 'state', today: host.today(), tomorrow: R.addDays(host.today(), 1), perDay: R.perDay(schedule().perDay), items, due: R.dueOrder(all).map((r) => r.slug), forecast: R.forecast(all, host.today()), undo: last, journal: !!host.features.journal?.openFor, journalError };
  }
  function canUndo() { try { return isDeepStrictEqual(schedule().cards[undo.slug], undo.after); } catch { return false; } }
  function send() {
    if (!page) return;
    let m;
    try { m = state(); } catch (e) { m = { type: 'state', error: e.message }; }
    page.post(m);
  }
  function open(slug) { const d = host.dirOf(slug); return d ? host.openDir(d) : host.openSlug(slug); }
  const find = (slug) => { const r = rows().find((x) => x.slug === slug); if (!r) throw new Error('That problem is not in your solved list.'); return r; };

  const actions = {
    grade({ slug, grade, seen }) {
      if (!R.GRADES.includes(grade)) throw new Error('Choose Again, Hard, Good or Easy.');
      const today = host.today();
      // A second click, or a page that is out of date, carries an old review count or a card that is no longer due.
      const c = change(slug, (card) => (card.history.length !== seen || card.due > today || card.paused === true ? null : R.grade(card, grade, today)));
      if (!c) return send();
      undo = { token: ++tokens, slug, title: find(slug).title, grade, ...c, again: waiting().has(slug) };
      again.slugs.delete(slug);
      host.refresh();
    },
    undo({ token }) {
      if (!undo || undo.token !== token) return send();
      const u = undo;
      if (!canUndo()) { undo = null; send(); throw new Error('That card changed after the grade, so the grade was kept.'); }
      change(u.slug, () => u.before);
      if (u.again && again.date === host.today()) again.slugs.add(u.slug);
      undo = null;
      host.refresh();
    },
    snooze({ slug }) { const t = R.addDays(host.today(), 1); change(slug, (c) => (c.due >= t ? null : { ...c, due: t })); host.refresh(); },
    date({ slug, date }) {
      if (!R.isDate(date)) throw new Error('Pick a valid date.');
      if (date < host.today()) throw new Error('Pick today or a later date.');
      change(slug, (c) => ({ ...c, due: date }));
      host.refresh();
    },
    pause({ slug, paused }) { if (typeof paused !== 'boolean') return; change(slug, (c) => ((c.paused === true) === paused ? null : { ...c, paused })); host.refresh(); },
    remind({ slug }) { if (!remind(slug)) throw new Error('That problem is not in your solved list.'); },
    perDay({ n }) {
      if (!Number.isInteger(n) || n < 1 || n > 50) throw new Error('Choose between 1 and 50 cards a day.');
      const data = schedule();
      if (R.perDay(data.perDay) !== n) { data.perDay = n; store.write(file(), data); }
      send();
    },
    ready: send,
    find: () => host.run('dsa.open'),
    open: ({ slug }) => open(find(slug).slug),
    async note({ slug }) {
      const f = noteFile(find(slug));
      if (!f || !fs.existsSync(f)) { send(); throw new Error('There is no note for this problem yet. Open the problem, then press Alt+D, N.'); }
      await vscode.window.showTextDocument(vscode.Uri.file(f), { viewColumn: vscode.ViewColumn.Two, preview: false });
    },
    mistake({ slug }) {
      const r = find(slug), p = folders().get(slug)?.problem;
      if (!host.features.journal?.openFor) throw new Error('The mistake journal is not available.');
      return host.features.journal.openFor(p || { id: r.id, slug, title: r.title, difficulty: r.difficulty, tags: [], url: `https://leetcode.com/problems/${slug}/` });
    }
  };
  async function onMessage(m) {
    if (!Object.hasOwn(actions, m.type)) return;
    const key = `${m.type} ${m.slug}`;
    if (busy.has(key)) return;
    busy.add(key);
    try { await actions[m.type](m); } catch (e) { send(); throw e; } finally { busy.delete(key); }
  }

  /** Brings a solved problem forward to today and resumes it. False when it is not in the queue. */
  function remind(slug) {
    if (!Object.hasOwn(solvedRecords(), slug)) return false;
    const today = host.today();
    if (change(slug, (c) => (c.due <= today && c.paused !== true ? null : { ...c, due: c.due < today ? c.due : today, ...(c.paused === true && { paused: false }) }))) host.refresh();
    return true;
  }
  function openPage() {
    page = host.panel({ id: 'dsaReview', title: 'Review queue', css: ['review.css'], js: 'review.js', body: BODY, onMessage, onDispose: () => { page = undefined; } });
    send();
  }
  async function reviewNext() {
    const all = rows(), due = R.dueOrder(all), next = due.find((r) => !r.again);
    if (next) return open(next.slug);
    if (due.length) return openPage(); // solved again already, only the grades are missing
    const n = R.summary(all).next;
    await vscode.window.showInformationMessage(n ? `Nothing is due. Next review: ${n.title} on ${n.due}.` : all.length ? 'Nothing is due. Every card is paused.' : 'Nothing to review yet. Solve a problem and mark it solved first.');
  }

  return {
    commands: { 'dsa.review': openPage, 'dsa.reviewNext': reviewNext },
    // These two feed the home screen, so a damaged file gives zeros plus the reason, not a broken screen.
    due: () => { try { return R.dueOrder(rows()); } catch { return []; } },
    summary: () => { try { return R.summary(rows()); } catch (e) { return { due: 0, upcoming: 0, total: 0, next: null, error: e.message }; } },
    remind,
    onSolved(problem, date) {
      const { slug } = problem, data = schedule(), today = host.today();
      if (!Object.hasOwn(data.cards, slug)) {
        const first = R.cardOf(null, solvedRecords()[slug]?.date || date, today);
        data.cards[slug] = first;
        store.write(file(), data);
      }
      // Solving a due card again is not a grade. The page asks how it went.
      if (R.cardOf(data.cards[slug], date, today).due <= today) { if (again.date !== today) again = { date: today, slugs: new Set() }; again.slugs.add(slug); }
    },
    onRefresh: send
  };
};
