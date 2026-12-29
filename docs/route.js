// Addresses. In a file or in VS Code every place is a hash (#algo=dfs). The hosted build has a real page for each lesson
// (/algorithms/dfs/), so links can be shared and found. The rest of the site only ever sees the hash form.
// tools/build-web.mjs sets data-hosted on <html> to the folder of the scripts.
(function () {
  'use strict';
  // Links shown on the site. An empty one is left out.
  window.dsaSite = { github: 'https://github.com/Kiyotaka6433/dsa-lodestar', linkedin: 'https://www.linkedin.com/in/aryan-mori-5480b8428/', extension: 'https://marketplace.visualstudio.com/items?itemName=aryanmori.dsa-lodestar' };

  const folder = document.documentElement.dataset.hosted || '';
  const PAGES = ['roadmap', 'topics', 'patterns', 'practice', 'guide'];

  function read() {
    if (!folder || location.hash.length > 1) return location.hash;
    const [, a, b] = location.pathname.split('/');
    if (a === 'algorithms' && /^[a-z0-9-]+$/.test(b || '')) return '#algo=' + b;
    return PAGES.includes(a) ? '#' + a : '';
  }
  function url(hash) {
    if (!folder) return hash;
    const lesson = /^#algo=([a-z0-9-]+)(&.*)?$/.exec(hash), page = /^#(\w+)(=.*)?$/.exec(hash);
    if (lesson) return '/algorithms/' + lesson[1] + '/' + (lesson[2] ? hash : '');
    if (page && PAGES.includes(page[1])) return '/' + page[1] + '/' + (page[2] ? hash : '');
    return hash === '#home' || !hash ? '/' : '/' + hash;
  }
  function write(how, hash) {
    try { if (read() !== hash) history[how](null, '', url(hash)); } catch (e) { /* a webview may refuse; the page works without it */ }
  }
  /** Runs when the visitor goes back, forward or edits the address. */
  function listen(run) { window.addEventListener(folder ? 'popstate' : 'hashchange', run); }

  // Online, the notes of a lesson arrive with the lesson instead of all 335 at once.
  const asked = new Map();
  function notes(id) {
    if (!folder) return null;
    if (!asked.has(id)) asked.set(id, new Promise((done) => {
      const s = document.createElement('script');
      s.src = folder + 'notes/' + id + '.js';
      s.onload = () => done(true);
      s.onerror = () => { asked.delete(id); done(false); };
      document.head.append(s);
    }));
    return asked.get(id);
  }
  window.dsaRoute = { read, url, write, listen, notes };

  for (const a of document.querySelectorAll('[data-go]')) a.setAttribute('href', url('#' + a.dataset.go));
  const star = document.getElementById('star-link');
  if (star) { star.hidden = !window.dsaSite.github; star.href = window.dsaSite.github; }
})();
