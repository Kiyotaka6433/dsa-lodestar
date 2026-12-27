// The star of the home page. It faces what is pointed at like the head of a lamp. A press turns it into a
// spotlight: the page darkens, the cone closes on the control, and the next page opens inside the light.
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => 1 - (1 - t) ** 3;
  const SHOT = 190, GROW = 200, FADE = 180, IRIS = 260; // ms: press to page, hover, hover off, the light opening over the new page

  /* ---------- light: one canvas over the whole window that never takes a click ---------- */
  const sky = document.createElement('canvas');
  sky.className = 'star-sky';
  sky.setAttribute('aria-hidden', 'true');
  document.body.append(sky);
  const air = sky.getContext('2d');
  let warmed = false, beams = [], origin = () => null, airFrame = 0, heading = Math.PI * .75;
  const wake = () => { if (!airFrame) airFrame = requestAnimationFrame(drawAir); };
  const colour = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const motes = Array.from({ length: 16 }, (_, i) => ({ at: (i * .618) % 1, side: ((i * .377) % 1) * 2 - 1, size: .7 + (i % 4) * .35, pace: .5 + (i % 5) * .2 }));
  function drawAir(now) {
    airFrame = 0;
    const w = innerWidth, h = innerHeight, scale = Math.min(devicePixelRatio || 1, 1.5);
    if (sky.width !== Math.round(w * scale) || sky.height !== Math.round(h * scale)) {
      sky.width = Math.round(w * scale); sky.height = Math.round(h * scale);
    }
    air.setTransform(scale, 0, 0, scale, 0, 0);
    air.globalCompositeOperation = 'source-over';
    air.clearRect(0, 0, w, h);
    beams = beams.filter(b => !(b.end && now >= b.end + (b.focus ? IRIS : FADE)) && (b.focus || b.el.isConnected));
    if (!beams.length) return;
    const rgb = colour('--star-light') || '255 200 60', light = a => 'rgb(' + rgb + ' / ' + clamp(a, 0, 1).toFixed(3) + ')';
    const here = origin(), cones = [];
    let night = 0, opening = null;
    for (const b of beams) {
      const age = now - b.start;
      if (age < 0) continue;
      // The control and the star may be gone once the next page is open; the light stays where it was.
      if (here) b.from = here;
      const box = b.el.isConnected && b.el.getBoundingClientRect();
      if (box && box.width) b.box = { x: box.left + box.width / 2, y: box.top + box.height / 2, w: box.width / 2, h: box.height / 2 };
      if (!b.from || !b.box) continue;
      const t = ease(clamp(age / b.grow, 0, 1)), gone = b.end ? clamp((now - b.end) / (b.focus ? IRIS : FADE), 0, 1) : 0;
      const dx = b.box.x - b.from.x, dy = b.box.y - b.from.y, to = Math.atan2(dy, dx);
      const turn = Math.atan2(Math.sin(to - b.a0), Math.cos(to - b.a0));
      const angle = b.a0 + turn * t, far = Math.hypot(dx, dy) * (.45 + .55 * t);
      const spread = 1 + (b.focus ? 1.9 : .9) * (1 - t);
      const ux = Math.cos(angle), uy = Math.sin(angle), x = b.from.x + ux * far, y = b.from.y + uy * far;
      if (!b.end) heading = angle;
      const power = b.power * Math.min(1, t * 1.6) * (b.focus ? clamp(1 - gone * 3, 0, 1) : 1 - gone);
      cones.push({ b, x, y, ux, uy, far, power, rx: (b.box.w + 15) * spread, ry: (b.box.h + 13) * spread });
      if (b.focus && gone) opening = { x: b.box.x, y: b.box.y, t: ease(gone), a: t * (1 - gone) };
      else if (b.focus) night = Math.max(night, t);
    }
    // One layer of the light: both edges leave the lens and touch the pool, whose far side closes the shape.
    const trace = (c, k) => {
      const rx = c.rx * k, ry = c.ry * k, f = c.b.from, px = (f.x - c.x) / rx, py = (f.y - c.y) / ry, d = Math.hypot(px, py), lens = 4 * k;
      air.beginPath();
      if (d <= 1.02) { air.ellipse(c.x, c.y, rx, ry, 0, 0, TAU); return; }
      const base = Math.atan2(py, px), side = Math.acos(1 / d);
      air.moveTo(f.x + c.uy * lens, f.y - c.ux * lens);
      air.ellipse(c.x, c.y, rx, ry, 0, base + side, base - side + TAU);
      air.lineTo(f.x - c.uy * lens, f.y + c.ux * lens);
      air.closePath();
    };
    const SOFT = Array.from({ length: 9 }, (_, i) => 1.2 - i * .035); // many thin layers make a soft edge
    const dark = k => 'rgb(' + (colour('--star-night') || '10 8 20 / .5').replace(/\/\s*([\d.]+)/, (_, a) => '/ ' + (a * k).toFixed(3)) + ')';
    // Released: the new page is there already, and the shade clears outwards from the control.
    if (opening) {
      const clear = Math.hypot(w, h) * opening.t, g = air.createRadialGradient(opening.x, opening.y, clear * .55, opening.x, opening.y, clear + 160);
      g.addColorStop(0, dark(0)); g.addColorStop(1, dark(opening.a));
      air.fillStyle = g; air.fillRect(0, 0, w, h);
    }
    if (night) {
      air.fillStyle = dark(night);
      air.fillRect(0, 0, w, h);
      air.globalCompositeOperation = 'destination-out';
      air.fillStyle = 'rgb(0 0 0 / .26)';
      for (const c of cones) if (c.b.focus) for (const k of SOFT) { trace(c, k); air.fill(); }
      air.globalCompositeOperation = 'source-over';
    }
    for (const c of cones) {
      const reach = c.far + Math.hypot(c.rx * c.ux, c.ry * c.uy);
      const along = air.createLinearGradient(c.b.from.x, c.b.from.y, c.b.from.x + c.ux * reach, c.b.from.y + c.uy * reach);
      for (const [at, a] of [[0, .8], [.1, .46], [.4, .24], [.8, .2], [1, .12]]) along.addColorStop(at, light(a * c.power / SOFT.length * 1.25));
      air.fillStyle = along;
      for (const k of SOFT) { trace(c, k); air.fill(); }
      // Dust that drifts through the light
      const wide = Math.hypot(c.rx * c.uy, c.ry * c.ux);
      for (const m of motes) {
        const at = (m.at + now * .00006 * m.pace) % 1, side = m.side * wide * at * .7 + Math.sin(now / 700 + m.at * 9) * 3 * at, d = c.far * at;
        air.fillStyle = light(.75 * c.power * Math.sin(at * Math.PI));
        air.beginPath(); air.arc(c.b.from.x + c.ux * d - c.uy * side, c.b.from.y + c.uy * d + c.ux * side, m.size * .8, 0, TAU); air.fill();
      }
    }
    // The star stands in front of its own light.
    if (here) {
      air.globalCompositeOperation = 'destination-out'; air.fillStyle = air.strokeStyle = '#000'; air.lineWidth = 2; air.lineJoin = 'round';
      for (const f of here.shape) { air.beginPath(); for (const [x, y] of f) air.lineTo(x + here.left, y + here.top); air.closePath(); air.fill(); air.stroke(); }
    }
    wake();
  }

  /* ---------- the star ---------- */
  // A compass star cut like a stone: four long points over four short ones, front and back.
  const cut = (tips, inner, depth, shift) => {
    const rim = tips.flatMap((r, i) => [[i, r], [i + .5, inner]]).map(([i, r]) => { const a = i * Math.PI / 2 - Math.PI / 2 + shift; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
    return rim.flatMap((a, i) => { const b = rim[(i + 1) % rim.length]; return [[a, b, [0, 0, depth]], [b, a, [0, 0, -depth]]]; });
  };
  const layers = [cut([.6, .6, .6, .6], .2, .15, Math.PI / 4), cut([1.2, .92, 1.2, .92], .2, .27, 0)];
  // Two thin rings around it, like the ones of an old star globe: [radius, tilt, speed]
  const rings = [[.78, 1.18, .00042], [.94, -1.02, -.00029]];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

  window.createLodestar = ({ el, root }) => {
    const canvas = el('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const star = el('button', 'star-button', [canvas]);
    star.type = 'button';
    star.setAttribute('aria-label', 'Sweep the light over every path');
    const rays = el('div', 'star-rays', [el('i')]);
    rays.setAttribute('aria-hidden', 'true');
    star.title = 'Press to sweep the light, drag to spin';
    const node = el('section', 'star-stage', [star]);
    node.setAttribute('aria-label', 'Lodestar');
    root.prepend(rays);
    const ctx = canvas.getContext('2d');
    let turn = { x: 0, y: 0 }, aim = { x: -.16, y: -.3 }, spin = 0, vx = 0, vy = 0, stiff = 11, pulse = -Infinity, frame = 0, last = 0;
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
      const still = calm.matches, step = Math.min(dt, 34) / 1000;
      if (!drag) {
        turn.y += spin * dt; spin *= Math.exp(-dt / 700);
        if (Math.abs(spin) < .0004) {
          spin = 0;
          const home = aim.y + TAU * Math.round((turn.y - aim.y) / TAU); // back to the front by the short way
          // A spring with a little overshoot, as when a lamp turns its head.
          if (still) { turn.y = home; turn.x = aim.x; } else for (let i = 0; i < 4; i++) {
            const s = step / 4;
            vy += ((home - turn.y) * stiff * stiff - vy * 1.25 * stiff) * s; vx += ((aim.x - turn.x) * stiff * stiff - vx * 1.25 * stiff) * s;
            turn.y += vy * s; turn.x += vx * s;
          }
        }
      }
      const beat = clamp((now - pulse) / 360, 0, 1), swell = still ? 0 : Math.sin(beat * Math.PI);
      const sway = still ? 0 : Math.sin(now / 1900) * .035;
      const size = Math.min(w, h) * .385 * (1 + swell * .09 + (still ? 0 : Math.sin(now / 1500) * .008));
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
      halo.addColorStop(0, 'rgb(' + rgb + ' / ' + (.4 + swell * .35) + ')');
      halo.addColorStop(.45, 'rgb(' + rgb + ' / .1)'); halo.addColorStop(1, 'rgb(' + rgb + ' / 0)');
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      const tone = name => colour(name).split(' ').map(Number);
      const deep = tone('--star-deep'), gold = tone('--star-gold'), pale = tone('--star-pale'), ink = colour('--star-ink');
      ctx.lineJoin = 'round';
      const facing = ([a, b, c]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
      const seen = layers.flatMap(faces => faces.map(f => f.map(place3)).filter(facing).sort((p, q) => p[0][2] + p[1][2] + p[2][2] - q[0][2] - q[1][2] - q[2][2]));
      // The rings turn on their own; their far halves lie behind the star.
      const hoop = ([radius, tilt, speed], front) => {
        const a0 = still ? .6 : now * speed, ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(a0), sr = Math.sin(a0);
        let before = null;
        for (let i = 0; i <= 72; i++) {
          const a = i / 72 * TAU, x = Math.cos(a) * radius, y0 = Math.sin(a) * radius, y = y0 * ct, z = y0 * st;
          const q = place3([x * cr + z * sr, y, z * cr - x * sr]);
          if (before && (q[2] > 0) === front) {
            ctx.strokeStyle = 'rgb(' + mix(deep, pale, clamp(.42 + q[2] * .55, 0, 1)).join(' ') + ' / ' + (.55 + q[2] * .4).toFixed(2) + ')';
            ctx.lineWidth = 1.15 + q[2] * .55; ctx.beginPath(); ctx.moveTo(before[0], before[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
          }
          if (i === 9 && (q[2] > 0) === front) { ctx.fillStyle = 'rgb(' + (front ? gold : deep).join(' ') + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], 2.3 + q[2] * .8, 0, TAU); ctx.fill(); }
          before = q;
        }
      };
      ctx.lineCap = 'round';
      for (const x of rings) hoop(x, false);
      shape = seen;
      if (beams.length) wake();
      const trace = ([a, b, c]) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); };
      // Outline first and wide, so only its outer half stays visible around the faces.
      ctx.strokeStyle = ink; ctx.lineWidth = 1.3;
      for (const f of seen) { trace(f); ctx.stroke(); }
      for (const f of seen) {
        const [a, b, c] = f, u = [b[3] - a[3], b[4] - a[4], b[2] - a[2]], v = [c[3] - a[3], c[4] - a[4], c[2] - a[2]];
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...n) || 1;
        const lit = clamp((n[0] * -.62 + n[1] * -.55 + n[2] * .56) / len + swell * .25, -1, 1);
        const fill = 'rgb(' + (lit < .35 ? mix(deep, gold, clamp((lit + .35) / .7, 0, 1)) : mix(gold, pale, clamp((lit - .35) / .6, 0, 1))).join(' ') + ')';
        trace(f); ctx.fillStyle = ctx.strokeStyle = fill; ctx.lineWidth = .8; ctx.fill(); ctx.stroke();
      }
      for (const x of rings) hoop(x, true);
      // The lens in the middle, where the light comes from
      const lens = place3([0, 0, .27]), back = place3([0, 0, -.27]), eye = lens[2] >= back[2] ? lens : back, glow = size * (.3 + swell * .22);
      const core = ctx.createRadialGradient(eye[0], eye[1], 0, eye[0], eye[1], glow);
      core.addColorStop(0, 'rgb(255 255 255 / .98)'); core.addColorStop(.22, 'rgb(' + pale.join(' ') + ' / .85)'); core.addColorStop(.55, 'rgb(' + rgb + ' / .28)'); core.addColorStop(1, 'rgb(' + rgb + ' / 0)');
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(eye[0], eye[1], glow, 0, TAU); ctx.fill();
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
    function lightUp(t, power, grow, delay = 0, focus = false) {
      sky.style.opacity = '';
      const b = { el: t, power, grow, focus, a0: heading, start: performance.now() + delay, end: 0 };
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
    /** Turns the face to a control, further than for the pointer alone. */
    function face(t) {
      const c = place(), q = t.getBoundingClientRect();
      if (!c) return;
      const dx = q.left + q.width / 2 - c.x, dy = q.top + q.height / 2 - c.y, far = Math.hypot(dx, dy) || 1;
      aim = { x: -dy / far * .56, y: dx / far * .64 };
    }
    function onOver(e) {
      const t = target(e.target);
      if (hot && hot.el === t || shot) return;
      dim(hot); hot = null;
      stiff = t ? 17 : 11;
      if (t && !(e.pointerType === 'touch')) { face(t); hot = lightUp(t, .7, calm.matches ? 1 : GROW); }
      stir();
    }
    function onMove(e) {
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) dragged = true;
        if (dragged) { turn.y += dx * .011; turn.x = clamp(turn.x - dy * .008, -1.1, 1.1); spin = clamp(dx * .011 / Math.max(8, e.timeStamp - drag.at), -.02, .02); }
        Object.assign(drag, { x: e.clientX, y: e.clientY, at: e.timeStamp });
      } else if (e.pointerType !== 'touch' && !hot && !shot) look(e.clientX, e.clientY);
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
        .sort((a, b) => b[1] - a[1]).forEach(([t], i) => { const wait = calm.matches ? 0 : i * 70, b = lightUp(t, .8, calm.matches ? 1 : 120, wait); dim(b, performance.now() + wait + 260); if (!calm.matches) setTimeout(() => { if (!stopped) { stiff = 22; face(t); } }, wait); });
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
      stiff = 30; face(t);
      pulse = performance.now(); stir();
      const beam = lightUp(t, 1.25, SHOT * .9, 0, true);
      shot = { el: t, beam, timer: setTimeout(() => {
        shot = null;
        if (stopped || !t.isConnected) return;
        passing = true;
        try { t.click(); } finally { passing = false; }
        dim(beam);
      }, SHOT) };
    }
    const events = [['pointerover', onOver], ['focusin', e => { if (e.target.matches(':focus-visible')) onOver(e); }], ['focusout', () => { if (!shot) { dim(hot); hot = null; } }], ['pointermove', onMove], ['click', onClick, true], ['scroll', settle, true]];
    for (const [name, run, capture] of events) document.addEventListener(name, run, !!capture);
    const size = new ResizeObserver(settle); size.observe(canvas); size.observe(document.documentElement);
    const theme = new MutationObserver(() => { ask(); wake(); }); theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    ask();
    // The first beam would stutter while the browser prepares the layer: once the page runs smoothly, draw some unseen.
    if (!warmed && !calm.matches) {
      let before = performance.now(), smooth = 0, shown = 0, warm = null;
      const a = heading, finish = () => { beams = beams.filter(b => !warm.includes(b)); if (!shot && !hot) heading = a; sky.style.opacity = ''; wake(); };
      const watch = now => {
        if (warm) {
          if (stopped || shot || hot || ++shown > 14) { warmed = shown > 14; finish(); return; }
          if (shown === 7) warm[0].end = now;
        } else {
          if (stopped || shot || hot) return;
          smooth = now - before < 30 ? smooth + 1 : 0; before = now;
          const t = smooth > 5 && !beams.length && lightable()[0];
          if (t) {
            sky.style.opacity = '.006';
            warm = [true, false].map(focus => ({ el: t, power: 1, grow: 1, focus, a0: a, start: now - 9, end: 0 }));
            beams.push(...warm); wake();
          }
        }
        requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    }
    return { node, stop() {
      if (stopped) return;
      stopped = true; cancelAnimationFrame(frame); size.disconnect(); theme.disconnect();
      if (shot) clearTimeout(shot.timer);
      for (const [name, run, capture] of events) document.removeEventListener(name, run, !!capture);
      for (const x of document.querySelectorAll('.star-lit')) x.classList.remove('star-lit');
      beams = beams.filter(b => b.focus); origin = () => null; wake();
    } };
  };
})();
