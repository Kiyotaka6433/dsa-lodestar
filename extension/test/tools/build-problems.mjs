// node test/tools/build-problems.mjs [--write] [--live]   Checks ../content/questions.json and builds media/visualizer-problems.js from it.
// --live asks LeetCode again: every question must exist, be free and have the same title. It also renews test/leetcode-paid.json.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './mock-vscode.mjs';
const SITE = [path.join(ROOT, '..', 'docs'), path.join(ROOT, '..', '..', 'dsa-visualizer', 'docs')].filter((d) => existsSync(path.join(d, 'index.html'))).slice(0, 1); // the website, the source of these pages
const core = createRequire(import.meta.url)(path.join(ROOT, 'media', 'visualizer.js')), source = path.join(ROOT, '..', 'content', 'questions.json'), snapshot = path.join(ROOT, 'test', 'leetcode-problems.json');
const { lessons } = JSON.parse(readFileSync(source, 'utf8')), bad = [];
if (process.argv.includes('--live')) {
  const ask = async (skip) => { for (let t = 0; ; t++) try { const r = await fetch('https://leetcode.com/graphql', { method: 'POST', headers: { 'content-type': 'application/json', referer: 'https://leetcode.com/problemset/' }, body: JSON.stringify({ query: 'query q($c:String,$l:Int,$s:Int,$f:QuestionListFilterInput){list:questionList(categorySlug:$c,limit:$l,skip:$s,filters:$f){total:totalNum q:data{questionFrontendId title titleSlug difficulty isPaidOnly}}}', variables: { c: '', l: 100, s: skip, f: {} } }) }); if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.json()).data.list; } catch (e) { if (t > 3) throw e; await new Promise((r) => setTimeout(r, 1500 * (t + 1))); } };
  const first = await ask(0), all = [...first.q], skips = []; for (let s = 100; s < first.total; s += 100) skips.push(s);
  for (let i = 0; i < skips.length; i += 3) for (const p of await Promise.all(skips.slice(i, i + 3).map(ask))) all.push(...p.q);
  if (new Set(all.map((q) => q.titleSlug)).size < first.total) throw new Error('LeetCode sent an incomplete list.');
  const free = Object.fromEntries(all.filter((q) => !q.isPaidOnly).map((q) => [q.titleSlug, [q.questionFrontendId, q.title, ['Easy', 'Medium', 'Hard'].indexOf(q.difficulty)]]));
  writeFileSync(snapshot, `{"checked":${JSON.stringify(new Date().toISOString().slice(0, 10))},"free":{\n${Object.entries(free).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n')}\n},"paid":${JSON.stringify(all.filter((q) => q.isPaidOnly).map((q) => q.titleSlug))}}\n`);
  console.log('live:', Object.keys(free).length, 'free,', all.length - Object.keys(free).length, 'paid');
}
const { checked, free, paid } = JSON.parse(readFileSync(snapshot, 'utf8')), locked = new Set(paid), used = {}, out = {};
for (const a of core.algorithms) {
  const own = lessons[a.id], seen = new Set(), fail = (m) => bad.push(a.id + ': ' + m); if (!own) { fail('not in questions.json'); continue; }
  for (const x of own.q) {
    if (locked.has(x.slug)) fail(x.slug + ' is a paid problem'); else if (!free[x.slug]) fail(x.slug + ' is not on LeetCode'); else used[x.slug] = free[x.slug];
    if (seen.has(x.slug)) fail(x.slug + ' twice'); seen.add(x.slug);
    if (!['core', 'part'].includes(x.fit)) fail(x.slug + ' fit'); if (typeof x.how !== 'string' || x.how.length < 25 || x.how.length > 320 || /—|<[a-z]/i.test(x.how)) fail(x.slug + ' how');
  }
  if (!own.q.length && !(own.none && own.none.length > 15)) fail('empty without a reason');
  out[a.id] = { q: own.q.map((x) => [x.slug, x.fit === 'core' ? 1 : 0, x.how]), ...(own.q.length ? {} : { none: own.none }) };
}
for (const id of Object.keys(lessons)) if (!core.byId.has(id)) bad.push(id + ': no such lesson');
console.log(bad.slice(0, 40).join('\n') || 'no problems'); const links = Object.values(out).reduce((n, x) => n + x.q.length, 0);
console.log(`${Object.keys(used).length} problems, ${links} links, ${Object.values(out).filter((x) => x.q.length).length} of ${core.algorithms.length} lessons have questions`);
if (bad.length) process.exit(1);
if (process.argv.includes('--write')) {
  const rows = (o) => Object.entries(o).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v).replace(/</g, '\\u003c')).join(',\n');
  for (const to of [path.join(ROOT, 'media'), ...SITE]) writeFileSync(path.join(to, 'visualizer-problems.js'), `/* Free LeetCode problems per topic. Made by test/tools/build-problems.mjs from content/questions.json */\n(function (root) {\nconst data = { checked: ${JSON.stringify(checked)},\n// slug: [number, title, 0 easy 1 medium 2 hard]\nproblems: {\n${rows(used)}\n},\n// lesson: questions as [slug, 1 when the topic is the main idea, how it is used]\nlessons: {\n${rows(out)}\n} };\nif (typeof module === 'object' && module.exports) module.exports = data; else root.DSA_PROBLEMS = data;\n})(typeof globalThis === 'object' ? globalThis : this);\n`); console.log('written');
}
