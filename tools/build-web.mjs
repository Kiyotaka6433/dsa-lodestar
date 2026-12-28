// Builds the hosted website: node tools/build-web.mjs   docs/ -> dist/web/
// Every lesson and page gets its own address, title, description and link preview, and loads only its own notes.
// Needs nothing but Node. SITE_URL (or "url" in site.config.json) is the public address, used for previews and the sitemap.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url)), docs = path.join(root, 'docs'), out = path.join(root, 'dist', 'web');
const config = JSON.parse(readFileSync(path.join(root, 'site.config.json'), 'utf8'));
const site = (process.env.SITE_URL || config.url || '').replace(/\/+$/, '');
const read = (f) => readFileSync(path.join(docs, f), 'utf8');
const put = (f, text) => { const to = path.join(out, f); mkdirSync(path.dirname(to), { recursive: true }); writeFileSync(to, text); };
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const plain = (s) => String(s || '').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();
/** Whole sentences up to about 160 characters, which is what search results and link previews show. */
function short(text, most = 160) {
  let s = '';
  for (const part of plain(text).split(/(?<=[.?!])\s+/)) { if (s && (s + ' ' + part).length > most) break; s = s ? s + ' ' + part : part; }
  return s.length <= most ? s : s.slice(0, most - 1).replace(/\s+\S*$/, '') + '…';
}

const core = createRequire(import.meta.url)(path.join(docs, 'visualizer.js'));
globalThis.window = {};
await import(new URL('../docs/visualizer-notes-data.js', import.meta.url));
const NOTES = globalThis.window.DSA_NOTES, total = core.algorithms.length;

rmSync(out, { recursive: true, force: true });
const files = readdirSync(docs).filter((f) => /\.(js|css|svg)$/.test(f) && f !== 'visualizer-notes-data.js');
// The folder name changes with the content, so browsers may keep these files for good.
const hash = createHash('sha256');
for (const f of [...files, 'visualizer-notes-data.js']) hash.update(f).update(read(f));
const folder = '/a/' + hash.digest('hex').slice(0, 10) + '/';
for (const f of files) put(folder + f, read(f));
for (const [id, note] of Object.entries(NOTES)) put(folder + 'notes/' + id + '.js', `(window.DSA_NOTES ||= {})[${JSON.stringify(id)}] = ${JSON.stringify(note).replaceAll('<', '\\u003c').replaceAll('\u2028', ' ').replaceAll('\u2029', ' ')};\n`);
if (existsSync(path.join(root, 'previews'))) cpSync(path.join(root, 'previews'), path.join(out, 'previews'), { recursive: true });

const must = (s, from, to) => { if (!(from instanceof RegExp ? from.test(s) : s.includes(from))) throw new Error('docs/index.html has no ' + from); return s.replace(from, to); };
let base = must(read('index.html').replaceAll('\r\n', '\n'), '<html lang="en"', `<html lang="en" data-hosted="${folder}"`);
base = must(base, '<script src="visualizer-notes-data.js"></script>\n', '');
base = base.replace(/(href|src)="([\w-]+\.(?:css|js|svg))"/g, (_, a, f) => `${a}="${folder}${f}"`);
base = must(base, /<title>[\s\S]*?<meta property="og:type"[^>]*>\n/, '<!--HEAD-->\n');
base = base.replace(/href="#(\w+)" data-go/g, (_, p) => `href="${p === 'home' ? '/' : '/' + p + '/'}" data-go`);

// Visitor counts for the hosted site only (Cloudflare Web Analytics: totals, no cookies). Without a token nothing is added.
if (config.analytics) {
  if (!/^[0-9a-f]{32}$/.test(config.analytics)) throw new Error('"analytics" in site.config.json must be a Cloudflare Web Analytics token');
  base = must(base, "script-src 'self';", "script-src 'self' https://static.cloudflareinsights.com; connect-src https://cloudflareinsights.com;");
  base = must(base, '</body>', `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${config.analytics}"}'></script>\n</body>`);
}

function page(to, { title, about, picture = 'home', body = '', hide = false }) {
  const image = existsSync(path.join(out, 'previews', picture + '.jpg')) ? picture : 'home', has = site && existsSync(path.join(out, 'previews', image + '.jpg'));
  const head = [`<title>${esc(title)}</title>`, `<meta name="description" content="${esc(about)}">`, `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(about)}">`,
    '<meta property="og:type" content="website">', '<meta property="og:site_name" content="Lodestar">',
    hide && '<meta name="robots" content="noindex">',
    site && !hide && `<link rel="canonical" href="${site}${to}">`, site && !hide && `<meta property="og:url" content="${site}${to}">`,
    has && `<meta property="og:image" content="${site}/previews/${image}.jpg">`, has && '<meta property="og:image:width" content="1200">', has && '<meta property="og:image:height" content="630">', has && '<meta name="twitter:card" content="summary_large_image">',
  ].filter(Boolean).join('\n');
  put(hide ? to : to + 'index.html', base.replace('<!--HEAD-->', () => head).replace('</body>', () => (body ? '<noscript>\n' + body + '\n</noscript>\n' : '') + '</body>'));
  if (!hide) places.push(to);
}
const places = [], link = (a) => `<li><a href="/algorithms/${a.id}/">${esc(a.name)}</a></li>`;
const all = `<h2>All ${total} lessons</h2>\n<ul>\n${core.algorithms.map(link).join('\n')}\n</ul>`;

page('/', { title: 'Lodestar · See algorithms run, step by step', about: `${total} algorithms and data structures, drawn step by step beside their C++ code. Plain notes, your own input and free practice questions. No sign-up.`, body: all });
page('/roadmap/', { title: 'DSA roadmap · Lodestar', about: 'What to learn before and after every data structures and algorithms topic, in 14 stages.' });
page('/topics/', { title: `All ${total} algorithms · Lodestar`, about: `Every algorithm and data structure on Lodestar, each with an animation, C++ code and notes.`, body: all });
page('/patterns/', { title: 'Which algorithm fits my problem? · Lodestar', about: 'Answer one question at a time about your problem and arrive at the method that solves it.' });
page('/practice/', { title: 'Free LeetCode questions by topic · Lodestar', about: 'Free LeetCode questions sorted by the algorithm they need, easy to hard.' });
page('/guide/', { title: 'DSA guide: limits, costs and C++ · Lodestar', about: 'Which complexity fits the input limits, what C++ containers cost, and common traps.' });
core.algorithms.forEach((a, i) => {
  const n = NOTES[a.id] || {}, near = [core.algorithms[i - 1], core.algorithms[i + 1], ...(n.related || []).map((id) => core.byId.get(id))].filter(Boolean);
  page('/algorithms/' + a.id + '/', {
    title: `${a.name}, step by step · Lodestar`, picture: a.id,
    about: short(`${plain(a.about)} Watch it run, change the input and follow the C++ code.`),
    body: `<h1>${esc(a.name)}</h1>\n<p>${esc(plain(a.about))}</p>\n${n.start ? `<p>${esc(plain(n.start.ask))}</p>\n` : ''}<p>Time ${esc(a.time)}. Space ${esc(a.space)}.</p>\n<pre>${esc(a.code.lines.join('\n'))}</pre>\n<ul>\n${[...new Set(near)].map(link).join('\n')}\n</ul>`,
  });
});
page('/404.html', { title: 'Page not found · Lodestar', about: 'This page does not exist.', hide: true });

put('/_headers', `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n/a/*\n  Cache-Control: public, max-age=31556952, immutable\n/previews/*\n  Cache-Control: public, max-age=86400\n`);
if (site) put('/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${places.map((p) => `<url><loc>${site}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
put('/robots.txt', 'User-agent: *\nAllow: /\n' + (site ? `Sitemap: ${site}/sitemap.xml\n` : ''));
console.log(`${places.length} pages, ${total} lessons -> dist/web` + (site ? ' for ' + site : '\nNo public address yet: set "url" in site.config.json for link pictures and the sitemap.'));
