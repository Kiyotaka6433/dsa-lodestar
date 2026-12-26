'use strict';
const fs = require('fs');
const path = require('path');
const lib = require('../contest');

const BODY = `<div class="page contest">
<header class="row spread top"><div><p class="label" id="kicker">Contest mode</p><h1 id="title">Contest</h1></div><p class="muted" id="lead"></p></header>
<p id="notice" class="notice" role="status" aria-live="polite" hidden></p>
<main id="view" tabindex="-1"><p class="muted">Loading</p></main></div>`;

module.exports = (host) => {
  const { vscode, core, store } = host, { window } = vscode;
  const now = () => (host.now || Date.now)(), file = () => host.file('.contests.json');
  let active = null, stamp = null, page, bar, starting = false, ending = false, unseen = null, saveFailed = false;
  const testing = new Set(), detail = new Map(); // detail: first failing case of the latest run, only kept while VS Code is open

  // ---------- storage ----------
  const damaged = () => new Error(`${file()} is damaged, so nothing was changed. Fix or rename that file, then try again.`);
  const mtime = () => { try { return fs.statSync(file()).mtimeMs; } catch { return 0; } };
  function read() {
    const d = store.read(file(), { active: null, history: [] });
    if ((d.active != null && !lib.valid(d.active)) || (d.history !== undefined && !Array.isArray(d.history))) throw damaged();
    d.active ??= null; d.history ||= [];
    return d;
  }
  /** Changes the file. When fn returns false nothing is written. */
  function change(fn) {
    const d = read(), out = fn(d);
    if (out !== false) { store.write(file(), d); active = d.active; stamp = mtime(); }
    return out;
  }
  const load = () => { const d = read(); active = d.active; stamp = mtime(); return d; };
  const past = (d) => d.history.filter(lib.valid);

  // ---------- clock ----------
  function finish(id, reason) {
    let c = false;
    try {
      c = change((d) => {
        if (d.active?.id !== id) return false;
        const it = d.active, t = now();
        it.reason = lib.isOver(it, t) ? 'time' : reason;
        it.endedAt = Math.max(it.startedAt, Math.min(t, it.endsAt));
        if (!d.history.some((h) => h?.id === id)) d.history.push(it);
        d.active = null;
        return it;
      });
      saveFailed = false;
    } catch (e) { if (saveFailed) return null; saveFailed = true; throw e; } // the clock tries again every second: tell once
    if (!c) { load(); draw(); return null; }
    const v = lib.view(c);
    if (page) page.post({ type: 'finished', id }); else unseen = id;
    draw(); host.refresh(); send();
    window.showInformationMessage(`${c.reason === 'time' ? 'Time is up' : 'Contest ended'}. ${v.solved} of ${v.count} solved, ${v.points} of ${v.max} points.`, 'See results').then((x) => { if (x) { unseen = id; open(); } });
    return c;
  }
  /** Ends the contest when its time has passed, also after sleep or a restart. */
  function settle() { if (active && lib.isOver(active, now())) finish(active.id, 'time'); }
  function draw() {
    if (!active) { bar?.hide(); return; }
    if (!bar) { bar = window.createStatusBarItem(vscode.StatusBarAlignment.Left, 60); bar.command = 'dsa.contest'; bar.name = 'DSA contest'; host.context?.subscriptions.push(bar); }
    const left = lib.remaining(active, now()), s = lib.score(active);
    bar.text = `$(watch) ${lib.clock(left)}  ${s.solved}/${s.count}`;
    bar.tooltip = `${active.title}: ${s.solved} of ${s.count} solved, ${s.points} points. Click to open the contest.`;
    bar.backgroundColor = left <= 10 * lib.MIN ? new vscode.ThemeColor(left <= lib.MIN ? 'statusBarItem.errorBackground' : 'statusBarItem.warningBackground') : undefined;
    bar.show();
  }
  const ready = () => !!host.cfg('problemsFolder'); // without it the clock stays silent; only the contest command says so
  function tick() {
    if (!active || !ready()) return;
    if (mtime() !== stamp) { load(); send(); if (!active) return draw(); } // another window changed it
    settle();
    if (!active) return;
    const t = now();
    if (lib.warning(structuredClone(active), t)) {
      change((d) => (d.active ? (lib.warning(d.active, t), true) : false));
      const min = Math.ceil(lib.remaining(active, t) / lib.MIN);
      window.showWarningMessage(`${min === 1 ? 'Last minute' : `${min} minutes left`} in ${active.title}.`);
    }
    draw();
  }
  const quietly = (fn) => { try { fn(); } catch (e) { host.output?.appendLine(e.stack || String(e)); } };
  let told = '';
  const loud = (fn) => { try { fn(); told = ''; } catch (e) { if (told !== e.message) { told = e.message; window.showErrorMessage(e.message); } } };
  const timer = setInterval(() => loud(tick), 1000); timer.unref?.();
  host.context?.subscriptions.push({ dispose: () => clearInterval(timer) });
  // After the other features are loaded: pick up a contest that was running when VS Code closed.
  setTimeout(() => { if (ready()) { quietly(load); loud(tick); } }, 0);

  // ---------- what the page shows ----------
  function solution(dir) {
    const files = Object.entries(core.LANGS).map(([lang, l]) => ({ lang, file: path.join(dir, l.file) })).filter((x) => fs.existsSync(x.file));
    return files.sort((a, b) => fs.statSync(b.file).mtimeMs - fs.statSync(a.file).mtimeMs);
  }
  function worked(dir, p) {
    return solution(dir).some(({ lang, file: f }) => { try { return lib.hasWork(core.submission(fs.readFileSync(f, 'utf8')), p.snippets?.[core.LANGS[lang].slug]); } catch { return true; } });
  }
  function local() {
    let names = [];
    try { names = fs.readdirSync(host.problemsRoot()); } catch { return []; }
    const { solved } = host.readProgress(), out = [];
    for (const n of names) {
      const dir = path.join(host.problemsRoot(), n);
      try {
        const p = core.readProblem(dir);
        if (lib.isSlug(p.slug)) out.push({ slug: p.slug, id: String(p.id), title: p.title, difficulty: lib.level(p.difficulty), tags: (p.tags || []).map((t) => t.slug), solved: !!solved[p.slug], work: worked(dir, p), used: fs.statSync(dir).mtimeMs });
      } catch { /* not a problem folder */ }
    }
    return out.sort((a, b) => b.used - a.used);
  }
  function due() {
    try { return (host.features.review?.due?.() || []).filter((x) => lib.isSlug(x?.slug)).map((x) => ({ slug: x.slug, id: String(x.id), title: x.title, difficulty: lib.level(x.difficulty) })); } catch { return []; }
  }
  function state() {
    const s = { type: 'state', skew: now() - Date.now(), can: { review: !!host.features.review?.remind, journal: !!host.features.journal?.openFor }, topics: lib.TOPICS, points: lib.POINTS, max: lib.MAX, active: null, history: [], local: [], due: [], solved: Object.keys(host.readProgress().solved) };
    try {
      const d = load(), all = past(d);
      s.history = all.map((c) => ({ ...lib.view(c), compare: lib.compare(all, c) })).sort((a, b) => b.startedAt - a.startedAt);
      if (d.active) {
        s.active = lib.view(d.active);
        for (const p of s.active.problems) { p.testing = testing.has(p.slug); p.detail = detail.get(p.slug) || null; }
      }
    } catch (e) { s.error = e.message; }
    if (!s.active) { s.local = local(); s.due = due(); }
    return s;
  }
  const send = () => page?.post(state());
  const say = (text, bad = false) => page?.post({ type: 'notice', text, bad });
  function open() {
    host.problemsRoot(); // says so when the folder is not set
    loud(tick);
    if (page && unseen) { showResult(); unseen = null; } // a new page asks for it with 'ready'
    page = host.panel({ id: 'dsaContest', title: 'Contest', css: ['contest.css'], js: 'contest.js', body: BODY, onMessage, onDispose: () => { page = undefined; } });
    send();
  }
  function showResult() { page?.post({ type: 'finished', id: unseen }); }

  // ---------- choosing problems ----------
  const usable = (q) => !(q.topicTags || []).some((t) => lib.NOT_CODE.has(t.slug));
  const brief = (q) => ({ slug: q.slug, id: String(q.id), title: q.title, difficulty: lib.level(q.difficulty), premium: !!q.paidOnly });
  async function search(m, handle) {
    const q = String(m.q || '').trim().slice(0, 100), seq = Number(m.seq) || 0;
    if (!q) return;
    try {
      const r = await core.listProblems({ limit: 25, filters: { searchKeywords: q } });
      const items = r.questions.filter(usable).map(brief).sort((a, b) => (b.id === q) - (a.id === q));
      handle.post({ type: 'found', seq, q, items });
    } catch (e) { handle.post({ type: 'found', seq, q, items: [], error: `LeetCode did not answer. Problems already opened here still work. (${e.message})` }); }
  }
  async function surprise(m, handle) {
    const counts = Object.keys(lib.POINTS).map((d) => [d, Math.min(lib.MAX, Math.max(0, Math.floor(Number(m.counts?.[d]) || 0)))]).filter(([, n]) => n);
    const topic = lib.TOPICS.some(([t]) => t === m.topic) ? m.topic : '', have = new Set((Array.isArray(m.have) ? m.have : []).map(String)), random = host.random || Math.random;
    if (!counts.length) throw new Error('Choose how many problems you want first.');
    const { solved } = host.readProgress(), mine = local(), items = [], short = [];
    let offline = false;
    for (const [difficulty, n] of counts) {
      const fresh = (q) => !have.has(q.slug) && !solved[q.slug];
      let pool = [];
      if (!offline) try {
        const ask = (skip) => core.listProblems({ skip, limit: 50, filters: { difficulty: difficulty.toUpperCase(), ...(topic ? { tags: [topic] } : {}) } });
        let r = await ask(0);
        if (r.total > 50) { const at = Math.floor(random() * (r.total - 49)); if (at) r = await ask(at); }
        pool = r.questions.filter((q) => !q.paidOnly && usable(q)).map(brief).filter(fresh);
      } catch { offline = true; }
      if (!pool.length) pool = mine.filter((q) => q.difficulty === difficulty && (!topic || q.tags.includes(topic)) && fresh(q)).map(brief);
      const got = lib.sample(pool, n, random);
      got.forEach((q) => have.add(q.slug)); items.push(...got);
      if (got.length < n) short.push(`${n - got.length} ${difficulty}`);
    }
    const why = short.length ? `No unsolved match for ${short.join(' and ')}. Try another topic.` : '';
    handle.post({ type: 'surprise', items, text: offline ? `LeetCode did not answer, so only problems already opened here were used. ${why}`.trim() : why });
  }

  // ---------- running ----------
  /** Makes sure one problem is on disk without touching existing files. */
  async function prepare({ slug, points }) {
    let dir = host.dirOf(slug), kept = false;
    const lang = host.cfg('language');
    if (dir) {
      const p = core.readProblem(dir);
      kept = worked(dir, p);
      if (!solution(dir).length) core.addLanguage(dir, lang);
    } else {
      const q = await core.fetchProblem(slug);
      if (!q.codeSnippets?.some((s) => s.langSlug === core.LANGS[lang].slug)) throw new Error(`LeetCode has no ${core.LANGS[lang].label} version of this problem.`);
      dir = core.scaffold(host.problemsRoot(), q, lang).dir;
      kept = worked(dir, core.readProblem(dir)); // a folder that was there but unreadable keeps its solution
    }
    const p = core.readProblem(dir);
    return { slug, id: String(p.id), title: p.title, difficulty: p.difficulty, points, kept };
  }
  async function start(m) {
    if (starting) return;
    starting = true;
    let done = false;
    try {
      settle();
      if (read().active) throw new Error('A contest is already running. End it before you start another.');
      const { minutes, picks } = lib.checkSetup(m), problems = [], failed = [];
      await host.progress('Preparing contest', async () => {
        for (const [i, pick] of picks.entries()) {
          page?.post({ type: 'preparing', done: i, count: picks.length });
          try { problems.push(await prepare(pick)); } catch (e) { failed.push({ slug: pick.slug, why: e.message }); }
        }
      });
      if (failed.length) { page?.post({ type: 'failed', failed }); return; }
      const c = change((d) => {
        if (d.active) return false;
        d.active = lib.create({ title: `Contest ${d.history.length + 1}`, minutes, problems, now: now() });
        return d.active;
      });
      if (!c) throw new Error('A contest is already running. End it before you start another.');
      detail.clear(); done = true; unseen = null;
      draw(); host.refresh(); send();
      const kept = problems.filter((p) => p.kept).map((p) => p.title);
      if (kept.length) say(`${kept.join(', ')} already had your code. It was kept as it is.`);
    } finally { starting = false; if (!done) page?.post({ type: 'idle' }); }
  }
  async function result(slug, type) {
    if (!active) return;
    let why = null, mark = false;
    change((d) => {
      if (!d.active) { why = 'No contest is running.'; return false; }
      why = lib.record(d.active, slug, type, now());
      if (why) return false;
      const p = lib.find(d.active, slug);
      mark = type === 'accepted' && !p.marked;
      return true;
    });
    draw(); send();
    if (why) return say(why, true);
    if (mark) { const dir = host.dirOf(slug); if (dir) { host.markSolved(dir); change((d) => { const p = d.active && lib.find(d.active, slug); if (!p) return false; p.marked = true; }); } else say('Counted here, but its folder is gone, so it was not added to your solved list.', true); }
    if (type === 'accepted' && active && lib.score(active).solved === active.problems.length) say('Every problem is solved. End the contest when you are ready.');
  }
  function undo(slug) {
    let gone = null;
    change((d) => (d.active && (gone = lib.undo(d.active, slug, now())) ? true : false));
    draw(); send();
    if (gone) say(gone.type === 'accepted' ? 'Accepted removed from this contest. The problem stays in your solved list.' : 'Wrong attempt removed.');
  }
  async function tests(slug) {
    const p = active && lib.find(active, slug), id = active?.id;
    if (!p || testing.has(slug)) return;
    const dir = host.dirOf(slug);
    if (!dir) throw new Error(`The folder of ${p.title} is gone. Press Open to load it again.`);
    testing.add(slug); send();
    try {
      await host.saved(dir);
      const lang = solution(dir)[0]?.lang;
      if (!lang) throw new Error(`${p.title} has no solution file. Press Open to create it.`);
      let t, note = null;
      try {
        const r = await core.runTests(dir, lang, { cppCompiler: host.cfg('cppCompiler'), timeout: host.cfg('timeLimitMs') });
        const judged = r.results.filter((x) => x.status !== 'shown'), bad = judged.find((x) => !['pass', 'order'].includes(x.status));
        t = { passed: judged.filter((x) => ['pass', 'order'].includes(x.status)).length, total: judged.length, shown: r.results.length - judged.length, order: judged.some((x) => x.status === 'order') };
        if (bad) note = `Case ${r.results.indexOf(bad) + 1}, ${bad.status}\nin    ${bad.input.join(' | ').slice(0, 300)}\nwant  ${String(bad.expected).slice(0, 300)}\ngot   ${String(bad.actual).slice(0, 600)}`;
      } catch (e) {
        if (!e.detail) throw e;
        t = { compile: true, passed: 0, total: 0 }; note = e.detail.slice(0, 1500);
      }
      if (note) detail.set(slug, note); else detail.delete(slug);
      const at = now();
      const kept = active?.id === id && change((d) => {
        if (d.active?.id !== id || lib.isOver(d.active, at)) return false;
        lib.find(d.active, slug).tests = { ...t, lang, at };
        return true;
      });
      if (!kept) say('That test run finished after the contest, so it was not counted.');
    } finally { testing.delete(slug); send(); }
  }
  async function end() {
    settle();
    if (!active) throw new Error('No contest is running.');
    if (ending) return;
    ending = true;
    try {
      const c = active, s = lib.score(c), yes = await window.showWarningMessage(`End ${c.title} now?`, { modal: true, detail: `${s.solved} of ${s.count} solved, ${lib.clock(lib.remaining(c, now()))} left. The result is saved and cannot be continued.` }, 'End contest');
      if (yes === 'End contest' && active?.id === c.id) finish(c.id, 'early');
    } finally { ending = false; }
  }

  // ---------- after the contest ----------
  function known(slug) { return lib.isSlug(slug) && (active && lib.find(active, slug) || past(read()).flatMap((c) => c.problems).find((p) => p.slug === slug)); }
  async function openProblem(slug) {
    if (!known(slug)) return;
    const d = host.dirOf(slug);
    return d ? host.openDir(d) : host.openSlug(slug);
  }
  function remind(slug) {
    const p = known(slug);
    if (!p || !host.features.review?.remind) return;
    host.features.review.remind(slug);
    say(`${p.title} is in today's review.`);
  }
  function mistake(slug, id) {
    const c = past(read()).find((x) => x.id === id), p = c && lib.score(c).problems.find((x) => x.slug === slug);
    if (!p || !host.features.journal?.openFor) return;
    const dir = host.dirOf(slug), problem = dir ? core.readProblem(dir) : { id: p.id, slug, title: p.title, difficulty: p.difficulty, tags: [] };
    const tries = p.wrong === 1 ? '1 wrong attempt' : `${p.wrong} wrong attempts`;
    return host.features.journal.openFor(problem, { what: p.solved ? `${tries} before it was accepted in ${c.title}.` : `Not solved in ${c.title}${p.wrong ? `, ${tries}` : ''}.` });
  }

  function onMessage(m, handle) {
    settle();
    const act = {
      ready: () => { if (unseen) { showResult(); unseen = null; } send(); },
      search: () => search(m, handle),
      surprise: async () => { try { await surprise(m, handle); } catch (e) { handle.post({ type: 'surprise', items: [], text: e.message }); } },
      start: () => start(m),
      accepted: () => result(m.slug, 'accepted'), wrong: () => result(m.slug, 'wrong'), undo: () => undo(m.slug),
      tests: () => tests(m.slug), open: () => openProblem(m.slug), end, time: tick,
      remind: () => remind(m.slug), mistake: () => mistake(m.slug, m.id)
    };
    if (Object.hasOwn(act, m.type)) return act[m.type]();
  }

  return {
    commands: { 'dsa.contest': open, 'dsa.contestEnd': end },
    active: () => { try { const c = read().active; return c && !lib.isOver(c, now()) ? c : null; } catch { return null; } },
    /** { active, total, last, best } where last is the newest finished contest and best a percentage. */
    summary: () => {
      try {
        const d = read(), all = past(d).sort((a, b) => a.startedAt - b.startedAt).map(lib.view), l = all.at(-1);
        return { active: !!d.active && !lib.isOver(d.active, now()), total: all.length, last: l ? { id: l.id, title: l.title, startedAt: l.startedAt, points: l.points, max: l.max, percent: l.percent, solved: l.solved, count: l.count, finish: l.finish } : null, best: all.length ? Math.max(...all.map((x) => x.percent)) : null };
      } catch { return { active: false, total: 0, last: null, best: null }; }
    },
    onRefresh: send,
    /** "Accepted, mark solved" pressed anywhere else counts for the running contest too. */
    onSolved(problem) {
      if (!active || !lib.find(active, problem.slug)) return;
      change((d) => {
        const p = d.active && lib.find(d.active, problem.slug);
        if (!p || lib.accepted(p) || lib.record(d.active, problem.slug, 'accepted', now())) return false;
        p.marked = true;
        return true;
      });
      draw(); send();
    },
    tick
  };
};
