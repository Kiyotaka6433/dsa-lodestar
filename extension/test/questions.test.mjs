// The question lists: free LeetCode problems only, the right number and title, a reason for every link.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './tools/mock-vscode.mjs';
const req = createRequire(import.meta.url), media = (f) => req(path.join(ROOT, 'media', f));
const data = media('visualizer-problems.js'), core = media('visualizer.js'), links = media('visualizer-links.js'), page = media('visualizer-practice.js');
const live = JSON.parse(readFileSync(path.join(ROOT, 'test', 'leetcode-problems.json'), 'utf8'));

test('every lesson has its list or says why it has none', () => {
  assert.deepEqual(Object.keys(data.lessons).sort(), core.algorithms.map((a) => a.id).sort());
  for (const [id, x] of Object.entries(data.lessons)) assert.ok(x.q.length || x.none.length > 15, id);
});
test('no paid problem, and number, title and difficulty are the ones LeetCode has', () => {
  const paid = new Set(live.paid); assert.ok(paid.size > 700);
  for (const [slug, row] of Object.entries(data.problems)) { assert.ok(!paid.has(slug), slug + ' is paid'); assert.deepEqual(row, live.free[slug], slug); }
});
test('every link has a reason, stands once, and every problem is used', () => {
  const used = new Set();
  for (const [id, x] of Object.entries(data.lessons)) { const own = x.q.map((q) => q[0]); assert.equal(new Set(own).size, own.length, id); for (const [slug, fit, how] of x.q) { assert.ok(data.problems[slug] && [0, 1].includes(fit) && how.length > 24, id + ' ' + slug); used.add(slug); } }
  assert.deepEqual(Object.keys(data.problems).filter((s) => !used.has(s)), []);
});
test('lists put the main idea and easy questions first, and link back', () => {
  for (const id of Object.keys(data.lessons)) { const { list } = page.questionsOf(data, id); list.forEach((q, i) => { const p = list[i - 1]; if (p) assert.ok(p.core > q.core || (p.core === q.core && p.rank <= q.rank), id); }); }
  assert.deepEqual(page.questionsOf(data, 'constructor'), { list: [], none: '' });
  assert.ok(links.forProblem('longest-happy-prefix', data).some((x) => x.id === 'z-function')); assert.deepEqual(links.forProblem('constructor', data), []); assert.deepEqual(links.forProblem('x'), []);
});
test('no markup from text and no network on the page', () => assert.doesNotMatch(readFileSync(path.join(ROOT, 'media', 'visualizer-practice.js'), 'utf8'), /innerHTML|outerHTML|insertAdjacentHTML|\.style\b|fetch\(/));
