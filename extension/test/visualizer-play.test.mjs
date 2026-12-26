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
const viz = load('visualizer.js');
const play = load('visualizer-play.js');
const runs = viz.algorithms.map((a) => [a, viz.runAlgorithm(a.id).steps]);

test('every item has its own key and a name, in every step of every lesson', () => {
  for (const [a, steps] of runs) for (const s of steps) for (const p of s.view) {
    const items = play.itemsOf(p);
    assert.equal(new Set(items.map((x) => x.key)).size, items.length, a.id);
    for (const x of items) assert.ok(x.name && !/undefined|NaN/.test(x.name + x.value + x.tag), a.id + ' ' + x.name);
  }
});

test('every question has exactly one right option, and the next step proves it', () => {
  let asked = 0;
  for (const [a, steps] of runs) for (let i = 0; i < steps.length; i++) {
    const q = play.question(steps, i, a.legend);
    if (!q) continue;
    asked++;
    const ids = q.options.map((o) => o.id);
    assert.equal(ids.filter((x) => x === q.answer).length, 1, a.id);
    assert.equal(new Set(ids).size, ids.length, a.id);
    assert.equal(new Set(q.options.map((o) => o.label)).size, ids.length, a.id + ' ' + q.text);
    assert.ok(ids.length >= 3, a.id);
    if (q.type === 'var') {
      assert.equal(new Map(steps[i + 1].vars).get(q.name), q.answer, a.id);
      assert.notEqual(new Map(steps[i].vars).get(q.name), q.answer, a.id);
    } else {
      const pick = (s) => play.itemsOf(s.view[q.pi]).filter((x) => x.kind !== 'edge' && x.kind !== 'segment');
      const before = new Map(pick(steps[i]).map((x) => [x.key, x]));
      const word = q.text.match(/newly marked “(.*)”/);
      const fits = pick(steps[i + 1]).filter((x) => {
        const o = before.get(x.key);
        return word ? x.state !== o.state && (a.legend.find((l) => l[0] === x.state) || [])[1] === word[1] : x.value !== o.value;
      });
      assert.deepEqual(fits.map((x) => x.key), [q.answer], a.id + ' step ' + i + ': ' + q.text);
    }
  }
  assert.ok(asked > 500, 'questions: ' + asked);
  assert.equal(play.question(runs[0][1], runs[0][1].length - 1, []), null);
});

test('history lists only real changes and starts where the item first appears', () => {
  const steps = viz.runAlgorithm('bst-insert').steps;
  const last = steps[steps.length - 1].view[0];
  for (const x of play.itemsOf(last)) {
    const log = play.history(steps, 0, x.key);
    assert.ok(log.length > 0);
    const first = steps.findIndex((s) => play.itemsOf(s.view[0]).some((y) => y.key === x.key));
    assert.equal(log[0].at, first);
    for (let i = 1; i < log.length; i++) assert.notDeepEqual(log[i].item, log[i - 1].item);
  }
});

test('changed variables, heat and series agree with the steps', () => {
  assert.deepEqual(play.changedVars({ vars: [['i', '1'], ['j', '2']] }, { vars: [['i', '1'], ['j', '3'], ['k', '0']] }), [{ name: 'j', from: '2', to: '3' }, { name: 'k', from: null, to: '0' }]);
  for (const [a, steps] of runs) {
    const h = play.heat(steps);
    assert.equal(h.length, steps.length, a.id);
    assert.deepEqual(h[0], { values: 0, marks: 0, vars: 0 });
    for (const s of play.series(steps)) {
      assert.equal(s.values.length, steps.length);
      s.values.forEach((v, i) => { if (v !== null) assert.equal(String(v), String(Number(new Map(steps[i].vars).get(s.name)))); });
    }
  }
});

test('links between panels point at things that exist and match', () => {
  let links = 0;
  for (const [a, steps] of runs) {
    const view = steps[steps.length >> 1].view;
    view.forEach((p, pi) => {
      for (const x of play.itemsOf(p)) for (const [k, key] of play.related(view, pi, x)) {
        links++;
        assert.notEqual(k, pi);
        assert.ok(play.itemsOf(view[k]).some((y) => y.key === key), a.id + ' ' + key);
      }
    });
  }
  assert.ok(links > 100);
});

test('a redrawn edge equals the edge the page draws when nothing has moved', () => {
  const s = play.edgeShape({ x: 0, y: 0 }, { x: 100, y: 0 }, 0, 18, 18);
  assert.equal(s.d, 'M18 0Q50 0 82 0');
  assert.ok(play.edgeDistance(s, 50, 5) > 4.9 && play.edgeDistance(s, 50, 5) < 5.1);
  assert.equal(play.edgeShape({ x: 1, y: 1 }, { x: 1, y: 1 }, 0, 18, 18), null);
});

test('no inline styles or markup strings, and colours come from the palette', () => {
  const js = read('visualizer-play.js');
  assert.doesNotMatch(js, /innerHTML|insertAdjacentHTML|outerHTML|setAttribute\('style'|\beval\(|new Function/);
  assert.doesNotMatch(read('visualizer-play.css'), /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
});
