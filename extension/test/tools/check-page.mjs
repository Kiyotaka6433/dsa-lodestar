// Opens every lesson in headless Edge or Chrome and uses the page like a reader would.
//   node test/tools/check-page.mjs [--only=id,id] [--width=1400] [--height=900] [--shots=folder]
// Prints the count and every problem. Exits with 1 when there is a problem. BROWSER sets another browser.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { browserSlot } from './browser-slot.mjs';

const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const page = opt.page ? pathToFileURL(path.resolve(opt.page)).href : new URL('../../media/visualizer.html', import.meta.url).href;
const browser = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!browser) { console.error('No browser found. Set BROWSER to its path.'); process.exit(2); }

await browserSlot();
const profile = mkdtempSync(path.join(tmpdir(), 'dsa-page-'));
const child = spawn(browser, ['--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const problems = [];
let count = 0;
try {
  const endpoint = await new Promise((done, fail) => {
    let text = '';
    const timer = setTimeout(() => fail(new Error('The browser did not start.')), 30000);
    child.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) { clearTimeout(timer); done(m[0]); } });
    child.on('error', fail);
  });
  const ws = new WebSocket(endpoint);
  await new Promise((done, fail) => { ws.onopen = done; ws.onerror = () => fail(new Error('No connection to the browser.')); });
  let next = 1;
  let where = 'start';
  const waiting = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w.fail(new Error(m.error.message)); else w.done(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') { const x = m.params.exceptionDetails; problems.push(where + ': page error: ' + (x.exception?.description || x.text).slice(0, 300)); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(where + ': console error: ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  };
  let sessionId;
  const send = (method, params = {}) => new Promise((done, fail) => { const id = next++; waiting.set(id, { done, fail }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 400));
    return r.result.value;
  };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  sessionId = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const load = async (hash) => {
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: page + hash });
    for (let i = 0; i < 400; i++) {
      if (await run("document.readyState === 'complete' && location.protocol !== 'about:' && Boolean(window.dsaPlayer && window.dsaPlayer.total())").catch(() => false)) return;
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error('The page did not start.');
  };
  const W = Number(opt.width || 1400), H = Number(opt.height || 900);
  await size(W, H);
  await load('');

  const all = await run(`[...document.querySelectorAll('#picker option')].map((o) => o.value).filter((v) => v !== 'case')`);
  const ids = opt.only ? opt.only.split(',') : all;
  // Runs inside the page. Returns a list of problems for one lesson.
  const visit = async (id) => {
    const $ = (x) => document.getElementById(x), bad = [];
    const wide = (at) => { const over = document.documentElement.scrollWidth - document.documentElement.clientWidth; if (over > 0) bad.push(at + ': the page is ' + over + 'px too wide'); };
    const at = () => $('counter').textContent;
    const look = (name, want) => {
      if (want !== undefined && at() !== want) bad.push(name + ': counter is "' + at() + '", expected "' + want + '"');
      if (!$('stage').children.length || $('stage').querySelector('.stage-error')) bad.push(name + ': nothing is drawn');
      if (!$('note').textContent.trim()) bad.push(name + ': no note');
      const on = document.querySelectorAll('#code .on');
      if (on.length !== 1) bad.push(name + ': ' + on.length + ' active code lines');
      else { const a = on[0].getBoundingClientRect(), b = $('code').getBoundingClientRect(); if (a.top < b.top - 1 || a.bottom > b.bottom + 1) bad.push(name + ': active code line is out of view'); }
      wide(name);
    };
    location.hash = '#algo=' + id;
    for (let i = 0; i < 100 && $('picker').value !== id; i++) await new Promise((r) => setTimeout(r, 5));
    if ($('picker').value !== id) return ['the lesson did not open'];
    const total = Number($('scrub').max) + 1, of = (n) => n + ' / ' + total;
    if (total < 2) bad.push('fewer than two steps');
    await new Promise((r) => setTimeout(r, 60)); // let the layout settle
    look('open', of(1));
    $('btn-next').click(); look('next', of(Math.min(2, total)));
    $('scrub').value = String(Math.floor(total / 2)); $('scrub').dispatchEvent(new Event('input')); look('middle', of(Math.floor(total / 2) + 1));
    $('btn-last').click(); look('last', of(total));
    $('btn-first').click(); look('first', of(1));
    if (!$('btn-random').hidden) {
      $('btn-random').click();
      if ($('algo-error').textContent) bad.push('random: ' + $('algo-error').textContent);
      else look('random');
    }
    for (const b of $('examples').children) { b.click(); look('example ' + b.textContent); }
    $('btn-reset').click(); look('reset', of(1));
    return bad;
  };
  for (const id of ids) {
    where = id;
    try { problems.push(...(await run('(' + visit + ')(' + JSON.stringify(id) + ')')).map((x) => id + ': ' + x)); } catch (e) { problems.push(id + ': ' + e.message); }
    count++;
  }

  // Narrow, 200% zoom and short windows: no sideways page scroll on any lesson.
  for (const [w, h] of [[420, 800], [700, 450], [1100, 480]]) {
    where = w + 'x' + h;
    await size(w, h);
    const wide = await run(`(async () => { const out = []; for (const id of ${JSON.stringify(ids)}) {
      const p = document.getElementById('picker'); p.value = id; p.dispatchEvent(new Event('change'));
      for (const b of ['btn-first', 'btn-last']) { document.getElementById(b).click(); const o = document.documentElement.scrollWidth - document.documentElement.clientWidth; if (o > 0) { out.push(id + ' is ' + o + 'px too wide'); break; } }
    } return out; })()`);
    problems.push(...wide.map((x) => where + ': ' + x));
  }

  // The parts of the page that do not depend on the lesson.
  await size(W, H);
  await load('#algo=bubble');
  where = 'page tools';
  problems.push(...(await run('(' + (async () => {
    const $ = (x) => document.getElementById(x), bad = [], ok = (v, text) => { if (!v) bad.push('page tools: ' + text); };
    const key = (el, k) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    const type = (v) => { $('filter').focus(); $('filter').value = v; $('filter').dispatchEvent(new Event('input')); };
    type('dijkstra');
    ok($('results').firstChild?.dataset.id === 'dijkstra', 'search does not rank the exact id first');
    key($('filter'), 'ArrowDown'); const second = $('results').querySelector('.on')?.dataset.id;
    key($('filter'), 'Enter'); ok(second && $('picker').value === second, 'arrow and Enter do not open the chosen result');
    type('zzqqxx'); ok(!$('results').querySelector('.result') && !$('results').hidden, 'no empty state in search');
    key($('filter'), 'Escape'); ok($('results').hidden && !$('filter').value, 'Escape does not clear the search');
    const here = $('picker').value; $('btn-next-lesson').click(); ok($('picker').value !== here, 'next lesson'); key(document.body, '['); ok($('picker').value === here, 'the [ key');
    $('btn-save').click(); ok($('btn-save').getAttribute('aria-pressed') === 'true' && document.querySelector('#saved-group button[data-id="' + here + '"]'), 'save'); $('btn-save').click();
    const head = document.querySelector('.group:not(#saved-group) .group-head'), was = head.getAttribute('aria-expanded'); head.click(); ok(head.getAttribute('aria-expanded') !== was, 'group toggle');
    const rows = [...$('code').children], row = rows.find((r) => r.classList.contains('hit') && !r.classList.contains('on')); row.click(); ok(row.classList.contains('on'), 'click on a code line');
    $('btn-first').click(); key(document.body, 'ArrowRight'); ok(/^2 /.test($('counter').textContent), 'right arrow'); key(document.body, 'End'); key(document.body, 'Home'); ok(/^1 /.test($('counter').textContent), 'Home');
    $('btn-play').click(); ok($('btn-play').textContent === 'Pause', 'play'); $('btn-play').click(); ok($('btn-play').textContent === 'Play', 'pause');
    const input = document.querySelector('#fields input'); if (input) { input.value = '[1,,'; $('algo-form').requestSubmit(); ok(input.getAttribute('aria-invalid') === 'true' && input.parentElement.querySelector('.field-error').textContent, 'error next to the field'); $('btn-reset').click(); ok(!input.isConnected || !input.hasAttribute('aria-invalid'), 'error clears'); }
    return bad;
  }) + ')()')));

  if (opt.shots) {
    mkdirSync(opt.shots, { recursive: true });
    for (const id of ids) for (const [w, h] of [[1400, 900], [900, 900], [420, 900]]) {
      await size(w, h); await load('#algo=' + id + '&step=6');
      await new Promise((r) => setTimeout(r, 350));
      writeFileSync(path.join(opt.shots, id + '-' + w + '.png'), Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
    }
  }
  sessionId = undefined;
  await send('Browser.close').catch(() => {});
  ws.close();
} catch (e) {
  problems.push('check: ' + e.message);
} finally {
  if (child.exitCode === null) await new Promise((done) => { child.once('exit', done); setTimeout(() => { child.kill(); done(); }, 4000); });
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser may still hold a file */ }
}
console.log(count + ' lessons checked, ' + problems.length + ' problems');
for (const p of problems) console.log('  ' + p);
process.exit(problems.length || !count ? 1 : 0);
