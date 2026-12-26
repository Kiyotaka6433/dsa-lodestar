// The pattern tree: from the words of a problem to the algorithm. Content: FINDER and CLASSIC in visualizer-guide.js.
// Loaded after visualizer-guide.js. Text reaches the page through textContent only.
(function () {
  'use strict';

  const core = createCore();
  if (typeof module !== 'undefined' && module.exports) { module.exports = core; return; }
  if (window.dsaGuide) window.dsaTree = startTree(core, window.dsaGuide);

  function createCore() {
    const STOP = new Set('a an and are as at be by can do does each find for from given has have i if in is it its of on one or return returns that the their them then there this to two was which with you your not no than such any must may will only integer integers array string number numbers value values elements element'.split(' '));
    const wordsOf = (text) => String(text).toLowerCase().normalize('NFKD').replace(/[^a-z0-9^+\-\s]/g, ' ').split(/[\s-]+/).filter(Boolean);
    const stem = (w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

    /** Every way from the start to an answer: { path: ids, said: the sentences chosen, id, node }. A node with two ways in appears twice. */
    function leaves(finder) {
      const out = [];
      (function walk(id, path, said, asks) {
        const node = finder[id];
        if (!node.options) { out.push({ path, said, asks, id, node }); return; }
        for (const [text, to] of node.options) walk(to, path.concat(to), said.concat(text), asks.concat(node.ask));
      })('start', [], [], []);
      return out;
    }
    /** Follows "array.sub.maxsum" as far as it is valid. */
    function follow(finder, text) {
      const path = [];
      let at = finder.start;
      for (const id of String(text || '').split('.')) {
        if (!at.options || !at.options.some((o) => o[1] === id)) break;
        path.push(id);
        at = finder[id];
      }
      return path;
    }
    /** One searchable text per answer. */
    function index(finder, classic, nameOf, titleOf) {
      const list = leaves(finder).map((x) => {
        const [slug, more] = classic[x.id] || [null, ''];
        const text = [...x.said, ...x.node.lessons.map(([id]) => nameOf(id) + ' ' + id), slug ? titleOf(slug) : '', more].join(' ');
        return { ...x, key: x.path.join('.'), words: new Set(wordsOf(text).map(stem)), strong: new Set(wordsOf(more + ' ' + x.said[x.said.length - 1]).map(stem)) };
      });
      const spread = new Map();
      for (const x of list) for (const w of x.words) spread.set(w, (spread.get(w) || 0) + 1);
      return { list, spread };
    }
    /** Few words: every one must fit (the last may be unfinished). A whole statement: the answers that share its rarest words. */
    function search({ list, spread }, query) {
      const all = wordsOf(query), typed = [...new Set(all.map(stem))].filter((w) => !STOP.has(w));
      if (!typed.length) return { mode: 'none', hits: [] };
      const last = /\s$/.test(query) ? null : stem(all[all.length - 1]);
      const fits = (x, w) => x.words.has(w) || (w === last && w.length > 1 && [...x.words].some((y) => y.startsWith(w)));
      if (typed.length <= 4) {
        const strict = list.filter((x) => typed.every((w) => fits(x, w)));
        if (strict.length) return { mode: 'all', hits: strict };
      }
      const scored = list.map((x) => {
        const shared = typed.filter((w) => x.words.has(w));
        return { x, n: shared.length, score: shared.reduce((sum, w) => sum + (x.strong.has(w) ? 1.6 : 1) * Math.log(1 + list.length / spread.get(w)), 0) };
      }).filter((s) => s.score > 0).sort((a, b) => b.score - a.score);
      const best = scored.length ? scored[0].score : 0;
      return { mode: 'close', hits: scored.filter((s) => s.score >= best * 0.6).slice(0, 5).map((s) => s.x) };
    }
    return { leaves, follow, index, search };
  }

  function startTree(core, G) {
    const { el, button, rich, p, heading, nameOf } = G;
    const F = G.core.FINDER, C = G.core.CLASSIC, data = window.DSA_PROBLEMS || { problems: {}, lessons: {} };
    const titleOf = (slug) => (data.problems[slug] ? data.problems[slug][1] : '');
    const table = core.index(F, C, nameOf, titleOf);
    const ROOTS = { array: 'Array', string: 'String', list: 'Linked list', matrix: 'Matrix', tree: 'Tree', graph: 'Graph or maze', interval: 'Intervals', small: 'Small set', count: 'One number', plane: 'Geometry', design: 'Design a class' };
    const countOf = (id) => (data.lessons[id] ? data.lessons[id].q.length : 0);
    const small = window.matchMedia('(max-width: 1159px)'), slim = window.matchMedia('(max-width: 819px)');
    const SVG = 'http://www.w3.org/2000/svg';
    let query = '', whole = false;

    return function draw(arg) {
      let path = core.follow(F, arg);
      const start = F.start.options;
      if (!path.length) path = [start[0][1]];
      const root = el('div', 'tr');
      const input = el('input');
      input.type = 'search'; input.id = 'tr-find'; input.placeholder = 'contiguous, k-th, palindrome …'; input.autocomplete = 'off'; input.spellcheck = false; input.value = query;
      const label = el('label', '', 'Words from the problem, or the whole statement');
      label.htmlFor = 'tr-find';
      const all = button('', 'Whole tree', () => { whole = !whole; query = input.value = ''; render(); });
      const said = el('p', 'tr-said');
      said.setAttribute('role', 'status');
      const roots = el('ol', 'tr-roots');
      roots.setAttribute('aria-label', F.start.ask);
      const tree = el('div', 'tr-tree');
      const detail = el('aside', 'tr-detail');
      detail.setAttribute('aria-label', 'The algorithm for this branch');
      const first = el('div', 'tr-first', [el('h4', '', F.start.ask), roots]);
      const body = el('div', 'tr-body', [tree, detail]);

      const rootButtons = new Map(start.map(([text, id]) => {
        const b = button('tr-root', [el('b', '', ROOTS[id]), el('span', '', text)], () => { path = [id]; query = input.value = ''; whole = false; keep(); render(); if (slim.matches) tree.scrollIntoView({ block: 'start' }); });
        roots.append(el('li', '', b));
        return [id, b];
      }));
      const keep = () => window.dsaPages.note('patterns', path.join('.'));

      // One branch as nested lists. only: the paths to show, or null for all of them.
      const fits = (key, only) => !only || only.some((k) => k === key || k.startsWith(key + '.'));
      const count = (id, at, only) => (F[id].options ? F[id].options.reduce((n, [, to]) => n + count(to, at.concat(to), only), 0) : fits(at.join('.'), only) ? 1 : 0);
      function entries(options, at, only) {
        const list = el('ul', 'tr-kids');
        for (const [text, to] of options) {
          const way = at.concat(to), next = F[to], item = el('li', 'tr-item');
          item.dataset.way = way.join('.');
          if (next.options) { item.classList.add('fork'); item.append(el('div', 'tr-node', [el('b', '', rich(text)), el('span', '', next.ask)]), entries(next.options.filter((o) => count(o[1], way.concat(o[1]), only)), way, only)); }
          else item.append(button('tr-leaf', [el('span', '', rich(text)), el('b', '', nameOf(next.lessons[0][0]))], () => choose(way)));
          list.append(item);
        }
        return list;
      }
      function plant(id, only) {
        const lines = document.createElementNS(SVG, 'svg');
        lines.setAttribute('class', 'tr-lines');
        lines.setAttribute('aria-hidden', 'true');
        return el('section', 'tr-plant', [lines, el('div', 'tr-base', [el('h4', '', ROOTS[id]), el('span', '', F[id].ask)]), entries(F[id].options.filter(([, to]) => count(to, [id, to], only)), [id], only)]);
      }

      /* The lines are drawn behind the boxes, from the places the page gave them. */
      function connect(plantNode) {
        const lines = plantNode.querySelector('.tr-lines'), base = plantNode.querySelector('.tr-base'), box = plantNode.getBoundingClientRect();
        if (!box.width) return;
        const narrow = slim.matches, round = (v) => Math.round(v * 10) / 10;
        // The question stands in the middle of its answers, but never so low that a long tree opens without it.
        base.style.marginTop = narrow ? '' : round(Math.max(0, Math.min(box.height / 2, 260) - base.offsetHeight / 2)) + 'px';
        const spot = (x) => { const r = x.getBoundingClientRect(); return { l: r.left - box.left, r: r.right - box.left, b: r.bottom - box.top, y: (r.top + r.bottom) / 2 - box.top }; };
        lines.replaceChildren();
        lines.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
        const join = (from, list) => {
          const a = spot(from), items = [...list.children], mid = a.r + (Math.min(...items.map((x) => spot(x.firstElementChild).l)) - a.r) / 2;
          for (const item of items) {
            const c = spot(item.firstElementChild), line = document.createElementNS(SVG, 'path'), x = narrow ? a.l + 13 : mid, dy = c.y - a.y, r = Math.min(18, Math.abs(dy) / 2), turn = Math.sign(dy) * r;
            // All lines of one question share the way down and turn off one after another.
            const d = narrow ? ['M', x, a.b, 'V', c.y - 9, 'Q', x, c.y, x + 9, c.y, 'H', c.l]
              : r < 1 ? ['M', a.r, a.y, 'L', c.l, c.y]
                : ['M', a.r, a.y, 'H', x - r, 'Q', x, a.y, x, a.y + turn, 'V', c.y - turn, 'Q', x, c.y, x + r, c.y, 'H', c.l];
            line.setAttribute('d', d.map((v) => (typeof v === 'number' ? round(v) : v)).join(' '));
            line.dataset.way = item.dataset.way;
            lines.append(line);
            const kids = item.querySelector(':scope > .tr-kids');
            if (kids) join(item.firstElementChild, kids);
          }
        };
        join(base, plantNode.querySelector(':scope > .tr-kids'));
        light(plantNode);
      }
      function light(plantNode) {
        const key = path.join('.');
        for (const x of [...plantNode.querySelectorAll('.tr-lines path')]) {
          const on = key === x.dataset.way || key.startsWith(x.dataset.way + '.');
          x.classList.toggle('on', on);
          if (on) x.parentNode.append(x); // drawn last, so nothing covers the chosen way
        }
      }
      const connectAll = () => { for (const x of tree.querySelectorAll('.tr-plant')) connect(x); };
      const watch = window.ResizeObserver ? new ResizeObserver(() => requestAnimationFrame(connectAll)) : null;
      function choose(way) {
        path = way;
        keep();
        mark();
        detail.scrollTop = 0;
        // On small screens the answer covers the lower part, so the leaf moves up.
        if (small.matches) tree.querySelector('.tr-leaf[aria-pressed="true"]').scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
      function mark() {
        const key = path.join('.');
        for (const item of tree.querySelectorAll('.tr-item')) {
          const on = key === item.dataset.way || key.startsWith(item.dataset.way + '.');
          item.classList.toggle('on', on);
          const leaf = item.querySelector(':scope > .tr-leaf');
          if (leaf) leaf.setAttribute('aria-pressed', String(on));
        }
        for (const x of tree.querySelectorAll('.tr-plant')) light(x);
        for (const [id, b] of rootButtons) if (id === path[0] && !query && !whole) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        tell();
      }
      function tell() {
        const leaf = table.list.find((x) => x.key === path.join('.'));
        detail.classList.toggle('empty', !leaf);
        if (!leaf) {
          detail.replaceChildren(el('h4', '', 'How to read it'), el('ol', 'tr-help', [
            'Pick what the problem gives you.', 'Follow the line to the sentence that is true for your problem.', 'The last box names the algorithm. Click it to see why it fits and when it does not.'].map((t) => el('li', '', t))));
          return;
        }
        const [first, ...others] = leaf.node.lessons.filter(([id]) => G.names.has(id));
        const [slug] = C[leaf.id] || [], q = slug && data.problems[slug];
        const n = countOf(first[0]);
        const classic = q && (() => {
          const name = q[0] + '. ' + q[1];
          if (G.vscode) return button('tr-classic', name, () => G.vscode.postMessage({ type: 'practice', slug }));
          const a = el('a', 'tr-classic', name); a.href = 'https://leetcode.com/problems/' + slug + '/'; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
        })();
        detail.replaceChildren(...[
          button('tr-close', 'Close', () => { const b = tree.querySelector('.tr-leaf[aria-pressed="true"]'); path = [path[0]]; keep(); mark(); if (b) b.focus(); }),
          el('p', 'tr-way', leaf.said.map((t) => el('span', '', rich(t)))),
          heading('h4', nameOf(first[0])), p(first[1], 'gd-why'),
          el('div', 'tr-do', [button('main', 'See how it works', () => window.dsaPages.lesson(first[0])), n > 0 && button('', 'Practice · ' + n, () => window.dsaPages.go('practice', first[0]))]),
          q && el('div', 'tr-try', [el('h5', '', 'A typical question'), classic, el('span', 'pr-level l-' + ['easy', 'medium', 'hard'][q[2]], ['Easy', 'Medium', 'Hard'][q[2]])]),
          others.length > 0 && el('div', 'tr-more', [el('h5', '', 'Also worth a look'), el('ol', '', others.map(([id, why]) => el('li', '', G.lessonButton(id, '', why))))]),
          el('div', 'gd-call check', [el('h5', '', 'When this is wrong'), p(leaf.node.check)]),
        ].filter(Boolean));
      }
      function render() {
        const found = query.trim() ? core.search(table, query) : null;
        all.setAttribute('aria-pressed', String(whole && !found));
        said.hidden = !found;
        if (found) said.textContent = found.mode === 'all' ? found.hits.length + (found.hits.length === 1 ? ' branch fits' : ' branches fit') : found.hits.length ? 'No branch has all these words. These come closest, so check the sentences yourself.' : 'No branch uses these words. Pick what the problem gives you and follow the sentences.';
        const only = found && found.hits.length ? found.hits.map((x) => x.key) : null;
        const shown = only ? start.filter(([, id]) => only.some((k) => k.startsWith(id + '.'))) : whole ? start : start.filter(([, id]) => id === path[0]);
        tree.replaceChildren(...shown.map(([, id]) => plant(id, only)));
        if (watch) { watch.disconnect(); watch.observe(tree); } else requestAnimationFrame(connectAll);
        mark();
      }
      input.addEventListener('input', () => { query = input.value; whole = false; render(); });
      const moved = () => { if (root.isConnected) render(); };
      slim.addEventListener('change', moved);
      render();
      root.append(G.head('Pattern tree', 'Which algorithm does this problem want? Start with what you are given and follow the sentences that are true.'),
        el('div', 'tr-bar', [el('div', 'tr-field', [label, input]), all]), first, said, body);
      root.leave = () => { slim.removeEventListener('change', moved); if (watch) watch.disconnect(); };
      return root;
    };
  }
})();
