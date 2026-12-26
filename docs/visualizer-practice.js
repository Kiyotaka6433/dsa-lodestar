// The question list of a topic: free LeetCode problems whose standard solution uses it. Data: visualizer-problems.js.
// Loaded after visualizer-notes.js; the page must work without it. Text reaches the page through textContent only.
(function () {
  'use strict';

  const LEVELS = ['Easy', 'Medium', 'Hard'];
  // The questions of one lesson: main idea first, then those where it is one part of the solution. Within both, easier ones first.
  function questionsOf(data, id) {
    const own = data && Object.prototype.hasOwnProperty.call(data.lessons, id) ? data.lessons[id] : null;
    if (!own) return { list: [], none: '' };
    const list = own.q.map(([slug, fit, how]) => { const [number, title, level] = data.problems[slug]; return { slug, core: fit === 1, how, number, title, level: LEVELS[level], rank: level }; });
    list.sort((a, b) => b.core - a.core || a.rank - b.rank);
    return { list, none: own.none || '' };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { questionsOf, LEVELS }; return; }

  const player = window.dsaPlayer, data = window.DSA_PROBLEMS, center = document.querySelector('.center');
  if (!player || !data || !center) return;
  // acquireVsCodeApi may run only once per page, so its result is shared.
  if (!window.dsaVsCode && typeof acquireVsCodeApi === 'function') { try { window.dsaVsCode = acquireVsCodeApi(); } catch (e) { /* another script holds it */ } }
  const vscode = window.dsaVsCode || null;
  const load = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
  const store = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* kept in memory only */ } };
  const ticks = load('dsa.solved');
  const mine = new Set(Array.isArray(ticks) ? ticks.filter((x) => typeof x === 'string') : []);
  let accepted = new Set(); // solved in VS Code
  const done = (slug) => mine.has(slug) || accepted.has(slug);

  function el(tag, cls, kids) {
    const x = document.createElement(tag);
    if (cls) x.className = cls;
    if (kids !== undefined) x.append(...[].concat(kids).filter(Boolean));
    return x;
  }
  function button(cls, text, onClick) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  const panel = el('section', 'frame pr algo-only');
  panel.id = 'practice';
  panel.tabIndex = -1;
  panel.setAttribute('aria-labelledby', 'pr-title');
  const title = el('h3', '', 'Practice on LeetCode');
  title.id = 'pr-title';
  const count = el('span', 'pr-count');
  const filters = el('div', 'pr-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Difficulty');
  const body = el('div', 'pr-body');
  const foot = el('p', 'pr-foot', 'Free problems only, checked against LeetCode on ' + data.checked + '. ');
  panel.append(el('div', 'pr-head', [title, count, filters]), body, foot);

  // Behind the notes; on very wide screens, where the notes have their own column, under the player.
  const notes = document.getElementById('topic-notes');
  const wide = window.matchMedia('(min-width: 1760px)'), desk = window.matchMedia('(min-width: 1000px)');
  const place = () => { if (notes && !wide.matches) notes.after(panel); else center.append(panel); };
  // The notes move first, then this list follows them.
  for (const q of [wide, desk]) q.addEventListener('change', () => setTimeout(place, 0));
  place();

  const nav = document.querySelector('.lesson-nav');
  const jump = button('pr-jump', '', () => { panel.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); panel.focus({ preventScroll: true }); });
  if (nav) nav.append(jump);

  let current = null, now = { list: [], none: '' }, level = '';
  // after(slug) runs when a tick changes. The practice page uses the same rows with topics in place of the explanation.
  function row(p, after, extra) {
    const name = p.number + '. ' + p.title;
    let open;
    if (vscode) { open = button('pr-open', name, () => vscode.postMessage({ type: 'practice', slug: p.slug })); open.title = 'Open in VS Code'; }
    else { open = el('a', 'pr-open', name); open.href = 'https://leetcode.com/problems/' + p.slug + '/'; open.target = '_blank'; open.rel = 'noopener noreferrer'; }
    const tick = button('pr-tick', '', () => { if (mine.has(p.slug)) mine.delete(p.slug); else mine.add(p.slug); store('dsa.solved', [...mine]); draw(); after(p.slug); });
    tick.dataset.tick = p.slug;
    tick.setAttribute('aria-pressed', String(done(p.slug)));
    tick.setAttribute('aria-label', 'Solved: ' + p.title);
    tick.disabled = accepted.has(p.slug);
    const how = extra || el('details', 'pr-how', [el('summary', '', 'How it is used'), el('p', '', p.how)]);
    return el('li', done(p.slug) ? 'done' : '', [tick, el('div', 'pr-name', open), el('span', 'pr-level l-' + p.level.toLowerCase(), p.level), how]);
  }
  const again = (slug) => { const b = body.querySelector('[data-tick="' + slug + '"]'); if (b) b.focus(); };
  function draw() {
    const { list, none } = now;
    jump.textContent = list.length ? 'Practice · ' + list.length : 'Practice';
    const solved = list.filter((p) => done(p.slug)).length;
    count.textContent = list.length ? list.length + (list.length === 1 ? ' question' : ' questions') + (solved ? ', ' + solved + ' solved' : '') : '';
    const has = LEVELS.filter((l) => list.some((p) => p.level === l));
    if (!has.includes(level)) level = '';
    filters.hidden = has.length < 2;
    filters.replaceChildren(...['', ...has].map((l) => {
      const b = button('pr-filter', l ? l + ' ' + list.filter((p) => p.level === l).length : 'All', () => { level = l; draw(); filters.querySelector('[aria-pressed="true"]').focus(); });
      b.setAttribute('aria-pressed', String(l === level));
      return b;
    }));
    const seen = list.filter((p) => !level || p.level === level);
    const part = (name, items) => items.length && el('section', '', [el('h4', '', name), el('ol', 'pr-list', items.map((x) => row(x, again)))]);
    body.replaceChildren(...(list.length
      ? [part('This topic is the main idea', seen.filter((p) => p.core)), part('This topic is one part of the solution', seen.filter((p) => !p.core))].filter(Boolean)
      : [el('p', 'pr-none', none || 'No free LeetCode problem needs this topic.')]));
    foot.hidden = !list.length;
  }
  function sync() {
    const algo = player.algorithm();
    if (!algo || algo === current) return;
    current = algo;
    level = '';
    now = questionsOf(data, algo.id);
    draw();
  }
  document.addEventListener('viz:step', sync);
  // A lesson whose input fails sends no step, so the title is watched too.
  new MutationObserver(sync).observe(document.getElementById('title'), { childList: true, characterData: true, subtree: true });
  window.addEventListener('message', (e) => { if (e.data && e.data.type === 'solved' && Array.isArray(e.data.slugs)) { accepted = new Set(e.data.slugs.filter((x) => typeof x === 'string')); draw(); } });
  sync();
  window.dsaPractice = { data, row, done, LEVELS, jump: () => jump.click() };
})();
