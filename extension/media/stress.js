(() => {
  'use strict';
  const vs = acquireVsCodeApi(), root = document.getElementById('stress'), CELLS = 120;
  let st = null, form = null, openInputs = new Set(), timer, sent = '', shown = '', live = null, focusResult = false;
  const post = (type, more) => vs.postMessage({ type, ...more });
  /** el('p.muted', {title: 'x'}, 'text', child) */
  function el(tag, props, ...kids) {
    const [name, ...cls] = tag.split('.'), n = document.createElement(name);
    if (cls.length) n.className = cls.join(' ');
    for (const [k, v] of Object.entries(props || {})) { if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k.includes('-') || k === 'role' || k === 'for') n.setAttribute(k, v); else n[k] = v; }
    n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
    return n;
  }
  const btn = (text, onclick, cls = '', props = {}) => el('button.btn' + cls, { type: 'button', onclick, ...props }, text);
  const select = (value, options, onchange, props = {}) => { const s = el('select', { onchange: (e) => onchange(e.target.value), ...props }, options.map(([v, t]) => el('option', { value: v }, t))); s.value = value; return s; };
  const changed = () => { clearTimeout(timer); timer = setTimeout(() => { sent = JSON.stringify(form); post('preview', { settings: form, lang: st.lang, ref: st.ref }); }, 250); };
  const number = (label, get, set, hint) => el('label', { title: hint || '' }, label, el('input', { type: 'text', inputMode: 'numeric', value: String(get()), spellcheck: false, oninput: (e) => { set(e.target.value.trim()); changed(); } }));
  const toggle = (label, get, set, hint) => el('label.tick', { title: hint || '' }, el('input', { type: 'checkbox', checked: get(), onchange: (e) => { set(e.target.checked); changed(); } }), el('span', {}, label));
  const start = () => { clearTimeout(timer); focusResult = true; post('start', { settings: form, lang: st.lang, ref: st.ref }); };

  // ---------- the wall: every cell is a share of the cases ----------
  function wall() {
    const w = el('div.wall', { 'aria-hidden': 'true' });
    for (let i = 0; i < CELLS; i++) w.append(el('i'));
    return w;
  }
  function paint(w, done, total, bad) {
    const n = total ? Math.floor(done / total * CELLS) : 0, b = bad ? Math.min(CELLS - 1, Math.floor((bad - 1) / total * CELLS)) : -1;
    [...w.children].forEach((c, i) => { c.className = i === b ? 'hit' : i < n && (b < 0 || i < b) ? 'ok' : ''; });
  }
  const PHASE = { compile: 'Compiling both sides', run: 'Running', shrink: 'Failure found. Making it smaller' };
  function updateLive(p) {
    if (!live) return;
    live.count.textContent = String(p.done); live.phase.textContent = PHASE[p.phase] || '';
    live.extra.textContent = [p.ms > 500 && p.phase === 'run' ? `${Math.round(p.done / p.ms * 1000)} per second` : '', p.skipped ? `${p.skipped} skipped` : ''].filter(Boolean).join(', ');
    live.bar.setAttribute('aria-valuenow', String(Math.round(p.done / p.total * 100)));
    live.box.classList.toggle('busy', p.phase !== 'run'); paint(live.wall, p.done, p.total, p.phase === 'shrink' ? p.done : 0);
  }

  const KIND = { fail: 'Wrong answer', error: 'Your solution threw an exception', crash: 'Your solution crashed', timeout: 'Your solution ran out of time' };
  const short = { fail: 'wrong answer', error: 'exception', crash: 'crash', timeout: 'timeout' };
  const linesOf = (input) => input.map((l, i) => (!st.problem.design && st.problem.names[i] ? `${st.problem.names[i]} = ${l}` : l)).join('\n');
  function failureView(f, heading) {
    return el('div.finding', {}, heading,
      el('p.label', {}, f.size > f.input.join('').length ? 'Smallest failing input found' : 'Failing input'), el('pre.input', { tabIndex: 0 }, linesOf(f.input)),
      el('div.versus', {}, el('div', {}, el('p.label', {}, 'Reference says'), el('pre.want', { tabIndex: 0 }, f.expected)), el('div', {}, el('p.label', {}, 'You say'), el('pre.got', { tabIndex: 0 }, f.actual))),
      f.log ? el('details', {}, el('summary', {}, 'Printed output'), el('pre', {}, f.log)) : null,
      f.alone === false ? el('p.warn', {}, 'This input passes when it runs alone. Your solution probably keeps a static or global value from one case to the next.') : null,
      el('div.row.acts', {}, btn('Add to tests.txt', () => post('add', { file: f.file }), '.primary'), btn('Debug this case', () => post('debug', { file: f.file })), btn('Record mistake', () => post('record', { file: f.file })), btn('Replay this seed', () => { focusResult = true; post('replay', { file: f.file }); }, '', { disabled: !!st.running || st.busyElsewhere }), btn('Open saved file', () => post('json', { file: f.file }), '.quiet')));
  }
  function result() {
    const o = st.outcome, box = el('section.card.result', { 'aria-live': 'polite', tabIndex: -1 }), w = wall();
    live = null;
    if (st.running) {
      live = { box, wall: w, count: el('span.big', {}, '0'), phase: el('p.label'), extra: el('p.muted'), bar: el('div', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'Cases done' }, w) };
      box.setAttribute('aria-live', 'off');
      box.append(el('div.row.spread', {}, el('div', {}, live.phase, el('p.score', {}, live.count, ` of ${st.running.total}`)), btn('Stop', () => post('stop'), '.stop')), live.bar, live.extra);
      updateLive(st.running);
      return box;
    }
    const f = o?.failure;
    if (!o) box.append(el('div.row.spread', {}, el('div', {}, el('p.label', {}, 'Ready'), el('p.score', {}, el('span.big', {}, String(form.count)), ' random cases')), go()), w, st.ref ? el('p.muted', {}, 'Each case runs through your solution and the reference. The first difference stops the test.') : el('p.warn', {}, 'Create a reference solution above to begin.'));
    else {
      const head = (label, big, rest, cls) => el('div.row.spread', {}, el('div', {}, el('p.label', {}, label), el('p.score', {}, el('span.big' + cls, {}, big), ' ' + rest)), go());
      if (o.kind === 'pass') box.classList.add('passed');
      if (o.kind === 'pass') box.append(head(o.replayed === 'fixed' ? 'The saved failure is fixed' : 'No difference found', String(o.done - (o.skipped || 0)), `cases agree, seed ${o.seed}`, '.good'), w);
      else if (o.kind === 'stopped') box.append(head('Stopped', String(o.done || 0), `of ${o.total} cases, no difference so far`, ''), w);
      else if (f) box.append(head(o.replayed === 'fails' ? 'Still failing' : KIND[o.kind], String(o.case), `is the failing case, seed ${o.seed}`, '.bad'), w, failureView(f));
      else if (o.kind === 'reference') box.append(head('The reference failed, not your solution', String(o.case), 'is the case it could not answer', '.warn'), w,
        el('p', {}, { error: 'It threw an exception. Either this input breaks a promise of the problem, or the reference has a bug.', crash: 'It crashed. Fix the reference, or tighten the inputs if this case is not allowed.', timeout: 'It took too long. Use smaller inputs or raise the time limit.' }[o.why]), el('pre.input', { tabIndex: 0 }, linesOf(o.input)), el('pre', { tabIndex: 0 }, o.message),
        o.why === 'error' && !form.skip ? btn('Skip such cases and run again', () => { form.skip = true; start(); }) : null);
      else if (o.kind === 'compile') box.append(head(o.side === 'solution' ? 'Your solution does not compile' : 'The reference does not compile', o.file, '', '.warn'), el('pre', { tabIndex: 0 }, o.detail), btn(`Open ${o.file}`, () => (o.side === 'solution' ? post('solution') : post('reference', { lang: st.ref }))));
      else box.append(head('Could not run', 'One thing to fix first', '', '.warn'), el('p', {}, o.message));
      paint(w, o.kind === 'pass' ? o.total : o.done || 0, o.total || 1, f || o.kind === 'reference' ? o.case : 0);
      for (const x of o.warnings || []) box.append(el('p.warn', {}, x));
      if (o.skipped) box.append(el('p.muted', {}, `${o.skipped} cases were skipped because the reference refused the input.${o.skipped > o.done / 2 ? ' That is a lot: tighten the inputs below.' : ''}`));
    }
    return box;
  }
  const go = () => btn(st.outcome ? 'Run again' : 'Start', start, '.primary', { disabled: !st.ref || !st.lang || !!st.unsupported || st.busyElsewhere, id: 'go' });

  // ---------- who runs against whom ----------
  function duel() {
    const cur = st.refs.find((r) => r.id === st.ref), ready = st.refs.filter((r) => r.exists), rest = st.refs.filter((r) => !r.exists);
    const mine = el('div.side', {}, el('p.label', {}, 'Your solution'), st.langs.length ? select(st.lang, st.langs.map((l) => [l.id, `${l.label}, ${l.file}`]), (v) => { st.lang = v; changed(); }, { 'aria-label': 'Your solution' }) : el('p', {}, 'No solution file yet.'), st.langs.length ? btn('Open', () => post('solution'), '.quiet') : null);
    const other = el('div.side', {}, el('p.label', {}, 'Reference'), ready.length ? select(st.ref, ready.map((l) => [l.id, `${l.label}, ${l.file}`]), (v) => { st.ref = v; changed(); draw(); }, { 'aria-label': 'Reference solution' }) : el('p', {}, 'A simple version you trust, even if it is slow. Any language works.'),
      el('div.row', {}, ready.length ? btn('Open', () => post('reference', { lang: st.ref }), '.quiet') : null, rest.map((l) => btn(`${ready.length ? 'Add' : 'Create'} ${l.label}`, () => post('reference', { lang: l.id }), ready.length ? '.quiet' : '.primary'))),
      cur?.stub ? el('p.warn', {}, 'Still the empty template. Write the solution in it before you start.') : null);
    return el('section.duel', { 'aria-label': 'Solutions' }, mine, el('div.vs', { 'aria-hidden': 'true' }, 'VS'), other);
  }

  // ---------- settings ----------
  function setup() {
    return el('section.card', {}, el('h2', {}, 'Run'),
      el('div.fields', {}, number('Cases', () => form.count, (v) => { form.count = v; }), number('Seed', () => form.seed, (v) => { form.seed = v; }, 'The same seed and settings always make the same cases'), number('Largest size', () => form.size, (v) => { form.size = v; }, 'Longest array, text or tree. Cases start small and grow to this.'),
        number('Smallest value', () => form.min, (v) => { form.min = v; }), number('Largest value', () => form.max, (v) => { form.max = v; }), number('Time limit, ms', () => form.limit, (v) => { form.limit = v; }, 'For one case')),
      el('label', {}, 'Answers match when', select(form.compare, [['exact', 'they are equal'], ['outer', 'they hold the same items, in any order'], ['any', 'they match in any order, inside groups too']], (v) => { form.compare = v; changed(); })),
      toggle('Skip inputs the reference refuses with an exception', () => form.skip, (v) => { form.skip = v; }), toggle('Also try the largest allowed values', () => form.extreme, (v) => { form.extreme = v; }, 'Finds overflow. Can be too slow for a simple reference.'),
      el('div.row.acts', {}, btn('New seed', () => { form.seed = 1 + Math.floor(Math.random() * 999999); changed(); draw(); }), btn('Reset to the statement', () => { shown = ''; post('reset'); }, '.quiet')));
  }
  const pair = (label, s, key) => el('div.pair', { role: 'group', 'aria-label': `${label} of ${s.name}` }, el('span', {}, label), ...[0, 1].flatMap((i) => [i ? el('span.to', {}, 'to') : null, el('input', { type: 'text', inputMode: 'numeric', value: String(s[key][i]), 'aria-label': `${i ? 'Largest' : 'Smallest'} ${label.toLowerCase()} of ${s.name}`, oninput: (e) => { s[key] = s[key].with(i, e.target.value.trim()); changed(); } })]));
  const say = ([a, b]) => (a === b ? String(a) : `${a} to ${b}`);
  function summary(s, links) {
    const out = [], numeric = ['integer', 'long', 'double'].includes(s.leaf);
    if (s.lenAs) out.push(`as long as ${s.lenAs}`); else if (s.dims) out.push(`${s.dims === 2 ? 'rows' : s.node === 'TreeNode' ? 'nodes' : 'length'} ${say(s.len)}`);
    if (s.leaf === 'string' && !(s.lenAs && !s.dims)) out.push(`text ${say(s.chars)}`);
    if (s.link) out.push(links.find((l) => l.id === s.link)?.label || ''); else if (numeric && !s.permutation) out.push(`values ${say(s.val)}`);
    if (['string', 'character'].includes(s.leaf)) out.push(`letters ${s.alphabet.length > 14 ? s.alphabet.slice(0, 12) + '...' : s.alphabet}`);
    out.push({ asc: 'sorted', desc: 'sorted down' }[s.order], s.distinct && 'distinct', s.permutation && 'permutation', s.dims === 2 && { square: 'square', rect: 'rectangular' }[s.matrix], s.dims === 2 && { asc: 'rows sorted', strict: 'rows rising', distinct: 'rows distinct' }[s.rows], s.bst && 'search tree');
    return out.filter(Boolean).join(', ');
  }
  function input(s) {
    const numeric = ['integer', 'long', 'double'].includes(s.leaf), { lens, links } = st.links[s.name] || { lens: [], links: [] }, line = el('span.muted', {}, summary(s, links));
    const flag = (label, key) => toggle(label, () => s[key], (v) => { s[key] = v; line.textContent = summary(s, links); });
    const choice = (label, key, options) => el('label', {}, label, select(s[key], options, (v) => { s[key] = v; line.textContent = summary(s, links); changed(); draw(); }));
    const body = el('div.fields', { oninput: () => { line.textContent = summary(s, links); } },
      s.dims && !s.lenAs ? pair(s.dims === 2 ? 'Rows' : s.node === 'TreeNode' ? 'Nodes' : 'Length', s, 'len') : null, s.dims === 2 ? pair('Row length', s, 'inner') : null, s.leaf === 'string' && !(s.lenAs && !s.dims) ? pair('Text length', s, 'chars') : null, numeric && !s.link ? pair('Values', s, 'val') : null,
      ['string', 'character'].includes(s.leaf) ? el('label', {}, 'Letters to use', el('input', { type: 'text', value: s.alphabet, spellcheck: false, oninput: (e) => { s.alphabet = e.target.value; changed(); } })) : null,
      lens.length ? choice('Same length as', 'lenAs', [['', 'nothing'], ...lens.map((n) => [n, n])]) : null, links.length ? choice(s.dims ? 'Each value is' : 'Value is', 'link', [['', 'any value in the range'], ...links.map((l) => [l.id, l.label])]) : null,
      s.dims && s.node !== 'TreeNode' ? choice('Order', 'order', [['any', 'any'], ['asc', 'sorted'], ['desc', 'sorted down']]) : null, s.dims === 2 && s.node !== 'ListNode' ? choice('Shape', 'matrix', [['free', 'rows of any length'], ['rect', 'rectangle'], ['square', 'square']]) : null, s.dims === 2 ? choice('Inside each row', 'rows', [['any', 'any values'], ['asc', 'sorted'], ['strict', 'sorted, no repeats'], ['distinct', 'no repeats']]) : null,
      s.dims ? flag(s.dims === 2 ? 'No repeated rows' : 'No repeated values', 'distinct') : null, s.dims === 1 && numeric && !s.node ? flag('A permutation', 'permutation') : null, s.node === 'TreeNode' ? flag('A binary search tree', 'bst') : null);
    return el('details.input', { open: openInputs.has(s.name), ontoggle: (e) => { if (e.target.open) openInputs.add(s.name); else openInputs.delete(s.name); } }, el('summary', {}, el('b', {}, s.name), el('span.chip', {}, s.type), line), body);
  }
  function inputs() {
    const roles = Object.keys(form.roles || {});
    return el('section.card', {}, el('h2', {}, 'Inputs'), el('p.muted', {}, 'Read from the statement. Open one to change its limits.'), form.params.map(input),
      roles.length ? el('div.fields.roles', {}, roles.map((m) => el('label', {}, m, select(form.roles[m], [['any', 'can be called any time'], ['adds', 'adds an item'], ['removes', 'removes an item'], ['needs', 'needs an item']], (v) => { form.roles[m] = v; changed(); })))) : null,
      st.promises.length || st.many ? el('div.promise', {}, el('h3', {}, 'Random inputs can break these'), el('ul', {}, st.promises.map((p) => el('li', {}, p)), st.many ? el('li', {}, 'Several answers can be right here, so a different answer is not always a mistake.') : null), st.promises.length ? el('p.muted', {}, 'Set the limits above, or let the reference throw an exception for inputs that are not allowed.') : null) : null,
      st.missed.length ? el('details', {}, el('summary', {}, `${st.missed.length} ${st.missed.length === 1 ? 'line' : 'lines'} of the constraints not used`), el('ul', {}, st.missed.map((p) => el('li', {}, p)))) : null);
  }
  function samples(data) {
    return el('section.card', { id: 'samples', 'aria-live': 'polite' }, el('h2', {}, 'What it will try'), data.error ? el('p.warn', {}, data.error) : data.samples.map((s) => el('div', {}, el('p.label', {}, `Case ${s.case}`), el('pre', { tabIndex: 0 }, linesOf(s.lines)))));
  }
  function history() {
    if (!st.failures.length) return null;
    const list = st.failures.filter((f) => f.file !== st.outcome?.failure?.file);
    return list.length ? el('section.history', {}, el('h2', {}, 'Saved failures'), list.map((f) => el('details.card', {}, el('summary', {}, el('b.bad', {}, short[f.kind] || f.kind), el('span', {}, `seed ${f.seed}, case ${f.case}`), el('span.muted', {}, `${f.language} against ${f.reference}, ${new Date(f.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`)), failureView(f)))) : null;
  }
  function draw() {
    if (!st) return;
    if (!st.problem) { root.replaceChildren(el('div.empty', {}, el('h1', {}, 'Stress test'), el('p', {}, 'Open a problem first (Alt+D, then O), then open this page again.'))); return; }
    const y = scrollY, head = el('header', {}, el('p.label', {}, 'Stress test'), el('h1', {}, `${st.problem.id}. ${st.problem.title}`), el('span', { className: st.problem.difficulty }, st.problem.difficulty));
    if (st.unsupported) { root.replaceChildren(head, el('section.card', {}, el('h2', {}, 'Not available for this problem'), el('p', {}, st.unsupported))); return; }
    root.replaceChildren(head, st.busyElsewhere ? el('p.warn', {}, 'Another problem is being tested. Wait for it to finish.') : '', duel(), result(), el('p.note', { id: 'note', role: 'status' }), el('div.columns', { inert: !!st.running }, el('div', {}, setup(), samples(st)), inputs()), history() || '');
    scrollTo(0, y);
  }
  addEventListener('message', ({ data: m }) => {
    if (m?.type === 'state') {
      const was = st?.running; st = m;
      // Keep what is being typed: an update from elsewhere carries the last settings this page sent.
      const key = JSON.stringify(m.settings), active = document.activeElement;
      if (!form || key !== shown) form = m.settings ? JSON.parse(key) : null;
      shown = key;
      if (active && root.contains(active) && active.matches('.columns input[type=text]') && !!was === !!m.running && !m.running && root.querySelector('.columns')) { root.querySelector('.duel')?.replaceWith(duel()); root.querySelector('.result')?.replaceWith(result()); return; }
      draw();
      if (was && !m.running && focusResult) { focusResult = false; root.querySelector('.result')?.focus({ preventScroll: true }); }
      else if (!was && m.running) root.querySelector('.stop')?.focus({ preventScroll: true });
    } else if (m?.type === 'progress') { if (st) st.running = m; updateLive(m); }
    else if (m?.type === 'samples') { if (st) { st.samples = m.samples; st.error = m.error; } document.getElementById('samples')?.replaceWith(samples(m)); const b = document.getElementById('go'); if (b) b.disabled = !!m.error || !st.ref || !st.lang || st.busyElsewhere; }
    else if (m?.type === 'note') { const n = document.getElementById('note'); if (n) { n.textContent = m.text; } }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { const b = document.getElementById('go'); if (b && !b.disabled) b.click(); } });
  post('ready');
})();
