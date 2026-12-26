// Mistake journal: why a solution failed, linked to the problem's note and to the review queue.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const J = require('../journal');

const DRAFTS = 'dsa.journalDrafts';
module.exports = (host) => {
  const { vscode, core, notes } = host, { window, Uri, ViewColumn } = vscode;
  const file = () => host.file('.journal.json');
  let page, ready = false, active = null, wantRevisit = null, drafts, timer;
  const removed = []; // deleted in this session, for undo

  // ---------- drafts: kept here, not only in the page, so closing the page or a failed save loses nothing ----------
  const memory = () => host.context?.globalState;
  function allDrafts() {
    if (!drafts) {
      drafts = new Map();
      try { for (const d of memory()?.get(DRAFTS) || []) if (d && typeof d.id === 'string' && J.isSlug(d.problem?.slug)) drafts.set(d.id, { ...d, ...text(d), problem: J.problemInfo(d.problem) }); } catch { /* old or broken drafts are not worth an error */ }
    }
    return drafts;
  }
  function keepDrafts() { clearTimeout(timer); timer = setTimeout(() => { memory()?.update(DRAFTS, [...allDrafts().values()].filter((d) => d.dirty)); }, 400); timer.unref?.(); }
  const text = (d) => ({ ...Object.fromEntries(J.TEXT.map((k) => [k, typeof d?.[k] === 'string' ? d[k].slice(0, 100000) : ''])), tags: (Array.isArray(d?.tags) ? d.tags : []).filter((t) => typeof t === 'string').slice(0, 50).map((t) => t.slice(0, 200)) });
  function dropDraft(id) { allDrafts().delete(id); if (active === id) active = null; keepDrafts(); }
  function sync(m) { const d = allDrafts().get(m.id); if (d && m.draft) { Object.assign(d, text(m.draft), { dirty: d.dirty || m.dirty === true }); keepDrafts(); } return d; }

  // ---------- problems ----------
  function locals() {
    const out = new Map();
    try { for (const n of fs.readdirSync(host.problemsRoot())) { const dir = path.join(host.problemsRoot(), n); try { const p = core.readProblem(dir); if (J.isSlug(p.slug) && !out.has(p.slug)) out.set(p.slug, { dir, p }); } catch { /* not a problem folder */ } } } catch { /* no folder yet */ }
    return out;
  }
  const solved = () => Object.entries(host.readProgress().solved || {}).filter(([slug, s]) => J.isSlug(slug) && s && typeof s === 'object');
  /** Everything known about a slug. Works after its folder was deleted. */
  function problemOf(slug, local = locals(), done = Object.fromEntries(solved()), known) {
    if (!J.isSlug(slug)) throw new Error('This entry is not linked to a LeetCode problem.');
    const l = local.get(slug);
    if (l) return { ...l.p, tags: Array.isArray(l.p.tags) ? l.p.tags : [] };
    const s = Object.hasOwn(done, slug) && done[slug], p = s ? { ...s, slug } : known || safeEntries(slug)[0]?.problem || [...allDrafts().values()].find((d) => d.problem.slug === slug)?.problem;
    if (!p) throw new Error('That problem is not in your journal, solved list or problems folder.');
    return { ...J.problemInfo(p), tags: [], url: `https://leetcode.com/problems/${slug}/` };
  }
  async function pickProblem() {
    const seen = new Map();
    for (const { p } of locals().values()) seen.set(p.slug, [p, 'in your problems folder']);
    for (const [slug, s] of solved()) if (!seen.has(slug)) seen.set(slug, [{ ...s, slug }, `solved ${s.date || ''}`]);
    for (const e of safeEntries()) if (e.slug && !seen.has(e.slug)) seen.set(e.slug, [e.problem, 'in this journal']);
    if (!seen.size) throw new Error('There are no problems here yet. Open one first (Alt+D, then O).');
    const rows = [...seen.values()].map(([p, where]) => { const i = J.problemInfo(p); return { label: `${i.id ? i.id + '. ' : ''}${i.title}`, description: `${i.difficulty}  ${where}`.trim(), problem: i }; }).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
    return (await window.showQuickPick(rows, { placeHolder: 'Which problem did it go wrong on?', matchOnDescription: true }))?.problem;
  }
  /** The part of the current solution LeetCode would get. */
  async function solution(slug) {
    const dir = host.dirOf(slug);
    if (!dir) return null;
    await host.saved(dir);
    let cur; try { cur = host.current(); } catch { /* none open */ }
    const order = [cur?.dir === dir && cur.lang, host.cfg('language'), ...Object.keys(core.LANGS)].filter((l) => core.LANGS[l]);
    const lang = order.find((l) => fs.existsSync(path.join(dir, core.LANGS[l].file)));
    return lang ? { lang, code: core.submission(fs.readFileSync(path.join(dir, core.LANGS[lang].file), 'utf8')).trimEnd() } : null;
  }

  // ---------- notes ----------
  function noteFile(p) { try { return notes.notePath(host.notesRoot(), { id: String(p.id || ''), title: p.title }); } catch { return null; } }
  function noteState(p) {
    try { if (!fs.existsSync(host.notesRoot())) return 'folder'; } catch { return 'folder'; }
    return fs.existsSync(noteFile(p) || '') ? 'yes' : 'no';
  }
  async function openNote(slug) {
    const root = host.notesRoot(), p = problemOf(slug);
    if (!fs.existsSync(root)) throw new Error(`The notes folder does not exist: ${root}. Check "dsa.notesFolder" in Settings.`);
    let f = noteFile(p), created = false;
    if (!fs.existsSync(f)) {
      let s = null; try { s = await solution(slug); } catch { /* the note is still useful without code */ }
      ({ file: f, created } = notes.ensureNote(root, { ...p, id: String(p.id || ''), difficulty: p.difficulty || 'Unknown' }, { code: s?.code || '', lang: s?.lang || '', today: host.today() }));
    }
    await window.showTextDocument(Uri.file(f), { viewColumn: ViewColumn.Two, preview: false });
    if (created) say('Note created in your notes folder, under LeetCode.');
    post();
  }

  // ---------- page ----------
  const safeEntries = (slug) => { try { return J.entries(file(), slug); } catch { return []; } };
  const say = (t, bad = false) => { if (page && ready) page.post({ type: 'toast', text: t, bad }); };
  function state() {
    const base = { type: 'state', tags: J.TAGS, limits: J.LIMITS, review: !!host.features.review?.remind, undo: removed.at(-1)?.entry.what ?? null, active, drafts: [...allDrafts().values()].filter((d) => d.dirty).map((d) => ({ id: d.id, title: d.problem.title, edit: d.edit })), entries: [], problems: {}, summary: J.summary([]) };
    try {
      const entries = J.entries(file()), local = locals(), done = Object.fromEntries(solved()), problems = {};
      for (const e of entries) if (e.slug && !problems[e.slug]) { const p = problemOf(e.slug, local, done, e.problem); problems[e.slug] = { ...J.problemInfo(p), note: noteState(p), local: local.has(e.slug) }; }
      return { ...base, entries, problems, summary: J.summary(entries) };
    } catch (e) { return { ...base, error: e.message }; }
  }
  const post = () => { if (page && ready) page.post(state()); };
  function form() { const d = allDrafts().get(active); if (d && page && ready) page.post({ type: 'form', draft: d, canAttach: !!host.dirOf(d.problem.slug) }); }
  function show() {
    page = host.panel({
      id: 'dsaJournal', title: 'Mistake journal', css: ['journal.css'], js: 'journal.js', onMessage: message, onDispose: () => { page = undefined; ready = false; },
      body: '<div class="page"><header id="head"></header><div id="undo" aria-live="polite"></div><div id="form"></div><div id="revisit"></div><div id="book"></div><div id="toast" role="status" aria-live="polite"></div></div>'
    });
  }
  /** The save already happened, so a drawing error elsewhere must not look like a failed save. */
  function changed() { try { host.refresh(); } catch (e) { host.output?.appendLine(e.stack || String(e)); post(); } }

  function start(problem, prefill, entry) {
    const all = allDrafts(), p = J.problemInfo(problem), fresh = J.fit(prefill);
    let d = entry ? all.get(entry.id) : [...all.values()].find((x) => !x.edit && x.problem.slug === p.slug);
    if (d?.dirty) { if (!entry) { for (const k of J.TEXT) d[k] ||= fresh[k] || ''; if (!d.tags.length) d.tags = fresh.tags; } } // never replace what the user typed
    else { d = { id: entry?.id || d?.id || crypto.randomUUID(), edit: !!entry, problem: p, dirty: false, ...text(entry || fresh) }; all.set(d.id, d); }
    active = d.id;
    show(); form();
  }
  function lastFailure(dir) {
    let run = null, stress = null;
    try { run = J.fromRun(host.lastRun?.(dir)); } catch { /* optional */ }
    try { stress = J.failure(host.features.stress?.last?.(dir)); } catch { /* optional */ }
    return run || stress || undefined;
  }
  async function add() {
    let cur; try { cur = host.current(); } catch { /* let the user pick */ }
    const p = cur?.problem || await pickProblem();
    if (!p) return;
    const dir = cur?.dir || host.dirOf(p.slug);
    start(p, dir ? lastFailure(dir) : undefined);
  }

  const entry = (id) => { const e = J.entries(file()).find((x) => x.id === id); if (!e) throw new Error('That mistake is not in the journal any more.'); return e; };
  const actions = {
    ready() { ready = true; post(); form(); if (wantRevisit) { page.post(wantRevisit); wantRevisit = null; } },
    add, draft: sync,
    async addFor(m) { const p = problemOf(m.slug), dir = host.dirOf(m.slug); start(p, dir ? lastFailure(dir) : undefined); },
    edit(m) { const e = entry(m.id); start(e.problem, null, e); },
    resume(m) { if (allDrafts().has(m.id)) { active = m.id; form(); } },
    close(m) { const d = sync(m); if (d && !d.dirty) allDrafts().delete(m.id); active = null; post(); },
    discard(m) { dropDraft(m.id); post(); },
    async problem(m) {
      if (!sync(m)) return;
      const p = await pickProblem(), d = allDrafts().get(m.id);
      if (p && d) { d.problem = J.problemInfo(p); d.dirty = true; keepDrafts(); active = d.id; form(); }
    },
    async attach(m) {
      const d = allDrafts().get(m.id), s = d && await solution(d.problem.slug);
      if (!s) throw new Error('There is no local solution for this problem to attach.');
      page?.post({ type: 'code', id: d.id, code: s.code });
    },
    save(m) {
      const d = sync(m);
      try {
        // Without a draft this can only be a repeat of a save that already worked.
        const old = d ? null : entry(m.id);
        if (!old) J.save(file(), d.id, d.problem, d, { create: !d.edit });
      } catch (e) { page?.post({ type: 'failed', id: m.id, message: e.message }); return; }
      dropDraft(m.id);
      page?.post({ type: 'saved', id: m.id });
      changed();
    },
    resolve(m) { J.setResolved(file(), m.id, m.resolved === true); changed(); },
    seen(m) {
      const e = J.seen(file(), m.id, m.got === true);
      changed();
      if (m.got !== true && J.isSlug(e.slug) && host.features.review?.remind?.(e.slug) === false) say('Kept open here. It joins the review queue once you mark the problem solved.');
    },
    delete(m) { if (m.confirmed !== true) return; removed.push(J.remove(file(), m.id)); if (removed.length > 20) removed.shift(); if (allDrafts().get(m.id)) dropDraft(m.id); changed(); },
    undo() { if (removed.length) { J.restore(file(), removed.at(-1)); removed.pop(); changed(); say('Restored.'); } },
    note: (m) => openNote(m.slug),
    async review(m) { const remind = host.features.review?.remind; if (!remind) throw new Error('The review queue is not available.'); const p = problemOf(m.slug); if (await remind(p.slug) === false) throw new Error(`${p.title} is not marked solved yet, so it is not in the review queue.`); say(`${p.title} is in today's review.`); },
    async open(m) { const slug = problemOf(m.slug).slug, d = host.dirOf(slug); await (d ? host.openDir(d) : host.openSlug(slug)); },
    async copy(m) {
      const ids = new Set(Array.isArray(m.ids) ? m.ids : []), list = J.entries(file()).filter((e) => ids.has(e.id));
      if (!list.length) throw new Error('There is nothing to copy with these filters.');
      await vscode.env.clipboard.writeText(J.markdown(list, host.today()));
      say(`${list.length} ${list.length === 1 ? 'mistake' : 'mistakes'} copied as Markdown.`);
    }
  };
  async function message(m) {
    if (typeof m.type !== 'string' || !Object.hasOwn(actions, m.type) || (m.id !== undefined && typeof m.id !== 'string')) return;
    try { await actions[m.type](m); } catch (e) { host.output?.appendLine(e.stack || String(e)); if (page && ready) say(e.message, true); else throw e; }
  }

  return {
    commands: { 'dsa.journal': () => show(), 'dsa.journalAdd': add },
    onRefresh: post,
    entries: safeEntries,
    openFor: (problem, prefill) => start(problem, prefill),
    /** Opens the page asking about past mistakes, for one problem or for all of them. */
    revisit(slug) { const m = { type: 'revisit', slug: J.isSlug(slug) ? slug : '' }; if (!page || !ready) wantRevisit = m; show(); if (ready) page.post(m); },
    summary: () => { try { return J.summary(J.entries(file())); } catch (e) { return { ...J.summary([]), error: e.message }; } }
  };
};
