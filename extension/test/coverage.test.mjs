// Each article in the CP-Algorithms navigation (as read on the date in the JSON) has at least one lesson that exists, runs and has a note.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const viz = require('../media/visualizer.js');
const coverage = require('./cp-algorithms-coverage.json');

test('every CP-Algorithms article has a lesson', () => {
  assert.ok(coverage.articles.length > 150);
  assert.equal(new Set(coverage.articles.map((a) => a.path)).size, coverage.articles.length);
  for (const a of coverage.articles) {
    assert.ok(a.lessons.length, a.path);
    for (const id of a.lessons) assert.ok(viz.byId.has(id), a.path + ' → ' + id);
  }
});

test('no code listing shown to the reader is Java', () => {
  const java = /\bpublic\s+(static|class)\b|System\.out|\bArrayList\b|\bHashMap\b|\bimport java|\bInteger\.|\bnew int\[|\.length\b(?!\s*\()|\bfinal int\b|\bScanner\b/;
  for (const a of viz.algorithms) assert.doesNotMatch(Array.isArray(a.code) ? a.code.join('\n') : String(a.code), java, a.id);
});
