// node tools/set-url.mjs https://dsa-lodestar.example.workers.dev   Puts the website's public address everywhere it is needed.
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), url = (process.argv[2] || '').replace(/\/+$/, '');
if (!/^https:\/\/[\w.-]+$/.test(url)) { console.error('Give the full address, for example https://dsa-lodestar.yourname.workers.dev'); process.exit(1); }
const read = (f) => readFileSync(new URL(f, root), 'utf8'), write = (f, s) => { writeFileSync(new URL(f, root), s); console.log('updated', f); };
const config = JSON.parse(read('site.config.json')); config.url = url; write('site.config.json', JSON.stringify(config, null, 2) + '\n');
const between = (s, name, text) => { const re = new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`); if (!re.test(s)) throw new Error('marker not found: ' + name); return s.replace(re, (_, a, b) => `${a}\n${text}\n${b}`); };
write('README.md', between(read('README.md'), 'live', `### **[▶ Try it live](${url})**\n**[Get the VS Code extension](#vs-code-extension)** · **[What it can do](#what-you-can-do)** · **[Run it yourself](#run-it-yourself)**`));
write('extension/README.md', between(read('extension/README.md'), 'live', `Curious first? **[Try the lessons in your browser](${url})**.`));
