// Stress test page: settings, live run, saved failures. The work itself is in lib/stress.js.
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('../stress');

module.exports = (host) => {
  const { vscode, core } = host, { window, Uri, ViewColumn } = vscode, langs = Object.keys(core.LANGS);
  let page = null, open = null; // open: { dir, lang, ref, problem, info, settings, outcome }
  let active = null; // the one running test: { dir, control, last }
  const need = () => { if (!open || !fs.existsSync(open.dir)) throw new Error('Open a problem first, then press "Stress test".'); return open; };
  const has = (dir, l) => fs.existsSync(path.join(dir, core.LANGS[l].file)), hasRef = (dir, l) => fs.existsSync(S.refFile(dir, l));

  function load(dir, lang) {
    const problem = core.readProblem(dir);
    let html = ''; try { html = fs.readFileSync(path.join(dir, '.lc', 'statement.html'), 'utf8'); } catch { /* the limits can still be typed in */ }
    const info = S.describe(problem, html), old = S.loadSettings(dir);
    let settings; try { settings = S.sanitize(old.settings, info); } catch { settings = S.sanitize({}, info); }
    if (!old.settings) settings.seed = newSeed();
    const refs = langs.filter((l) => hasRef(dir, l));
    open = { dir, problem, info, settings, lang: lang && has(dir, lang) ? lang : langs.find((l) => has(dir, l)) || '', ref: refs.includes(old.ref) ? old.ref : refs[0] || '', outcome: open?.dir === dir ? open.outcome : null };
  }
  const newSeed = () => 1 + Math.floor(Math.random() * 999999);
  function remember() { S.saveSettings(open.dir, { settings: open.settings, ref: open.ref }); }
  function samples() {
    if (open.info.unsupported) return { samples: [] };
    try { return { samples: [0, 24, S.RAMP].filter((k) => k < open.settings.count || !k).map((k) => ({ case: k + 1, lines: S.toLines(open.problem, open.settings, S.makeCase(open.problem, open.settings, k)).map((l) => (l.length > 240 ? l.slice(0, 240) + ' ...' : l)) })) }; } catch (e) { return { samples: [], error: e.message }; }
  }
  const brief = (f) => ({ file: f.file, seed: f.seed, case: f.case, kind: f.kind, input: f.input, expected: f.expected, actual: f.actual, log: f.log || '', alone: f.alone, language: core.LANGS[f.language]?.label || '', reference: core.LANGS[f.reference]?.label || '', date: f.date, size: Array.isArray(f.original) ? f.original.join('').length : 0 });
  function state() {
    if (!page) return;
    if (!open) return page.post({ type: 'state', problem: null });
    const { dir, problem, info } = open, d = info.defaults;
    page.post({
      type: 'state', problem: { id: problem.id, title: problem.title, difficulty: problem.difficulty, names: problem.meta.params?.map((p) => p.name) || [], design: info.design }, unsupported: info.unsupported, missed: info.missed, promises: info.promises, many: info.many,
      langs: langs.filter((l) => has(dir, l)).map((l) => ({ id: l, label: core.LANGS[l].label, file: core.LANGS[l].file })), lang: open.lang,
      refs: langs.filter((l) => hasRef(dir, l) || problem.snippets[core.LANGS[l].slug]).map((l) => { let stub = false; if (hasRef(dir, l)) try { stub = S.isStub(problem, l, S.refFile(dir, l)); } catch { /* unreadable: the run explains it */ } return { id: l, label: core.LANGS[l].label, file: S.REFS[l].replace(/\\/g, '/'), exists: hasRef(dir, l), stub }; }), ref: open.ref,
      settings: open.settings, links: Object.fromEntries(d.params.map((s) => [s.name, info.design ? { lens: [], links: [] } : { lens: s.dims || s.leaf === 'string' ? d.params.filter((o) => o !== s && S.sized(o)).map((o) => o.name) : [], links: d.params.filter((o) => o !== s).flatMap((o) => Object.keys(S.LINKS).filter((k) => S.linkFits(k, s, o)).map((k) => ({ id: `${k}:${o.name}`, label: `${S.LINKS[k]} ${o.name}` }))) }])),
      ...samples(), running: active?.dir === dir ? active.last : null, busyElsewhere: !!active && active.dir !== dir, outcome: open.outcome, failures: S.failures(dir, 30).map(brief)
    });
  }
  const apply = (raw) => { open.settings = S.sanitize(raw, open.info); };

  async function start(replay) {
    const o = need();
    if (active) throw new Error('A stress test is already running. Stop it first.');
    if (o.info.unsupported) throw new Error(o.info.unsupported);
    if (!o.lang) throw new Error('This problem has no solution file yet.');
    if (!o.ref) throw new Error('Create a reference solution first: a simple version you trust, even if it is slow.');
    const { dir, lang, ref, settings, problem } = o, job = active = { dir, control: new AbortController(), last: { phase: 'compile', done: 0, total: settings.count } };
    const tellPage = () => { if (open?.dir === dir) page?.post({ type: 'progress', ...job.last }); };
    let outcome;
    try {
      await host.saved(dir);
      remember(); o.outcome = null; state();
      outcome = await S.run({ dir, lang, ref, settings, replay, cppCompiler: host.cfg('cppCompiler'), signal: job.control.signal, onProgress: (p) => { job.last = p; tellPage(); } });
      if (['fail', 'error', 'crash', 'timeout'].includes(outcome.kind)) {
        const f = outcome.replayed === 'fails' ? { ...replay, expected: outcome.expected, actual: outcome.actual, log: outcome.log } : S.saveFailure(dir, outcome, settings);
        outcome = { ...outcome, original: undefined, failure: brief(f) };
      }
      window.setStatusBarMessage(`Stress test, ${problem.title}: ${outcome.kind === 'pass' ? `${outcome.done} cases passed` : outcome.kind === 'stopped' ? 'stopped' : outcome.kind === 'compile' ? 'compile error' : outcome.kind === 'reference' ? 'the reference failed' : `failing case found (case ${outcome.case})`}`, 8000);
    } catch (e) { outcome = { kind: 'problem', message: e.message }; host.output?.appendLine(e.stack || String(e)); } finally { active = null; }
    if (open?.dir === dir) open.outcome = outcome;
    state();
  }
  const pick = (file) => { const f = typeof file === 'string' && S.failures(need().dir, 1000).find((x) => x.file === file); if (!f) throw new Error('That saved failure is gone.'); return f; };
  async function add(f) {
    const { dir } = need();
    await host.saved(dir);
    const r = S.addToTests(dir, f);
    page?.post({ type: 'note', text: r.added ? `Added to tests.txt as case ${r.number}, the last one.` : `Already in tests.txt as case ${r.number} of ${r.total}.` });
    return r;
  }
  const show = (file, column = ViewColumn.Two) => window.showTextDocument(Uri.file(file), { viewColumn: column, preview: false });
  async function reference(lang) {
    const { dir } = need(), r = S.createReference(dir, lang);
    if (!open.ref || r.created || hasRef(dir, lang)) open.ref = lang;
    remember();
    await show(r.file);
    if (r.created) window.setStatusBarMessage('Reference file created. Write a simple solution you trust.', 8000);
    state();
  }

  const actions = {
    ready: () => state(),
    start: (m) => { const o = need(); if (active) throw new Error('A stress test is already running. Stop it first.'); apply(m.settings); if (has(o.dir, langs.includes(m.lang) ? m.lang : o.lang || langs[0])) o.lang = langs.includes(m.lang) ? m.lang : o.lang; if (langs.includes(m.ref) && hasRef(o.dir, m.ref)) o.ref = m.ref; return start(); },
    stop: () => { active?.control.abort(); },
    preview: (m) => { need(); try { apply(m.settings); if (langs.includes(m.lang) && has(open.dir, m.lang)) open.lang = m.lang; if (langs.includes(m.ref) && hasRef(open.dir, m.ref)) open.ref = m.ref; if (!active) remember(); page?.post({ type: 'samples', ...samples() }); } catch (e) { page?.post({ type: 'samples', samples: [], error: e.message }); } },
    reset: () => { need(); const { seed } = open.settings; open.settings = S.sanitize({ seed }, open.info); remember(); state(); },
    seed: () => { need(); open.settings = { ...open.settings, seed: newSeed() }; remember(); state(); },
    reference: (m) => { if (!langs.includes(m.lang)) throw new Error('Unknown language.'); return reference(m.lang); },
    solution: () => { const o = need(); if (!o.lang) throw new Error('This problem has no solution file yet.'); return show(path.join(o.dir, core.LANGS[o.lang].file)); },
    tests: () => show(path.join(need().dir, 'tests.txt')),
    json: (m) => { const f = pick(m.file); return show(path.join(S.home(open.dir), 'failures', f.file)); },
    add: (m) => add(pick(m.file)),
    replay: (m) => {
      const f = pick(m.file), o = need();
      if (active) throw new Error('A stress test is already running. Stop it first.');
      o.settings = S.sanitize({ ...f.settings, seed: f.seed }, o.info);
      if (langs.includes(f.language) && has(o.dir, f.language)) o.lang = f.language;
      if (langs.includes(f.reference) && hasRef(o.dir, f.reference)) o.ref = f.reference;
      return start(f);
    },
    record: async (m) => {
      const f = pick(m.file), o = need();
      if (!host.features.journal?.openFor) throw new Error('The mistake journal is not available.');
      let code = ''; const src = path.join(o.dir, core.LANGS[f.language]?.file || ''); try { code = core.submission(fs.readFileSync(src, 'utf8')); } catch { /* the entry can do without the code */ }
      const what = { fail: 'Wrong answer', error: 'Exception', crash: 'Crash', timeout: 'Too slow or endless loop' }[f.kind] || 'Failure';
      await host.features.journal.openFor(o.problem, { what: `${what} on a stress test`, case: `Input:\n${f.input.join('\n')}\nExpected:\n${f.expected}\nGot:\n${f.actual}\nSeed ${f.seed}, case ${f.case}`, tags: f.kind === 'timeout' ? ['Time limit'] : f.alone === false ? ['State not reset'] : [], code });
    },
    debug: async (m) => {
      const f = pick(m.file), o = need(), r = await add(f), lang = core.LANGS[f.language] && has(o.dir, f.language) ? f.language : o.lang;
      await show(path.join(o.dir, core.LANGS[lang].file)); // the debugger uses the language in front
      const go = await window.showInformationMessage(`The failing input is ${r.number === r.total ? `the last case (${r.number})` : `case ${r.number} of ${r.total}`} in tests.txt. Set a breakpoint; earlier cases stop there too, so press Continue until you reach it.`, 'Start debugging');
      if (go) await host.run('dsa.debug');
    }
  };
  const BODY = '<div class="page" id="stress"><div class="empty">Loading</div></div>';
  function openPage() {
    let cur; try { cur = host.current(); } catch { cur = null; }
    if (cur && !(active && active.dir !== cur.dir)) { if (cur.dir !== open?.dir) open = null; const keep = open?.outcome; load(cur.dir, cur.lang); open.outcome = keep || null; }
    const existed = !!page;
    page = host.panel({
      id: 'dsaStress', title: 'Stress test', css: ['stress.css'], js: 'stress.js', body: BODY, onDispose: () => { page = null; active?.control.abort(); },
      onMessage: async (m) => { if (typeof m.type !== 'string' || !Object.hasOwn(actions, m.type)) return; await actions[m.type](m); }
    });
    if (existed) state();
  }
  return {
    commands: {
      'dsa.stress': openPage,
      'dsa.stressReference': async () => {
        const { dir, lang, problem } = host.current(), list = langs.filter((l) => hasRef(dir, l) || problem.snippets[core.LANGS[l].slug]);
        const p = await window.showQuickPick(list.map((l) => ({ label: core.LANGS[l].label, description: hasRef(dir, l) ? `open ${S.REFS[l]}` : `create ${S.REFS[l]}`, id: l })), { placeHolder: `Reference solution for ${problem.title}: a simple version you trust` });
        if (!p) return;
        if (open?.dir !== dir) { if (active) { await show(S.createReference(dir, p.id).file); return; } load(dir, lang); }
        await reference(p.id);
      }
    },
    last: (dir) => S.last(dir),
    onRefresh: () => { if (page && open) state(); }
  };
};
