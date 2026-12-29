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
  else if (document.body.matches('.vscode-dark, .vscode-high-contrast:not(.vscode-high-contrast-light)')) theme.value = 'dark'; // Inside VS Code: start in its brightness
  document.documentElement.dataset.theme = theme.value;
  theme.addEventListener('change', () => {
    document.documentElement.dataset.theme = theme.value;
    keep({ theme: theme.value });
  });
  const data = window.DSA_PROBLEMS || { problems: {}, lessons: {}, checked: '' }, practice = window.dsaPractice;
  const total = Object.keys(data.problems).length;
  const spaced = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  const questions = (id) => (data.lessons[id] ? data.lessons[id].q.length : 0);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)'), desk = window.matchMedia('(min-width: 1000px)');
  const still = () => calm.matches;

  /* ---------- switching ---------- */
  const PAGES = { home: ['Home', drawHome], roadmap: ['Roadmap', (arg) => G.drawRoadmap(arg)], topics: ['Topics', drawTopics], patterns: ['Pattern tree', (arg) => window.dsaTree(arg)], practice: ['Practice', drawPractice], guide: ['Guide', drawGuide] };
  const site = 'Lodestar', route = window.dsaRoute;
  const places = {}; // how far each page was scrolled
  let now = null, view = null;
  const address = (page, arg) => '#' + page + (arg ? '=' + encodeURIComponent(arg) : '');
  function read() {
    const at = route.read(), m = /^#(\w+)(?:=(.*))?$/.exec(at);
    if (at.length < 2) return { page: 'home', arg: '' };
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
    box.replaceChildren(view, ...(page === 'home' ? [siteFooter()] : []));
    document.title = page === 'home' ? site : PAGES[page][0] + ' · ' + site;
    mark(page);
    scroller().scrollTop = back ? places[page] || 0 : 0;
    box.focus({ preventScroll: true });
  }
  function mark(page) {
    for (const a of document.querySelectorAll('[data-go]')) if (a.dataset.go === page) a.setAttribute('aria-current', page === 'topics' && !now ? 'true' : 'page'); else a.removeAttribute('aria-current');
  }
  function write(how, page, arg) { route.write(how, address(page, arg)); }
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
    document.title = document.getElementById('title').textContent + ' · ' + site;
    if (was && !desk.matches) window.scrollTo(0, 0);
  });
  // The title of a lesson, once it is known.
  new MutationObserver(() => { if (!now) document.title = document.getElementById('title').textContent + ' · ' + site; }).observe(document.getElementById('title'), { childList: true, characterData: true, subtree: true });
  route.listen(() => { const x = read(); if (x) show(x.page, x.arg, true); });
  for (const a of document.querySelectorAll('[data-go]')) a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault(); // the VS Code panel does not follow links by itself
    go(a.dataset.go);
  });

  /* ---------- home ---------- */
  function draw(kind) { // the drawing board for the visitor's own test case
    const pick = document.getElementById('picker');
    pick.value = kind;
    pick.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function siteFooter() {
    const { github, linkedin, extension } = window.dsaSite;
    const to = (text, address) => {
      if (!address) return null;
      const a = el('a', 'ls-link', text);
      a.href = address; a.target = '_blank'; a.rel = 'noopener noreferrer';
      return a;
    };
    const at = (text, page, arg) => button('ls-link', text, () => go(page, arg));
    const part = (title, links) => el('section', '', [el('h3', '', title), el('ul', '', links.filter(Boolean).map((x) => el('li', '', x)))]);
    return el('footer', 'site-footer', el('div', 'sf-in', [
      el('div', 'sf-about', [el('b', '', site), p('Data structures and algorithms you can watch, one step at a time. Free and open source.')]),
      part('Learn', [at('Roadmap', 'roadmap'), at('Topics', 'topics'), at('Pattern tree', 'patterns'), at('Practice', 'practice')]),
      part('Tools', [at('Input limits', 'guide', 'limits'), at('Complexity', 'guide', 'cost'), at('C++ reference', 'guide', 'cpp'), button('ls-link', 'Draw a test case', () => draw('case'))]),
      part('Project', [to('GitHub', github), to('VS Code extension', extension), to('Report a problem', github && github + '/issues'), at('Site guide', 'guide')]),
      el('p', 'sf-end', ['© 2026 Aryan Mori · MIT licence', to('LinkedIn', linkedin)].filter(Boolean))
    ]));
  }
  function drawHome() {
    const known = G.known(), next = G.core.next(G.stages, known, true);
    const opened = [...G.ids('dsa.seen')].filter((id) => names.has(id)).reverse();
    const kept = [...G.ids('dsa.saved')].filter((id) => names.has(id));
    const last = opened[0];
    const root = el('div', 'hm');

    const startId = last && !known.has(last) ? last : next?.id || last || 'linear-search';
    const star = window.createLodestar({ el, root });
    const quick = (symbol, title, text, action) => button('ls-route', [
      window.loadStar.icon(symbol), el('span','',[el('b','',title),el('span','',text)]), el('i','',[el('u','','Open'),' →'])
    ],action);
    const library=el('dialog','home-library');
    library.setAttribute('aria-label','Recent and saved lessons');
    library.append(button('library-close','Close',()=>library.close()));
    for(const [label,list] of [['Recently opened',opened.slice(0,8)],['Saved',kept]]){
      if(list.length)library.append(el('section','hm-row',[el('h3','',label),G.chips(list)]));
    }
    const prep = button('ls-prep',[el('b','','Interview prep'),el('span','','Revisit saved lessons and test your recall'),el('i','','→')],()=>{
      const id = kept[0] || last || startId;
      lesson(id);
      window.loadStar.openQuiz();
    });
    // A few understood lessons a day, taken in turn.
    const learnt=[...known].filter(id=>names.has(id)), day=Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);
    const today=learnt.length>3?[0,1,2].map(i=>learnt[(day*3+i)%learnt.length]):learnt;
    const review=today.length&&el('div','ls-review',[el('b','','Review today'),...today.map(id=>button('ls-link',nameOf(id).split(' · ')[0],()=>{lesson(id);window.loadStar.openQuiz();},'Review '+nameOf(id)))]);
    root.append(...[
      el('section','ls-intro',[
        el('div','ls-copy',[
          el('small','ls-eyebrow','Data structures & algorithms'),
          el('h2','',['Follow the logic.',el('em','','Step by step.')]),
          p('Watch an algorithm run, trace the C++ and try it on a real problem.','gd-lead'),
          el('div','hm-do',[button('main hm-start',last?(startId===last?'Continue learning':'Next lesson'):'Start learning',()=>lesson(startId)),button('ls-link','Browse '+names.size+' topics',()=>go('topics'))]),
          last && el('span','ls-recent',[(startId===last?'Resume · ':'Up next · ')+nameOf(startId),
            known.size ? '  ·  '+known.size+' understood' : ''])
        ]), star.node]),
      el('section','ls-paths',[
        quick('roadmap','Roadmap',G.stages.length+' stages in a suggested order',()=>go('roadmap')),
        quick('trees','Pattern tree','Find the right method',()=>go('patterns')),
        quick('practice','Practice',spaced(total)+' free LeetCode problems',()=>go('practice'))
      ]),
      el('section','ls-tools',[
        el('h3','','DSA tools'),
        button('ls-link',[window.loadStar.icon('ranges'),'Check input limits'],()=>go('guide','limits')),
        button('ls-link',[window.loadStar.icon('numbers'),'Explore complexity'],()=>go('guide','cost')),
        button('ls-link',[window.loadStar.icon('code'),'C++ reference'],()=>go('guide','cpp')),
        button('ls-link',[window.loadStar.icon('graphs'),'Draw a test case'],()=>{
          draw('case');
        })
      ]),
      library,
      el('div','ls-footer',[review||prep,(opened.length||kept.length) && button('ls-link','Recent & saved',()=>library.showModal())])
    ].filter(Boolean));
    root.leave=()=>{if(library.open)library.close();star.stop();};
    return root;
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
    // Problems whose main idea is an understood lesson come first.
    const known = G.known(), ready = (q) => Number(known.size > 0 && uses.get(q.slug).some(([id, main]) => main && known.has(id)));
    const fits = () => {
      const words = pick.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const own = topic && new Map(data.lessons[topic].q.map(([slug, fit, how]) => [slug, { fit, how }]));
      return everything.filter((q) => (!own || own.has(q.slug)) && (!pick.level || q.level === pick.level) && (!pick.state || practice.done(q.slug) === (pick.state === 'done')) && words.every((w) => (/^\d+$/.test(w) ? q.number === w || q.title.includes(w) : q.title.toLowerCase().includes(w))))
        .map((q) => (own ? { ...q, how: own.get(q.slug).how, main: own.get(q.slug).fit } : q)).sort((a, b) => (own ? b.main - a.main || a.rank - b.rank : ready(b) - ready(a) || (ready(a) ? a.rank - b.rank : 0)));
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
      count.textContent = picked ? 'Picked from ' + spaced(all.length) + '. Open the topics only when you are stuck.' : all.length ? spaced(all.length) + (all.length === 1 ? ' question' : ' questions') + (solved ? ', ' + solved + ' solved' : '') + (!topic && ready(all[0]) ? '. First those from lessons you understood.' : '') : 'No question fits. Change the topic or the difficulty.';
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
