'use strict';
const api = acquireVsCodeApi();
document.addEventListener('click', (e) => { const b = e.target.closest('[data-command]'); if (b) api.postMessage({ command: b.dataset.command }); const l = e.target.closest('[data-lesson]'); if (l) api.postMessage({ lesson: l.dataset.lesson }); });
const box = document.getElementById('results');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const LABEL = { pass: 'PASS', order: 'PASS?', shown: 'OUTPUT', fail: 'FAIL', error: 'ERROR', crash: 'CRASH', timeout: 'TIME LIMIT' };
window.addEventListener('message', ({ data }) => {
  box.replaceChildren(); box.hidden = false;
  if (data.type === 'compile') { box.className = 'bad'; box.append(el('h2', '', 'Compile error'), el('pre', '', data.text)); }
  if (data.type === 'results') {
    const passed = data.results.filter((r) => r.status === 'pass' || r.status === 'order').length;
    box.className = data.ok ? 'ok' : 'bad';
    box.append(el('h2', '', data.ok ? `Pattern green: ${passed} of ${data.results.length} passed` : `Pattern blue: ${passed} of ${data.results.length} passed`));
    data.results.forEach((r, i) => {
      const c = el('div', `case ${r.status}`);
      c.append(el('b', '', LABEL[r.status]), `case ${i + 1}`);
      if (r.ms != null) c.append(el('span', 'ms', `${r.ms.toFixed(2)} ms`));
      if (r.status !== 'pass') c.append(el('pre', '', `input\n${r.input.join('\n')}\n\nexpected  ${r.expected}\ngot       ${r.actual}`));
      if (r.status === 'order') c.append(el('div', 'ms', 'Same items in a different order. Fine only if the problem accepts any order.'));
      if (r.log) c.append(el('pre', '', `printed\n${r.log}`));
      box.append(c);
    });
  }
  box.scrollIntoView({ block: 'nearest' });
});
