// Loads the real extension.js with a stand-in for VS Code. Used by tests and by tools/preview.mjs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** answers: replies for dialogs, e.g. { showInputBox: ['5'], showQuickPick: [fnOrValue], showInformationMessage: ['Yes'] } */
export function loadExtension({ problems, notes = '', config = {}, answers = {}, extensions = {} }) {
  const require = createRequire(path.join(ROOT, 'extension.js'));
  const handlers = new Map(), panels = [], messages = [], executed = [], opened = [], status = [];
  const noop = () => {}, disposable = { dispose: noop };
  const uri = (p) => ({ fsPath: p, path: p, scheme: 'file', toString: () => pathToFileURL(p).href });
  const reply = (kind) => async (...a) => { messages.push([kind, ...a]); const q = answers[kind]; const x = q?.length ? q.shift() : undefined; return typeof x === 'function' ? x(...a) : x; };
  const settings = { problemsFolder: problems, notesFolder: notes, language: 'cpp', timeLimitMs: 10000, ...config };
  class EventEmitter { fns = []; event = (f) => { this.fns.push(f); return disposable; }; fire(x) { this.fns.forEach((f) => f(x)); } }
  const vscode = {
    EventEmitter, TreeItem: class { constructor(label, state) { this.label = label; this.collapsibleState = state; } }, ThemeIcon: class { constructor(id, color) { this.id = id; this.color = color; } }, ThemeColor: class { constructor(id) { this.id = id; } },
    TreeItemCollapsibleState: { None: 0, Collapsed: 1, Expanded: 2 }, StatusBarAlignment: { Left: 1, Right: 2 }, ViewColumn: { Active: -1, Beside: -2, One: 1, Two: 2 }, ProgressLocation: { Window: 10, Notification: 15 }, ConfigurationTarget: { Global: 1 },
    Selection: class { constructor(...a) { this.a = a; } }, Position: class { constructor(l, c) { this.line = l; this.character = c; } }, Range: class { constructor(...a) { this.a = a; } }, CodeLens: class { constructor(range, command) { this.range = range; this.command = command; } }, TextEditorRevealType: {},
    Uri: { file: uri, joinPath: (u, ...p) => uri(path.join(u.fsPath, ...p)), parse: (s) => ({ toString: () => s }) },
    commands: { registerCommand(id, fn) { if (handlers.has(id)) throw new Error('Command registered twice: ' + id); handlers.set(id, fn); return disposable; }, async executeCommand(id, ...a) { executed.push([id, ...a]); return handlers.get(id)?.(...a); }, getCommands: async () => [...handlers.keys()] },
    workspace: { getConfiguration: () => ({ get: (k) => settings[k], update: async (k, v) => { settings[k] = v; } }), textDocuments: [], onDidSaveTextDocument: () => disposable },
    languages: { registerCodeLensProvider: () => disposable }, env: { clipboard: { writeText: async (t) => { messages.push(['clipboard', t]); } }, openExternal: async (u) => { opened.push(String(u)); } }, extensions: { getExtension: (id) => extensions[id] }, debug: { breakpoints: [] },
    window: {
      activeTextEditor: undefined, tabGroups: { all: [] },
      createOutputChannel: () => ({ appendLine: (t) => messages.push(['output', t]), clear: noop, show: noop, dispose: noop }),
      createStatusBarItem: () => { const b = { show() { b.shown = true; }, hide() { b.shown = false; }, dispose: noop }; status.push(b); return b; },
      onDidChangeActiveTextEditor: () => disposable, registerTreeDataProvider: () => disposable, createTreeView: (id, o) => ({ id, ...o, dispose: noop }), setStatusBarMessage: (t) => messages.push(['status', t]),
      showInformationMessage: reply('showInformationMessage'), showWarningMessage: reply('showWarningMessage'), showErrorMessage: reply('showErrorMessage'), showInputBox: reply('showInputBox'), showQuickPick: reply('showQuickPick'),
      withProgress: (o, fn) => fn({ report: noop }, { isCancellationRequested: false, onCancellationRequested: () => disposable }),
      showTextDocument: async (u) => { const f = u.fsPath || u; opened.push(f); vscode.window.activeTextEditor = { document: { uri: uri(f), getText: () => readFileSync(f, 'utf8') }, selection: { isEmpty: true }, revealRange: noop }; return vscode.window.activeTextEditor; },
      createWebviewPanel(id, title, column, options) {
        const p = { id, title, options, visible: true, posted: [], reveal() { p.revealed = (p.revealed || 0) + 1; }, onDidDispose(f) { p.onDispose = f; }, onDidChangeViewState: () => disposable, dispose() { p.disposed = true; p.onDispose?.(); },
          webview: { cspSource: 'file:', html: '', asWebviewUri: (u) => pathToFileURL(u.fsPath), postMessage(m) { p.posted.push(JSON.parse(JSON.stringify(m))); return Promise.resolve(true); }, onDidReceiveMessage(f) { p.send = f; } } };
        panels.push(p); return p;
      }
    }
  };
  const mod = {};
  vm.compileFunction(readFileSync(path.join(ROOT, 'extension.js'), 'utf8'), ['require', 'module', '__dirname'])((id) => (id === 'vscode' ? vscode : require(id)), mod, ROOT);
  const api = mod.exports.activate({ extensionPath: ROOT, extensionUri: uri(ROOT), subscriptions: [] });
  return { api, vscode, handlers, panels, messages, executed, opened, status, settings, run: (id, ...a) => handlers.get(id)(...a), panel: (id) => panels.findLast((p) => p.id === id && !p.disposed) };
}
/** A problem folder like the ones scaffold() makes, without the network. */
export function makeProblem(core, root, { id = '1', slug = 'two-sum', title = 'Two Sum', difficulty = 'Easy', name = 'twoSum', params = [{ name: 'nums', type: 'integer[]' }, { name: 'target', type: 'integer' }], ret = 'integer[]', cpp = 'class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        for (int i = 0; i < (int)nums.size(); ++i) for (int j = i + 1; j < (int)nums.size(); ++j) if (nums[i] + nums[j] == target) return {i, j};\n        return {};\n    }\n};', java = 'class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        return new int[0];\n    }\n}', python = 'class Solution:\n    def twoSum(self, nums, target):\n        return []', tests = ['[2,7,11,15]\n9'], content = '<p>Return the indices.</p><p>Output: [0,1]</p><ul><li><code>2 &lt;= nums.length &lt;= 10<sup>4</sup></code></li><li><code>-10<sup>9</sup> &lt;= nums[i] &lt;= 10<sup>9</sup></code></li></ul>', lang = 'cpp', meta } = {}) {
  return core.scaffold(root, { id, slug, title, difficulty, content, hints: [], topicTags: [{ name: 'Array', slug: 'array' }, { name: 'Hash Table', slug: 'hash-table' }], exampleTestcaseList: tests, metaData: JSON.stringify(meta || { name, params, return: { type: ret } }), codeSnippets: [{ langSlug: 'cpp', code: cpp }, { langSlug: 'java', code: java }, { langSlug: 'python3', code: python }] }, lang);
}
