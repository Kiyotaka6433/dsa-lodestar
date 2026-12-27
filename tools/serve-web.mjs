// node tools/serve-web.mjs [port]   Shows dist/web on this computer the way the host does. Only reachable from this computer.
import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../dist/web/', import.meta.url)), TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.xml': 'application/xml' };
const port = Number(process.argv[2]) || 4190;
http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)), code = 200;
  if (!f.startsWith(root)) f = root;
  if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!existsSync(f)) { f = path.join(root, '404.html'); code = 404; }
  r.writeHead(code, { 'Content-Type': TYPE[path.extname(f)] || 'application/octet-stream' });
  r.end(readFileSync(f));
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
