'use strict';
const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const core = require('./lib/core');
const notes = require('./lib/notes');
const prompts = require('./lib/prompts');
const store = require('./lib/store');

const cfg = (k) => vscode.workspace.getConfiguration('dsa').get(k);
const today = () => new Date().toLocaleDateString('en-CA');
const { window, commands, workspace, Uri, ViewColumn } = vscode;
let ctx, output, statement, visualizer, lastDir;
const lastLang = new Map(); // problem folder -> language last edited there
const lastRun = new Map(); // problem folder -> latest local result

function problemsRoot() {
  const dir = cfg('problemsFolder') || path.join(require('node:os').homedir(), 'dsa-problems'); // works without any set-up
  return dir;
}
function notesRoot() {
  const dir = cfg('notesFolder');
  if (!dir) throw new Error('To use your own notes, choose their folder in Settings: "dsa.notesFolder".');
  return dir;
}
/** The problem that the active editor (or the last statement panel) belongs to. */
function current() {
  const file = window.activeTextEditor?.document.uri.fsPath, dir = (file && core.problemDir(file)) || lastDir;
  if (!dir || !fs.existsSync(dir)) throw new Error('Open a problem first (Alt+D, then O).');
  // The statement panel and tests.txt are not code, so with those in front use the language last edited in this problem.
  const has = (l) => l && fs.existsSync(path.join(dir, core.LANGS[l].file)) && l;
  const lang = (file && core.problemDir(file) === dir && core.langOf(file)) || has(lastLang.get(dir)) || Object.keys(core.LANGS).find((l) => l === cfg('language') && fs.existsSync(path.join(dir, core.LANGS[l].file))) || Object.keys(core.LANGS).find((l) => fs.existsSync(path.join(dir, core.LANGS[l].file)));
  return { dir, lang, file: path.join(dir, core.LANGS[lang].file), problem: core.readProblem(dir) };
}
async function saved(dir) { for (const d of workspace.textDocuments) if (d.isDirty && d.uri.fsPath.startsWith(dir + path.sep)) await d.save(); }
const progress = (title, fn) => window.withProgress({ location: vscode.ProgressLocation.Window, title }, fn);

// ---------- problems ----------
async function openSlug(slug) {
  await progress('Opening problem', async () => {
    const q = await core.fetchProblem(slug);
    const { dir, file } = core.scaffold(problemsRoot(), q, cfg('language'));
    await openDir(dir, file);
  });
}
async function openDir(dir, file) {
  file ||= Object.values(core.LANGS).map((l) => path.join(dir, l.file)).find((f) => fs.existsSync(f)) || core.addLanguage(dir, cfg('language'));
  lastDir = dir;
  showStatement(dir);
  const ed = await window.showTextDocument(Uri.file(file), { viewColumn: ViewColumn.Two });
  const line = ed.document.getText().split('\n').findIndex((l) => l.includes(core.START)) + 3;
  ed.selection = new vscode.Selection(line, 8, line, 8);
  problemsView.refresh();
}
const slugFrom = (s) => /leetcode\.com\/problems\/([\w-]+)/.exec(s)?.[1];
async function openCommand() {
  const qp = window.createQuickPick();
  qp.placeholder = 'Problem number, name, or a leetcode.com link';
  qp.matchOnDescription = true;
  let timer, seq = 0;
  qp.onDidChangeValue((v) => {
    clearTimeout(timer);
    const link = slugFrom(v);
    if (link) { qp.items = [{ label: link, description: 'Open this link', slug: link, alwaysShow: true }]; return; }
    if (v.trim().length < 1) { qp.items = []; return; }
    const mine = ++seq;
    timer = setTimeout(async () => {
      qp.busy = true;
      try {
        const r = await core.listProblems({ limit: 30, filters: { searchKeywords: v.trim() } });
        if (mine === seq) qp.items = r.questions.map((q) => ({ label: `${q.id}. ${q.title}`, description: `${q.difficulty}  ${Math.round(q.acRate)}%${q.paidOnly ? '  Premium' : ''}`, detail: q.topicTags.map((t) => t.name).join(', '), slug: q.slug, alwaysShow: true }));
      } catch (e) { if (mine === seq) qp.items = [{ label: 'LeetCode did not answer', detail: e.message, alwaysShow: true }]; }
      if (mine === seq) qp.busy = false;
    }, 250);
  });
  qp.onDidAccept(() => { const s = qp.selectedItems[0]?.slug; if (s) { qp.hide(); guard(() => openSlug(s))(); } });
  qp.onDidHide(() => { clearTimeout(timer); qp.dispose(); });
  qp.show();
}

// ---------- run, debug, submit ----------
async function run() {
  const { dir, lang } = current();
  await saved(dir);
  await progress(`Running ${core.LANGS[lang].label} tests`, async () => {
    let r;
    try { r = await core.runTests(dir, lang, { cppCompiler: cfg('cppCompiler'), timeout: cfg('timeLimitMs') }); } catch (e) {
      if (!e.detail) throw e;
      lastRun.set(dir, `Compile error\n${e.detail}`);
      output.clear(); output.appendLine(`${core.LANGS[lang].label}: compile error\n\n${e.detail}`); output.show(true);
      statement?.webview.postMessage({ type: 'compile', text: e.detail });
      return;
    }
    const text = core.report(r);
    lastRun.set(dir, text);
    output.clear(); output.appendLine(text);
    if (statement && lastDir === dir) statement.webview.postMessage({ type: 'results', ok: r.ok, results: r.results });
    else output.show(true);
    window.setStatusBarMessage(text.split('\n')[0], 6000);
  });
}
async function debug() {
  const { dir, lang, problem } = current();
  await saved(dir);
  const b = await progress('Building for debugging', () => core.build(dir, lang, { cppCompiler: cfg('cppCompiler'), debug: true }));
  const name = `${problem.id}. ${problem.title} (${core.LANGS[lang].label})`, base = { name, request: 'launch', cwd: dir };
  const conf = {
    java: () => ({ ...base, type: 'java', mainClass: b.main, classPaths: b.classPath, sourcePaths: [path.dirname(dir)], args: b.args.slice(b.args.indexOf('lc.Runner') + 1), console: 'internalConsole' }),
    // Not the terminal: PowerShell 5.1 strips the double quotes from the JSON argument.
    python: () => ({ ...base, type: 'debugpy', program: b.args[0], args: b.args.slice(1), console: 'internalConsole', env: b.env, justMyCode: false }),
    cpp: () => ({ ...base, type: 'cppdbg', program: b.cmd, args: b.args, MIMode: 'gdb', miDebuggerPath: core.gdbPath(cfg('gdb')), setupCommands: [{ text: '-enable-pretty-printing', ignoreFailures: true }] })
  }[lang]();
  if (!vscode.debug.breakpoints.some((x) => x.location?.uri.fsPath.startsWith(dir + path.sep))) window.showInformationMessage('No breakpoint is set in this solution, so the program will run to the end. Click left of a line number to add one.');
  await vscode.debug.startDebugging(undefined, conf);
}
/** Opens the page in VS Code's own browser, where the user's LeetCode sign-in is kept. */
async function openBrowser(url) {
  if ((await commands.getCommands(true)).includes('workbench.action.browser.open')) await commands.executeCommand('workbench.action.browser.open', url);
  else await vscode.env.openExternal(Uri.parse(url));
}
async function submit() {
  const { dir, file, problem } = current();
  await saved(dir);
  await vscode.env.clipboard.writeText(core.submission(fs.readFileSync(file, 'utf8')));
  await openBrowser(problem.url);
  const pick = await window.showInformationMessage(`Code copied. In LeetCode's editor press Ctrl+A, Ctrl+V, then Ctrl+Enter to submit (Ctrl+' runs the samples). Set the language there to ${core.LANGS[core.langOf(file)].label}.`, 'Accepted, mark solved');
  if (pick) markSolved(dir);
}
function progressFile() { return path.join(problemsRoot(), '.progress.json'); }
function readProgress() { try { return loadProgress(); } catch { return { solved: {} }; } } // display only
function loadProgress() { const data = store.read(progressFile(), { solved: {} }); data.solved ||= {}; return data; }
function markSolved(dir = current().dir) {
  const p = core.readProblem(dir), data = loadProgress(); // throws on a damaged file, so records are never lost
  data.solved[p.slug] ||= { id: p.id, title: p.title, difficulty: p.difficulty, date: today() };
  store.write(progressFile(), data);
  tell('onSolved', p, today());
  refresh(); writeStats();
  window.setStatusBarMessage(`${p.title} marked as solved`, 5000);
}
function streak(solved) {
  const days = new Set(Object.values(solved).map((s) => s.date)), d = new Date();
  if (!days.has(today())) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(d.toLocaleDateString('en-CA'))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function writeStats() {
  const f = cfg('statsFile');
  if (!f || !fs.existsSync(path.dirname(f))) return;
  const { solved } = readProgress(), d = problemsView.dailyItem;
  const data = { updated: new Date().toISOString(), solved: Object.keys(solved).length, streak: streak(solved), daily: d ? { id: d.id, title: d.title, difficulty: d.difficulty } : null };
  fs.writeFileSync(f, `window.DSA_STATS = ${JSON.stringify(data).replace(/</g, '\\u003c')};\n`);
}

// ---------- Claude ----------
async function ask(kind, preset) {
  const { dir, lang, file, problem } = current();
  await saved(dir);
  if (!kind) {
    const p = await window.showQuickPick(prompts.KINDS.map((k) => ({ label: `$(${k.icon}) ${k.label}`, detail: k.detail, id: k.id })), { placeHolder: `Ask Claude about ${problem.id}. ${problem.title} (statement, code and last test run are included)` });
    if (!p) return;
    kind = p.id;
  }
  let question = preset;
  if (kind === 'ask' && !question) { question = await window.showInputBox({ prompt: `Question about ${problem.title}`, placeHolder: 'Why does a hash map beat sorting here?' }); if (!question) return; }
  const ed = window.activeTextEditor, selection = ed && ed.document.uri.fsPath === file && !ed.selection.isEmpty ? ed.document.getText(ed.selection) : '';
  const parts = {
    problem, question, selection, language: core.LANGS[lang].label, file, testsFile: path.join(dir, 'tests.txt'),
    statement: core.htmlToText(fs.readFileSync(path.join(dir, '.lc', 'statement.html'), 'utf8')),
    code: core.submission(fs.readFileSync(file, 'utf8')), results: lastRun.get(dir), folders: [dir, problemsRoot(), require('os').homedir()]
  };
  if (await wantsClaudeCode() && await openClaudeCode(prompts.build(kind, parts))) return;
  await openClaudeAi(prompts.build(kind, parts, true));
}
const claudeCode = () => vscode.extensions.getExtension('anthropic.claude-code');
/** Asked once, and only when there is a choice. Without the Claude Code extension the answer is always claude.ai. */
async function wantsClaudeCode() {
  if (!claudeCode()) return false;
  let to = cfg('claude');
  if (to !== 'claude-code' && to !== 'claude.ai') {
    const p = await window.showQuickPick([
      { label: 'Claude Code', description: 'Beside your code. It can add test cases for you.', id: 'claude-code' },
      { label: 'Claude AI', description: 'claude.ai in your browser', id: 'claude.ai' }
    ], { title: 'Where should the Claude buttons open?', placeHolder: 'Asked once. Change it later with the setting dsa.claude.', ignoreFocusOut: true });
    to = p?.id || 'claude.ai';
    await workspace.getConfiguration('dsa').update('claude', to, vscode.ConfigurationTarget.Global);
  }
  return to === 'claude-code';
}
async function openClaudeCode(prompt) {
  try { await claudeCode().activate(); await commands.executeCommand('claude-vscode.sidebar.open', { prompt }); return true; } catch (e) { output.appendLine('Claude Code did not open: ' + e.message); return false; }
}
/** The question goes through the clipboard, never through the address. */
async function openClaudeAi(prompt) {
  await vscode.env.clipboard.writeText(prompt);
  window.showInformationMessage(`Question copied. Paste it into Claude with ${process.platform === 'darwin' ? 'Cmd' : 'Ctrl'}+V.`);
  await vscode.env.openExternal(Uri.parse('https://claude.ai/new'));
}

// ---------- notes ----------
async function note() {
  const { dir, lang, file, problem } = current();
  await saved(dir);
  const r = notes.ensureNote(notesRoot(), problem, { code: core.submission(fs.readFileSync(file, 'utf8')), lang, today: today() });
  await window.showTextDocument(Uri.file(r.file), { viewColumn: ViewColumn.Two, preview: false });
  if (r.created) window.setStatusBarMessage('New note created in your vault, folder LeetCode', 5000);
  notesView.refresh();
}
const noteItem = (h) => ({ label: `$(note) ${notes.title(h.file)}`, description: h.text ? '' : path.basename(path.dirname(h.file)), detail: h.text || undefined, hit: h, alwaysShow: true });
async function showNote(h) {
  if (!h.text) return commands.executeCommand('markdown.showPreview', Uri.file(h.file));
  const ed = await window.showTextDocument(Uri.file(h.file), { preview: true }), pos = new vscode.Position(h.line, 0);
  ed.selection = new vscode.Selection(pos, pos);
  ed.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
}
function searchNotes() {
  const root = notesRoot(), qp = window.createQuickPick();
  qp.placeholder = 'Search titles and text of your DSA notes';
  qp.items = notes.files(root).slice(0, 200).map((file) => noteItem({ file, line: 0, text: '' }));
  let timer;
  qp.onDidChangeValue((v) => { clearTimeout(timer); timer = setTimeout(() => { qp.items = v.trim().length < 2 ? notes.files(root).slice(0, 200).map((file) => noteItem({ file, line: 0, text: '' })) : notes.search(root, v).map(noteItem); }, 120); });
  qp.onDidAccept(() => { const h = qp.selectedItems[0]?.hit; qp.hide(); if (h) guard(() => showNote(h))(); });
  qp.onDidHide(() => { clearTimeout(timer); qp.dispose(); });
  qp.show();
}
async function relatedNotes() {
  const { problem } = current(), hits = notes.related(notesRoot(), problem.tags, 20);
  if (!hits.length) { window.showInformationMessage(`No notes match the topics of ${problem.title}.`); return; }
  const p = await window.showQuickPick(hits.map((file) => noteItem({ file, line: 0, text: '' })), { placeHolder: `Notes for ${problem.tags.map((t) => t.name).join(', ')}` });
  if (p) await showNote(p.hit);
}
async function obsidian() {
  const f = window.activeTextEditor?.document.uri.fsPath;
  if (!f?.endsWith('.md')) throw new Error('Open a note first.');
  await vscode.env.openExternal(Uri.parse(`obsidian://open?path=${encodeURIComponent(f)}`, true));
}

// ---------- webviews ----------
const media = (view, f) => view.asWebviewUri(Uri.joinPath(ctx.extensionUri, 'media', f)).toString();
/** Two looks: Lodestar, the default, and Evangelion. The Lodestar look is one more style sheet after the others. */
const eva = () => cfg('look') === 'evangelion';
// The styles travel inside the page, so it never shows unstyled while files load.
const styles = (nonce, ...files) => [...files, ...(eva() ? [] : ['look.css'])].map((f) => `<style nonce="${nonce}" data-file="${f}">${fs.readFileSync(path.join(ctx.extensionPath, 'media', f), 'utf8')}</style>`).join('');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const csp = (view, nonce) => `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${view.cspSource} https://assets.leetcode.com https://upload.wikimedia.org data:; style-src ${view.cspSource} 'nonce-${nonce}'; font-src ${view.cspSource}; script-src 'nonce-${nonce}';">`;
const ALLOWED = new Set(['dsa.run', 'dsa.debug', 'dsa.submit', 'dsa.ask', 'dsa.ask.hint', 'dsa.ask.explain', 'dsa.ask.bug', 'dsa.ask.complexity', 'dsa.ask.edge', 'dsa.note', 'dsa.relatedNotes', 'dsa.visualize', 'dsa.tests', 'dsa.solved', 'dsa.stress', 'dsa.journalAdd']);
function showStatement(dir = current().dir) {
  lastDir = dir;
  const p = core.readProblem(dir);
  if (!statement) {
    statement = window.createWebviewPanel('dsaStatement', p.title, { viewColumn: ViewColumn.One, preserveFocus: true }, { enableScripts: true, localResourceRoots: [Uri.joinPath(ctx.extensionUri, 'media'), Uri.file(evaDir())] });
    statement.iconPath = Uri.joinPath(ctx.extensionUri, 'media', 'star-color.svg');
    statement.onDidDispose(() => { statement = undefined; });
    statement.webview.onDidReceiveMessage((m) => { if (ALLOWED.has(m?.command)) commands.executeCommand(m.command); else if (m?.lesson) openLesson(m.lesson); });
  } else statement.reveal(ViewColumn.One, true);
  const v = statement.webview, nonce = crypto.randomBytes(16).toString('base64');
  // LeetCode's HTML is shown without scripts: the policy only allows this extension's own file.
  const html = fs.readFileSync(path.join(dir, '.lc', 'statement.html'), 'utf8').replace(/<(script|iframe|object|embed|form|style|link|meta|base)\b[\s\S]*?(<\/\1>|>)/gi, '').replace(/\s(on\w+|style)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  const btn = (c, t, k, cls = '') => `<button data-command="${c}" class="${cls}" title="Alt+D ${k}">${t}</button>`;
  const learn = lessonsFor(p);
  statement.title = `${p.id}. ${p.title}`;
  v.html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${csp(v, nonce)}${styles(nonce, 'palette.css', 'statement.css')}</head><body>
${eva() ? evaPicture(v, 'seele-monoliths.jpg') : ''}<header><p class="tag">${eva() ? 'CASE FILE' : 'Problem'} ${esc(p.id)}</p><h1>${esc(p.title)}</h1><p class="meta"><span class="diff ${p.difficulty.toLowerCase()}">${p.difficulty}</span>${p.tags.map((t) => `<span class="topic">${esc(t.name)}</span>`).join('')}</p></header>
<nav aria-label="Problem actions">${btn('dsa.run', 'Run tests', 'R', 'primary')}${btn('dsa.submit', 'Submit', 'S')}${btn('dsa.debug', 'Debug', 'G')}${btn('dsa.tests', 'Edit tests', 'T')}${btn('dsa.visualize', 'Visualize', 'V')}${btn('dsa.note', 'Note', 'N')}${btn('dsa.stress', 'Stress test', 'U')}${btn('dsa.journalAdd', 'Log mistake', '(or Alt+D J for the journal)')}</nav>
<nav class="claude" aria-label="Ask Claude"><span>Claude</span>${btn('dsa.ask.hint', 'Hint', 'H')}${btn('dsa.ask.explain', 'Explain', 'E')}${btn('dsa.ask.bug', 'Find bug', 'B')}${btn('dsa.ask.complexity', 'Complexity', 'C')}${btn('dsa.ask.edge', 'Edge cases', 'X')}${btn('dsa.ask', 'Ask…', '(or Alt+A)')}</nav>
${learn.length ? `<nav class="learn" aria-label="Learn the pattern"><span>Learn</span>${learn.map((l) => `<button data-lesson="${esc(l.id)}">${esc(l.name)}</button>`).join('')}</nav>` : ''}<section id="results" aria-live="polite" hidden></section><main>${html}</main>
${p.hints?.length ? `<section class="hints"><h2>LeetCode hints</h2>${p.hints.map((h, i) => `<details><summary>Hint ${i + 1}</summary><div>${esc(core.htmlToText(h))}</div></details>`).join('')}</section>` : ''}
<script nonce="${nonce}" src="${media(v, 'statement.js')}"></script></body></html>`;
}
const questions = () => require('./media/visualizer-problems.js');
/** A question from a topic's list on the visualizer page, opened here ready to solve. Only listed problems are accepted. */
async function practise(slug) {
  if (typeof slug !== 'string' || !Object.hasOwn(questions().problems, slug)) throw new Error('This problem is not in the question lists.');
  await openSlug(slug);
  tellSolved();
}
const tellSolved = () => visualizer?.webview.postMessage({ type: 'solved', slugs: Object.keys(readProgress().solved) });
/** Lessons this problem practises, from the same checked lists. */
const lessonsFor = (problem) => attempt(() => require('./media/visualizer-links.js').forProblem(problem.slug, questions()), []).slice(0, 5);
function openLesson(id) {
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,60}$/.test(id)) return;
  visualize(id);
}
function visualize(lesson) {
  let input = '', kind;
  if (!lesson) try { const { dir, problem } = current(); input = core.readTests(dir)[0]?.input.join('\n') || ''; kind = { TreeNode: 'tree', ListNode: 'list' }[problem.meta.params?.[0]?.type]; } catch { /* no problem open: show the algorithms */ }
  if (!visualizer) {
    visualizer = window.createWebviewPanel('dsaVisualizer', 'Visualizer', ViewColumn.Two, { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [Uri.joinPath(ctx.extensionUri, 'media')] });
    visualizer.onDidDispose(() => { visualizer = undefined; });
    visualizer.webview.onDidReceiveMessage((m) => { if (m?.type === 'practice') guard(() => practise(m.slug))(); });
    const v = visualizer.webview, nonce = crypto.randomBytes(16).toString('base64');
    v.html = fs.readFileSync(path.join(ctx.extensionPath, 'media', 'visualizer.html'), 'utf8')
      .replace('<!--CSP-->', csp(v, nonce)).replace(/href="([\w-]+\.css)"/g, (_, f) => `href="${media(v, f)}"`).replace(/<script([^>]*) src="([\w-]+\.js)"/g, (_, a, f) => `<script${a} nonce="${nonce}" src="${media(v, f)}"`);
  } else visualizer.reveal();
  for (const ms of [300, 1500]) setTimeout(tellSolved, ms);
  if (lesson) for (const ms of [300, 1500]) setTimeout(() => visualizer?.webview.postMessage({ type: 'lesson', id: lesson }), ms);
  else if (input) for (const ms of [400, 1500]) setTimeout(() => visualizer?.webview.postMessage({ type: 'case', input, kind }), ms);
}

// ---------- practice pages: stress testing, review queue, contests and the mistake journal ----------
const panels = new Map();
/** One page per id. body is a static HTML shell; the page script asks for data with {type:'ready'} and draws it. */
function panel({ id, title, css = [], js, body, onMessage, column = ViewColumn.One, onDispose }) {
  const old = panels.get(id);
  if (old) { old.reveal(); return old; }
  const w = window.createWebviewPanel(id, title, column, { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [Uri.joinPath(ctx.extensionUri, 'media')] });
  w.iconPath = Uri.joinPath(ctx.extensionUri, 'media', 'star-color.svg');
  const v = w.webview, nonce = crypto.randomBytes(16).toString('base64');
  const handle = { post: (m) => v.postMessage(m), reveal: () => w.reveal(), close: () => w.dispose(), get visible() { return w.visible; } };
  panels.set(id, handle);
  w.onDidDispose(() => { panels.delete(id); onDispose?.(); });
  v.onDidReceiveMessage((m) => { if (m && typeof m === 'object') guard(() => onMessage(m, handle))(); });
  v.html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${csp(v, nonce)}<meta name="viewport" content="width=device-width"><title>${esc(title)}</title>${styles(nonce, 'palette.css', 'panel.css', ...css)}</head><body>${body}<script nonce="${nonce}" src="${media(v, js)}"></script></body></html>`;
  return handle;
}
const features = {};
const host = {
  vscode, core, notes, store, features, panel, cfg, today, esc, problemsRoot, notesRoot, current, saved, openSlug, openDir, markSolved, readProgress, progress, openBrowser,
  file: (name) => path.join(problemsRoot(), name), refresh: () => refresh(), run: (id, ...a) => commands.executeCommand(id, ...a),
  lastRun: (dir) => lastRun.get(dir) || '',
  get output() { return output; }, get context() { return ctx; },
  /** The problem folder for a LeetCode slug, or null when it was never opened here. */
  dirOf: (slug) => { try { return fs.readdirSync(problemsRoot()).map((d) => path.join(problemsRoot(), d)).find((d) => { try { return core.readProblem(d).slug === slug; } catch { return false; } }) || null; } catch { return null; } }
};
/** Tells every feature about an event. One failing feature must not stop the others. */
function tell(event, ...args) { for (const f of Object.values(features)) { try { f[event]?.(...args); } catch (e) { output.appendLine(e.stack || String(e)); window.showErrorMessage(e.message); } } }
function refresh() { problemsView.refresh(); showDue(); if (home) home.webview.html = homeHtml(home.webview); tell('onRefresh'); }

// Home screen: three linked MAGI panels, today's problem and recent work.
let home;
const hexPath = (x, y, r) => 'M' + [0, 1, 2, 3, 4, 5].map((i) => { const a = Math.PI / 3 * i; return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`; }).join('L') + 'Z';
// Official Evangelion pictures next to the problems folder. Without them the pages are simply plain.
const evaDir = () => path.join(path.dirname(problemsRoot()), 'pictures', 'eva');
const evaPicture = (v, f) => fs.existsSync(path.join(evaDir(), f)) ? `<div class="bg" aria-hidden="true"><img src="${v.asWebviewUri(Uri.file(path.join(evaDir(), f)))}" alt=""></div>` : '';
const homePicture = () => { const f = workspace.getConfiguration('dsa').get('homePicture'); return f && fs.existsSync(f) ? f : ''; };
const homeRoots = () => ({ enableScripts: true, localResourceRoots: [Uri.joinPath(ctx.extensionUri, 'media'), ...(homePicture() ? [Uri.file(path.dirname(homePicture()))] : [])] });
async function choosePicture() {
  const f = (await window.showOpenDialog({ title: 'Picture for the DSA home screen', filters: { Pictures: ['png', 'jpg', 'jpeg', 'webp', 'gif'] } }))?.[0];
  if (!f) return;
  await workspace.getConfiguration('dsa').update('homePicture', f.fsPath, vscode.ConfigurationTarget.Global);
  if (home) home.webview.options = homeRoots();
  await showHome();
}
/** Four doors on the home screen. The review count is the loudest thing on the page when something is due. */
function practiceHtml() {
  const rv = reviewInfo(), jr = attempt(() => features.journal?.summary(), { total: 0, open: 0 }), ct = attempt(() => features.contest?.active(), null);
  const door = (c, n, title, text, cls = '') => `<button class="door ${cls}" data-command="${c}"><b>${n}</b><span><strong>${title}</strong><small>${text}</small></span></button>`;
  return `<nav class="practice" aria-label="Practice">${door('dsa.review', rv.due, 'Review queue', rv.error ? 'The saved file is damaged. Open for details.' : rv.due ? (eva() ? 'due' : 'Due') + ' now. Start with the oldest.' : rv.total ? 'Nothing due today.' : 'Solved problems come back here.', rv.due ? 'hot' : '')}${door('dsa.journal', jr.open || 0, 'Mistake journal', jr.total ? (eva() ? 'open' : 'Open') + ' lessons to revisit.' : 'Write down why it failed.')}${door('dsa.contest', ct ? 'LIVE' : eva() ? 'GO' : 'Go', 'Contest mode', ct ? 'Your contest is running.' : 'Pick a set. Beat the clock.', ct ? 'hot' : '')}${door('dsa.stress', eva() ? '?!' : 'Try', 'Stress test', 'Find the input that breaks your code.')}</nav>`;
}
/** The home screen in the Lodestar look: what to solve, how it works the first time, and what is due. */
function startHtml(v, nonce, { solved, d, recent }) {
  const done = Object.keys(solved).length, fresh = !done && !recent.length, days = streak(solved);
  const btn = (c, t, cls = '') => `<button data-command="${c}" class="${cls}">${t}</button>`, keys = (k, t) => `<span><kbd>Alt+D</kbd> <kbd>${k}</kbd> ${t}</span>`;
  const step = (t, x) => `<li><b>${t}</b><span>${x}</span></li>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${csp(v, nonce)}<meta name="viewport" content="width=device-width">${styles(nonce, 'palette.css', 'start.css')}</head><body><div class="wrap">
<header class="head"><div><h1>Solve it. <em>See why.</em></h1><p>${done ? `<b>${done}</b> solved here${days > 1 ? `, ${days} days in a row` : ''}.` : 'LeetCode in your editor, with every algorithm drawn step by step.'}</p></div>
<svg class="star" viewBox="0 0 100 100" aria-hidden="true"><g class="turn"><ellipse class="ring" cx="50" cy="50" rx="36" ry="15" transform="rotate(-24 50 50)"/><ellipse class="ring" cx="50" cy="50" rx="33" ry="27"/></g><path class="b" d="M50 24 53.5 46.5 76 50 53.5 53.5 50 76 46.5 53.5 24 50 46.5 46.5Z" transform="rotate(45 50 50)"/><path class="a" d="M50 3 55.5 44.5 97 50 55.5 55.5 50 97 44.5 55.5 3 50 44.5 44.5Z"/></svg></header>
${fresh ? `<section class="part"><h3>Your first problem</h3><ol class="steps">${step('Open a problem', 'Type its number or name. The statement opens beside a ready code file.')}${step('Run the tests', 'Press Run tests. A wrong case shows what was expected and what you got.')}${step('Stuck? Watch it', 'Under the title, Learn opens the matching lesson, step by step.')}</ol></section>` : ''}
<div class="two"><section class="box first"><p class="kind">Today on LeetCode</p>${d ? `<h2>${esc(d.id)}. ${esc(d.title)} <span class="diff ${esc(d.difficulty)}">${esc(d.difficulty[0] + d.difficulty.slice(1).toLowerCase())}</span></h2>` : '<h2>The daily problem</h2>'}<div class="row">${btn('dsa.daily', "Open today's problem", 'primary')}${btn('dsa.open', 'Find a problem')}</div></section>
<section class="box"><p class="kind">Learn</p><h2>335 algorithms, step by step</h2><div class="row">${btn('dsa.visualize', 'Open the visualizer')}</div></section></div>
${recent.length ? `<section class="part"><h3>Continue</h3><ul class="recent">${recent.map((x) => { const p = core.readProblem(x); return `<li><button data-dir="${esc(path.basename(x))}">${esc(p.id)}. ${esc(p.title)}</button></li>`; }).join('')}</ul></section>` : ''}
<section class="part"><h3>Practice</h3>${practiceHtml()}</section>
<footer>${keys('O', 'open')}${keys('R', 'run tests')}${keys('V', 'visualize')}${keys('K', 'all shortcuts')}<div class="looks">${btn('dsa.theme', 'Match VS Code')}${btn('dsa.look', 'Evangelion look')}</div></footer>
</div><script nonce="${nonce}" src="${media(v, 'home.js')}"></script></body></html>`;
}
function homeHtml(v) {
  const nonce = crypto.randomBytes(16).toString('base64'), { solved } = readProgress(), d = problemsView.dailyItem, pic = homePicture();
  const hex = (x, y, n, t, k, c) => `<g class="hex" tabindex="0" role="button" aria-label="${t}" data-command="${c}"><path d="${hexPath(x, y, 104)}"/><path class="core" d="${hexPath(x, y, 93)}"/><text class="n" x="${x}" y="${y - 30}">${n}</text><text class="t" x="${x}" y="${y + 6}">${t}</text><text class="k" x="${x}" y="${y + 32}">${k}</text></g>`;
  let recent = [];
  try { recent = fs.readdirSync(problemsRoot()).map((n) => path.join(problemsRoot(), n)).filter((x) => fs.existsSync(path.join(x, '.lc', 'problem.json'))).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).slice(0, 4); } catch { /* no folder yet */ }
  if (!eva()) return startHtml(v, nonce, { solved, d, recent });
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">${csp(v, nonce)}<meta name="viewport" content="width=device-width"><link rel="stylesheet" href="${media(v, 'palette.css')}"><link rel="stylesheet" href="${media(v, 'home.css')}"></head><body><div class="stage"><div class="stripes"></div><main>
<section><p class="label">SYSTEM 01 // LODESTAR</p><h1><span>PATTERN</span><span class="b">RECOGNISED</span></h1><p class="jp" lang="ja">第一次解法作戦</p>
<div class="daily"><p class="label">TODAY'S TARGET</p>${d ? `<h2>${esc(d.id)}. ${esc(d.title)} <span class="diff ${esc(d.difficulty)}">${esc(d.difficulty[0] + d.difficulty.slice(1).toLowerCase())}</span></h2>` : "<h2>LeetCode's daily problem</h2>"}<div class="row"><button class="primary" data-command="dsa.daily">Open today's problem</button><button data-command="dsa.open">Find a problem</button><button data-command="dsa.visualize">Visualizer</button><button data-command="dsa.look">Lodestar look</button></div></div>
${practiceHtml()}<div class="stats"><div><b>${Object.keys(solved).length}</b><span>solved here</span></div><div><b>${streak(solved)}</b><span>day streak</span></div></div>
${recent.length ? `<ul class="recent">${recent.map((x) => { const p = core.readProblem(x); return `<li><button data-dir="${esc(path.basename(x))}">${esc(p.id)}. ${esc(p.title)}</button></li>`; }).join('')}</ul>` : ''}</section>
<div class="right"><figure class="hero${pic ? ' pic' : ''}"><img src="${pic ? v.asWebviewUri(Uri.file(pic)) : media(v, 'hero.svg')}" alt=""></figure>
<svg class="magi" viewBox="0 396 600 214" role="group" aria-label="Main actions">${hex(104, 504, 'FURNACE', 'PROBLEMS', 'Alt+D, O', 'dsa.open')}${hex(300, 504, 'MIRROR', 'CLAUDE', 'Alt+A', 'dsa.ask')}${hex(496, 504, 'VAULT', 'NOTES', 'Alt+D, F', 'dsa.searchNotes')}</svg></div>
</main><footer><span><kbd>Alt+D</kbd> <kbd>R</kbd> run tests</span><span><kbd>Alt+D</kbd> <kbd>S</kbd> submit</span><span><kbd>Alt+A</kbd> ask Claude</span><span><kbd>Alt+D</kbd> <kbd>N</kbd> note</span><span><kbd>Alt+D</kbd> <kbd>Q</kbd> review</span><span><kbd>Alt+D</kbd> <kbd>K</kbd> all shortcuts</span></footer></div><script nonce="${nonce}" src="${media(v, 'home.js')}"></script></body></html>`;
}
const HOME = new Set(['dsa.look', 'dsa.theme', 'dsa.cheatsheet', 'dsa.review', 'dsa.journal', 'dsa.contest', 'dsa.stress', 'dsa.open', 'dsa.daily', 'dsa.visualize', 'dsa.ask', 'dsa.searchNotes']);
async function showHome() {
  if (home) { home.webview.html = homeHtml(home.webview); return home.reveal(); }
  home = window.createWebviewPanel('dsaHome', 'Home', ViewColumn.One, homeRoots());
  home.iconPath = Uri.joinPath(ctx.extensionUri, 'media', 'star-color.svg');
  home.onDidDispose(() => { home = undefined; });
  home.webview.onDidReceiveMessage((m) => {
    if (HOME.has(m?.command)) commands.executeCommand(m.command);
    else if (typeof m?.dir === 'string' && /^p\w+$/.test(m.dir)) guard(() => openDir(path.join(problemsRoot(), m.dir)))();
  });
  home.webview.html = homeHtml(home.webview);
  if (!problemsView.dailyItem) { await problemsView.getChildren({ kind: 'daily' }); if (home && problemsView.dailyItem) home.webview.html = homeHtml(home.webview); }
}

// ---------- side bar ----------
const PATTERNS = [['Arrays and hashing', 'hash-table'], ['Two pointers', 'two-pointers'], ['Sliding window', 'sliding-window'], ['Prefix sum', 'prefix-sum'], ['Binary search', 'binary-search'], ['Sorting', 'sorting'], ['Stack', 'stack'], ['Monotonic stack', 'monotonic-stack'], ['Linked list', 'linked-list'], ['Trees', 'tree'], ['Heap', 'heap-priority-queue'], ['Backtracking', 'backtracking'], ['Graphs', 'graph'], ['Topological sort', 'topological-sort'], ['Union-find', 'union-find'], ['Trie', 'trie'], ['Dynamic programming', 'dynamic-programming'], ['Greedy', 'greedy'], ['Segment tree', 'segment-tree'], ['Bit manipulation', 'bit-manipulation']];
const COLOR = { Easy: 'charts.green', Medium: 'charts.orange', Hard: 'charts.red', EASY: 'charts.green', MEDIUM: 'charts.orange', HARD: 'charts.red' };
const { None, Collapsed, Expanded } = vscode.TreeItemCollapsibleState;
class Tree { constructor() { this.ev = new vscode.EventEmitter(); this.onDidChangeTreeData = this.ev.event; } refresh() { this.ev.fire(); } getTreeItem(x) { return x; } }
const item = (label, state, props = {}) => Object.assign(new vscode.TreeItem(label, state), props);
class ProblemsView extends Tree {
  pages = new Map();
  problem(q) {
    const done = readProgress().solved[q.slug];
    return item(`${q.id}. ${q.title}`, None, { description: `${done ? 'solved  ' : ''}${q.acRate ? Math.round(q.acRate) + '%' : ''}${q.paidOnly ? ' Premium' : ''}`, iconPath: new vscode.ThemeIcon(done ? 'pass-filled' : q.paidOnly ? 'lock' : 'circle-large-outline', new vscode.ThemeColor(COLOR[q.difficulty])), tooltip: `${q.difficulty}\n${(q.topicTags || []).map((t) => t.name).join(', ')}`, command: { command: 'dsa._slug', title: 'Open', arguments: [q.slug] } });
  }
  async getChildren(n) {
    if (!n) {
      const rv = reviewInfo();
      return [
        item('Review queue', rv.due ? Expanded : Collapsed, { kind: 'review', description: rv.error ? 'file damaged' : rv.due ? `${rv.due} due` : rv.total ? 'all caught up' : '', iconPath: new vscode.ThemeIcon('history', new vscode.ThemeColor(rv.due ? 'charts.orange' : 'charts.green')) }),
        item("Today's problem", Expanded, { kind: 'daily', iconPath: new vscode.ThemeIcon('calendar') }), item('My problems', Expanded, { kind: 'mine', iconPath: new vscode.ThemeIcon('folder-library') }),
        item('Patterns', Collapsed, { kind: 'patterns', iconPath: new vscode.ThemeIcon('symbol-structure') }),
        ...['EASY', 'MEDIUM', 'HARD'].map((d) => item(d[0] + d.slice(1).toLowerCase(), Collapsed, { kind: 'list', key: d, filters: { difficulty: d }, iconPath: new vscode.ThemeIcon('list-unordered', new vscode.ThemeColor(COLOR[d])) }))
      ];
    }
    if (n.kind === 'review') {
      const due = features.review?.due() || [], open = item('Open the review page', None, { iconPath: new vscode.ThemeIcon('checklist'), command: { command: 'dsa.review', title: 'Open' } });
      const rows = due.slice(0, 8).map((q) => item(`${q.id}. ${q.title}`, None, { description: q.difficulty, tooltip: `Due ${q.due}`, iconPath: new vscode.ThemeIcon('history', new vscode.ThemeColor(COLOR[q.difficulty])), command: { command: 'dsa._review', title: 'Open', arguments: [q.slug] } }));
      return [open, ...(due.length ? rows : [item(reviewInfo().total ? 'Nothing due today.' : 'Solved problems appear here.', None)]), ...(due.length > 8 ? [item(`and ${due.length - 8} more`, None)] : [])];
    }
    if (n.kind === 'patterns') return PATTERNS.map(([t, tag]) => item(t, Collapsed, { kind: 'list', key: tag, filters: { tags: [tag] }, iconPath: new vscode.ThemeIcon('symbol-event') }));
    if (n.kind === 'mine') {
      let dirs = [];
      try { dirs = fs.readdirSync(problemsRoot()).map((d) => path.join(problemsRoot(), d)).filter((d) => fs.existsSync(path.join(d, '.lc', 'problem.json'))); } catch { /* folder not set yet */ }
      if (!dirs.length) return [item('Nothing yet. Press Alt+D, then O.', None)];
      return dirs.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs).map((d) => Object.assign(this.problem(core.readProblem(d)), { command: { command: 'dsa._dir', title: 'Open', arguments: [d] } }));
    }
    try {
      if (n.kind === 'daily') {
        if (this.dailyItem?.day !== today()) { const d = await core.daily(); this.dailyItem = { ...d, day: today() }; writeStats(); }
        return [this.problem(this.dailyItem)];
      }
      if (n.kind === 'list') {
        const got = this.pages.get(n.key) || { questions: [], total: Infinity };
        if (!got.questions.length || n.more) { const r = await core.listProblems({ skip: got.questions.length, limit: 50, filters: n.filters }); got.questions.push(...r.questions); got.total = r.total; this.pages.set(n.key, got); n.more = false; }
        const rows = got.questions.map((q) => this.problem(q));
        if (got.questions.length < got.total) rows.push(item(`Load more (${got.questions.length} of ${got.total})`, None, { iconPath: new vscode.ThemeIcon('ellipsis'), command: { command: 'dsa._more', title: 'Load more', arguments: [n] } }));
        return rows;
      }
    } catch (e) { return [item('LeetCode did not answer', None, { description: e.message, iconPath: new vscode.ThemeIcon('warning') })]; }
  }
}
class NotesView extends Tree {
  getChildren(n) {
    try {
      const dir = n?.dir || notesRoot();
      return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => (e.isDirectory() ? !e.name.startsWith('.') && e.name !== 'Archive' : e.name.endsWith('.md'))).sort((a, b) => b.isDirectory() - a.isDirectory() || a.name.localeCompare(b.name, undefined, { numeric: true }))
        .map((e) => { const f = path.join(dir, e.name); return e.isDirectory() ? item(e.name, Collapsed, { dir: f, iconPath: new vscode.ThemeIcon('folder') }) : item(notes.title(f), None, { iconPath: new vscode.ThemeIcon('note'), command: { command: 'dsa._note', title: 'Open', arguments: [f] } }); });
    } catch (e) { return [item(e.message, None, { iconPath: new vscode.ThemeIcon('warning') })]; }
  }
}
const attempt = (fn, otherwise) => { try { return fn() ?? otherwise; } catch { return otherwise; } }; // a damaged data file must not blank the whole view
const reviewInfo = () => attempt(() => features.review?.summary(), { due: 0, upcoming: 0, total: 0 });
let reviewBar, problemsTree;
function showDue() {
  const { due } = reviewInfo();
  if (reviewBar) { reviewBar.text = `$(history) ${due} to review`; reviewBar.tooltip = 'Open the review queue (Alt+D, Q)'; if (due) reviewBar.show(); else reviewBar.hide(); }
  if (problemsTree) problemsTree.badge = due ? { value: due, tooltip: `${due} to review` } : undefined;
}
const problemsView = new ProblemsView(), notesView = new NotesView();

const lens = {
  provideCodeLenses(doc) {
    if (!core.problemDir(doc.uri.fsPath) || !core.langOf(doc.uri.fsPath)) return [];
    const i = doc.getText().split('\n').findIndex((l) => l.includes(core.START));
    if (i < 0) return [];
    const r = new vscode.Range(i, 0, i, 0);
    return [['$(play) Run tests', 'dsa.run'], ['$(debug-alt) Debug', 'dsa.debug'], ['$(sparkle) Ask Claude', 'dsa.ask'], ['$(cloud-upload) Submit', 'dsa.submit'], ['$(notebook) Note', 'dsa.note'], ['$(beaker) Stress test', 'dsa.stress'], ['$(bookmark) Log mistake', 'dsa.journalAdd'], ['$(graph) Visualize', 'dsa.visualize']].map(([title, command]) => new vscode.CodeLens(r, { title, command }));
  }
};

/** A compiler is missing: offer the two ways forward. */
async function setup(e) {
  statement?.webview.postMessage({ type: 'setup', text: e.message });
  const pick = await window.showWarningMessage(e.message, 'How to install', 'Another language');
  if (pick === 'How to install') vscode.env.openExternal(Uri.parse(e.setup.url));
  if (pick === 'Another language') {
    const lang = await commands.executeCommand('dsa.language');
    if (lang) await workspace.getConfiguration('dsa').update('language', lang, vscode.ConfigurationTarget.Global); // new problems open in it too
  }
}
const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { if (e.setup) return setup(e); output.appendLine(e.stack || String(e)); window.showErrorMessage(e.message + (e.detail ? ` ${e.detail.split('\n')[0]}` : '')); } };
function activate(context) {
  ctx = context;
  output = window.createOutputChannel('DSA Judge');
  const reg = (id, fn) => context.subscriptions.push(commands.registerCommand(id, guard(fn)));
  reg('dsa._review', (slug) => { const d = host.dirOf(slug); return d ? openDir(d) : openSlug(slug); }); reg('dsa.open', openCommand); reg('dsa._slug', openSlug); reg('dsa._dir', (d) => openDir(d));
  reg('dsa._more', (n) => { n.more = true; problemsView.ev.fire(n); });
  reg('dsa._note', (f) => commands.executeCommand('markdown.showPreview', Uri.file(f)));
  reg('dsa.daily', async () => openSlug((await core.daily()).slug));
  reg('dsa.run', run); reg('dsa.debug', debug); reg('dsa.submit', submit); reg('dsa.solved', () => markSolved());
  reg('dsa.signIn', () => openBrowser('https://leetcode.com/accounts/login/'));
  reg('dsa.statement', () => showStatement());
  reg('dsa.tests', () => window.showTextDocument(Uri.file(path.join(current().dir, 'tests.txt')), { viewColumn: ViewColumn.Two, preview: false }));
  reg('dsa.look', async () => {
    await workspace.getConfiguration('dsa').update('look', eva() ? 'lodestar' : 'evangelion', vscode.ConfigurationTarget.Global);
    window.setStatusBarMessage('Look changed. Other open pages change when you open them again.', 6000);
    await showHome();
  });
  // The rest of VS Code in Lodestar's colours. Its own pages follow light and dark by themselves.
  reg('dsa.theme', async () => {
    const wb = workspace.getConfiguration('workbench'), auto = workspace.getConfiguration('window').get('autoDetectColorScheme'), now = wb.get('colorTheme');
    const p = await window.showQuickPick([
      { label: 'Lodestar Light', description: 'Cream and plum' }, { label: 'Lodestar Dark', description: 'Near-black and gold' }, { label: 'All themes...', all: true },
    ].map((x) => (x.label === now ? { ...x, detail: 'In use' } : x)), { placeHolder: 'Colours for all of VS Code' });
    if (!p) return;
    if (p.all) return commands.executeCommand('workbench.action.selectTheme');
    // When VS Code follows the system, it reads one setting for light and one for dark.
    await wb.update(!auto ? 'colorTheme' : p.label.endsWith('Light') ? 'preferredLightColorTheme' : 'preferredDarkColorTheme', p.label, vscode.ConfigurationTarget.Global);
  });
  reg('dsa.language', async () => {
    const { dir } = current(), p = await window.showQuickPick(Object.entries(core.LANGS).map(([id, l]) => ({ label: l.label, id })), { placeHolder: 'Language' });
    if (p) await window.showTextDocument(Uri.file(core.addLanguage(dir, p.id)), { viewColumn: ViewColumn.Two });
    return p?.id;
  });
  reg('dsa.ask', () => ask());
  for (const k of ['hint', 'explain', 'bug', 'complexity', 'edge']) reg(`dsa.ask.${k}`, () => ask(k));
  reg('dsa.note', note); reg('dsa.searchNotes', searchNotes); reg('dsa.relatedNotes', relatedNotes); reg('dsa.obsidian', obsidian);
  reg('dsa.visualize', () => visualize()); reg('dsa._lesson', openLesson);
  reg('dsa.cheatsheet', () => commands.executeCommand('markdown.showPreview', Uri.joinPath(context.extensionUri, 'media', 'cheatsheet.md')));
  reg('dsa.home', showHome); reg('dsa.homePicture', choosePicture);
  reg('dsa.refresh', () => { problemsView.pages.clear(); problemsView.dailyItem = undefined; problemsView.refresh(); notesView.refresh(); });

  for (const name of ['stress', 'journal', 'review', 'contest']) {
    if (!fs.existsSync(path.join(context.extensionPath, 'lib', 'features', name + '.js'))) continue;
    features[name] = require('./lib/features/' + name)(host);
    for (const [id, fn] of Object.entries(features[name].commands)) reg(id, fn);
  }

  const bar = window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
  bar.text = '$(sparkle) Ask Claude'; bar.command = 'dsa.ask'; bar.tooltip = 'Ask Claude about this problem (Alt+A)';
  const track = (ed) => {
    const dir = ed && ed.document.uri.scheme === 'file' && core.problemDir(ed.document.uri.fsPath);
    if (dir) { lastDir = dir; const l = core.langOf(ed.document.uri.fsPath); if (l) lastLang.set(dir, l); }
    commands.executeCommand('setContext', 'dsa.inProblem', !!dir && !!core.langOf(ed.document.uri.fsPath));
    if (dir) bar.show(); else bar.hide();
  };
  track(window.activeTextEditor);
  context.subscriptions.push(output, bar, window.onDidChangeActiveTextEditor(track), problemsTree = window.createTreeView('dsa.problems', { treeDataProvider: problemsView }), reviewBar = window.createStatusBarItem(vscode.StatusBarAlignment.Left, 49), window.registerTreeDataProvider('dsa.notes', notesView),
    vscode.languages.registerCodeLensProvider([{ scheme: 'file', language: 'java' }, { scheme: 'file', language: 'cpp' }, { scheme: 'file', language: 'python' }], lens));
  reviewBar.command = 'dsa.review'; showDue();
  // Show the home screen when the DSA workspace opens with nothing else open.
  if (workspace.workspaceFile?.fsPath.endsWith('DSA.code-workspace') && !window.tabGroups.all.some((g) => g.tabs.length)) guard(showHome)();
  // Once, right after the first installation: the home screen says how to begin.
  if (context.globalState && !context.globalState.get('welcomed')) { context.globalState.update('welcomed', true); guard(showHome)(); }
  // Used by the automated test only.
  return { current, ask, prompts, core, notes, problemsView, lastRun, features, host, markSolved };
}
module.exports = { activate, deactivate() {} };
