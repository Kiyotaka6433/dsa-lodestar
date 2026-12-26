'use strict';
const api = acquireVsCodeApi();
const act = (e) => { const b = e.target.closest('[data-command],[data-dir]'); if (b) api.postMessage(b.dataset.dir ? { dir: b.dataset.dir } : { command: b.dataset.command }); };
document.addEventListener('click', act);
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('g.hex')) { e.preventDefault(); act(e); } });
