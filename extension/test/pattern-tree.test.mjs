import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { FINDER, CLASSIC } = require('../media/visualizer-guide.js'), tree = require('../media/visualizer-tree.js'), data = require('../media/visualizer-problems.js'), { names } = require('../media/visualizer-links.js');
const titleOf = (slug) => data.problems[slug][1];
const table = tree.index(FINDER, CLASSIC, (id) => names[id], titleOf);
const hits = (text) => tree.search(table, text).hits.map((x) => x.key);

test('every way through the tree has its own address, and the address leads back to it', () => {
  assert.equal(new Set(table.list.map((x) => x.key)).size, table.list.length);
  for (const x of table.list) assert.deepEqual(tree.follow(FINDER, x.key), x.path);
  assert.deepEqual(tree.follow(FINDER, 'array.window'), ['array'], 'stops where the way is wrong');
  for (const text of ['', undefined, 'constructor', 'nonsense.sub']) assert.deepEqual(tree.follow(FINDER, text), []);
  assert.equal(table.list.filter((x) => x.id === 'window').length, 2, 'sliding window is reached from arrays and from strings');
});

test('the typical question of an answer is free and tagged with one of its topics', () => {
  const answers = Object.keys(FINDER).filter((id) => FINDER[id].lessons);
  assert.deepEqual(Object.keys(CLASSIC).sort(), answers.sort());
  for (const id of answers) {
    const [slug, words] = CLASSIC[id];
    assert.ok(words.length > 5, id);
    if (!slug) continue;
    assert.ok(data.problems[slug], id + ': ' + slug + ' is not in the question lists');
    assert.ok(FINDER[id].lessons.some(([lesson]) => data.lessons[lesson].q.some((q) => q[0] === slug)), id + ': ' + slug + ' is not tagged with a topic of this answer');
  }
});

test('the tree leads to a topic for nearly every question whose main idea we teach', () => {
  const reached = new Set(table.list.flatMap((x) => x.node.lessons.map((l) => l[0]))), core = new Map();
  for (const [id, x] of Object.entries(data.lessons)) for (const [slug, fit] of x.q) if (fit) core.set(slug, core.get(slug) || reached.has(id));
  const share = [...core.values()].filter(Boolean).length / core.size;
  assert.ok(share > 0.98, 'only ' + (share * 100).toFixed(1) + '%');
});

test('search: few words must all fit, a whole statement finds the closest branches', () => {
  assert.ok(hits('contiguous sum').includes('array.sub.maxsum'));
  assert.deepEqual(hits('palindrom'), ['string.pal.palsub', 'string.pal.palseq'], 'an unfinished word');
  assert.deepEqual(hits('next greater'), ['array.nearest']);
  assert.equal(hits('Given an integer array nums and an integer k, return the total number of subarrays whose sum equals to k')[0], 'array.sub.sumk');
  assert.equal(hits('There are a total of numCourses courses you have to take. Some have prerequisites. Return the ordering of courses you should take')[0], 'graph.order');
  for (const text of ['', '   ', 'the of', 'zzqqxx']) assert.deepEqual(hits(text), []);
});
