// The pages of the site around the lessons: home, roadmap, topics, pattern tree, practice and guide.
// All pages live in this one document, each with its own address (#topics, #patterns=array.sub.maxsum), because the VS Code panel can hold only one.
// Loaded last. Text reaches the page through textContent only.
(function () {
  'use strict';

  const G = window.dsaGuide, shell = document.getElementById('shell'), box = document.getElementById('page'), player = window.dsaPlayer;
  if (!G || !box || !player) { delete shell.dataset.page; return; }
  const { el, button, p, names, nameOf, saved, keep } = G;
  const theme = document.getElementById('theme');
  if (['light', 'dark', 'eva'].includes(saved.theme)) theme.value = saved.theme;
  document.documentElement.dataset.theme = theme.value;
  theme.addEventListener('change', () => {
    document.documentElement.dataset.theme = theme.value;
    keep({ theme: theme.value });
  });
  const focus = document.getElementById('walk-focus');
  focus.addEventListener('click', () => {
    const expanded = shell.classList.toggle('walk-wide');
    focus.setAttribute('aria-pressed', String(expanded));
    focus.textContent = expanded ? 'Collapse' : 'Expand';
    focus.closest('section').scrollIntoView({ block: 'nearest' });
  });
  const data = window.DSA_PROBLEMS || { problems: {}, lessons: {}, checked: '' }, practice = window.dsaPractice;
  const total = Object.keys(data.problems).length;
  const spaced = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  const questions = (id) => (data.lessons[id] ? data.lessons[id].q.length : 0);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)'), desk = window.matchMedia('(min-width: 1000px)');
  const still = () => calm.matches;

  /* ---------- switching ---------- */
  const PAGES = { home: ['Home', drawHome], roadmap: ['Roadmap', () => G.drawRoadmap()], topics: ['Topics', drawTopics], patterns: ['Pattern tree', (arg) => window.dsaTree(arg)], practice: ['Practice', drawPractice], guide: ['Guide', drawGuide] };
  const site = document.title;
  const places = {}; // how far each page was scrolled
  let now = null, view = null;
  const address = (page, arg) => '#' + page + (arg ? '=' + encodeURIComponent(arg) : '');
  function read() {
    const m = /^#(\w+)(?:=(.*))?$/.exec(location.hash);
    if (location.hash.length < 2) return { page: 'home', arg: '' };
    if (!m || !Object.prototype.hasOwnProperty.call(PAGES, m[1])) return null;
    let arg = '';
    try { arg = decodeURIComponent(m[2] || ''); } catch (e) { /* a damaged link opens the page itself */ }
    return { page: m[1], arg };
  }
  const scroller = () => (desk.matches ? box : document.scrollingElement);
  function leave() {
    if (now) places[now.page] = scroller().scrollTop;
    if (view && view.leave) view.leave();
    view = null;
  }
  function show(page, arg, back) {
    leave();
    now = { page, arg };
    player.pause();
    shell.dataset.page = page;
    G.refresh();
    view = PAGES[page][1](arg);
    box.replaceChildren(view);
    document.title = page === 'home' ? site : PAGES[page][0] + ' · ' + site;
    mark(page);
    scroller().scrollTop = back ? places[page] || 0 : 0;
    box.focus({ preventScroll: true });
  }
  function mark(page) {
    for (const a of document.querySelectorAll('[data-go]')) if (a.dataset.go === page) a.setAttribute('aria-current', page === 'topics' && !now ? 'true' : 'page'); else a.removeAttribute('aria-current');
  }
  function write(how, page, arg) { try { if (location.hash !== address(page, arg)) history[how](null, '', address(page, arg)); } catch (e) { /* a webview may refuse; the page works without it */ } }
  function go(page, arg) { write('pushState', page, arg); show(page, arg || ''); }
  /** The page changed inside itself: the address follows, without a new entry for Back. */
  function note(page, arg) { if (now) now.arg = arg; write('replaceState', page, arg); }
  // Uses the page's own topic list, so the address, the side list and the notes stay right.
  function lesson(id) {
    if (!names.has(id)) return false;
    const picker = document.getElementById('picker');
    picker.value = id;
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('stage').focus({ preventScroll: true });
    return true;
  }
  window.dsaPages = { go, note, lesson };

  document.addEventListener('viz:lesson', () => {
    leave();
    const was = now;
    now = null;
    box.replaceChildren();
    mark('topics');
    document.title = site;
    if (was && !desk.matches) window.scrollTo(0, 0);
  });
  // The title of a lesson, once it is known.
  new MutationObserver(() => { if (!now) document.title = document.getElementById('title').textContent + ' · ' + site; }).observe(document.getElementById('title'), { childList: true, characterData: true, subtree: true });
  window.addEventListener('hashchange', () => { const x = read(); if (x) show(x.page, x.arg, true); });
  for (const a of document.querySelectorAll('[data-go]')) a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault(); // the VS Code panel does not follow links by itself
    go(a.dataset.go);
  });

  /* ---------- home ---------- */
  function drawHome() {
    const known = G.known(), next = G.core.next(G.stages, known, true);
    const opened = [...G.ids('dsa.seen')].filter((id) => names.has(id)).reverse();
    const kept = [...G.ids('dsa.saved')].filter((id) => names.has(id));
    const last = opened[0];
    const root = el('div', 'hm');
    const first = last ? button('main hm-start', ['Continue', el('span', '', nameOf(last))], () => lesson(last)) : button('main hm-start', ['Start with the first topic', el('span', '', nameOf(next ? next.id : 'linear-search'))], () => lesson(next ? next.id : 'linear-search'));
    const show = demo();
    const door = (page, name, text, note) => { const b = button('hm-door d-' + page, [el('b', '', name), el('span', '', text), el('small', '', note)], () => go(page)); return el('li', '', b); };
    const row = (name, list) => list.length > 0 && el('section', 'hm-row', [el('h3', '', name), G.chips(list)]);
    root.append(...[
      el('section', 'hm-hero', [
        el('div', 'hm-say', [el('h2', '', 'See how algorithms work, one step at a time'),
          p('Each topic has an animation, notes in plain words, C++ code and the LeetCode questions that use it.', 'gd-lead'),
          el('div', 'hm-do', [first, button('', 'How to use this site', () => go('guide'))])]),
        show.node]),
      el('ul', 'hm-doors', [
        door('patterns', 'I have a problem and do not know the algorithm', 'Follow the pattern tree from the words of the problem to the algorithm.', 'Pattern tree'),
        door('roadmap', 'I want to learn in a good order', 'From arrays to flows and geometry. Each stage uses only what came before.', known.size ? G.core.progress(G.stages, known, false).done + ' of ' + names.size + ' understood' : 'Roadmap · ' + G.stages.length + ' stages'),
        door('topics', 'I know what I am looking for', 'All topics, sorted by area, with a filter.', names.size + ' topics'),
        door('practice', 'I want to solve questions', 'Free LeetCode problems, each linked to the topics it uses.', spaced(total) + ' questions')]),
      row('Recently opened', opened.slice(0, 8)), row('Saved', kept.slice(0, 12)),
      el('p', 'hm-tool', ['Have a raw LeetCode test case? ', button('gd-link', 'Draw it', () => { const s = document.getElementById('picker'); s.value = 'case'; s.dispatchEvent(new Event('change', { bubbles: true })); }), ' to see the array, tree, graph or grid.']),
    ].filter(Boolean));
    root.leave = show.stop;
    return root;
  }
  // A small binary search that runs by itself. The numbers come from the search, not from a script.
  function demo() {
    const a = [3, 7, 12, 18, 25, 31, 44, 58, 63, 79, 86], goal = 63, steps = [];
    let lo = 0, hi = a.length - 1;
    steps.push({ lo, hi, mid: -1, say: 'Where is ' + goal + '? The numbers are sorted.' });
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, x = a[mid];
      if (x === goal) { steps.push({ lo, hi, mid, done: true, say: x + ' is the one. Found after looking at ' + (steps.length + 1 >> 1) + ' of ' + a.length + ' numbers.' }); break; }
      steps.push({ lo, hi, mid, say: 'Look in the middle: ' + x + ' is too ' + (x < goal ? 'small' : 'large') + '.' });
      const gone = x < goal ? mid - lo + 1 : hi - mid;
      if (x < goal) lo = mid + 1; else hi = mid - 1;
      steps.push({ lo, hi, mid: -1, say: gone + ' numbers cannot be it. Drop them all at once.' });
    }
    const cells = a.map((x) => el('li', '', String(x)));
    const say = el('p', 'dm-say'), track = el('div', 'dm-track', [el('span', 'dm-span'), el('ol', '', cells)]);
    const stopper = button('dm-stop', 'Pause', () => { if (timer) halt(); else { play(); } });
    const node = el('figure', 'dm', [track, say, el('figcaption', '', [button('gd-link', 'Open binary search', () => lesson('binary-search')), stopper])]);
    node.setAttribute('aria-label', 'Example: binary search');
    node.style.setProperty('--n', a.length);
    let at = 0, timer = 0;
    function draw() {
      const s = steps[at];
      cells.forEach((c, i) => { c.className = i === s.mid ? (s.done ? 'hit' : 'mid') : i < s.lo || i > s.hi ? 'gone' : ''; });
      node.style.setProperty('--lo', s.lo);
      node.style.setProperty('--len', s.hi - s.lo + 1);
      say.textContent = s.say;
    }
    function tick() { at = (at + 1) % steps.length; draw(); timer = setTimeout(tick, steps[at].done ? 4200 : 2100); }
    function play() { stopper.textContent = 'Pause'; timer = setTimeout(tick, 1500); }
    function halt() { clearTimeout(timer); timer = 0; stopper.textContent = 'Play'; }
    if (still()) { at = steps.length - 1; stopper.textContent = 'Play'; } else play();
    draw();
    return { node, stop: () => clearTimeout(timer) };
  }

  /* ---------- topics ---------- */
  const groups = [];
  for (const g of document.querySelectorAll('#picker optgroup')) groups.push([g.label, Array.from(g.children, (o) => o.value)]);
  const essential = new Set(G.stages.flatMap((s) => G.core.lessonsOf(s, true).map((l) => l.id)));
  function drawTopics() {
    const known = G.known(), kept = G.ids('dsa.saved');
    const KINDS = [['all', 'All', () => true], ['core', 'Essential', (id) => essential.has(id)], ['q', 'With questions', (id) => questions(id) > 0], ['todo', 'Not understood yet', (id) => !known.has(id)], ['saved', 'Saved', (id) => kept.has(id)]];
    let kind = KINDS.some((k) => k[0] === saved.topics) ? saved.topics : 'all';
    const input = el('input');
    input.type = 'search'; input.id = 'tp-find'; input.placeholder = 'Part of a name'; input.autocomplete = 'off'; input.spellcheck = false;
    const label = el('label', '', 'Filter'); label.htmlFor = 'tp-find';
    const count = el('p', 'tr-said'); count.setAttribute('role', 'status');
    const tabs = el('div', 'gd-toggle', KINDS.map(([id, name]) => { const b = button('', name, () => { kind = id; keep({ topics: id }); draw(); }); b.dataset.id = id; return b; }));
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Topics shown');
    const sections = groups.map(([name, list]) => {
      const rows = list.map((id) => { const b = G.lessonButton(id, ''); const n = questions(id); if (n) b.append(el('small', 'tp-n', n + (n === 1 ? ' question' : ' questions'))); const li = el('li', '', b); li.dataset.id = id; return li; });
      const note = el('small'), node = el('section', 'tp-group', [el('h3', '', [name, note]), el('ol', '', rows)]);
      const jump = button('gd-link', name, () => { node.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }); });
      return { rows, note, node, jump };
    });
    const index = el('nav', 'tp-index', sections.map((s) => s.jump));
    index.setAttribute('aria-label', 'Areas');
    function draw() {
      const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean), test = KINDS.find((k) => k[0] === kind)[2];
      let sum = 0;
      for (const b of tabs.children) b.setAttribute('aria-pressed', String(b.dataset.id === kind));
      for (const s of sections) {
        let n = 0;
        for (const li of s.rows) { const name = (nameOf(li.dataset.id) + ' ' + li.dataset.id).toLowerCase(); li.hidden = !(test(li.dataset.id) && words.every((w) => name.includes(w))); if (!li.hidden) n++; }
        s.note.textContent = String(n); s.node.hidden = s.jump.hidden = !n; sum += n;
      }
      count.textContent = sum ? sum + (sum === 1 ? ' topic' : ' topics') : kind === 'saved' && !words.length ? 'Nothing saved yet. Press "Save" on a topic to find it here.' : 'No topic fits. Try a shorter word, or choose "All".';
    }
    input.addEventListener('input', draw);
    draw();
    return el('div', 'tp', [G.head('Topics', 'Every topic of the site. A full mark means understood, a half one means opened.'), el('div', 'tr-bar', [el('div', 'tr-field', [label, input]), tabs]), count, index, ...sections.map((s) => s.node)]);
  }

  /* ---------- practice ---------- */
  const uses = new Map(); // problem: the lessons it uses, main ideas first
  for (const [id, x] of Object.entries(data.lessons)) for (const [slug, fit] of x.q) { if (!uses.has(slug)) uses.set(slug, []); uses.get(slug).push([id, fit]); }
  for (const list of uses.values()) list.sort((a, b) => b[1] - a[1]);
  const LEVELS = ['Easy', 'Medium', 'Hard'];
  const everything = Object.entries(data.problems).map(([slug, [number, title, rank]]) => ({ slug, number, title, rank, level: LEVELS[rank], how: '' })).sort((a, b) => Number(a.number) - Number(b.number));
  const pick = { text: '', level: '', state: '' };
  function drawPractice(arg) {
    let topic = questions(arg) ? arg : '', most = 60, chosen = null;
    const field = (id, name, x) => { x.id = id; const l = el('label', '', name); l.htmlFor = id; return el('div', 'tr-field', [l, x]); };
    const choice = (list, value) => { const s = el('select'); s.append(...list.map(([v, t]) => new Option(t, v))); s.value = value; return s; };
    const input = el('input'); input.type = 'search'; input.placeholder = 'Number or title'; input.autocomplete = 'off'; input.spellcheck = false; input.value = pick.text;
    const topics = choice([['', 'All topics']], '');
    for (const [name, list] of groups) { const own = list.filter(questions); if (!own.length) continue; const g = el('optgroup'); g.label = name; g.append(...own.map((id) => new Option(nameOf(id) + ' (' + questions(id) + ')', id))); topics.append(g); }
    topics.value = topic;
    const level = choice([['', 'Any difficulty'], ...LEVELS.map((l) => [l, l])], pick.level), state = choice([['', 'Solved or not'], ['todo', 'Not solved'], ['done', 'Solved']], pick.state);
    const count = el('p', 'tr-said'); count.setAttribute('role', 'status');
    const list = el('ol', 'pr-list pp-list'), more = button('', 'Show more', () => { if (chosen) { fresh(); return; } const old = list.children.length; most += 120; draw(); const next = list.children[old]; if (next) next.querySelector('.pr-open').focus(); });
    const open = button('gd-link', '', () => lesson(topic));
    const one = button('main', 'Pick one for me', () => { const a = fits().filter((q) => !practice.done(q.slug)); if (a.length) { chosen = a[Math.floor(Math.random() * a.length)].slug; draw(); list.firstChild.querySelector('.pr-open').focus(); } });
    const fits = () => {
      const words = pick.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const own = topic && new Map(data.lessons[topic].q.map(([slug, fit, how]) => [slug, { fit, how }]));
      return everything.filter((q) => (!own || own.has(q.slug)) && (!pick.level || q.level === pick.level) && (!pick.state || practice.done(q.slug) === (pick.state === 'done')) && words.every((w) => (/^\d+$/.test(w) ? q.number === w || q.title.includes(w) : q.title.toLowerCase().includes(w))))
        .map((q) => (own ? { ...q, how: own.get(q.slug).how, main: own.get(q.slug).fit } : q)).sort((a, b) => (own ? b.main - a.main || a.rank - b.rank : 0));
    };
    const chipsOf = (q) => {
      const chip = ([id, fit]) => { const b = button('pp-topic' + (fit ? ' main-idea' : ''), nameOf(id).split(' · ')[0], () => lesson(id), nameOf(id) + (fit ? ', main idea' : ', one part of the solution')); b.title = nameOf(id); return b; };
      // The names give the approach away, so they stay closed until they are wanted.
      return el('details', 'pr-how', [el('summary', '', topic ? 'How it is used' : 'Show the topics'), q.how && el('p', '', q.how), el('div', 'pp-topics', uses.get(q.slug).map(chip))]);
    };
    const redraw = (slug) => { draw(); const b = list.querySelector('[data-tick="' + slug + '"]'); if (b) b.focus(); };
    function draw() {
      const all = fits(), solved = all.filter((q) => practice.done(q.slug)).length;
      const picked = chosen && all.find((q) => q.slug === chosen), seen = picked ? [picked] : all.slice(0, most);
      count.textContent = picked ? 'Picked from ' + spaced(all.length) + '. Open the topics only when you are stuck.' : all.length ? spaced(all.length) + (all.length === 1 ? ' question' : ' questions') + (solved ? ', ' + solved + ' solved' : '') : 'No question fits. Change the topic or the difficulty.';
      list.replaceChildren(...seen.map((q) => practice.row(q, redraw, chipsOf(q))));
      more.hidden = !picked && all.length <= most;
      more.textContent = picked ? 'Back to the list' : 'Show more';
      one.disabled = !all.some((q) => !practice.done(q.slug));
      one.firstChild.data = picked ? 'Another one' : 'Pick one for me';
      open.hidden = !topic;
      if (topic) open.textContent = 'Open the topic ' + nameOf(topic);
    }
    const fresh = () => { most = 60; chosen = null; draw(); };
    input.addEventListener('input', () => { pick.text = input.value; fresh(); });
    level.addEventListener('change', () => { pick.level = level.value; fresh(); });
    state.addEventListener('change', () => { pick.state = state.value; fresh(); });
    topics.addEventListener('change', () => { topic = topics.value; note('practice', topic); fresh(); });
    draw();
    return el('div', 'pp', [G.head('Practice', 'Free LeetCode problems only, checked against LeetCode on ' + data.checked + '. Tick what you have solved.'),
      el('div', 'tr-bar', [field('pp-find', 'Find', input), field('pp-topic', 'Topic', topics), field('pp-level', 'Difficulty', level), field('pp-state', 'Status', state), one]), el('div', 'pp-line', [count, open]), list, more]);
  }

  /* ---------- guide ---------- */
  function drawGuide(arg) {
    const part = G.PARTS.find((x) => x[0] === arg) || G.PARTS[0];
    const nav = el('nav', 'gd-side', G.PARTS.map(([id, name]) => { const b = button('', name, () => go('guide', id === 'start' ? '' : id)); if (id === part[0]) b.setAttribute('aria-current', 'page'); return b; }));
    nav.setAttribute('aria-label', 'Parts of the guide');
    return el('div', 'gd-book', [nav, part[2]()]);
  }

  /* ---------- messages from the extension ---------- */
  // It sends each message twice, because the page may still be loading at the first one.
  let last = { id: '', at: -Infinity };
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object' || d.type !== 'lesson' || typeof d.id !== 'string' || !names.has(d.id)) return;
    const t = performance.now();
    if (d.id === last.id && t - last.at < 3000) return;
    last = { id: d.id, at: t };
    lesson(d.id);
  });

  const first = read();
  if (first) show(first.page, first.arg); else { delete shell.dataset.page; mark('topics'); document.title = document.getElementById('title').textContent + ' · ' + site; }
})();
