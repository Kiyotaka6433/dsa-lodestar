'use strict';
(() => {
  const vs = acquireVsCodeApi(), $ = (id) => document.getElementById(id), root = $('view');
  const NS = 'http://www.w3.org/2000/svg', MIN = 60000;
  const post = (type, more) => vs.postMessage({ type, ...more });
  const saved = vs.getState() || {};
  let S = null, screen = 'setup', shown = null, busy = null, clockEls = null, askedAt = 0, jump = false;
  // The draft lives in the page, so a redraw never loses what was chosen.
  const D = { picks: [], minutes: 90, custom: false, source: 'search', q: '', counts: { Easy: 1, Medium: 2, Hard: 1 }, topic: '', ...saved };
  const keep = () => vs.setState({ picks: D.picks, minutes: D.minutes, custom: D.custom, source: D.source, counts: D.counts, topic: D.topic });
  const F = { seq: 0, items: null, error: '', wait: false, timer: 0, note: '', rolling: false };

  // ---------- small helpers ----------
  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'on') for (const [e, f] of Object.entries(v)) n.addEventListener(e, f);
      else if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k === 'value') n.value = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.flat().filter((x) => x != null && x !== false));
    return n;
  }
  function svg(tag, attrs = {}, ...kids) { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids); return n; }
  const button = (text, key, fn, cls = '', more = {}) => el('button', { type: 'button', class: `btn ${cls}`, 'data-k': key, on: { click: fn }, ...more }, text);
  const two = (n) => String(n).padStart(2, '0');
  function clock(ms, up) { const s = up ? Math.ceil(ms / 1000) : Math.floor(ms / 1000), h = Math.floor(s / 3600); return `${h ? h + ':' : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; }
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const letter = (i) => String.fromCharCode(65 + i);
  let drawnAt = 0; // a new width needs a new timeline
  addEventListener('resize', () => { if (screen !== 'setup' && root.clientWidth !== drawnAt) render(); });
  const now = () => Date.now() + (S?.skew || 0);
  const when = (ms) => new Date(ms).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  let noticeTimer;
  function notice(text, bad) { const n = $('notice'); clearTimeout(noticeTimer); n.textContent = text; n.className = 'notice' + (bad ? ' err' : ''); n.hidden = !text; if (text && !bad) noticeTimer = setTimeout(() => { n.hidden = true; }, 12000); }

  /** Redraws the page and puts the keyboard focus back where it was. */
  function render() {
    if (!S) return;
    const a = document.activeElement, key = a?.dataset?.k, sel = a?.selectionStart, top = scrollY;
    if (S.active) screen = 'running'; else if (screen === 'running') screen = 'setup';
    clockEls = null; drawnAt = root.clientWidth;
    const c = screen === 'result' && S.history.find((x) => x.id === shown);
    if (screen === 'result' && !c) screen = 'setup';
    root.replaceChildren(...(S.error ? broken() : screen === 'running' ? running(S.active) : c ? result(c) : setup()));
    tick();
    const back = key && [...root.querySelectorAll('[data-k]')].find((x) => x.dataset.k === key);
    if (back) { if (back.disabled) back.closest('[data-group]')?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); else { back.focus({ preventScroll: true }); if (sel != null && back.setSelectionRange) try { back.setSelectionRange(sel, sel); } catch { /* number field */ } } }
    scrollTo(0, top);
  }
  function go(to, id) { screen = to; shown = id; render(); scrollTo(0, 0); root.focus({ preventScroll: true }); }
  function head(kicker, title, lead) { $('kicker').textContent = kicker; $('title').textContent = title; $('lead').textContent = lead; }
  function broken() {
    head('Contest mode', 'Contest', '');
    return [el('section', { class: 'card' }, el('h2', { text: 'The contest file cannot be read' }), el('p', { text: S.error }), button('Try again', 'retry', () => post('ready'), 'primary'))];
  }

  // ---------- setup ----------
  const has = (slug) => D.picks.some((p) => p.slug === slug);
  function add(q) {
    if (has(q.slug) || q.premium) return;
    if (D.picks.length >= S.max) return notice(`A contest has at most ${S.max} problems. Remove one first.`, true);
    D.picks.push({ slug: q.slug, id: q.id, title: q.title, difficulty: q.difficulty, points: S.points[q.difficulty] });
    changed();
  }
  function changed() { notice(''); keep(); render(); }
  function move(i, by) { const j = i + by; if (j < 0 || j >= D.picks.length) return; [D.picks[i], D.picks[j]] = [D.picks[j], D.picks[i]]; changed(); root.querySelector(`[data-k="${by < 0 ? 'up' : 'down'}-${D.picks[j].slug}"]:not(:disabled)`)?.focus(); }
  function qRow(q) {
    const mine = S.local.find((x) => x.slug === q.slug), on = has(q.slug), solved = S.solved.includes(q.slug);
    return el('li', {}, el('button', { type: 'button', class: 'pick', 'data-k': 'q-' + q.slug, disabled: q.premium, 'aria-pressed': String(on), title: q.premium ? 'LeetCode Premium problems are not public' : on ? 'Remove from the set' : 'Add to the set', on: { click: () => { if (on) { D.picks = D.picks.filter((p) => p.slug !== q.slug); changed(); } else add(q); } } },
      el('span', { class: 'mark', 'aria-hidden': 'true', text: q.premium ? '' : on ? '−' : '+' }), el('span', { class: 'name', text: `${q.id}. ${q.title}` }),
      el('span', { class: 'tags' }, solved && el('span', { class: 'good', text: 'solved' }), mine?.work && el('span', { title: 'Your code stays as it is', text: 'has your code' }), q.premium && el('span', { text: 'Premium, unavailable' }), el('span', { class: q.difficulty, text: q.difficulty }))));
  }
  const rows = (list) => el('ul', { class: 'list', 'data-group': '' }, list.map(qRow));
  const matches = (q) => { const t = q.toLowerCase(); return S.local.filter((p) => p.id === t || `${p.id}. ${p.title}`.toLowerCase().includes(t)).sort((a, b) => (b.id === t) - (a.id === t)); };
  function results() {
    const q = D.q.trim();
    if (!q) return [S.local.length ? el('p', { class: 'muted', text: 'Type a number or a name. Recently opened:' }) : el('p', { class: 'muted', text: 'Type a problem number or a name, for example 200 or islands.' }), rows(S.local.slice(0, 6))];
    const mine = matches(q), rest = (F.items || []).filter((x) => !mine.some((y) => y.slug === x.slug)), exact = rest.filter((x) => x.id === q);
    const all = [...exact, ...mine, ...rest.filter((x) => x.id !== q)].slice(0, 40);
    return [F.error && el('p', { class: 'warn', role: 'status', text: F.error }), F.wait && el('p', { class: 'muted', text: 'Searching LeetCode' }), all.length ? rows(all) : !F.wait && !F.error && el('p', { class: 'muted', text: 'No problem matches. Check the number or try another word.' })];
  }
  function typed(v) {
    D.q = v; clearTimeout(F.timer);
    const q = v.trim(), seq = ++F.seq; // older answers no longer match F.seq
    F.items = null; F.error = ''; F.wait = !!q;
    if (q) F.timer = setTimeout(() => post('search', { q, seq }), 300);
    $('results')?.replaceChildren(...results().filter(Boolean));
  }
  function source() {
    if (D.source === 'local') return S.local.length ? [rows(S.local)] : [el('p', { class: 'empty', text: 'No problems opened yet. Search for one, or use Surprise me.' })];
    if (D.source === 'due') return S.due.length ? [rows(S.due)] : [el('p', { class: 'empty', text: 'Nothing is due for review today.' })];
    if (D.source === 'surprise') {
      const step = (d, by) => { D.counts[d] = Math.min(S.max, Math.max(0, D.counts[d] + by)); keep(); render(); }, n = Object.values(D.counts).reduce((a, b) => a + b, 0), free = S.max - D.picks.length;
      return [el('p', { class: 'muted', text: 'Random problems you have not solved yet.' }),
        el('div', { class: 'steppers' }, Object.keys(S.points).map((d) => el('div', { class: 'stepper', role: 'group', 'aria-label': `${d} problems`, 'data-group': '' }, el('span', { class: d, text: d }), el('div', { class: 'row' }, button('−', 'less-' + d, () => step(d, -1), 'small', { 'aria-label': `One ${d} less`, disabled: !D.counts[d] }), el('b', { 'aria-live': 'polite', text: D.counts[d] }), button('+', 'more-' + d, () => step(d, 1), 'small', { 'aria-label': `One ${d} more`, disabled: n >= S.max }))))),
        el('label', { class: 'topic' }, 'Topic', el('select', { 'data-k': 'topic', on: { change: (e) => { D.topic = e.target.value; keep(); } } }, el('option', { value: '', text: 'Any topic' }), S.topics.map(([v, t]) => { const o = el('option', { value: v, text: t }); o.selected = v === D.topic; return o; }))),
        button(F.rolling ? 'Choosing' : `Add ${plural(n, 'problem')}`, 'roll', () => { F.rolling = true; F.note = ''; render(); post('surprise', { counts: D.counts, topic: D.topic, have: D.picks.map((p) => p.slug) }); }, 'primary', { disabled: F.rolling || !n || n > free }),
        n > free && el('p', { class: 'warn', text: free ? `Only ${plural(free, 'place')} left in the set.` : 'The set is full.' }), F.note && el('p', { class: 'warn', role: 'status', text: F.note })];
    }
    return [el('input', { type: 'search', 'data-k': 'search', placeholder: 'Number or name', 'aria-label': 'Search problems by number or name', value: D.q, spellcheck: 'false', on: { input: (e) => typed(e.target.value), keydown: (e) => { if (e.key === 'Enter') { const b = $('results').querySelector('.pick:not(:disabled)[aria-pressed=false]'); if (b && !F.wait) b.click(); } } } }), el('div', { id: 'results' }, results())];
  }
  function setup() {
    head('Contest mode', 'Set up a contest', 'Pick a time and up to 8 problems. The clock starts when all of them are ready.');
    const total = D.picks.reduce((a, p) => a + (Number(p.points) || 0), 0), okPoints = D.picks.every((p) => Number.isInteger(p.points) && p.points >= 1 && p.points <= 100), okTime = Number.isInteger(D.minutes) && D.minutes >= 5 && D.minutes <= 300;
    const tab = (id, text) => el('button', { type: 'button', class: 'chip', 'data-k': 'src-' + id, 'aria-pressed': String(D.source === id), text, on: { click: () => { D.source = id; keep(); render(); if (id === 'search') root.querySelector('[data-k=search]')?.focus(); } } });
    const time = (m) => el('button', { type: 'button', class: 'dur', 'data-k': 'min-' + m, 'aria-pressed': String(!D.custom && D.minutes === m), on: { click: () => { D.minutes = m; D.custom = false; keep(); render(); } } }, el('b', { text: m }), 'min');
    const why = busy ? busy : !D.picks.length ? 'Add at least one problem.' : !okTime ? 'The time must be 5 to 300 minutes.' : !okPoints ? 'Points must be whole numbers from 1 to 100.' : `${plural(D.picks.length, 'problem')}, ${total} points, ${D.minutes} minutes`;
    const start = button(busy ? 'Preparing' : 'Start contest', 'start', () => { if (busy) return; notice(''); busy = 'Preparing the problems'; render(); post('start', { minutes: D.minutes, problems: D.picks.map(({ slug, points }) => ({ slug, points })) }); }, 'primary go', { id: 'start', disabled: !!busy || !D.picks.length || !okTime || !okPoints });
    const refreshStart = () => { const s = setup(), a = root.querySelector('.launch'), b = s[0].querySelector('.launch'); a.replaceWith(b); };
    return [el('div', { class: 'setup' },
      el('section', { class: 'card source', 'aria-label': 'Find problems' }, el('h2', { text: 'Find problems' }), el('div', { class: 'row tabs' }, tab('search', 'Search'), tab('local', `Opened here ${S.local.length}`), tab('due', `Review due ${S.due.length}`), tab('surprise', 'Surprise me')), source()),
      el('section', { class: 'card order', 'aria-label': 'Your contest' }, el('h2', { text: 'Your contest' }),
        el('div', { class: 'durs', role: 'group', 'aria-label': 'Duration' }, [30, 60, 90, 120].map(time), el('label', { class: 'dur own' + (D.custom ? ' on' : '') }, el('input', { type: 'number', min: 5, max: 300, 'data-k': 'own', 'aria-label': 'Custom duration in minutes, 5 to 300', placeholder: '5-300', value: D.custom ? (D.minutes ?? '') : '', on: { input: (e) => { D.custom = true; D.minutes = e.target.value === '' ? null : Number(e.target.value); keep(); root.querySelectorAll('.dur[aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', 'false')); e.target.parentElement.classList.add('on'); refreshStart(); } } }), 'custom')),
        D.picks.length ? el('ol', { class: 'set' }, D.picks.map((p, i) => el('li', { 'data-group': '' }, el('b', { class: 'letter', text: letter(i) }), el('span', { class: 'name' }, `${p.id}. ${p.title}`, el('small', { class: p.difficulty, text: p.difficulty })),
          el('label', { class: 'pts' }, el('input', { type: 'number', min: 1, max: 100, 'data-k': 'pts-' + p.slug, 'aria-label': `Points for ${p.title}`, value: p.points ?? '', on: { input: (e) => { p.points = e.target.value === '' ? null : Number(e.target.value); keep(); refreshStart(); } } }), 'pts'),
          el('span', { class: 'ctl' }, button('↑', 'up-' + p.slug, () => move(i, -1), 'small', { disabled: !i, 'aria-label': `Move ${p.title} up` }), button('↓', 'down-' + p.slug, () => move(i, 1), 'small', { disabled: i === D.picks.length - 1, 'aria-label': `Move ${p.title} down` }), button('×', 'del-' + p.slug, () => { D.picks.splice(i, 1); changed(); root.querySelectorAll('.set [data-k^=del]')[Math.min(i, D.picks.length - 1)]?.focus(); }, 'small', { 'aria-label': `Remove ${p.title}` })))))
          : el('div', { class: 'slots', 'aria-hidden': 'true' }, [0, 1, 2, 3].map((i) => el('i', { text: letter(i) }))),
        el('div', { class: 'launch' }, start, el('span', { class: 'muted', role: 'status', text: why })))),
    past()];
  }
  function past() {
    if (!S.history.length) return el('section', { class: 'past' }, el('h2', { text: 'Past contests' }), el('p', { class: 'muted', text: 'Your results appear here after the first contest.' }));
    return el('section', { class: 'past' }, el('h2', { text: 'Past contests' }), el('ul', { class: 'history' }, S.history.map((c) => el('li', {}, el('button', { type: 'button', 'data-k': 'h-' + c.id, on: { click: () => go('result', c.id) } },
      el('b', { text: c.title }), el('span', { class: 'muted', text: when(c.startedAt) }), el('span', { class: 'pips', role: 'img', 'aria-label': `${c.solved} of ${c.count} solved` }, c.problems.map((p) => el('i', { class: p.solved ? 'yes' : p.wrong ? 'tried' : '' }))), el('span', { text: `${c.points} of ${c.max} points` }), el('span', { class: 'muted', text: c.finish == null ? 'none solved' : clock(c.finish) }))))));
  }

  // ---------- timeline, used live and in the results ----------
  function timeline(c, live) {
    const W = Math.max(280, Math.min(1080, root.clientWidth - 40)), L = 34, R = 14, H = 34, span = c.endsAt - c.startedAt, x = (ms) => L + (W - L - R) * Math.min(1, Math.max(0, ms / span)), h = c.problems.length * H + 34;
    const step = [1, 2, 5, 10, 15, 20, 30, 60].find((s) => c.minutes / s <= Math.min(8, W / 75)) || 60;
    const g = svg('svg', { viewBox: `0 0 ${W} ${h}`, class: 'timeline', role: 'img', 'aria-label': c.problems.map((p) => `${p.letter}: ${p.events.map((e) => `${e.type === 'wrong' ? 'wrong attempt' : 'accepted'} at ${clock(e.at)}`).join(', ') || 'no results'}`).join('. ') });
    for (let m = 0; m <= c.minutes; m += step) g.append(svg('line', { x1: x(m * MIN), x2: x(m * MIN), y1: 4, y2: h - 26, class: 'grid-line' }), Object.assign(svg('text', { x: x(m * MIN), y: h - 8, class: 'tick', 'text-anchor': m === 0 ? 'start' : m + step > c.minutes ? 'end' : 'middle' }), { textContent: m ? `${m} min` : '0' }));
    c.problems.forEach((p, i) => {
      const y = i * H + H / 2 + 4, stop = p.solved ? p.time : live ? 0 : (c.endedAt ?? c.endsAt) - c.startedAt;
      g.append(Object.assign(svg('text', { x: 8, y: y + 7, class: 'lane' }), { textContent: p.letter }), svg('line', { x1: x(0), x2: x(span), y1: y, y2: y, class: 'rail' }), svg('line', { x1: x(0), x2: x(stop), y1: y, y2: y, class: p.solved ? 'run yes' : 'run', ...(live && !p.solved ? { 'data-live': '' } : {}) }));
      for (const e of p.events) {
        const cx = x(e.at), n = e.type === 'wrong' ? svg('path', { d: `M${cx - 6} ${y - 6}L${cx + 6} ${y + 6}M${cx + 6} ${y - 6}L${cx - 6} ${y + 6}`, class: 'miss' }) : svg('path', { d: `M${cx - 10} ${y}L${cx - 5} ${y - 9}H${cx + 5}L${cx + 10} ${y}L${cx + 5} ${y + 9}H${cx - 5}Z`, class: 'hit' });
        n.append(Object.assign(svg('title'), { textContent: `${p.letter} ${e.type === 'wrong' ? 'wrong attempt' : 'accepted'} at ${clock(e.at)}` }));
        g.append(n);
      }
    });
    if (live) { const n = svg('line', { y1: 0, y2: h - 26, class: 'now' }); g.append(n); clockEls.now = n; clockEls.x = x; clockEls.lanes = [...g.querySelectorAll('[data-live]')]; }
    return g;
  }
  const legend = () => el('p', { class: 'legend muted' }, el('span', { class: 'k-hit', text: 'Accepted' }), el('span', { class: 'k-miss', text: 'Wrong attempt' }));
  const testText = (t) => !t ? 'Tests not run' : t.compile ? 'Does not compile' : t.total ? `${t.passed} of ${t.total} local tests pass${t.order ? ' (some in another order)' : ''}` : 'Ran, but no test has an expected answer';
  const testClass = (t) => !t || (!t.compile && !t.total) ? 'muted' : !t.compile && t.passed === t.total ? 'good' : 'bad';

  // ---------- running ----------
  function running(c) {
    head('Contest running', c.title, `${c.solved} of ${c.count} solved, ${c.points} of ${c.max} points`);
    const digits = el('div', { class: 'digits', role: 'timer', 'aria-label': 'Time remaining' }), fill = el('i');
    const plate = el('section', { class: 'plate' }, el('div', { class: 'time' }, el('p', { class: 'label', text: 'Time remaining' }), digits, el('div', { class: 'bar' }, fill)),
      el('dl', { class: 'facts' }, el('div', {}, el('dt', { text: 'Score' }), el('dd', {}, el('b', { text: c.points }), ` of ${c.max}`)), el('div', {}, el('dt', { text: 'Finish time' }), el('dd', {}, el('b', { text: c.finish == null ? '--:--' : clock(c.finish) }))), el('div', {}, el('dt', { text: 'Ends at' }), el('dd', {}, el('b', { text: new Date(c.endsAt - S.skew).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })))));
    clockEls = { digits, fill, plate, c };
    return [plate, el('p', { class: 'muted hint', text: 'Submit on LeetCode, then record its verdict here. This page cannot see your submissions. Each wrong attempt adds 5 minutes once the problem is accepted.' }),
      el('div', { class: 'tiles' }, c.problems.map((p) => tile(p))),
      el('section', { class: 'card chart' }, el('div', { class: 'row spread' }, el('h2', { text: 'Timeline' }), legend()), timeline(c, true)),
      el('div', { class: 'row spread' }, el('span', { class: 'muted', text: 'The clock keeps running if you close this page or VS Code.' }), button('End contest', 'end', () => post('end'), c.solved === c.count ? 'primary' : 'quiet'))];
  }
  function tile(p) {
    const s = { slug: p.slug }, status = p.solved ? 'Accepted' : p.wrong ? plural(p.wrong, 'wrong attempt') : 'Not solved';
    return el('article', { class: 'tile' + (p.solved ? ' yes' : p.wrong ? ' tried' : ''), 'data-group': '', 'aria-label': `Problem ${p.letter}, ${p.title}, ${status}` },
      el('div', { class: 'tile-top' }, el('b', { class: 'letter', text: p.letter }), el('div', { class: 'name' }, el('h3', { text: p.title }), el('p', {}, el('span', { class: p.difficulty, text: p.difficulty }), ` ${plural(p.points, 'point')}`, p.kept && el('span', { class: 'muted', title: 'This file already had your code. It was not changed.', text: ', has earlier code' }))), el('span', { class: 'state', text: status })),
      el('div', { class: 'row' }, button('Open', 'open-' + p.slug, () => post('open', s), p.solved ? '' : 'primary', { 'aria-label': `Open ${p.title}` }), button(p.testing ? 'Running' : 'Run tests', 'tests-' + p.slug, () => post('tests', s), '', { disabled: p.testing }), el('span', { class: testClass(p.tests), 'aria-live': 'polite', text: testText(p.tests) })),
      p.detail && el('details', {}, el('summary', { 'data-k': 'why-' + p.slug, text: p.tests?.compile ? 'Compiler message' : 'First failing case' }), el('pre', { text: p.detail })),
      el('div', { class: 'row verdict' }, button('Submitted: Accepted', 'ok-' + p.slug, () => post('accepted', s), 'ok', { disabled: p.solved }), button('Wrong attempt', 'bad-' + p.slug, () => post('wrong', s), '', { disabled: p.solved }), button('Undo', 'undo-' + p.slug, () => post('undo', s), 'quiet', { disabled: !p.events.length, 'aria-label': `Undo the last result of ${p.title}` })),
      events(p));
  }
  const events = (p) => p.events.length ? el('ol', { class: 'events' }, p.events.map((e) => el('li', { class: e.type === 'wrong' ? 'bad' : 'good', text: `${e.type === 'wrong' ? 'Wrong' : 'Accepted'} ${clock(e.at)}` }))) : null;
  /** Always computed from the end time, so sleep or a slow timer cannot make it drift. */
  function tick() {
    if (!clockEls) return;
    const { c, digits, fill, plate, now: line, x, lanes } = clockEls, t = now(), span = c.endsAt - c.startedAt, left = Math.min(span, Math.max(0, c.endsAt - t)), text = clock(left, true);
    if (digits.textContent !== text) digits.textContent = text;
    fill.style.width = `${(left / span) * 100}%`;
    plate.classList.toggle('low', left <= 10 * MIN && left > MIN); plate.classList.toggle('last', left <= MIN);
    const at = x(span - left); line.setAttribute('x1', at); line.setAttribute('x2', at); lanes.forEach((l) => l.setAttribute('x2', at));
    if (!left && Date.now() - askedAt > 2000) { askedAt = Date.now(); post('time'); }
  }
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', tick);

  // ---------- results ----------
  function result(c) {
    head(when(c.startedAt), `${c.title} results`, c.reason === 'time' ? `Full time, ${c.minutes} minutes` : `Ended early after ${clock((c.endedAt ?? c.endsAt) - c.startedAt)} of ${c.minutes} minutes`);
    const fact = (label, value, note, cls = '') => el('div', { class: 'fact' }, el('p', { class: 'label', text: label }), el('p', { class: 'big ' + cls }, value), el('p', { class: 'muted', text: note }));
    const p5 = c.wrongs ? `includes ${c.wrongs * 5} min penalty` : 'no penalty';
    return [el('div', { class: 'row back' }, button('New contest', 'new', () => go('setup'), 'primary'), button('Past contests', 'back', () => { go('setup'); root.querySelector('.past')?.scrollIntoView(); }, 'quiet')),
      el('section', { class: 'facts-row' }, fact('Score', `${c.points}/${c.max}`, `${c.percent}% of the points`), fact('Solved', `${c.solved}/${c.count}`, c.solved === c.count ? 'the full set' : `${c.count - c.solved} to upsolve`), fact('Finish time', c.finish == null ? 'None' : clock(c.finish), c.finish == null ? 'nothing was accepted' : p5), fact('Local tests', c.cases ? `${c.passed}/${c.cases}` : 'None', c.cases ? 'passed in the last runs' : 'were run')),
      el('section', { class: 'card chart' }, el('div', { class: 'row spread' }, el('h2', { text: 'Timeline' }), legend()), timeline(c)),
      el('section', { class: 'card' }, el('h2', { text: 'Problems and next steps' }), el('ul', { class: 'outcome' }, c.problems.map((p) => outcome(p, c)))),
      compare(c)];
  }
  function outcome(p, c) {
    const known = S.solved.includes(p.slug), s = { slug: p.slug, id: c.id };
    return el('li', { class: p.solved ? 'yes' : p.wrong ? 'tried' : '' }, el('b', { class: 'letter', text: p.letter }),
      el('div', { class: 'name' }, el('h3', { text: p.title }), el('p', {}, el('span', { class: p.difficulty, text: p.difficulty }), ` ${p.solved ? p.points : 0} of ${plural(p.points, 'point')}`)),
      el('dl', {}, el('div', {}, el('dt', { text: 'Time' }), el('dd', { class: p.solved ? 'good' : 'muted', text: p.solved ? clock(p.time) : 'Not solved' })), el('div', {}, el('dt', { text: 'Attempts' }), el('dd', { text: p.attempts ? `${p.attempts}${p.wrong ? `, ${p.wrong} wrong` : ''}` : '0' })), el('div', {}, el('dt', { text: 'Tests' }), el('dd', { class: testClass(p.tests), text: !p.tests ? 'Not run' : p.tests.compile ? 'No compile' : p.tests.total ? `${p.tests.passed}/${p.tests.total}` : 'Output only' }))),
      el('div', { class: 'row next' }, button(p.solved ? 'Open' : 'Upsolve', 'up-' + p.slug, () => post('open', s), p.solved ? '' : 'primary', { 'aria-label': `${p.solved ? 'Open' : 'Upsolve'} ${p.title}` }), S.can.journal && (!p.solved || p.wrong > 0) && button('Record mistake', 'mis-' + p.slug, () => post('mistake', s)), S.can.review && known && (!p.solved || p.wrong > 0) && button('Review today', 'rev-' + p.slug, () => post('remind', s))));
  }
  function compare(c) {
    const k = c.compare, list = S.history.filter((h) => h.startedAt <= c.startedAt).slice(0, 12).reverse();
    if (!k) return el('section', { class: 'card' }, el('h2', { text: 'Compared with before' }), el('p', { class: 'muted', text: 'This is your first contest. The next one is compared with it.' }));
    const line = k.record ? `Your best score so far. The previous best was ${k.best}%.` : k.delta > 0 ? `${k.delta} percentage points better than last time.` : k.delta < 0 ? `${-k.delta} percentage points below last time.` : 'The same share of points as last time.';
    return el('section', { class: 'card' }, el('h2', { text: 'Compared with before' }), el('p', { text: line }), el('div', { class: 'compare' },
      el('ol', { class: 'columns', 'aria-label': 'Score of recent contests in percent' }, list.map((h) => { const i = el('i'); i.style.height = `${Math.max(2, h.percent * 0.86)}%`; return el('li', { class: h.id === c.id ? 'me' : '', title: `${h.title}: ${h.percent}%` }, el('div', { class: 'col' }, el('span', { text: `${h.percent}%` }), i)); })),
      el('table', {}, el('thead', {}, el('tr', {}, el('th', {}), el('th', { scope: 'col', text: 'This' }), el('th', { scope: 'col', text: 'Last' }))), el('tbody', {}, [['Score', `${c.percent}%`, `${k.last.percent}%`], ['Solved', `${c.solved} of ${c.count}`, `${k.last.solved} of ${k.last.count}`], ['Finish time', c.finish == null ? 'None' : clock(c.finish), k.last.finish == null ? 'None' : clock(k.last.finish)], ['Average before', '', `${k.average}%`]].map(([a, b, d]) => el('tr', {}, el('th', { scope: 'row', text: a }), el('td', { text: b }), el('td', { text: d })))))));
  }

  // ---------- messages from the extension ----------
  addEventListener('message', ({ data: m }) => {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'state') {
      if (m.active && !S?.active) { busy = null; D.picks = []; D.q = ''; F.items = null; keep(); const first = !!S; S = m; render(); if (first) { scrollTo(0, 0); root.focus({ preventScroll: true }); } return; }
      const open = [...root.querySelectorAll('details[open] > summary')].map((x) => x.dataset.k);
      S = m; render();
      if (jump && screen === 'result') { jump = false; scrollTo(0, 0); root.focus({ preventScroll: true }); }
      for (const k of open) { const d = root.querySelector(`[data-k="${k}"]`); if (d) d.parentElement.open = true; }
    } else if (m.type === 'found') { if (m.seq === F.seq) { F.items = m.items; F.error = m.error || ''; F.wait = false; if (screen === 'setup' && D.source === 'search') render(); } }
    else if (m.type === 'surprise') { F.rolling = false; F.note = m.text || ''; for (const q of m.items) if (!has(q.slug) && D.picks.length < S.max) D.picks.push({ slug: q.slug, id: q.id, title: q.title, difficulty: q.difficulty, points: S.points[q.difficulty] }); keep(); render(); }
    else if (m.type === 'preparing') { busy = `Preparing problem ${m.done + 1} of ${m.count}`; const s = root.querySelector('.launch span'); if (s) s.textContent = busy; }
    else if (m.type === 'failed') { const name = (slug) => D.picks.find((p) => p.slug === slug)?.title || slug; notice(`Not started. ${m.failed.map((f) => `${name(f.slug)}: ${f.why}`).join(' ')} Remove ${m.failed.length === 1 ? 'it' : 'them'} or press Start again.`, true); }
    else if (m.type === 'idle') { busy = null; render(); }
    else if (m.type === 'finished') { shown = m.id; screen = 'result'; jump = true; notice(''); if (S) { S.active = null; if (S.history.some((h) => h.id === m.id)) { jump = false; go('result', m.id); } } }
    else if (m.type === 'notice') notice(m.text, m.bad);
  });
  post('ready');
})();
