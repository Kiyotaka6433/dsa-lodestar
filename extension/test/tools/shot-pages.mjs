// Pictures of the site's pages in headless Edge or Chrome, with every page error and every page that is too wide.
//   node test/tools/shot-pages.mjs out-folder "#home" "#patterns=array" ... [--width=1400] [--height=900] [--js="code to run first"] [--full]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { browserSlot } from './browser-slot.mjs';

const plain = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const [out, ...pages] = plain, { width = 1400, height = 900, js, full } = opt;
const page = opt.page ? pathToFileURL(path.resolve(opt.page)).href : new URL('../../media/visualizer.html', import.meta.url).href;
const browser = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
mkdirSync(out, { recursive: true });
await browserSlot();
const dir = mkdtempSync(path.join(tmpdir(), 'dsa-shot-'));
const child = spawn(browser, ['--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + dir, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
try {
  const url = await new Promise((ok, no) => { let t = ''; setTimeout(() => no(new Error('no browser')), 30000).unref(); child.stderr.on('data', (d) => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); });
  const ws = new WebSocket(url); await new Promise((ok) => { ws.onopen = ok; });
  let n = 1, sessionId; const wait = new Map();
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { wait.get(m.id)(m.result || m.error); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.log('PAGE ERROR', m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((ok) => { const k = n++; wait.set(k, ok); ws.send(JSON.stringify({ id: k, method, params, sessionId })); });
  const run = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) console.log('ERROR', r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  sessionId = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: 1, mobile: false });
  for (const [i, hash] of pages.entries()) {
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: page + hash });
    for (let k = 0; k < 200 && !(await run("document.readyState==='complete'&&!!window.dsaPages").catch(() => 0)); k++) await new Promise((ok) => setTimeout(ok, 50));
    if (js) { const v = await run(js.startsWith('@') ? readFileSync(js.slice(1), 'utf8') : js); if (v !== undefined) console.log('=>', JSON.stringify(v)); }
    await new Promise((ok) => setTimeout(ok, 500));
    const x = await run('({over:document.documentElement.scrollWidth-innerWidth,page:document.getElementById("shell").dataset.page||"lesson",title:document.title,tall:Math.max(document.documentElement.scrollHeight,document.getElementById("page").scrollHeight+70)})');
    if (full) await send('Emulation.setDeviceMetricsOverride', { width: +width, height: Math.min(+full > 1 ? +full : 4000, x.tall), deviceScaleFactor: 1, mobile: false });
    const f = path.join(out, `p${i}-${width}.png`);
    writeFileSync(f, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    if (full) await send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: 1, mobile: false });
    console.log(f, hash, JSON.stringify(x), x.over > 0 ? 'TOO WIDE' : '');
  }
  ws.close();
} finally { child.kill(); await new Promise((ok) => setTimeout(ok, 400)); try { rmSync(dir, { recursive: true, force: true }); } catch { /* the browser may still hold it */ } }
