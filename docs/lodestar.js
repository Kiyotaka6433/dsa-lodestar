// The star of the home page. It turns towards the pointer, lights what is pointed at,
// and sends a beam to a control before that control does its work.
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => 1 - (1 - t) ** 3;
  const SHOT = 340, GROW = 240, FADE = 220, FLASH = 420;

  /* ---------- light: one canvas over the whole window that never takes a click ---------- */
  const sky = document.createElement('canvas');
  sky.className = 'star-sky';
  sky.setAttribute('aria-hidden', 'true');
  document.body.append(sky);
  const air = sky.getContext('2d');
  let beams = [], flashes = [], origin = () => null, airFrame = 0;
  const wake = () => { if (!airFrame) airFrame = requestAnimationFrame(drawAir); };
  const colour = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  function drawAir(now) {
    airFrame = 0;
    const w = innerWidth, h = innerHeight, scale = Math.min(devicePixelRatio || 1, 1.5);
    if (sky.width !== Math.round(w * scale) || sky.height !== Math.round(h * scale)) {
      sky.width = Math.round(w * scale); sky.height = Math.round(h * scale);
    }
    air.setTransform(scale, 0, 0, scale, 0, 0);
    air.clearRect(0, 0, w, h);
    const from = origin(), rgb = colour('--star-light') || '255 200 60';
    const light = a => 'rgb(' + rgb + ' / ' + a.toFixed(3) + ')';
    let moving = false;
    beams = beams.filter(b => b.el.isConnected && !(b.end && now >= b.end + FADE));
    if (from) for (const b of beams) {
      const age = now - b.start;
      if (age < 0) { moving = true; continue; }
      const grow = ease(clamp(age / b.grow, 0, 1)), gone = b.end ? clamp((now - b.end) / FADE, 0, 1) : 0;
      if (grow < 1 || b.end) moving = true;
      const r = b.el.getBoundingClientRect(), mx = (r.left + r.right) / 2, my = (r.top + r.bottom) / 2;
      const dx = mx - from.x, dy = my - from.y;
      // The thread ends where it meets the edge of the control.
      const stop = 1 - Math.min(r.width / 2 / (Math.abs(dx) || 1e-6), r.height / 2 / (Math.abs(dy) || 1e-6), 1);
      const far = Math.hypot(dx, dy) * stop, power = b.power * (1 - gone);
      if (far > 1) {
        air.save();
        air.translate(from.x, from.y); air.rotate(Math.atan2(dy, dx));
        const front = far * grow, sleeve = 7, soft = air.createLinearGradient(0, -sleeve, 0, sleeve);
        for (const [at, a] of [[0, 0], [.3, .05], [.5, .22], [.7, .05], [1, 0]]) soft.addColorStop(at, light(power * a));
        air.fillStyle = soft;
        air.beginPath(); air.moveTo(0, -sleeve); air.lineTo(front, -sleeve * .45); air.lineTo(front, sleeve * .45); air.lineTo(0, sleeve); air.fill();
        // The bright hair in the middle, finest where it lands.
        const hair = air.createLinearGradient(0, 0, far, 0);
        hair.addColorStop(0, light(Math.min(1, power))); hair.addColorStop(1, light(power * .55));
        air.fillStyle = hair;
        air.beginPath(); air.moveTo(0, -1.3); air.lineTo(front, -.45); air.lineTo(front, .45); air.lineTo(0, 1.3); air.fill();
        const tip = air.createRadialGradient(front, 0, 0, front, 0, 15);
        tip.addColorStop(0, light(power * .5)); tip.addColorStop(.25, light(power * .16)); tip.addColorStop(1, light(0));
        air.fillStyle = tip; air.fillRect(front - 15, -15, 30, 30);
        air.restore();
      }
    }
    // The star stands in front of its own light.
    if (from && beams.length) {
      air.globalCompositeOperation = 'destination-out'; air.fillStyle = air.strokeStyle = '#000'; air.lineWidth = 3; air.lineJoin = 'round';
      for (const f of from.shape) { air.beginPath(); for (const [x, y] of f) air.lineTo(x + from.left, y + from.top); air.closePath(); air.fill(); air.stroke(); }
      air.globalCompositeOperation = 'source-over';
    }
    flashes = flashes.filter(f => now < f.start + FLASH);
    for (const f of flashes) {
      moving = true;
      const t = clamp((now - f.start) / FLASH, 0, 1), size = 40 + ease(t) * Math.max(w, h) * .8;
      const g = air.createRadialGradient(f.x, f.y, 0, f.x, f.y, size);
      g.addColorStop(0, light(.3 * (1 - t))); g.addColorStop(1, light(0));
      air.fillStyle = g; air.fillRect(0, 0, w, h);
    }
    if (moving) wake();
  }

  /* ---------- the star ---------- */
  // Ten points around a raised middle, front and back: twenty flat faces.
  const rim = Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .385 : 1;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  });
  const faces = rim.flatMap((a, i) => { const b = rim[(i + 1) % 10]; return [[a, b, [0, 0, .3]], [b, a, [0, 0, -.3]]]; });
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

  window.createLodestar = ({ el, root }) => {
    const canvas = el('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const star = el('button', 'star-button', [canvas]);
    star.type = 'button';
    star.setAttribute('aria-label', 'Light up every path');
    const rays = el('div', 'star-rays', [el('i')]);
    rays.setAttribute('aria-hidden', 'true');
    star.title = 'Press to light every path, drag to spin';
    const node = el('section', 'star-stage', [star]);
    node.setAttribute('aria-label', 'Lodestar');
    root.prepend(rays);
    const ctx = canvas.getContext('2d');
    let turn = { x: 0, y: 0 }, aim = { x: -.16, y: -.3 }, spin = 0, pulse = -Infinity, frame = 0, last = 0;
    let drag = null, dragged = false, stopped = false, awake = performance.now(), hot = null, shot = null, passing = false, shape = [];

    const place = () => {
      const r = canvas.getBoundingClientRect();
      return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width * .36, left: r.left, top: r.top, shape } : null;
    };
    origin = place;
    function settle() {
      const c = place();
      if (!c) return;
      rays.style.setProperty('--sx', c.x + 'px'); rays.style.setProperty('--sy', c.y + 'px');
      if (beams.length) wake();
      ask();
    }
    const ask = () => { if (!frame && !stopped) frame = requestAnimationFrame(draw); };
    function stir() { awake = performance.now(); rays.classList.remove('rest'); ask(); }

    function draw(now) {
      frame = 0;
      if (stopped) return;
      const dt = Math.min(50, now - last); last = now;
      const w = canvas.clientWidth, h = canvas.clientHeight, scale = Math.min(devicePixelRatio || 1, 2);
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * scale)) { canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale); }
      const still = calm.matches, k = still ? 1 : 1 - Math.exp(-dt / 130);
      if (!drag) {
        turn.y += spin * dt; spin *= Math.exp(-dt / 700);
        if (Math.abs(spin) < .0004) {
          spin = 0;
          const home = aim.y + TAU * Math.round((turn.y - aim.y) / TAU); // back to the front by the short way
          turn.y += (home - turn.y) * k; turn.x += (aim.x - turn.x) * k;
        }
      }
      const beat = clamp((now - pulse) / 520, 0, 1), swell = still ? 0 : Math.sin(beat * Math.PI);
      const sway = still ? 0 : Math.sin(now / 1900) * .035;
      const size = Math.min(w, h) * .4 * (1 + swell * .07 + (still ? 0 : Math.sin(now / 1500) * .008));
      const cx = Math.cos(turn.x), sx = Math.sin(turn.x), cy = Math.cos(turn.y), sy = Math.sin(turn.y), cz = Math.cos(sway), sz = Math.sin(sway);
      const place3 = ([x, y, z]) => {
        [x, y] = [x * cz - y * sz, x * sz + y * cz];
        [x, z] = [x * cy + z * sy, z * cy - x * sy];
        [y, z] = [y * cx - z * sx, y * sx + z * cx];
        const near = 4.2 / (4.2 - z);
        return [w / 2 + x * near * size, h / 2 + y * near * size, z, x, y];
      };
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const rgb = colour('--star-light') || '255 200 60';
      const halo = ctx.createRadialGradient(w / 2, h / 2, size * .2, w / 2, h / 2, Math.min(w, h) / 2);
      halo.addColorStop(0, 'rgb(' + rgb + ' / ' + (.42 + swell * .3) + ')');
      halo.addColorStop(.45, 'rgb(' + rgb + ' / .1)'); halo.addColorStop(1, 'rgb(' + rgb + ' / 0)');
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      const tone = name => colour(name).split(' ').map(Number);
      const deep = tone('--star-deep'), gold = tone('--star-gold'), pale = tone('--star-pale'), ink = colour('--star-ink');
      ctx.lineJoin = 'round';
      const seen = faces.map(f => f.map(place3)).filter(([a, b, c]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0)
        .sort((p, q) => p[0][2] + p[1][2] + p[2][2] - q[0][2] - q[1][2] - q[2][2]);
      shape = seen;
      if (beams.length) wake();
      const trace = ([a, b, c]) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); };
      // Outline first and wide, so only its outer half stays visible around the faces.
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
      for (const f of seen) { trace(f); ctx.stroke(); }
      for (const f of seen) {
        const [a, b, c] = f, u = [b[3] - a[3], b[4] - a[4], b[2] - a[2]], v = [c[3] - a[3], c[4] - a[4], c[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n) || 1;
        const lit = clamp((n[0] * -.62 + n[1] * -.55 + n[2] * .56) / len + swell * .25, -1, 1);
        const fill = 'rgb(' + (lit < .35 ? mix(deep, gold, clamp((lit + .35) / .7, 0, 1)) : mix(gold, pale, clamp((lit - .35) / .6, 0, 1))).join(' ') + ')';
        trace(f); ctx.fillStyle = ctx.strokeStyle = fill; ctx.lineWidth = .8; ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = ink; ctx.globalAlpha = .16; ctx.lineWidth = 1;
      for (const [a, , c] of seen) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
      ctx.globalAlpha = 1;
      // Rest after half a minute without a visitor's move, so an open tab costs nothing.
      if (still) return;
      if (now - awake > 30000 && !drag && !spin) rays.classList.add('rest'); else ask();
    }

    /* ---------- what the star may light ---------- */
    const target = x => {
      const t = x instanceof Element && x.closest('button, a[data-go]');
      if (!t || t === star || t.disabled || t.closest('dialog')) return null;
      return root.contains(t) || (t.matches('.site-nav [data-go]')) ? t : null;
    };
    const lightable = () => [...document.querySelectorAll('.site-nav [data-go]'), ...root.querySelectorAll('.hm-start, .ls-link, .ls-route, .ls-prep')].filter(x => !x.closest('dialog') && x.getClientRects().length);
    function dim(b, at) { if (!b || b.end) return; b.end = at || performance.now(); setTimeout(() => { if (!beams.some(o => o !== b && o.el === b.el && !o.end)) b.el.classList.remove('star-lit'); }, Math.max(0, b.end - performance.now())); wake(); }
    function lightUp(t, power, grow, delay = 0) {
      const b = { el: t, power, grow, start: performance.now() + delay, end: 0 };
      beams.push(b);
      setTimeout(() => { if (!stopped && !b.end) t.classList.add('star-lit'); }, delay + grow * .6);
      wake();
      return b;
    }
    function look(x, y) {
      const c = place();
      if (!c) return;
      aim = { x: clamp((c.y - y) / 520, -.5, .5), y: clamp((x - c.x) / 620, -.62, .62) };
    }
    function onOver(e) {
      const t = target(e.target);
      if (hot && hot.el === t || shot) return;
      dim(hot); hot = null;
      if (t && !(e.pointerType === 'touch')) hot = lightUp(t, .85, calm.matches ? 1 : GROW);
      stir();
    }
    function onMove(e) {
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) dragged = true;
        if (dragged) { turn.y += dx * .011; turn.x = clamp(turn.x - dy * .008, -1.1, 1.1); spin = clamp(dx * .011 / Math.max(8, e.timeStamp - drag.at), -.02, .02); }
        Object.assign(drag, { x: e.clientX, y: e.clientY, at: e.timeStamp });
      } else if (e.pointerType !== 'touch') look(e.clientX, e.clientY);
      stir();
    }
    star.addEventListener('pointerdown', e => {
      if (e.button) return;
      star.setPointerCapture(e.pointerId); dragged = false; spin = 0;
      drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.timeStamp };
    });
    star.addEventListener('lostpointercapture', e => { if (drag && e.timeStamp - drag.at > 90) spin = 0; drag = null; stir(); });
    star.addEventListener('click', e => {
      if (dragged && e.detail) { dragged = false; return; }
      pulse = performance.now(); stir();
      const c = place();
      lightable().map(t => { const r = t.getBoundingClientRect(); return [t, Math.atan2(r.top + r.height / 2 - c.y, r.left + r.width / 2 - c.x)]; })
        .sort((a, b) => b[1] - a[1]).forEach(([t], i) => { const wait = calm.matches ? 0 : i * 45, b = lightUp(t, .62, calm.matches ? 1 : GROW, wait); dim(b, performance.now() + wait + 1000); });
    });
    /** The click waits for the light, then happens as usual. */
    function onClick(e) {
      if (passing || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || calm.matches) return;
      const t = target(e.target);
      if (!t) return;
      e.preventDefault(); e.stopPropagation();
      if (shot && shot.el === t) return;
      if (shot) { clearTimeout(shot.timer); dim(shot.beam); }
      dim(hot); hot = null;
      const r = t.getBoundingClientRect();
      look(r.left + r.width / 2, r.top + r.height / 2);
      pulse = performance.now(); stir();
      const beam = lightUp(t, 1.5, SHOT * .8);
      shot = { el: t, beam, timer: setTimeout(() => {
        shot = null;
        if (stopped || !t.isConnected) return;
        const q = t.getBoundingClientRect();
        passing = true;
        try { t.click(); } finally { passing = false; }
        dim(beam);
        if (stopped) { flashes.push({ x: q.left + q.width / 2, y: q.top + q.height / 2, start: performance.now() }); wake(); }
      }, SHOT) };
    }
    const events = [['pointerover', onOver], ['focusin', e => { if (e.target.matches(':focus-visible')) onOver(e); }], ['focusout', () => { if (!shot) { dim(hot); hot = null; } }], ['pointermove', onMove], ['click', onClick, true], ['scroll', settle, true]];
    for (const [name, run, capture] of events) document.addEventListener(name, run, !!capture);
    const size = new ResizeObserver(settle); size.observe(canvas); size.observe(document.documentElement);
    const theme = new MutationObserver(() => { ask(); wake(); }); theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    ask();
    return { node, stop() {
      if (stopped) return;
      stopped = true; cancelAnimationFrame(frame); size.disconnect(); theme.disconnect();
      if (shot) clearTimeout(shot.timer);
      for (const [name, run, capture] of events) document.removeEventListener(name, run, !!capture);
      for (const x of document.querySelectorAll('.star-lit')) x.classList.remove('star-lit');
      beams = []; origin = () => null; wake();
    } };
  };
})();
