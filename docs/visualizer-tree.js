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
    let query = '';

    return function draw(arg) {
      let path = core.follow(F, arg);
      const root = el('div', 'tr'), page = document.getElementById('page');
      const input = el('input');
      input.type = 'search'; input.id = 'tr-find'; input.placeholder = 'contiguous, k-th, palindrome …'; input.autocomplete = 'off'; input.spellcheck = false; input.value = query;
      const label = el('label', '', 'Or type words from the problem');
      label.htmlFor = 'tr-find';
      const said = el('p', 'tr-said');
      said.setAttribute('role', 'status');
      const trail = el('nav', 'tr-trail'), view = el('div', 'tr-view');
      trail.setAttribute('aria-label', 'Your way so far');
      const nodeAt = (way) => (way.length ? F[way[way.length - 1]] : F.start);
      const wordFor = (way) => {
        if (!way.length) return 'Clues';
        const id = way[way.length - 1];
        return way.length === 1 ? ROOTS[id] : nodeAt(way.slice(0, -1)).options.find((o) => o[1] === id)[0];
      };
      function open(way) {
        path = way;
        query = input.value = '';
        window.dsaPages.note('patterns', path.join('.') || 'clues');
        render();
        view.lastElementChild.querySelector('h4').focus({ preventScroll: true });
      }

      /* One card. A leaf also names its algorithm. */
      function card(way, text, small, chosen) {
        const next = nodeAt(way), leaf = !next.options;
        const b = button('tr-card' + (leaf ? ' leaf' : ''), [el('span', 'tr-text', [el('b', '', rich(text)), small && el('span', '', rich(small))]), !leaf && el('i', '', '›')], () => open(way));
        if (chosen) b.setAttribute('aria-current', 'true');
        return el('li', '', b);
      }
      function level(way, chosen) {
        const node = nodeAt(way), title = el('h4', '', node.ask);
        title.tabIndex = -1;
        return el('section', 'tr-level' + (way.length ? '' : ' first'), [title, el('ol', 'tr-cards', node.options.map(([text, to]) => {
          const next = way.concat(to), small = way.length ? !F[to].options && nameOf(F[to].lessons[0][0]) : text;
          return card(next, way.length ? text : ROOTS[to], small, to === chosen);
        }))]);
      }
      function answer(leaf) {
        const [first, ...others] = leaf.node.lessons.filter(([id]) => G.names.has(id));
        const [slug] = C[leaf.id] || [], q = slug && data.problems[slug], n = countOf(first[0]);
        const classic = q && (() => {
          const name = q[0] + '. ' + q[1];
          if (G.vscode) return button('tr-classic', name, () => G.vscode.postMessage({ type: 'practice', slug }));
          const a = el('a', 'tr-classic', name); a.href = 'https://leetcode.com/problems/' + slug + '/'; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
        })();
        const title = heading('h4', nameOf(first[0]));
        title.tabIndex = -1;
        return el('section', 'tr-answer', [
          el('div', 'tr-main', [title, p(first[1], 'gd-why'),
            el('div', 'tr-do', [button('main', 'See how it works', () => window.dsaPages.lesson(first[0])), n > 0 && button('ls-link', 'Practice · ' + n, () => window.dsaPages.go('practice', first[0]))]),
            el('div', 'gd-call check', [el('h5', '', 'When this is wrong'), p(leaf.node.check)])]),
          el('div', 'tr-also', [
            q && el('div', 'tr-try', [el('h5', '', 'A typical question'), classic, el('span', 'pr-level l-' + ['easy', 'medium', 'hard'][q[2]], ['Easy', 'Medium', 'Hard'][q[2]])]),
            others.length > 0 && el('div', 'tr-more', [el('h5', '', 'Also worth a look'), el('ol', '', others.map(([id, why]) => el('li', '', G.lessonButton(id, '', why))))])])]);
      }

      /* The parents stay above their children while both fit the window. Otherwise the children get all of it. */
      const over = () => page.scrollHeight > page.clientHeight + 1 || document.documentElement.scrollHeight > window.innerHeight + 1;
      function settle() {
        if (!root.isConnected) return;
        const above = view.children.length > 1 && view.firstElementChild, below = view.lastElementChild;
        below.classList.toggle('hung', Boolean(above)); // its spacing counts in the measurement
        root.classList.remove('tight', 'tiny');
        if (above) above.hidden = false;
        if (above && over()) { above.hidden = true; below.classList.remove('hung'); }
        if (over()) root.classList.add('tight');
        if (over()) root.classList.add('tiny');
        const from = above && !above.hidden && above.querySelector('[aria-current]');
        below.classList.remove('stem');
        if (!from) return;
        const r = from.getBoundingClientRect(), v = below.getBoundingClientRect();
        const clear = ![...above.querySelectorAll('.tr-card')].some((c) => { const k = c.getBoundingClientRect(); return k.top > r.bottom && k.left < r.right && k.right > r.left; });
        below.classList.toggle('stem', clear); // no line through another card
        below.style.setProperty('--from', (r.left + r.right) / 2 - v.left + 'px');
      }
      function render() {
        const found = query.trim() ? core.search(table, query) : null;
        said.hidden = !found;
        root.classList.toggle('found', Boolean(found));
        root.classList.toggle('deep', path.length > 0 && !found);
        if (found) {
          const seen = new Set(), hits = found.hits.filter((x) => !seen.has(x.id) && seen.add(x.id)), most = hits.slice(0, 9);
          said.textContent = found.mode === 'all' ? (hits.length === 1 ? 'One method fits' : hits.length + ' methods fit') + (hits.length > most.length ? '. The first ' + most.length + ' are shown: one more word narrows it down.' : '') : hits.length ? 'No method has all these words. These come closest.' : 'No method uses these words. Choose what the problem gives you instead.';
          trail.hidden = true;
          view.replaceChildren(hits.length ? el('section', 'tr-level', el('ol', 'tr-cards', most.map((x) => {
            const last = x.said[x.said.length - 1], ask = x.asks[x.asks.length - 1];
            return card(x.path, nameOf(x.node.lessons[0][0]), /^(yes|no)\b/i.test(last) ? ask + ' ' + last : last);
          }))) : level([]));
          settle();
          return;
        }
        trail.hidden = false;
        trail.replaceChildren(button('ls-link', 'Pattern tree', () => window.dsaPages.go('patterns')), ...[[], ...path.map((x, i) => path.slice(0, i + 1))].map((way) => {
          if (way.length === path.length) { const here = el('span', '', rich(wordFor(way))); here.setAttribute('aria-current', 'step'); return here; }
          return button('ls-link', rich(wordFor(way)), () => open(way));
        }));
        const leaf = !nodeAt(path).options && table.list.find((x) => x.key === path.join('.'));
        view.replaceChildren(...[path.length > 0 && level(path.slice(0, -1), path[path.length - 1]), leaf ? answer(leaf) : level(path)].filter(Boolean));
        settle();
      }
      input.addEventListener('input', () => { query = input.value; render(); });
      window.addEventListener('resize', settle);
      const top = G.head('Find by problem clues', 'Choose what is true for your problem, one step at a time.');
      top.append(el('div', 'tr-field', [label, input]));
      render();
      root.append(top, trail, said, view);
      // Measured as soon as the page holds it, before the first picture is drawn.
      queueMicrotask(settle);
      root.leave = () => window.removeEventListener('resize', settle);
      return root;
    };
  }
})();
