import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

// Load the real activation and command handler without installing the extension.
test('dsa.visualize serves the bundled C++ page, reuses its panel and reopens after disposal', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const require = createRequire(new URL('../extension.js', import.meta.url));
  assert.ok(require('./package.json').contributes.commands.some(c => c.command === 'dsa.visualize'));
  const handlers = new Map(), panels = [];
  let reveals = 0;
  const noop = () => {};
  const vscode = {
    commands: { registerCommand(id, fn) { handlers.set(id, fn); }, executeCommand: noop },
    workspace: { getConfiguration: () => ({ get: noop }) }, EventEmitter: class {}, TreeItemCollapsibleState: {},
    StatusBarAlignment: {}, ViewColumn: { Two: 2 }, Uri: { joinPath: path.join },
    languages: { registerCodeLensProvider: noop },
    window: {
      createOutputChannel: () => ({ appendLine: assert.fail }),
      createStatusBarItem: () => ({ hide: noop, show: noop }),
      onDidChangeActiveTextEditor: noop, registerTreeDataProvider: noop, createTreeView: () => ({}),
      createWebviewPanel(id, title, column, options) {
        assert.equal(id, 'dsaVisualizer');
        assert.equal(options.enableScripts, true);
        assert.deepEqual(options.localResourceRoots, [path.join(root, 'media')]);
        const panel = {
          webview: { cspSource: 'vscode-resource:', asWebviewUri: pathToFileURL, onDidReceiveMessage: noop, postMessage: noop },
          onDidDispose(fn) { this.dispose = fn; }, reveal() { reveals++; },
        };
        panels.push(panel);
        return panel;
      },
    },
  };
  const mod = {};
  vm.compileFunction(readFileSync(path.join(root, 'extension.js'), 'utf8'), ['require','module'])(
    id => id === 'vscode' ? vscode : require(id), mod);
  mod.exports.activate({ extensionPath: root, extensionUri: root, subscriptions: [] });
  const open = handlers.get('dsa.visualize');
  await open();
  const html = panels[0].webview.html;
  assert.match(html, /<h3>C\+\+<\/h3>/);
  assert.doesNotMatch(html, /Java|<!--CSP-->/);
  const [, nonce, url] = html.match(/<script nonce="([^"]+)" src="([^"]+)"/);
  assert.ok(html.includes("script-src 'nonce-" + nonce + "'"));
  assert.equal(fileURLToPath(url), path.join(root, 'media', 'route.js'));
  for (const file of ['palette.css', 'visualizer.css'])
    assert.ok(html.includes(pathToFileURL(path.join(root, 'media', file)).href));
  const core = require(path.join(root, 'media', 'visualizer.js'));
  assert.equal(core.runAlgorithm('fenwick').result, 16);
  await open();
  assert.equal(reveals, 1);
  panels[0].dispose();
  await open();
  assert.equal(panels.length, 2);
  assert.ok(!panels[1].webview.html.includes(nonce));
});
