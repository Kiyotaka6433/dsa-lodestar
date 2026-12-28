// Opens every lesson in a real browser and reports drawings that are cut off or too small, and page errors.
//   node test/tools/check-layout.mjs [--width=1400] [--height=900] [--js=other-visualizer.js] [--only=id,id] [--verbose]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { browserSlot } from './browser-slot.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';


const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const { width = 1400, height = 900, js, only, verbose } = opt;
const media = fileURLToPath(new URL('../../media/', import.meta.url));
const browser = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
const dir = mkdtempSync(path.join(tmpdir(), 'dsa-shot-'));

let html = readFileSync(media + 'visualizer.html', 'utf8').replace('<head>', `<head><base href="${pathToFileURL(media).href}">`);
if (js) html = html.replace('src="visualizer.js"', `src="${pathToFileURL(path.resolve(js)).href}"`);
writeFileSync(path.join(dir, 'page.html'), html);
const freeSlot = await browserSlot();
const child = spawn(browser, ['--headless', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files', '--remote-debugging-port=0', '--user-data-dir=' + path.join(dir, 'p'), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
try {
  const url = await new Promise((ok, no) => { let t = ''; setTimeout(() => no(new Error('no browser')), 30000).unref(); child.stderr.on('data', (d) => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); });
  const ws = new WebSocket(url); await new Promise((ok) => { ws.onopen = ok; });
  let n = 1, sessionId; const wait = new Map();
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { wait.get(m.id)(m.result || m.error); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.log('PAGE ERROR', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((ok) => { const k = n++; wait.set(k, ok); ws.send(JSON.stringify({ id: k, method, params, sessionId })); });
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  sessionId = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(path.join(dir, 'page.html')).href + '#algo=z-function' });
  for (let i = 0; i < 200 && !(await run('!!(window.dsaPlayer&&dsaPlayer.total())').catch(() => 0)); i++) await pause(50);
  const rows = await run(`(async () => {
    const out = [], stage = document.getElementById('stage'), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const only = ${JSON.stringify(only ? only.split(',') : null)};
    for (const a of Array.from(document.querySelectorAll('#rail button[data-id]'), (b) => b.dataset.id).filter((x) => x !== 'case')) {
      if (only && !only.includes(a)) continue;
      location.hash = 'algo=' + a; await wait(15);
      for (let i = 0; i < 40 && dsaPlayer.algorithm()?.id !== a; i++) await wait(10);
      await wait(30);
      const n = dsaPlayer.total(), css = getComputedStyle(stage), worst = { id: a, steps: n, split: stage.classList.contains('split'), fit: stage.classList.contains('fit'), z: css.getPropertyValue('--z'), over: 0, side: 0, hid: 0, small: 9, at: -1, debug: ${!!verbose} && document.title[0] === '{' ? document.title : '' };
      const list = [...new Set(Array.from({ length: 9 }, (_, i) => Math.round((i * (n - 1)) / 8)))];
      for (const i of list) {
        dsaPlayer.go(i);
        const over = stage.scrollHeight - stage.clientHeight, side = stage.scrollWidth - stage.clientWidth;
        if (over > worst.over) { worst.over = over; worst.at = i; }
        if (side > worst.side) worst.side = side;
        // The player stays at the bottom of the window: it must not lie on the drawing.
        const hid = Math.round(document.querySelector('.stage-frame').getBoundingClientRect().bottom - document.querySelector('.control').getBoundingClientRect().top);
        if (hid > worst.hid) { worst.hid = hid; worst.hidAt = i; }
        for (const svg of stage.querySelectorAll('svg.p-net')) { const r = svg.getBoundingClientRect(), v = svg.viewBox.baseVal; worst.small = Math.min(worst.small, r.width / v.width, r.height / v.height); }
      }
      out.push(worst);
    }
    return out;
  })()`);
  const bad = rows.filter((r) => r.over > 3 || r.hid > 3 || r.side > 3 || r.small < 0.6);
  for (const r of verbose ? rows : bad) console.log(`${r.id}: ${r.fit ? (r.split ? 'side by side' : 'stacked') + ' z' + r.z : 'no fit'}${r.hid > 3 ? ', ' + r.hid + ' px under the player at step ' + r.hidAt : ''}${r.over > 3 ? ', ' + r.over + ' px below the edge at step ' + r.at : ''}${r.side > 3 ? ', ' + r.side + ' px too wide' : ''}${r.small < 9 ? ', picture ' + r.small.toFixed(2) : ''}${r.debug || ''}`);
  console.log(`${rows.length} lessons at ${width} x ${height}: ${rows.filter((r) => r.fit).length} fitted, ${rows.filter((r) => r.split).length} side by side, ${bad.length} to look at`);
  ws.close();
} finally { child.kill(); await new Promise((ok) => setTimeout(ok, 400)); try { rmSync(dir, { recursive: true, force: true }); } catch { /* the browser may still hold it */ } }
