import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (name) => readFileSync(new URL('../media/' + name, import.meta.url), 'utf8');
function load(name) {
  const mod = { exports: {} };
  vm.runInThisContext('(function (module, exports) {' + read(name) + '\n})', { filename: name })(mod, mod.exports);
  return mod.exports;
}
const notes = load('visualizer-notes.js');

test('backticks become code, known tags become chips, everything else stays text', () => {
  assert.deepEqual(notes.split('use `lo < hi` here [Likely]'), [{ t: 'text', s: 'use ' }, { t: 'code', s: 'lo < hi' }, { t: 'text', s: ' here ' }, { t: 'tag', s: 'Likely' }]);
  assert.deepEqual(notes.split('a ` b [3, 1]'), [{ t: 'text', s: 'a ` b [3, 1]' }]);
  assert.deepEqual(notes.split(''), []);
});

test('a note is found only under its own id, and wrong types are dropped', () => {
  assert.equal(notes.clean({}, 'constructor'), null);
  assert.equal(notes.clean(undefined, 'bubble'), null);
  const n = notes.clean({ bubble: {
    idea: 5, when: 'x', derive: [{ text: 'a' }, { math: 'b' }, null], breaks: [{ if: 'a' }, { if: 'a', then: 'b' }], recall: [{ q: 'q', a: 'a' }, 3],
    worked: { inputs: { nums: 1, k: '2' }, steps: ['s'], result: 7 }, compare: { head: ['', 'A'], rows: [['r', 'x'], ['short']] }, related: ['bubble', 'merge'],
  } }, 'bubble');
  assert.deepEqual(n, {
    start: null, idea: '5', when: [], proof: '', cost: '', traps: [], derive: [{ text: 'a', math: '' }], breaks: [{ if: 'a', then: 'b' }], recall: [{ q: 'q', a: 'a' }],
    worked: { inputs: [['k', '2']], steps: ['s'], result: '7' }, compare: { head: ['', 'A'], rows: [['r', 'x']] }, related: ['merge'],
  });
});

test('a step links to a line only when its quote stands on exactly one line', () => {
  const code = load('visualizer.js').byId.get('bubble').code.lines;
  const at = (text) => code.findIndex((l) => l.includes(text)) + 1;
  const got = notes.linesFor(['Compare `a[i] > a[i+1]`.', 'Look at `swapped`.', 'Stop: `if (!swapped) break;`', 'No quote.', 'Just `0`.'], code);
  assert.deepEqual(got, [[at('a[i] > a[i + 1]')], [], [at('break')], [], []]);
  assert.deepEqual(notes.linesFor(['`i + 1`'], ['x = i + 10;', 'y = i; // i + 1']), [[]]);
});

test('the next matching step goes round to the start', () => {
  const lines = [1, 2, 3, 2];
  const next = (from, want) => notes.nextOn((i) => lines[i], lines.length, from, want);
  assert.equal(next(1, [2]), 3);
  assert.equal(next(3, [2]), 1);
  assert.equal(next(0, [9]), -1);
  assert.equal(notes.nextOn(() => 1, 0, 0, [1]), -1);
});

test('no markup from text, no network, no inline styles, and only palette colours', () => {
  assert.doesNotMatch(read('visualizer-notes.js'), /innerHTML|outerHTML|insertAdjacentHTML|\.style\b|'style'|fetch\(|https?:/);
  assert.doesNotMatch(read('visualizer-notes.css'), /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|url\(/i);
});
