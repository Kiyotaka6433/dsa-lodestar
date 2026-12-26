// Serves a practice page in an ordinary browser, wired to the real extension code through the stand-in.
// import { serve } from './preview.mjs';  const { url, ext, close } = await serve(ext);  open url('dsaReview')
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from './mock-vscode.mjs';

const STUB = `<script>(()=>{const id=location.pathname.split('/').pop();let n=0,st;window.acquireVsCodeApi=()=>({postMessage:m=>fetch('/send/'+id,{method:'POST',body:JSON.stringify(m)}),getState:()=>st,setState:s=>{st=s}});const poll=async()=>{try{const a=await(await fetch('/poll/'+id+'?n='+n)).json();for(const m of a){n++;window.postMessage(m,'*')}}catch{}setTimeout(poll,60)};poll()})()</script>`;
export async function serve(ext, port = 0) {
  const server = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'), [, kind, id] = u.pathname.split('/');
    if (kind === 'media') { r.setHeader('Content-Type', id.endsWith('.css') ? 'text/css' : id.endsWith('.js') ? 'text/javascript' : id.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream'); try { r.end(readFileSync(path.join(ROOT, 'media', path.basename(id)))); } catch { r.statusCode = 404; r.end(); } return; }
    const p = ext.panel(id);
    if (!p) { r.statusCode = 404; r.end('no such page'); return; }
    if (kind === 'poll') { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(p.posted.slice(+u.searchParams.get('n')))); return; }
    if (kind === 'send') { let b = ''; for await (const c of q) b += c; p.send(JSON.parse(b)); r.end('ok'); return; }
    r.setHeader('Content-Type', 'text/html; charset=utf-8');
    r.end(p.webview.html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, STUB).replace(/file:\/\/\/[^"]*\/media\//g, '/media/'));
  });
  await new Promise((ok) => server.listen(port, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { ext, url: (id) => `${base}/panel/${id}`, close: () => { server.closeAllConnections(); server.close(); } };
}
/** Picture of a page in headless Edge. Await it with the server running in this same process. */
export async function shot(url, out, { width = 1100, height = 900, wait = 4000 } = {}) {
  const { spawn } = await import('node:child_process'), dir = mkdtempSync(path.join(tmpdir(), 'dsa-shot-'));
  await new Promise((ok) => { const p = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless', '--no-first-run', '--disable-gpu', '--disable-background-networking', `--user-data-dir=${dir}`, `--window-size=${width},${height}`, `--timeout=${wait}`, `--screenshot=${path.resolve(out)}`, url], { windowsHide: true, stdio: 'ignore' }); const t = setTimeout(() => p.kill(), wait + 20000); p.on('exit', () => { clearTimeout(t); ok(); }); });
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* Edge may still hold it */ }
}
