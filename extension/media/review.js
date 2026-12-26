'use strict';
(() => {
  const api = acquireVsCodeApi(), $ = (id) => document.getElementById(id), post = (type, more) => api.postMessage({ type, ...more });
  const GRADES = [['again', 'Again', 'Could not solve it'], ['hard', 'Hard', 'Needed help or a long time'], ['good', 'Good', 'Solved it alone'], ['easy', 'Easy', 'Fast, without doubt']];
  const LABEL = Object.fromEntries(GRADES.map(([g, l]) => [g, l]));
  let s = null, by = new Map(), pick = null, passed = [], extra = 0, extraDay = '', day = null, limit = 50, sent = false, sentTimer, drawn = '';

  // ---------- helpers ----------
  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) if (v != null && v !== false) { if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
    n.append(...kids.filter((k) => k != null && k !== false));
    return n;
  }
  const btn = (text, onclick, cls = '', more = {}) => el('button', { class: `btn ${cls}`, type: 'button', text, onclick, ...more });
  const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
  const local = (d) => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x); };
  const date = (d) => (d ? local(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.slice(0, 4) !== s.today.slice(0, 4) && { year: 'numeric' }) }) : 'unknown');
  const when = (d) => (d === s.today ? 'today' : d === s.tomorrow ? 'tomorrow' : date(d));
  const name = (i) => (i.id ? `${i.id}. ${i.title}` : i.title);
  const now = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  /** Sends a change once. The buttons wake up again when the new state arrives. */
  function act(type, more) {
    if (sent) return;
    sent = true; document.body.classList.add('sending');
    clearTimeout(sentTimer); sentTimer = setTimeout(wake, 3000);
    post(type, more);
  }
  function wake() { sent = false; clearTimeout(sentTimer); document.body.classList.remove('sending'); }

  // ---------- today's set ----------
  const done = () => s.items.filter((i) => i.doneToday).length;
  const slots = () => Math.max(0, s.perDay + extra - done());
  const today = () => s.due.filter((slug, i) => i < slots() || by.get(slug).again);
  function queue() { const t = today(), late = passed.filter((x) => t.includes(x)); return [...t.filter((x) => !late.includes(x)), ...late]; }
  const current = () => by.get(pick) || by.get(queue()[0]) || null;
  function next() {
    const c = current(), q = queue();
    if (!c) return;
    if (pick) { if (!q.includes(pick) || q.length < 2) { pick = null; return draw(true); } }
    if (q.length < 2) return;
    pick = null; passed = [...passed.filter((x) => x !== c.slug), c.slug];
    draw(true);
  }
  function grade(g) {
    const c = current();
    if (!c || c.status !== 'due' || sent) return;
    pick = null;
    act('grade', { slug: c.slug, grade: g, seen: c.reviews });
  }
  function show(slug) { pick = slug; draw(true); $('flow').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }

  function drawTop() {
    const n = s.due.length, d = done(), t = today().length, up = s.items.filter((i) => i.status === 'upcoming').length, off = s.items.filter((i) => i.status === 'paused').length;
    $('count').textContent = n; $('count').className = n ? 'hot' : '';
    $('headline').textContent = n ? (n === 1 ? 'problem due' : 'problems due') : s.items.length ? 'All clear' : 'Nothing here yet';
    $('sub').textContent = s.items.length ? [`${s.items.length} completed`, `${up} upcoming`, off && `${off} paused`].filter(Boolean).join(', ') : 'Solved problems arrive here on their own.';
    $('setBox').hidden = !s.items.length;
    $('cap').textContent = `${s.perDay} a day`; $('less').disabled = s.perDay <= 1; $('more').disabled = s.perDay >= 50;
    const cells = $('cells'), total = d + t; cells.replaceChildren();
    cells.setAttribute('aria-label', `${d} of ${total} reviewed today`);
    for (let i = 0; i < Math.min(total, 60); i++) cells.append(el('i', { class: i < d ? 'on' : i === d ? 'now' : '' }));
    $('setText').textContent = total ? `${d} of ${total} done${n > t ? `. ${n - t} more due after this set.` : ''}` : 'No reviews today.';
  }

  function drawUndo() {
    const u = s.undo, box = $('undo'); box.hidden = !u; box.replaceChildren();
    if (u) box.append(el('span', {}, el('b', { text: u.title }), ` graded ${LABEL[u.grade]}. Back ${when(u.due) === 'tomorrow' ? 'tomorrow' : `on ${date(u.due)}`}.`), btn('Undo (U)', () => act('undo', { token: u.token }), 'quiet'));
  }

  function mistakes(c) {
    if (!c.mistakeCount) return null;
    const list = el('ul', { class: 'past' });
    for (const m of c.mistakes) {
      const more = [m.why && `Why: ${m.why}`, m.fix && `Next time: ${m.fix}`].filter(Boolean);
      list.append(el('li', { class: m.resolved ? 'resolved' : '' }, el('p', { class: 'row' }, ...m.tags.map((t) => el('span', { class: 'chip', text: t })), el('span', { class: 'muted', text: [m.date && date(m.date), m.resolved && 'resolved'].filter(Boolean).join(', ') })),
        m.what && el('p', { class: 'what', text: m.what }), more.length ? el('details', {}, el('summary', { text: 'Show what I learned' }), ...more.map((t) => el('p', { text: t }))) : null));
    }
    return el('div', { class: 'warned' }, el('h3', { text: c.mistakeCount === 1 ? 'You slipped here once' : `You slipped here ${c.mistakeCount} times` }), list, c.mistakeCount > c.mistakes.length ? el('p', { class: 'muted', text: `Latest ${c.mistakes.length} shown.` }) : null);
  }
  function drawFlow(focus) {
    const box = $('flow'), c = current(), t = today(); box.replaceChildren();
    if (!c) {
      const left = s.due.length;
      if (!s.items.length) box.append(el('div', { class: 'card rest' }, el('h2', { text: 'Your first card is one solve away' }), el('p', { class: 'muted', text: 'Solve a problem and mark it solved. It comes back here the next day.' }), btn('Find a problem', () => post('find'), 'primary')));
      else {
        const n = s.items.filter((i) => i.status === 'upcoming').sort((a, b) => a.due.localeCompare(b.due))[0];
        box.append(el('div', { class: 'card rest' }, el('h2', { text: left ? "Today's set is complete" : 'Nothing is due' }), el('p', { class: 'muted', text: left ? `${many(left, 'more card')} can wait, or keep going.` : n ? `Next: ${n.title}, ${when(n.due)}.` : 'Every card is paused.' }), left ? btn(`Review ${Math.min(5, left)} more`, () => { extra += Math.min(5, left) + Math.max(0, done() - s.perDay - extra); extraDay = s.today; draw(true); }, 'primary') : null));
      }
      drawn = '';
      return;
    }
    const due = c.status === 'due', pos = t.indexOf(c.slug), title = el('h2', { tabindex: '-1', text: name(c) });
    const fact = (k, v, cls = '') => el('div', {}, el('dt', { text: k }), el('dd', { class: cls, text: v }));
    const pickDate = el('input', { type: 'date', min: s.today, 'aria-label': 'Review date' }); pickDate.value = due ? s.tomorrow : c.due;
    const card = el('article', { class: `card focus ${c.slug !== drawn ? 'enter' : ''}` },
      el('div', { class: 'row spread' }, el('p', { class: 'label', text: due ? (pos >= 0 ? `Card ${done() + pos + 1} of ${done() + t.length}` : 'Extra card') : c.status === 'paused' ? 'Paused' : `Due ${when(c.due)}` }), pick ? btn("Back to today's set", () => { pick = null; draw(true); }, 'quiet') : el('p', { class: 'muted keys', text: '1 to 4 grade, Space next' })),
      title, el('p', { class: 'row' }, c.difficulty && el('b', { class: c.difficulty, text: c.difficulty }), ...c.topics.map((x) => el('span', { class: 'chip', text: x }))),
      c.again && el('p', { class: 'again', text: 'You solved this again today. Grade it honestly to schedule the next one.' }),
      el('dl', { class: 'facts' }, fact('First solved', date(c.solved)), fact('Reviewed', c.reviews ? many(c.reviews, 'time') : 'never'), fact('Last grade', c.lastGrade ? `${LABEL[c.lastGrade]}, ${date(c.last)}` : 'none'), due ? fact('Overdue', c.late ? many(c.late, 'day') : 'no', c.late > 6 ? 'warn' : '') : fact('Next review', c.status === 'paused' ? 'paused' : when(c.due))),
      mistakes(c),
      s.journalError && el('p', { class: 'warn', text: `Past mistakes could not be read. ${s.journalError}` }),
      el('div', { class: 'row acts' }, btn('Solve it again', () => post('open', { slug: c.slug }), 'primary'), c.note && btn('Open note', () => post('note', { slug: c.slug })), s.journal && btn('Add mistake', () => post('mistake', { slug: c.slug })), due && t.length > 1 && btn('Next card', next, 'quiet')),
      el('p', { class: 'muted small', text: `${c.local ? 'Opens with your last code in it.' : 'Not on this computer, so it is fetched from LeetCode.'}${c.note ? '' : ' No note yet: Alt+D, N in the problem makes one.'}` }));
    if (due) {
      card.append(el('div', { class: 'ask' }, el('h3', { text: 'How did it go?' }), el('div', { class: 'grades' }, ...GRADES.map(([g, l, hint], i) => el('button', { type: 'button', class: `grade ${g}`, onclick: () => grade(g), 'aria-label': `${l}: ${hint}. Next review in ${many(c.next[g], 'day')}` }, el('kbd', { text: i + 1 }), el('b', { text: l }), el('span', { class: 'in', text: many(c.next[g], 'day') }), el('span', { class: 'hint', text: hint }))))));
    }
    card.append(el('div', { class: 'row later' }, c.status === 'paused' ? btn('Resume', () => act('pause', { slug: c.slug, paused: false }), 'primary') : null, c.status === 'upcoming' ? btn('Review it today', () => act('remind', { slug: c.slug }), 'primary') : null, due ? btn('Snooze to tomorrow', () => { pick = null; act('snooze', { slug: c.slug }); }) : null,
      c.status !== 'paused' && el('span', { class: 'row on' }, pickDate, btn('Set date', () => { if (!pickDate.value) { pickDate.focus(); return; } act('date', { slug: c.slug, date: pickDate.value }); })), c.status !== 'paused' && btn('Pause', () => act('pause', { slug: c.slug, paused: true }), 'quiet')));
    box.append(card); drawn = c.slug;
    if (focus) title.focus({ preventScroll: true });
  }

  // ---------- forecast ----------
  function drawDays() {
    $('ahead').hidden = !s.items.length;
    const box = $('days'), max = Math.max(1, ...s.forecast.map((d) => d.count)); box.replaceChildren();
    s.forecast.forEach((d, i) => {
      const fill = el('i'); fill.style.height = d.count ? `${Math.max(6, 100 * d.count / max)}%` : '0';
      const x = local(d.date), first = i === 0;
      box.append(el('button', { type: 'button', class: `day${first ? ' today' : ''}`, 'aria-pressed': String(day === d.date), 'aria-label': `${date(d.date)}: ${many(d.count, 'review')}`, title: `${date(d.date)}: ${many(d.count, 'review')}`, onclick: () => { day = day === d.date ? null : d.date; limit = 50; drawDays(); drawRows(); [...$('days').children][i].focus(); } },
        el('span', { class: 'n', text: d.count || '' }), el('span', { class: 'col' }, fill), el('span', { class: 'd', text: first ? 'Now' : x.toLocaleDateString('en-GB', { weekday: 'short' }) }), el('span', { class: 'd', text: x.getDate() })));
    });
    $('aheadText').textContent = day ? `Showing ${date(day)} in the table` : `${many(s.forecast.reduce((a, d) => a + d.count, 0), 'review')} planned`;
  }

  // ---------- table ----------
  const RANK = { Easy: 1, Medium: 2, Hard: 3 }, STATUS = { due: 0, upcoming: 1, paused: 2 };
  const SORT = {
    due: (a, b) => STATUS[a.status] - STATUS[b.status] || a.due.localeCompare(b.due), solved: (a, b) => (b.solved || '').localeCompare(a.solved || ''), title: () => 0, id: (a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }),
    difficulty: (a, b) => (RANK[a.difficulty] || 9) - (RANK[b.difficulty] || 9), reviews: (a, b) => b.reviews - a.reviews, lapses: (a, b) => b.lapses - a.lapses
  };
  function drawRows() {
    $('all').hidden = !s.items.length;
    const q = $('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean), st = $('fStatus').value, df = $('fDiff').value, tp = $('fTopic').value;
    const hit = s.items.filter((i) => q.every((w) => name(i).toLowerCase().includes(w)) && (!st || (st === 'new' ? !i.reviews : st === 'mistakes' ? i.mistakeCount : i.status === st)) && (!df || i.difficulty === df) && (!tp || i.topics.includes(tp))
      && (!day || (i.status !== 'paused' && (day === s.today ? i.due <= day : i.due === day)))).sort((a, b) => SORT[$('sort').value](a, b) || a.title.localeCompare(b.title));
    $('shown').textContent = hit.length === s.items.length ? many(hit.length, 'problem') : `${hit.length} of ${s.items.length}`;
    $('rows').replaceChildren(...hit.slice(0, limit).map((i) => el('tr', { class: i.status },
      el('td', {}, el('button', { type: 'button', class: 'link', text: name(i), title: 'Show this card', onclick: () => show(i.slug) }), i.mistakeCount ? el('span', { class: 'slips', text: many(i.mistakeCount, 'mistake') }) : null),
      el('td', { class: i.difficulty, text: i.difficulty || 'unknown' }), el('td', { 'data-k': 'Solved', text: date(i.solved) }), el('td', { 'data-k': 'Reviews', text: i.reviews }),
      el('td', { 'data-k': 'Next', class: i.status === 'due' ? 'bad' : '', text: i.status === 'paused' ? 'paused' : i.status === 'due' ? (i.late ? `due, ${many(i.late, 'day')} late` : 'due today') : when(i.due) }),
      el('td', {}, i.status === 'due' ? btn('Review', () => show(i.slug)) : i.status === 'paused' ? btn('Resume', () => act('pause', { slug: i.slug, paused: false })) : btn('Review today', () => { act('remind', { slug: i.slug }); show(i.slug); })))));
    const tail = $('tail'), filtered = q.length || st || df || tp || day; tail.replaceChildren();
    if (!hit.length && s.items.length) tail.append(el('p', { class: 'muted', text: 'No problem matches.' }));
    if (hit.length > limit) tail.append(btn(`Show ${Math.min(100, hit.length - limit)} more`, () => { limit += 100; drawRows(); }));
    if (filtered) tail.append(btn('Clear filters', () => { for (const id of ['q', 'fStatus', 'fDiff', 'fTopic']) $(id).value = ''; day = null; limit = 50; drawDays(); drawRows(); $('q').focus(); }, 'quiet'));
  }
  function drawTopics() {
    const f = $('fTopic'), old = f.value, names = [...new Set(s.items.flatMap((i) => i.topics))].sort();
    if (names.join('\n') === [...f.options].slice(1).map((o) => o.value).join('\n')) return;
    f.replaceChildren(el('option', { value: '', text: 'Any' }), ...names.map((n) => el('option', { value: n, text: n }))); f.value = names.includes(old) ? old : '';
  }

  function draw(focus) { drawTop(); drawUndo(); drawFlow(focus); }
  function receive(m) {
    const first = !s, before = s && current()?.slug, had = document.activeElement?.closest?.('#flow, #undo') || (document.activeElement === document.body && !first), scroll = scrollY;
    wake();
    $('error').hidden = !m.error; $('main').hidden = !!m.error;
    if (m.error) { s = null; $('error').replaceChildren(el('h2', { text: 'The review queue cannot be read' }), el('p', { text: m.error }), btn('Try again', () => post('ready'), 'primary')); return; }
    s = m; by = new Map(m.items.map((i) => [i.slug, i]));
    if (extraDay !== s.today) extra = 0;
    if (day && !s.forecast.some((d) => d.date === day)) day = null;
    if (!by.has(pick)) pick = null;
    drawTopics(); draw(had && !first); drawDays(); drawRows();
    if (!first && before !== current()?.slug && $('flow').getBoundingClientRect().top < 0) $('flow').scrollIntoView({ block: 'start' }); else scrollTo(0, scroll);
  }

  addEventListener('message', (e) => { if (e.data?.type === 'state') receive(e.data); });
  $('less').addEventListener('click', () => act('perDay', { n: s.perDay - 1 })); $('more').addEventListener('click', () => act('perDay', { n: s.perDay + 1 }));
  $('q').addEventListener('input', () => { limit = 50; drawRows(); });
  for (const id of ['fStatus', 'fDiff', 'fTopic', 'sort']) $(id).addEventListener('change', () => { limit = 50; drawRows(); });
  addEventListener('keydown', (e) => {
    if (!s || e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.target.closest?.('input, select, textarea, [contenteditable]')) return;
    const g = GRADES[+e.key - 1], onButton = e.target.closest?.('button, summary, a');
    if (e.key === ' ' && !onButton) { if (current()) { e.preventDefault(); next(); } } else if (g && current()) {
      e.preventDefault();
      // Never grade a card that is scrolled out of sight: bring it back first.
      const r = $('flow').getBoundingClientRect();
      if (r.bottom < 80 || r.top > innerHeight - 80) $('flow').scrollIntoView({ block: 'start' }); else grade(g[0]);
    } else if (e.key.toLowerCase() === 'u' && s.undo) { e.preventDefault(); act('undo', { token: s.undo.token }); }
  });
  // A page left open past midnight asks for the new day.
  const fresh = () => { if (s && now() !== s.today && !document.hidden) post('ready'); };
  setInterval(fresh, 60000); addEventListener('focus', fresh); document.addEventListener('visibilitychange', fresh);
  post('ready');
})();
