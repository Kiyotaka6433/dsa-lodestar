// Pictures of one lesson at chosen steps, in headless Edge or Chrome. Also prints page errors.
//   node test/tools/shot-lesson.mjs id 3,7,last out-folder [--width=1400] [--height=900] [--js=other-visualizer.js] [--key=value ...inputs] [--notes] [--at=element-id]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { browserSlot } from './browser-slot.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const plain = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const [id, list = '0', out = '.'] = plain, { width = 1400, height = 900, js, notes, at: spot, ...inputs } = opt;
const media = fileURLToPath(new URL('../../media/', import.meta.url));
const browser = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
const dir = mkdtempSync(path.join(tmpdir(), 'dsa-shot-'));
mkdirSync(out, { recursive: true });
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
  await send('Page.navigate', { url: pathToFileURL(path.join(dir, 'page.html')).href + '#algo=' + id });
  for (let i = 0; i < 200 && !(await run('!!(window.dsaPlayer&&dsaPlayer.total())').catch(() => 0)); i++) await pause(50);
  if (Object.keys(inputs).length) { await run(`for(const [k,v] of Object.entries(${JSON.stringify(inputs)}))document.getElementById('field-'+k).value=v;document.getElementById('algo-form').requestSubmit()`); await pause(100); }
  const total = await run('dsaPlayer.total()');
  for (const w of list.split(',')) {
    const at = w === 'last' ? total - 1 : +w;
    await run(`dsaPlayer.go(${Math.max(0, at - 1)});dsaPlayer.go(${at})`); await pause(700);
    if (notes) await run("document.getElementById('topic-notes').scrollIntoView()");
    if (spot) await run(`document.getElementById(${JSON.stringify(spot)}).scrollIntoView()`);
    if (+width < 1000 && !notes && !spot) await run("document.querySelector('.stage-frame').scrollIntoView()");
    const f = path.join(out, `${id}-${w}-${width}${notes ? '-notes' : ''}${spot ? '-' + spot : ''}.png`);
    writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    console.log(f, 'step', at, 'of', total - 1);
  }
  ws.close();
} finally { child.kill(); await new Promise((ok) => setTimeout(ok, 400)); try { rmSync(dir, { recursive: true, force: true }); } catch { /* the browser may still hold it */ } }
