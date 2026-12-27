// Builds the public website in docs/: only the files of the visualizer, ready for GitHub Pages. Publishes nothing.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const media = new URL('./media/', import.meta.url), out = new URL('../docs/', import.meta.url), require = createRequire(import.meta.url);
const core = require('./media/visualizer.js'), data = require('./media/visualizer-problems.js');
const lessons = core.algorithms.length, questions = Object.keys(data.problems).length;
const about = lessons + ' algorithms and data structures, each drawn step by step beside its C++ code, with plain notes and free LeetCode questions.';

// .git and files the owner added (CNAME, LICENSE) stay; only earlier builds of our own files are replaced.
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (/^(visualizer.*|palette)\.(js|css)$/.test(f)) rmSync(new URL(f, out));

let html = readFileSync(new URL('visualizer.html', media), 'utf8');
const files = [...html.matchAll(/(?:href|src)="([\w-]+\.(?:css|js))"/g)].map((m) => m[1]);
for (const f of files) copyFileSync(new URL(f, media), new URL(f, out));
html = html.replace('<!--CSP-->', '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'self\'; img-src \'self\' data:; base-uri \'none\'; form-action \'none\'">')
  .replace('</title>', '</title>\n<meta name="description" content="' + about + '">\n<meta property="og:title" content="DSA visualizer">\n<meta property="og:description" content="' + about + '">\n<meta property="og:type" content="website">\n<meta name="color-scheme" content="light dark">\n<link rel="icon" href="icon.svg" type="image/svg+xml">');
writeFileSync(new URL('index.html', out), html);
const mark = html.match(/<svg class="mark"[^>]*>([\s\S]*?)<\/svg>/)[1].replace(/class="m\d"/g, 'fill="none" stroke="#d8453c" stroke-width="3"');
writeFileSync(new URL('icon.svg', out), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -2 48 48">' + mark + '</svg>\n');
writeFileSync(new URL('.nojekyll', out), '');
console.log(files.length + 3 + ' files, ' + lessons + ' lessons, ' + questions + ' questions: docs/index.html');
