// Runs inside the page (shot-pages.mjs --js=@test/tools/site-flow.js) and returns what does not work.
(async () => {
  const bad = [], $ = (s) => document.querySelector(s), wait = (ms = 60) => new Promise((ok) => setTimeout(ok, ms));
  const ok = (name, x) => { if (!x) bad.push(name + ' | ' + location.hash + ' | ' + ($('#shell').dataset.page || 'lesson') + ' | ' + $('#title').textContent); };
  const at = () => $('#shell').dataset.page || 'lesson', key = (k) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const seen = () => JSON.parse(localStorage.getItem('dsa.seen') || '[]');
  const click = async (text, inside = '#page') => { const b = [...document.querySelectorAll(inside + ' button, ' + inside + ' a')].find((x) => x.textContent.trim().startsWith(text)); if (!b) { bad.push('no button ' + text); return; } b.click(); await wait(); };
  ok('home is first', at() === 'home' && $('.hm-hero'));
  ok('home marks nothing as opened', !seen().includes('bubble'));
  for (const name of ['roadmap', 'topics', 'patterns', 'practice', 'guide']) { $('#site-nav [data-go=' + name + ']').click(); await wait(); ok('menu ' + name, at() === name && location.hash === '#' + name && $('#page').children.length === 1 && $('#site-nav [aria-current]').dataset.go === name); }
  $('#site-nav [data-go=patterns]').click(); await wait();
  await click('Tree'); ok('root in the address', location.hash === '#patterns=tree');
  await click('An answer for every node'); ok('leaf in the address', location.hash === '#patterns=tree.treeall' && $('.tr-detail h4').textContent.length > 3 && $('.tr-leaf[aria-pressed=true]'));
  const step = dsaPlayer.index(); key(' '); key('ArrowRight'); key(']'); key('p'); await wait(); ok('player keys are off', dsaPlayer.index() === step && !dsaPlayer.playing() && at() === 'patterns');
  await click('See how it works'); ok('leaf opens the lesson', at() === 'lesson' && location.hash === '#algo=rerooting' && dsaPlayer.algorithm().id === 'rerooting' && document.title.startsWith($('#title').textContent));
  ok('lesson counts as opened', seen().at(-1) === 'rerooting'); ok('stage is drawn and fitted', $('#stage').clientHeight > 150 && $('#stage').children.length);
  await wait(300); key('ArrowRight'); ok('player keys are on', dsaPlayer.index() === 1);
  history.back(); await wait(200); ok('Back returns to the leaf', at() === 'patterns' && location.hash === '#patterns=tree.treeall' && $('.tr-leaf[aria-pressed=true]'));
  history.forward(); await wait(200); ok('Forward keeps the step', at() === 'lesson' && dsaPlayer.index() === 1);
  $('#btn-next-lesson').click(); await wait(); const second = dsaPlayer.algorithm().id; ok('next lesson', second !== 'rerooting'); history.back(); await wait(200); ok('Back between lessons', dsaPlayer.algorithm().id === 'rerooting');
  $('#btn-play').click(); await wait(); $('#site-nav [data-go=topics]').click(); await wait(); ok('playback stops', !dsaPlayer.playing());
  const f = $('#tp-find'); f.value = 'kmp'; f.dispatchEvent(new Event('input')); await wait(); ok('topic filter', [...document.querySelectorAll('.tp-group li')].filter((x) => x.offsetParent).length === 1);
  dsaPages.go('patterns'); await wait(); const t = $('#tr-find'); t.value = 'largest sum'; t.dispatchEvent(new Event('input')); await wait(); ok('tree search', [...document.querySelectorAll('.tr-leaf')].some((x) => x.textContent.includes('Kadane')) && document.querySelectorAll('.tr-leaf').length < 12);
  t.value = 'zzzzqq'; t.dispatchEvent(new Event('input')); await wait(); ok('search without a hit says so', $('.tr-said').textContent.startsWith('No branch') && $('.tr-leaf')); t.value = ''; t.dispatchEvent(new Event('input'));
  await click('Whole tree'); ok('whole tree', document.querySelectorAll('.tr-plant').length === 11 && document.querySelectorAll('.tr-leaf').length > 80);
  dsaPages.go('practice', 'kmp'); await wait(); const n = document.querySelectorAll('.pp-list li').length; ok('practice by topic', n > 3 && n < 60 && $('#pp-topic').value === 'kmp');
  $('.pp-list .pr-tick').click(); await wait(); ok('tick', $('.pp-list .pr-tick').getAttribute('aria-pressed') === 'true' && JSON.parse(localStorage.getItem('dsa.solved')).length === 1); $('.pp-list .pr-tick').click();
  await click('Pick one for me'); ok('pick one', document.querySelectorAll('.pp-list li').length === 1); await click('Back to the list'); ok('back to the list', document.querySelectorAll('.pp-list li').length === n);
  $('#pp-find').value = 'zzz'; $('#pp-find').dispatchEvent(new Event('input')); await wait(); ok('nothing found', $('.pp-line').textContent.includes('No question')); $('#pp-find').value = ''; $('#pp-find').dispatchEvent(new Event('input'));
  for (const part of ['limits', 'cost', 'cpp']) { location.hash = '#guide=' + part; await wait(120); ok('guide ' + part, at() === 'guide' && $('.gd-side [aria-current]') && $('.gd-book').textContent.length > 900); }
  location.hash = '#patterns=array.nonsense%'; await wait(120); ok('damaged link', at() === 'patterns' && $('.tr-leaf'));
  location.hash = '#constructor'; await wait(120); ok('unknown page', at() === 'lesson' || at() === 'home');
  dsaPages.go('home'); await wait(); ok('recently opened', $('.hm-row') && $('.hm-start').textContent.startsWith('Continue'));
  window.postMessage({ type: 'lesson', id: 'dijkstra' }, '*'); await wait(150); ok('message from VS Code opens a lesson', at() === 'lesson' && dsaPlayer.algorithm().id === 'dijkstra');
  dsaPages.go('home'); await wait(); window.postMessage({ type: 'case', input: '[1,2,3]' }, '*'); await wait(150); ok('message with a test case', at() === 'lesson' && $('#shell').dataset.mode === 'case');
  dsaPages.go('home'); await wait(); await click('Draw it'); ok('own test case', $('#shell').dataset.mode === 'case' && at() === 'lesson');
  $('#filter').focus(); $('#filter').value = 'fenwick'; $('#filter').dispatchEvent(new Event('input')); $('#filter').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(); ok('search from anywhere', dsaPlayer.algorithm() && /fenwick/.test(dsaPlayer.algorithm().id));
  const ids = [...document.querySelectorAll('[id]')].map((x) => x.id); ok('ids are unique: ' + ids.filter((x, i) => ids.indexOf(x) !== i), new Set(ids).size === ids.length);
  dsaPages.go('home');
  return bad.length ? bad : 'all fine';
})()
