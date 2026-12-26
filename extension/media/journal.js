(() => {
  'use strict';
  const vs = acquireVsCodeApi(), $ = (id) => document.getElementById(id), send = (type, more) => vs.postMessage({ type, ...more });
  const saved = vs.getState() || {};
  let S = null, F = null, deck = null, asking = null, flash = null, justSaved = null, toastTimer;
  const open = new Set(), filter = { q: '', tag: '', level: '', show: 'open', ...saved.filter };
  const keep = () => vs.setState({ filter });

  /** el('button.btn', {onclick}, 'Text'). Text is always set as text, never as HTML. */
  function el(sel, props, ...kids) {
    const [tag, ...cls] = sel.split('.'), n = document.createElement(tag);
    if (cls.length) n.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) if (v !== undefined && v !== null) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k in n && k !== 'list') n[k] = v; else n.setAttribute(k, v); }
    n.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
    return n;
  }
  const btn = (text, key, onclick, cls = '', more) => el('button' + ('.btn ' + cls).trim().replace(/\s+/g, '.'), { type: 'button', 'data-k': key, onclick, ...more }, text);
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  const day = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
  const nameOf = (p) => (p.id ? p.id + '. ' : '') + p.title;
  /** Redraws a part of the page and puts the keyboard focus back where it was. */
  function draw(id, ...kids) {
    const box = $(id), a = document.activeElement, k = box.contains(a) ? a.dataset.k : null, sel = k && a.selectionStart;
    box.replaceChildren(...kids.flat().filter(Boolean));
    if (!k) return;
    const n = [...box.querySelectorAll('[data-k]')].find((x) => x.dataset.k === k);
    if (n) { n.focus({ preventScroll: true }); if (typeof sel === 'number' && n.setSelectionRange) n.setSelectionRange(sel, sel); }
  }

  // ---------- top ----------
  function head() {
    const { total, open: left } = S.summary, some = shown().filter((e) => !e.resolved).length || left;
    draw('head',
      el('div.top', null,
        el('div', null, el('p.label', null, 'System 06 // Mistake journal'), el('h1', null, 'Learn it ', el('span.once', null, 'once')), el('p.muted', null, 'Write down why it failed and the rule that would have saved you.')),
        total ? el('div.count', null, el('div', null, el('b.big.bad', null, String(left)), el('span', null, 'open')), el('div', null, el('b.big.good', null, String(total - left)), el('span', null, 'resolved'))) : null),
      el('div.row.tools', null,
        btn('Record a mistake', 'add', () => send('add'), 'primary'),
        total ? btn(`Revisit${left ? ' ' + some : ''}`, 'revisit', () => startDeck(), '', { disabled: !left, title: left ? 'One mistake at a time. Try to recall the rule.' : 'Nothing open to revisit' }) : null,
        total ? btn('Export to clipboard as Markdown', 'copy', () => send('copy', { ids: shown().map((e) => e.id) }), 'quiet', { title: 'Copies the mistakes shown below' }) : null),
      S.drafts.filter((d) => d.id !== F?.id).map((d) => el('p.draft', null, el('span', null, `Unfinished ${d.edit ? 'edit' : 'entry'}: ${d.title}`), btn('Continue', 'resume' + d.id, () => send('resume', { id: d.id }), 'quiet'))));
    draw('undo', S.undo === null ? null : el('div.undo', null, el('span', null, 'Deleted: ', el('b', null, S.undo)), btn('Undo', 'undo', () => send('undo'))));
  }

  // ---------- writing an entry ----------
  function openForm(m) {
    if (deck) closeDeck();
    F = { ...m.draft, canAttach: m.canAttach, busy: false, error: '' };
    drawForm();
    $('form').scrollIntoView({ block: 'start' });
    $('f-what').focus();
    if (S) head();
  }
  const draftOf = () => ({ what: F.what, fix: F.fix, why: F.why, case: F.case, code: F.code, tags: F.tags });
  function touched() { F.dirty = true; send('draft', { id: F.id, dirty: true, draft: draftOf() }); const s = $('f-status'); if (s && !F.error) s.textContent = 'Draft kept'; }
  function closeForm() { F = null; $('form').replaceChildren(); if (S) head(); }
  function field(k, label, hint, rows) {
    const max = S?.limits[k] || 1e6, left = el('span.left'), show = () => { const n = F[k].length; left.textContent = n > max * .8 ? `${n} / ${max}` : ''; left.classList.toggle('bad', n > max); };
    const input = el(rows ? 'textarea' : 'input', { id: 'f-' + k, 'data-k': 'f-' + k, value: F[k], placeholder: hint, spellcheck: k !== 'code' && k !== 'case', autocomplete: 'off', oninput: (e) => { F[k] = e.target.value; show(); touched(); } });
    if (rows) input.rows = rows; if (k === 'case' || k === 'code') input.classList.add('mono');
    show();
    return el('label.f-' + k, null, el('span.name', null, label, left), input);
  }
  function drawTags() {
    const all = [...S.tags, ...S.summary.topTags.map(([t]) => t), ...F.tags].filter((t, i, a) => a.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i), has = (t) => F.tags.some((x) => x.toLowerCase() === t.toLowerCase());
    const flip = (t) => { F.tags = has(t) ? F.tags.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...F.tags, t]; touched(); drawTags(); };
    const custom = () => { const i = $('f-tag'), t = i.value.replace(/\s+/g, ' ').trim(); if (t && !has(t)) { F.tags.push(t); touched(); } i.value = ''; drawTags(); $('f-tag').focus(); };
    draw('f-tags', all.map((t) => el('button.chip.tag', { type: 'button', 'data-k': 'tag' + t, 'aria-pressed': String(has(t)), onclick: () => flip(t) }, t)),
      el('span.own', null, el('input', { id: 'f-tag', 'data-k': 'f-tag', maxLength: S.limits.tag, placeholder: 'Your own tag', 'aria-label': 'Your own tag', onkeydown: (e) => { if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); custom(); } } }), btn('Add', 'f-tagadd', custom)));
  }
  function drawForm() {
    const p = F.problem;
    let sure = false;
    const drop = btn('Discard', 'f-drop', () => { if (F.dirty && !sure) { sure = true; drop.textContent = 'Discard for good?'; return; } send('discard', { id: F.id }); closeForm(); }, 'quiet');
    draw('form', el('form.card.entryform', { 'aria-label': 'Mistake', onsubmit: (e) => { e.preventDefault(); submit(); }, onkeydown: (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } } },
      el('fieldset', { id: 'f-set' },
        el('div.row.spread', null, el('div', null, el('p.label', null, F.edit ? 'Edit mistake' : 'New mistake'), el('h2', null, nameOf(p), ' ', p.difficulty ? el('span.level.' + p.difficulty, null, p.difficulty) : null)),
          F.edit ? null : btn('Other problem', 'f-problem', () => send('problem', { id: F.id, draft: draftOf() }), 'quiet')),
        el('p.name', { id: 'f-taglabel' }, 'Why did it fail?'), el('div.tags', { id: 'f-tags', role: 'group', 'aria-labelledby': 'f-taglabel' }),
        el('div.fields', null,
          field('what', 'What went wrong (required)', 'Returned the index after the match'),
          field('fix', 'The rule to remember', 'With lo < hi, set hi = mid, never mid - 1', 3),
          field('why', 'Why it happened', 'I mixed two binary search templates', 3),
          field('case', 'Failing case', 'nums = [1], target = 1', 4),
          el('div.codebox', null, F.code ? field('code', 'Code', '', 7) : null,
            el('div.row', null, btn(F.code ? 'Attach again' : 'Attach my current code', 'f-attach', () => send('attach', { id: F.id }), '', { disabled: !F.canAttach, title: F.canAttach ? 'Copies your solution as it is now' : 'There is no local solution for this problem' }),
              F.code ? btn('Remove code', 'f-nocode', () => { F.code = ''; touched(); drawForm(); }, 'quiet') : null))),
        el('p.error.bad', { id: 'f-error', role: 'alert' }, F.error),
        el('div.row', null, el('button.btn.primary', { type: 'submit', 'data-k': 'f-save', title: 'Ctrl+Enter' }, F.edit ? 'Save changes' : 'Save mistake'), btn('Close', 'f-close', () => { send('close', { id: F.id, draft: draftOf() }); closeForm(); }), drop,
          el('span.muted.status', { id: 'f-status' }, F.dirty ? 'Draft kept' : '')))));
    drawTags();
  }
  function submit() {
    if (!F || F.busy) return;
    if (!F.what.trim()) { fail('Write what went wrong first. One short line is enough.'); $('f-what').focus(); return; }
    F.busy = true; F.error = ''; $('f-error').textContent = ''; $('f-status').textContent = 'Saving'; $('f-set').disabled = true;
    send('save', { id: F.id, draft: draftOf() });
  }
  function fail(t) { F.busy = false; F.error = t; $('f-set').disabled = false; $('f-error').textContent = t; $('f-status').textContent = F.dirty ? 'Not saved. Draft kept' : ''; }

  // ---------- list ----------
  function shown() {
    const words = filter.q.toLowerCase().split(/\s+/).filter(Boolean);
    return S.entries.filter((e) => (filter.show === 'all' || e.resolved === (filter.show === 'resolved')) && (!filter.tag || e.tags.includes(filter.tag)) && (!filter.level || prob(e).difficulty === filter.level)
      && (!words.length || ((t) => words.every((w) => t.includes(w)))([prob(e).id, prob(e).title, e.what, e.why, e.fix, e.case, e.code, ...e.tags].join('\n').toLowerCase())));
  }
  const prob = (e) => S.problems[e.slug] || { ...e.problem, note: 'none', local: false };
  const set = (k, v) => { filter[k] = v; keep(); head(); book(); };
  const pick = (k, v, text, cls = '') => el('button.chip' + cls, { type: 'button', 'data-k': k + v, 'aria-pressed': String(filter[k] === v), onclick: () => set(k, filter[k] === v && k !== 'show' ? '' : v) }, text);

  function patterns() {
    const n = new Map();
    for (const e of S.entries) for (const t of new Set(e.tags)) { const x = n.get(t) || [0, 0]; x[e.resolved ? 1 : 0]++; n.set(t, x); }
    const rows = [...n].sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1] || b[1][0] - a[1][0] || a[0].localeCompare(b[0])).slice(0, 8), max = Math.max(...rows.map(([, [a, b]]) => a + b));
    const line = [...S.entries].reverse().slice(-60);
    return el('aside.patterns', { 'aria-label': 'Your patterns' }, el('p.label', null, 'Your patterns'),
      rows.length ? rows.map(([t, [left, done]]) => {
        const a = el('i.left-part'), b = el('i.done-part');
        a.style.width = left / max * 100 + '%'; b.style.width = done / max * 100 + '%';
        return el('button.pattern', { type: 'button', 'data-k': 'bar' + t, 'aria-pressed': String(filter.tag === t), title: `${left} open, ${done} resolved`, onclick: () => { if (filter.tag !== t && !left) filter.show = 'all'; set('tag', filter.tag === t ? '' : t); } }, el('span.pname', null, t), el('b', null, String(left + done)), el('span.track', null, a, b));
      }) : el('p.muted', null, 'Tag your mistakes to see which ones repeat.'),
      el('p.label.second', null, 'Every mistake, oldest first'),
      el('div.cells', null, line.map((e) => el('button.cell' + (e.resolved ? '.done' : ''), { type: 'button', 'data-k': 'cell' + e.id, title: `${prob(e).title}: ${e.what.slice(0, 120)}`, 'aria-label': `${prob(e).title}: ${e.what.slice(0, 120)}, ${e.resolved ? 'resolved' : 'open'}`, onclick: () => jump(e) }))),
      el('p.legend', null, el('i.key'), 'open', el('i.key.done'), 'resolved'));
  }
  function jump(e) {
    open.add(e.id); flash = e.id;
    if (!shown().includes(e)) { Object.assign(filter, { q: '', tag: '', level: '', show: 'all' }); keep(); head(); }
    book();
    document.querySelector('.entry.flash')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    flash = null;
  }
  const block = (name, text, code) => text ? [el('p.label', null, name), code ? el('pre', { tabIndex: 0 }, text) : el('p.text', null, text)] : [];
  function entry(e) {
    const on = open.has(e.id), more = e.why || e.case || e.code, k = (x) => x + e.id;
    return el('li.entry' + (e.resolved ? '.done' : '') + (flash === e.id ? '.flash' : ''), null,
      el('button.what', { type: 'button', 'data-k': k('what'), 'aria-expanded': String(on), onclick: () => { if (on) open.delete(e.id); else open.add(e.id); book(); } }, el('span.words', null, e.what || 'No description'), el('span.when', null, day(e.created))),
      e.fix ? el('p.rule' + (on ? '' : '.short'), null, el('span', null, 'Rule'), el('span.words', null, e.fix)) : null,
      e.tags.length ? el('div.row.small', null, e.tags.map((t) => el('button.chip', { type: 'button', 'data-k': k('t' + t), 'aria-pressed': String(filter.tag === t), title: 'Show only this tag', onclick: () => set('tag', filter.tag === t ? '' : t) }, t))) : null,
      on ? el('div.more', null, more ? [block('Why', e.why), block('Failing case', e.case, true), block('Code', e.code, true)].flat() : el('p.muted', null, 'No details yet. Edit it to add the reason and the failing case.'),
        asking === e.id
          ? el('div.row.confirm', { role: 'group', 'aria-label': 'Confirm delete' }, el('span', null, 'Delete this mistake?'), btn('Delete', k('yes'), () => { asking = null; send('delete', { id: e.id, confirmed: true }); }, 'primary'), btn('Keep', k('no'), () => { asking = null; book(); }))
          : el('div.row', null, btn(e.resolved ? 'Reopen' : 'Mark resolved', k('res'), () => send('resolve', { id: e.id, resolved: !e.resolved })), S.review && e.slug ? btn('Add to review', k('rev'), () => send('review', { slug: e.slug }), '', { title: "Puts the problem in today's review" }) : null, btn('Edit', k('edit'), () => send('edit', { id: e.id }), 'quiet'), btn('Delete', k('del'), () => { asking = e.id; book(); document.querySelector('.confirm .btn:last-child')?.focus(); }, 'quiet'))) : null);
  }
  function group(list) {
    const p = prob(list[0]), s = p.slug;
    const note = { yes: ['Open note', 'Your note for this problem'], no: ['Create note', 'No note yet. This makes one in your notes folder'], folder: ['Notes folder missing', 'Check dsa.notesFolder in Settings'] }[p.note];
    return el('section.group', { 'aria-label': p.title }, el('header', null, el('span.no', { 'aria-hidden': 'true' }, p.id || '?'),
      el('div.name', null, el('button.link', { type: 'button', 'data-k': 'open' + s, disabled: !s, title: p.local ? 'Open this problem' : 'Not in your folder any more. This gets it from LeetCode again', onclick: () => send('open', { slug: s }) }, p.title), el('span.sub', null, p.difficulty ? el('span.' + p.difficulty, null, p.difficulty) : null, s && !p.local ? ' folder deleted' : null)),
      s ? el('div.row', null, note ? el('button.btn.quiet.note-' + p.note, { type: 'button', 'data-k': 'note' + s, disabled: p.note === 'folder', title: note[1], onclick: () => send('note', { slug: s }) }, note[0]) : null, btn('Add', 'addfor' + s, () => send('addFor', { slug: s }), 'quiet', { title: 'Another mistake on this problem', 'aria-label': `Add another mistake on ${p.title}` })) : null),
      el('ul', null, list.map(entry)));
  }
  function book() {
    if (deck) return;
    if (S.error) return draw('book', el('div.card.damaged', { role: 'alert' }, el('h2', null, 'The journal file could not be read'), el('p', null, S.error), el('p.muted', null, 'Your file was not touched. Anything you are writing stays here as a draft.')));
    if (!S.entries.length) return draw('book', F ? null : el('div.empty.first', null, el('div.cells', { 'aria-hidden': 'true' }, Array.from({ length: 7 }, () => el('i.cell'))), el('h2', null, 'No mistakes recorded'), el('p', null, 'After a failed run, press Record a mistake. The failing case is filled in for you.')));
    const list = shown(), groups = new Map(), any = filter.q || filter.tag || filter.level;
    for (const e of list) { const k = e.slug || e.id; groups.set(k, [...(groups.get(k) || []), e]); }
    const clear = () => { Object.assign(filter, { q: '', tag: '', level: '', show: 'all' }); keep(); head(); book(); };
    draw('book', el('div.layout', null, patterns(), el('div.main', null,
      el('div.filters', { role: 'search' }, el('input', { type: 'search', 'data-k': 'q', value: filter.q, placeholder: 'Search mistakes, rules and code', 'aria-label': 'Search mistakes', oninput: (e) => set('q', e.target.value) }),
        el('div.row', null, pick('show', 'open', 'Open'), pick('show', 'resolved', 'Resolved'), pick('show', 'all', 'All'), el('span.gap'), ...['Easy', 'Medium', 'Hard'].map((d) => pick('level', d, d)))),
      filter.tag ? el('p.active', null, 'Tag: ', el('b', null, filter.tag), btn('Clear', 'cleartag', () => set('tag', ''), 'quiet')) : null,
      el('p.sr', { role: 'status' }, plural(list.length, 'mistake') + ' shown'),
      list.length ? [...groups.values()].map(group) : el('div.empty', null, el('p', null, any ? 'Nothing matches these filters.' : filter.show === 'open' ? 'Nothing open. Every mistake here is resolved.' : 'Nothing resolved yet.'), btn('Show all', 'clear', clear)))));
  }

  // ---------- revisit: one at a time, the rule stays hidden until asked for ----------
  function startDeck(slug = '') {
    const pool = S.entries.filter((e) => !e.resolved && (slug ? e.slug === slug : true));
    if (!slug) { const now = new Set(shown().map((e) => e.id)), some = pool.filter((e) => now.has(e.id)); if (some.length) pool.splice(0, pool.length, ...some); }
    if (F) { send('close', { id: F.id, draft: draftOf() }); closeForm(); }
    if (!pool.length) { toast(slug ? 'No open mistakes on this problem.' : 'Nothing open to revisit.'); return; }
    pool.sort((a, b) => (a.seen || '').localeCompare(b.seen || '') || a.created.localeCompare(b.created));
    deck = { cards: pool, i: 0, shown: false, got: 0, shaky: 0 };
    $('head').hidden = $('book').hidden = true;
    drawDeck(); scrollTo(0, 0);
  }
  function closeDeck() { deck = null; $('head').hidden = $('book').hidden = false; $('revisit').replaceChildren(); head(); book(); }
  function answer(got) { send('seen', { id: deck.cards[deck.i].id, got }); deck[got ? 'got' : 'shaky']++; deck.i++; deck.shown = false; drawDeck(); }
  function drawDeck() {
    const n = deck.cards.length, e = deck.cards[deck.i], ticks = el('div.ticks', { 'aria-hidden': 'true' }, deck.cards.slice(0, 80).map((_, i) => el('i' + (i < deck.i ? '.past' : i === deck.i ? '.now' : ''))));
    const bar = el('div.row.spread', null, el('p.label', null, e ? `Revisit ${deck.i + 1} of ${n}` : 'Revisit finished'), btn('Back to journal', 'd-close', closeDeck, 'quiet', { title: 'Esc' }));
    if (!e) { draw('revisit', bar, ticks, el('div.card.face.end', null, el('h2', null, 'Done'), el('div.count', null, el('div', null, el('b.big.good', null, String(deck.got)), el('span', null, 'got it')), el('div', null, el('b.big.warn', null, String(deck.shaky)), el('span', null, 'still shaky'))), deck.shaky && S.review ? el('p.muted', null, "The shaky ones you have solved are in today's review.") : null, btn('Back to journal', 'd-end', closeDeck, 'primary'))); $('revisit').querySelector('.end .btn').focus(); return; }
    const p = prob(e);
    draw('revisit', bar, ticks, el('article.card.face' + (deck.shown ? '.turned' : ''), null,
      el('p.muted', null, nameOf(p), ' ', p.difficulty ? el('span.' + p.difficulty, null, p.difficulty) : null),
      el('h2.ask', null, e.what), e.case ? block('Failing case', e.case, true) : null,
      deck.shown
        ? el('div.answer', null, el('p.label', null, 'The rule'), el('p.lesson', null, e.fix || 'You did not write a rule for this one.'), block('Why', e.why), block('Code', e.code, true), e.tags.length ? el('div.row.small', null, e.tags.map((t) => el('span.chip', null, t))) : null,
          el('div.row.choice', null, btn('Got it', 'd-got', () => answer(true), 'primary', { title: 'Key 1. Marks it resolved' }), btn('Still shaky', 'd-shaky', () => answer(false), '', { title: 'Key 2' }), btn('Edit', 'd-edit', () => send('edit', { id: e.id }), 'quiet'), el('span.muted', null, S.review ? 'Got it resolves it. Shaky brings the problem back today.' : 'Got it resolves it. Shaky keeps it open.')))
        : el('div.question', null, el('p.lesson', null, 'What was the rule?'), btn('Show the rule', 'd-show', reveal, 'primary', { title: 'Space' }))));
    $('revisit').querySelector(deck.shown ? '[data-k="d-got"]' : '[data-k="d-show"]').focus({ preventScroll: true });
  }
  function reveal() { deck.shown = true; drawDeck(); }

  function toast(text, bad) { clearTimeout(toastTimer); draw('toast', el('div.note' + (bad ? '.isbad' : ''), null, el('span', null, text), btn('Dismiss', 'toast', () => draw('toast'), 'quiet'))); if (!bad) toastTimer = setTimeout(() => draw('toast'), 5000); }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (deck) {
      if (e.key === 'Escape') closeDeck();
      else if (deck.shown && (e.key === '1' || e.key === '2') && !e.repeat) answer(e.key === '1');
    } else if (e.key === '/' && S?.entries.length) { e.preventDefault(); document.querySelector('[data-k="q"]')?.focus(); }
  });
  addEventListener('message', ({ data: m }) => {
    if (m.type === 'state') {
      S = m;
      if (!S.error && filter.tag && !S.entries.some((e) => e.tags.includes(filter.tag))) { filter.tag = ''; keep(); }
      const fresh = S.entries.find((e) => e.id === justSaved);
      if (fresh && !shown().includes(fresh)) { Object.assign(filter, { q: '', tag: '', level: '', show: fresh.resolved ? 'all' : 'open' }); keep(); } // never hide what was just saved
      if (fresh) justSaved = null;
      asking = S.entries.some((e) => e.id === asking) ? asking : null; if (!deck) { head(); book(); } else if (deck.cards[deck.i]) { const x = S.entries.find((e) => e.id === deck.cards[deck.i].id); if (x) deck.cards[deck.i] = x; } }
    else if (m.type === 'form') openForm(m);
    else if (m.type === 'code' && F?.id === m.id) { F.code = m.code; touched(); drawForm(); }
    else if (m.type === 'failed' && F?.id === m.id) fail(m.message);
    else if (m.type === 'saved') { if (F?.id === m.id) closeForm(); justSaved = m.id; open.add(m.id); toast('Saved.'); }
    else if (m.type === 'revisit') { if (!S.error) startDeck(m.slug); }
    else if (m.type === 'toast') toast(m.text, m.bad);
  });
  send('ready');
})();
