// Copies the website (docs/) into the extension, so VS Code shows the same pages. Run it after changing docs/, then build the VSIX.
//   node sync-site.mjs          writes media/
//   node sync-site.mjs --check  only reports files that differ
// docs/ is the source. This never writes to it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const media = new URL('./media/', import.meta.url);
const docs = ['../docs/', '../../dsa-visualizer/docs/'].map((p) => new URL(p, import.meta.url)).find((p) => existsSync(new URL('index.html', p)));
if (!docs) throw new Error('The website folder docs/ was not found.');
// The extension's own home screen already has a home.css.
const RENAME = { 'home.css': 'visualizer-home.css' }, own = (f) => RENAME[f] || f;
const read = (f) => readFileSync(new URL(f, docs), 'utf8').replaceAll('\r\n', '\n');

const page = read('index.html');
const html = page.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '<!--CSP-->')
  .replace(/<meta (?:name="description"|property="og:[a-z]+")[^>]*>\n/g, '').replace(/<link rel="icon"[^>]*>\n/, '')
  .replace(/(<link rel="stylesheet" href=")([\w-]+\.css)"/g, (_, a, f) => a + own(f) + '"');
if (!html.includes('<!--CSP-->')) throw new Error('docs/index.html has no security policy to replace.');

const names = [...page.matchAll(/<(?:link rel="stylesheet" href|script src)="([\w-]+\.(?:css|js))"/g)].map((m) => m[1]);
const pictures = new Set(names.filter((f) => f.endsWith('.css')).flatMap((f) => [...read(f).matchAll(/url\(["']?([\w-]+\.\w+)["']?\)/g)].map((m) => m[1])));
const files = [['visualizer.html', html], ...[...names, ...pictures].map((f) => [own(f), read(f)])];

const check = process.argv.includes('--check'), old = files.filter(([f, text]) => {
  const to = new URL(f, media);
  return !existsSync(to) || readFileSync(to, 'utf8').replaceAll('\r\n', '\n') !== text;
});
if (!check) for (const [f, text] of old) writeFileSync(new URL(f, media), text);
console.log(files.length + ' files, ' + old.length + (check ? ' differ' : ' updated') + (old.length ? ': ' + old.map(([f]) => f).join(', ') : ''));
if (check && old.length) process.exitCode = 1;
