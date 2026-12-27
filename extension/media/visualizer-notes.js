// Topic notes under the player: one part at a time, a worked example that runs, and recall questions.
// Loaded after visualizer.js and visualizer-notes-data.js; the page must work without it.
// Notes are data: they reach the page through textContent only.
(function () {
  'use strict';

  const core = createCore();
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document !== 'undefined' && document.getElementById('stage')) startNotes(core);

  /* ====================================================================== */
  /* Part 1: pure logic                                                     */
  /* ====================================================================== */
  function createCore() {
    // 'use `lo < hi` [Likely]' becomes text, code and tag pieces. A backtick without a partner stays as it is.
    function split(text) {
      const out = [];
      let at = 0;
      for (const m of text.matchAll(/`([^`]+)`|\[(Certain|Likely|Guessing)\]/g)) {
        if (m.index > at) out.push({ t: 'text', s: text.slice(at, m.index) });
        out.push(m[1] ? { t: 'code', s: m[1] } : { t: 'tag', s: m[2] });
        at = m.index + m[0].length;
      }
      if (at < text.length) out.push({ t: 'text', s: text.slice(at) });
      return out;
    }

    const isText = (v) => typeof v === 'string' && v.trim() !== '';
    const one = (v) => (isText(v) ? v : typeof v === 'number' ? String(v) : '');
    const list = (v) => (Array.isArray(v) ? v.filter(isText) : []);
    const pairs = (v, a, b) => (Array.isArray(v) ? v.filter((x) => x && isText(x[a]) && isText(x[b])).map((x) => ({ [a]: x[a], [b]: x[b] })) : []);
    // The note for one lesson with every part present and of the right type, or null when there is none.
    function clean(all, id) {
      const n = all && Object.prototype.hasOwnProperty.call(all, id) ? all[id] : null;
      if (!n || typeof n !== 'object') return null;
      const w = n.worked && typeof n.worked === 'object' ? n.worked : {};
      const c = n.compare && typeof n.compare === 'object' ? n.compare : {};
      const head = Array.isArray(c.head) ? c.head.map(String) : [];
      const rows = Array.isArray(c.rows) ? c.rows.filter((r) => Array.isArray(r) && r.length === head.length).map((r) => r.map(String)) : [];
      const steps = list(w.steps);
      const inputs = (x) => Object.entries((x && x.inputs) || {}).filter(([, v]) => typeof v === 'string');
      const s = n.start && typeof n.start === 'object' ? n.start : null;
      const walk = s ? list(s.walk && s.walk.steps) : [];
      return {
        start: s && isText(s.ask) ? { ask: s.ask, words: pairs(s.words, 'term', 'means'), slow: one(s.slow), trick: one(s.trick), use: one(s.use), walk: walk.length ? { inputs: inputs(s.walk), steps: walk } : null } : null,
        idea: one(n.idea), when: list(n.when), proof: one(n.proof), cost: one(n.cost), traps: list(n.traps),
        derive: (Array.isArray(n.derive) ? n.derive : []).filter((d) => d && isText(d.text)).map((d) => ({ text: d.text, math: one(d.math) })),
        breaks: pairs(n.breaks, 'if', 'then'), recall: pairs(n.recall, 'q', 'a'),
        worked: steps.length ? { inputs: inputs(w), steps, result: one(w.result) } : null,
        compare: head.length && rows.length ? { head, rows } : null, related: list(n.related).filter((r) => r !== id),
      };
    }

    const tokens = (s) => s.replace(/\/\/.*$/, '').match(/[A-Za-z_]\w*|\d+|[^\s\w]/g) || [];
    function contains(line, part) {
      for (let i = 0; i + part.length <= line.length; i++) if (part.every((t, k) => line[i + k] === t)) return true;
      return false;
    }
    // Which code lines each text quotes. A quote counts only when it stands on exactly one line, so a link is never a guess.
    function linesFor(texts, codeLines) {
      const code = codeLines.map(tokens);
      return texts.map((text) => {
        const found = new Set();
        for (const q of split(text)) {
          if (q.t !== 'code') continue;
          const part = tokens(q.s.replace(/;\s*$/, ''));
          if (!part.some((t) => /^[A-Za-z_]/.test(t))) continue;
          const at = [];
          code.forEach((line, i) => { if (contains(line, part)) at.push(i + 1); });
          if (at.length === 1) found.add(at[0]);
        }
        return [...found].sort((a, b) => a - b);
      });
    }

    // The next step after `from` that stands on one of these lines, going round to the start. -1 when none does.
    function nextOn(lineOf, total, from, lines) {
      for (let k = 1; k <= total; k++) { const i = (from + k) % total; if (lines.includes(lineOf(i))) return i; }
      return -1;
    }

    return { split, clean, linesFor, nextOn };
  }

  /* ====================================================================== */
  /* Part 2: the panel                                                      */
  /* ====================================================================== */
  function startNotes(core) {
    const $ = (id) => document.getElementById(id);
    const player = window.dsaPlayer;
    const shell = $('shell');
    const center = document.querySelector('.center');
    const side = document.querySelector('.side');
    if (!player || !shell || !center || !side) return;

    /* ---------- what is remembered ---------- */
    const load = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
    const store = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* kept in memory only */ } };
    const saved = load('dsa.notes.understood');
    const known = new Set(Array.isArray(saved) ? saved.filter((x) => typeof x === 'string') : []);
    const marks = new Map(); // 'lesson/question' to true (knew it) or false (not yet)
    const oldMarks = load('dsa.notes.recall');
    if (oldMarks && typeof oldMarks === 'object') for (const [k, v] of Object.entries(oldMarks)) if (typeof v === 'boolean') marks.set(k, v);
    let size = [0, 1, 2].includes(load('dsa.notes.size')) ? load('dsa.notes.size') : 0;
    let tab = String(load('dsa.notes.part') || 'start');
    let all = load('dsa.notes.all') !== false;
    const groupOf = key => ({proof:'derive', breaks:'example', recall:'example'})[key] || key;
    tab = groupOf(tab);

    /* ---------- small helpers ---------- */
    function el(tag, cls, kids) {
      const x = document.createElement(tag);
      if (cls) x.className = cls;
      if (kids !== undefined) x.append(...[].concat(kids).filter(Boolean));
      return x;
    }
    function button(cls, text, onClick, label) {
      const b = el('button', cls, text);
      b.type = 'button';
      if (label) { b.setAttribute('aria-label', label); b.title = label; }
      b.addEventListener('click', onClick);
      return b;
    }
    const rich = (text) => core.split(text).map((p) => (p.t === 'text' ? p.s : el(p.t === 'code' ? 'code' : 'span', p.t === 'tag' ? 'nt-chip' : '', p.s)));
    const para = (text, cls) => el('p', cls, rich(text));
    // Kinds differ by label, sign and edge, not only by colour.
    const callout = (kind, name, kids) => el('div', 'nt-call nt-c-' + kind, [el('h5', '', name)].concat(kids));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const show = (x, block) => x.scrollIntoView({ block: block || 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
    const showStage = () => show(document.querySelector('.stage-frame'));
    const lessons = () => new Map(Array.from($('picker').options).filter((o) => o.value !== 'case').map((o) => [o.value, o.textContent]));

    /* ---------- frame of the panel ---------- */
    const panel = el('section', 'frame nt algo-only');
    panel.id = 'topic-notes';
    panel.tabIndex = -1;
    panel.setAttribute('aria-labelledby', 'nt-title');
    const title = el('h3', '', 'Notes');
    title.id = 'nt-title';
    const quizBtn = button('nt-tool', 'Test yourself', startQuiz);
    const allBtn = button('nt-tool', 'Show all', () => { all = !all; store('dsa.notes.all', all); drawPart(); });
    const less = button('nt-tool nt-size', 'A−', () => setSize(size - 1), 'Smaller notes text');
    const more = button('nt-tool nt-size', 'A+', () => setSize(size + 1), 'Larger notes text');
    const sizes = el('span', 'nt-sizes', [less, more]);
    sizes.setAttribute('role', 'group');
    sizes.setAttribute('aria-label', 'Text size');
    const outline = el('nav', 'nt-outline');
    outline.setAttribute('aria-label', 'Parts of the note');
    const body = el('div', 'nt-body');
    const relatedBox = el('div', 'nt-related');
    const doneBtn = button('nt-done', '', toggleKnown);
    const bar = el('progress', 'nt-bar');
    bar.setAttribute('aria-label', 'Topics understood');
    const barText = el('span', 'nt-count');
    panel.append(
      el('div', 'nt-head', [title, el('div', 'nt-tools', [quizBtn, allBtn, sizes])]), outline, body, relatedBox,
      el('div', 'nt-foot', [doneBtn, el('div', 'nt-progress', [barText, bar])]),
    );
    shell.classList.add('has-notes');

    // Under the player; next to it on very wide screens; after the code on small ones, where the code belongs with the drawing.
    const wide = window.matchMedia('(min-width: 1760px)');
    const desk = window.matchMedia('(min-width: 1000px)');
    function place() {
      if (wide.matches) center.after(panel); else if (desk.matches) center.append(panel); else side.after(panel);
    }
    wide.addEventListener('change', place);
    desk.addEventListener('change', place);
    place();

    const nav = document.querySelector('.lesson-nav');
    if (nav) nav.append(button('nt-jump', 'Notes', () => { show(panel, 'start'); panel.focus({ preventScroll: true }); }, 'Go to the notes'));

    /* ---------- one topic ---------- */
    let current = null; // the algorithm on screen
    let parts = [];     // [{ key, box, link }]
    let steps = [];     // [{ row, lines, jump }] of the derivation
    let cards = [];     // recall questions
    let watch = null;   // the expected result, shown under the drawing after "Run this example"

    function derivation(list, algo) {
      const lines = core.linesFor(list.map((d) => d.text), algo.code.lines);
      const box = el('ol', 'nt-steps');
      steps = list.map((d, i) => {
        const jump = button('nt-line', '', () => {
          const to = core.nextOn((k) => player.step(k).line, player.total(), player.index(), lines[i]);
          if (to >= 0) { player.go(to); showStage(); }
        });
        const row = el('li', '', el('div', 'nt-step', [el('div', 'nt-said', [para(d.text), d.math && el('p', 'nt-math', rich(d.math))]), jump]));
        box.append(row);
        return { row, lines: lines[i], jump };
      });
      return box;
    }

    function table(c) {
      const cell = (tag, text, scope) => { const x = el(tag, '', rich(text)); if (scope) x.setAttribute('scope', scope); return x; };
      const box = el('div', 'nt-table', el('table', '', [
        el('thead', '', el('tr', '', c.head.map((t) => (t ? cell('th', t, 'col') : el('td'))))),
        el('tbody', '', c.rows.map((r) => el('tr', '', r.map((t, i) => (i ? cell('td', t) : cell('th', t, 'row')))))),
      ]));
      box.tabIndex = 0;
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Comparison');
      return box;
    }

    function costs(n, algo) {
      const pair = (k, v) => el('div', '', [el('dt', '', k), el('dd', '', v)]);
      return callout('cost', 'Cost', [el('dl', 'nt-bounds', [pair('Time', algo.time), pair('Space', algo.space)]), para(n.cost)]);
    }

    function build(algo) {
      current = algo;
      parts = [];
      steps = [];
      cards = [];
      unwatch();
      const n = core.clean(window.DSA_NOTES, algo.id);
      const add = (key, name, kids) => {
        const found = kids.filter(Boolean);
        if (!found.length) return;
        const box = el('section', 'nt-part nt-p-' + key, [el('h4', '', name)].concat(found));
        box.setAttribute('aria-label', name);
        const group = groupOf(key);
        const label = group === 'example' ? 'Apply it' : name;
        parts.push({ key, group, box, link: button('nt-link', label, () => choose(group)) });
      };
      const tip = algo.tip && callout('tip', 'Tip', para(algo.tip));
      if (n) {
        const s = n.start;
        const when = n.when.length && callout('when', 'Reach for it when', [s && s.use && para(s.use), el('ul', '', n.when.map((t) => el('li', '', para(t))))]);
        add('start', 'Start here', s ? [
          para(s.ask, 'nt-lead'),
          s.words.length && el('dl', 'nt-words', s.words.map((x) => el('div', '', [el('dt', '', x.term), el('dd', '', rich(x.means))]))),
          s.slow && callout('slow', 'The slow way', para(s.slow)),
          s.trick && callout('trick', 'The trick', para(s.trick)),
          s.walk && walkthrough(s.walk),
          when, tip,
        ] : [n.idea && para(n.idea, 'nt-lead'), when, tip]);
        add('derive', 'How it works', [s && n.idea && para(n.idea), n.derive.length && derivation(n.derive, algo)]);
        add('proof', 'Why it is right', [n.proof && callout('proof', 'Proof', para(n.proof)), n.cost && costs(n, algo), n.compare && table(n.compare)]);
        add('example', 'Full example', [n.worked && example(n.worked, algo)]);
        add('breaks', 'Common mistakes', [
          n.breaks.length && el('div', 'nt-breaks', n.breaks.map((b) => callout('break', 'Where it breaks', [para(b.if, 'nt-if'), para(b.then)]))),
          n.traps.length && callout('trap', 'Traps in the code', el('ol', '', n.traps.map((t) => el('li', '', para(t))))),
        ]);
        add('recall', 'Test yourself', [n.recall.length && recall(n.recall, algo)]);
      } else if (tip) body.replaceChildren(tip);
      else body.replaceChildren();
      if (n) body.replaceChildren(...parts.map((p) => p.box));
      outline.replaceChildren(...parts.filter((p,i) => !i || parts[i-1].group !== p.group).map(p=>p.link));
      body.scrollTop = 0;
      outline.hidden = allBtn.hidden = parts.length < 2;
      quizBtn.hidden = !cards.length;
      const names = lessons();
      const related = n ? n.related.filter((r) => names.has(r)) : [];
      relatedBox.hidden = !related.length;
      relatedBox.replaceChildren(el('span', '', 'Related'), ...related.map((r) => button('', names.get(r), () => open(r))));
      drawPart();
      drawMarks();
      drawKnown();
    }

    // Uses the page's own topic list, so the address and the side list stay right.
    function open(id) {
      $('picker').value = id;
      $('picker').dispatchEvent(new Event('change', { bubbles: true }));
      if (!current || current.id !== id) location.hash = '#algo=' + id;
      $('stage').focus({ preventScroll: true });
      show(document.querySelector('.head'));
    }

    /* ---------- one part at a time ---------- */
    function choose(key) {
      tab = groupOf(key);
      store('dsa.notes.part', tab);
      drawPart();
      const at = parts.find(p => p.key === key) || parts.find(p => p.group === tab);
      // Bring the start of the part up only when it is hidden behind the outline, or when all parts are open.
      if (at && (all || at.box.getBoundingClientRect().top < outline.getBoundingClientRect().bottom)) show(at.box, 'start');
    }
    function drawPart() {
      const now = parts.some(p => p.group === tab) ? tab : parts.length ? parts[0].group : '';
      for (const p of parts) {
        p.box.hidden = !all && p.group !== now;
      }
      highlight(now);
      panel.classList.toggle('all', all);
      allBtn.textContent = all ? 'One section' : 'Show all';
      allBtn.setAttribute('aria-pressed', String(all));
      followScroll();
    }

    function highlight(group) {
      for (const p of parts) {
        if (p.group === group) p.link.setAttribute('aria-current', 'true');
        else p.link.removeAttribute('aria-current');
      }
    }
    let frame = 0;
    function followScroll() {
      if (!all || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!all || !parts.length || !panel.offsetWidth) return;
        const boundary = outline.getBoundingClientRect().bottom + 40;
        const scroller = wide.matches ? body : desk.matches ? center : document.scrollingElement;
        const end = scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
        const active = parts.filter(p => end || p.box.getBoundingClientRect().top <= boundary).pop() || parts[0];
        tab = active.group;
        highlight(tab);
      });
    }
    for (const target of [window, center, body]) target.addEventListener('scroll', followScroll, {passive:true});
    if (window.ResizeObserver) {
      const resize = new ResizeObserver(() => {
        panel.style.setProperty('--notes-offset', (desk.matches ? 0 : document.querySelector('.top').offsetHeight) + 'px');
        followScroll();
      });
      resize.observe(document.querySelector('.top'));
      resize.observe(body);
    }

    /* ---------- worked example ---------- */
    const field = (key) => $('field-' + key);
    // Puts the inputs into the page's own form and runs them. False when an input was refused.
    function runInputs(inputs) {
      for (const [k, v] of inputs) if (field(k)) field(k).value = v;
      $('algo-form').requestSubmit();
      return !($('algo-form').querySelector('[aria-invalid="true"]') || $('algo-error').textContent);
    }
    function walkthrough(w) {
      const watchIt = button('main nt-run', 'Watch this example', () => { if (runInputs(w.inputs)) { unwatch(); showStage(); $('stage').focus({ preventScroll: true }); if ($('btn-play') && !player.playing()) $('btn-play').click(); } });
      return callout('walk', 'By hand, on a small example', [el('ol', 'nt-trace', w.steps.map((t) => el('li', '', para(t)))), watchIt]);
    }
    function example(w, algo) {
      const label = (key) => { const f = algo.fields.find((x) => x.key === key); return f ? f.label : key; };
      const error = el('p', 'nt-error');
      error.setAttribute('role', 'alert');
      const run = button('main nt-run', 'Run this example', () => {
        error.textContent = '';
        if (!runInputs(w.inputs)) { error.textContent = 'This input did not run. The reason is next to the field.'; return; }
        unwatch();
        if (w.result) {
          const line = el('div', 'nt-watch algo-only', [el('strong', '', 'Expect'), para(w.result), button('nt-tool', 'Close', () => { unwatch(); $('stage').focus({ preventScroll: true }); })]);
          line.setAttribute('role', 'status');
          document.querySelector('.stage-frame').after(line);
          watch = { line, inputs: w.inputs };
        }
        showStage();
      });
      return callout('example', 'Worked example', [
        el('div', 'nt-given', [w.inputs.length && el('dl', '', w.inputs.map(([k, v]) => el('div', '', [el('dt', '', label(k)), el('dd', '', v)]))), run]), error,
        el('ol', 'nt-trace', w.steps.map((t) => el('li', '', para(t)))),
        w.result && el('p', 'nt-result', [el('b', '', 'Result'), el('span', '', rich(w.result))]),
      ]);
    }
    function unwatch() { if (watch) watch.line.remove(); watch = null; }

    /* ---------- active recall ---------- */
    function recall(list, algo) {
      const score = el('p', 'nt-score');
      score.setAttribute('role', 'status');
      cards = list.map((r, i) => {
        const key = algo.id + '/' + i;
        const answer = el('div', 'nt-answer', para(r.a));
        answer.id = 'nt-answer-' + i;
        const ask = button('nt-ask', [el('span', 'nt-q', rich(r.q)), el('span', 'nt-state')], () => setOpen(!card.open));
        ask.setAttribute('aria-controls', answer.id);
        const verdict = (value, text) => button('nt-tool', text, () => {
          if (marks.get(key) === value) marks.delete(key); else marks.set(key, value);
          store('dsa.notes.recall', Object.fromEntries(marks));
          drawMarks();
        });
        const yes = verdict(true, 'I knew it');
        const no = verdict(false, 'Not yet');
        answer.append(el('div', 'nt-verdict', [yes, no]));
        const setOpen = (on) => { card.open = on; answer.hidden = !on; ask.setAttribute('aria-expanded', String(on)); drawMarks(); };
        const card = { key, ask, answer, yes, no, setOpen, open: false, box: el('li', '', [ask, answer]) };
        answer.hidden = true;
        ask.setAttribute('aria-expanded', 'false');
        return card;
      });
      cards.score = score;
      return el('div', '', [score, el('ol', 'nt-recall', cards.map((c) => c.box))]);
    }
    function drawMarks() {
      if (!cards.length) return;
      let knew = 0;
      for (const c of cards) {
        const m = marks.get(c.key);
        if (m) knew++;
        c.yes.setAttribute('aria-pressed', String(m === true));
        c.no.setAttribute('aria-pressed', String(m === false));
        c.box.className = m === true ? 'knew' : m === false ? 'notyet' : '';
        c.ask.querySelector('.nt-state').textContent = m === true ? 'Knew it' : m === false ? 'Not yet' : c.open ? 'Hide' : 'Answer';
      }
      cards.score.textContent = 'Answer out loud first, then open. ' + knew + ' of ' + cards.length + ' known.';
    }
    function startQuiz() {
      for (const c of cards) c.setOpen(false);
      choose('recall');
      // Start with the first question that is not known yet.
      const next = cards.find((c) => marks.get(c.key) !== true) || cards[0];
      next.ask.focus({ preventScroll: true });
      show(next.ask);
    }

    /* ---------- ticks and text size ---------- */
    function toggleKnown() {
      if (known.has(current.id)) known.delete(current.id); else known.add(current.id);
      store('dsa.notes.understood', [...known]);
      drawKnown();
    }
    function drawKnown() {
      const on = known.has(current.id);
      doneBtn.setAttribute('aria-pressed', String(on));
      doneBtn.textContent = on ? 'Understood' : 'Mark as understood';
      const names = lessons();
      const n = [...known].filter((id) => names.has(id)).length;
      bar.max = Math.max(1, names.size);
      bar.value = n;
      barText.textContent = n + ' of ' + names.size + ' topics understood';
    }
    function setSize(to) {
      size = Math.max(0, Math.min(2, to));
      store('dsa.notes.size', size);
      drawSize();
    }
    function drawSize() {
      panel.dataset.size = String(size);
      less.setAttribute('aria-disabled', String(size === 0));
      more.setAttribute('aria-disabled', String(size === 2));
    }

    /* ---------- following the page ---------- */
    let ranFor = null; // the first step of the run whose lines were read
    function sync() {
      const algo = player.algorithm();
      if (!algo) { unwatch(); return; }
      if (algo !== current) {
        const first = !current;
        build(algo);
        ranFor = null;
        if (!first && center.scrollTop) center.scrollTop = 0;
      }
      const total = player.total();
      const start = total ? player.step(0) : null;
      if (start !== ranFor || !total) {
        ranFor = start;
        const reached = new Set();
        for (let i = 0; i < total; i++) reached.add(player.step(i).line);
        for (const s of steps) {
          const here = s.lines.filter((l) => reached.has(l)).join(', ');
          s.jump.hidden = !here;
          s.jump.textContent = 'line ' + here;
          s.jump.setAttribute('aria-label', 'Show line ' + here + ' in the animation');
        }
      }
      const line = total ? player.step().line : 0;
      for (const s of steps) {
        const on = s.lines.includes(line);
        s.row.classList.toggle('on', on);
        if (on) s.row.setAttribute('aria-current', 'step'); else s.row.removeAttribute('aria-current');
      }
      if (watch && watch.inputs.some(([k, v]) => !field(k) || field(k).value !== v)) unwatch();
    }
    document.addEventListener('viz:step', sync);
    window.addEventListener('hashchange', sync);
    // A lesson whose input fails sends no step, so the title is watched too.
    new MutationObserver(sync).observe($('title'), { childList: true, characterData: true, subtree: true });
    drawSize();
    sync();
  }
})();
