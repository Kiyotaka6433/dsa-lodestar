// Hands-on tools for the stage: inspect, predict, watch, drag and zoom, and the change strip.
// Loaded after visualizer.js; the page must work without it. It reads steps from window.dsaPlayer and never writes them.
// The page redraws the stage itself, so this file only adds data-pl-* attributes and inline styles there, never children.
(function () {
  'use strict';

  const core = createCore();
  if (typeof module !== 'undefined' && module.exports) module.exports = core;
  if (typeof document !== 'undefined' && document.getElementById('stage') && window.dsaPlayer) startPlay(core, window.dsaPlayer);

  /* ====================================================================== */
  /* Part 1: pure logic                                                     */
  /* ====================================================================== */
  function createCore() {
    const NOUN = { bars: 'bar', cells: 'cell', list: 'node', net: 'node', table: 'cell', grid: 'cell', geometry: 'point' };
    const round = (v) => Math.round(v * 100) / 100;
    const unique = (a) => new Set(a).size === a.length;

    // Every inspectable thing of one panel, in drawing order: { key, kind, i, value, state, tag, ptrs, name }.
    function itemsOf(p) {
      if (!p) return [];
      const ptrs = (i) => (p.p || []).filter((x) => x[1] === i).map((x) => x[0]);
      if (p.t === 'bars' || p.t === 'cells' || p.t === 'list') {
        return p.a.map((v, i) => ({ key: 'i' + i, kind: 'cell', i, value: String(v), state: p.c[i] || '', tag: '', ptrs: ptrs(i), name: (p.t === 'list' ? 'Node ' : 'Position ') + i }));
      }
      if (p.t === 'table') {
        const out = [];
        p.rows.forEach((row, r) => row.forEach((v, c) => out.push({ key: r + ',' + c, kind: 'cell', i: out.length, r, c, value: String(v), state: p.c[r][c] || '', tag: '', ptrs: [], name: 'Row ' + (p.rh[r] === '' ? r : p.rh[r]) + ', column ' + (p.ch[c] === '' ? c : p.ch[c]) })));
        return out;
      }
      if (p.t === 'grid') {
        const out = [];
        p.rows.forEach((row, r) => row.forEach((g, c) => out.push({ key: r + ',' + c, kind: 'cell', i: out.length, r, c, value: String(g.v), state: g.c || '', tag: g.sub ? String(g.sub) : '', ptrs: [], name: 'Row ' + r + ', column ' + c })));
        return out;
      }
      if (p.t === 'net') {
        const named = unique(p.nodes.map((n) => n.v));
        const nodes = p.nodes.map((n, i) => ({ key: named ? 'n:' + n.v : 'n#' + i, kind: 'node', i, value: String(n.v), state: n.c || '', tag: n.tag ? String(n.tag) : '', ptrs: [], name: 'Node ' + n.v }));
        const seen = new Map();
        const edges = p.edges.map((e, i) => {
          const base = 'e:' + nodes[e.a].key + '>' + nodes[e.b].key;
          const n = seen.get(base) || 0;
          seen.set(base, n + 1);
          return { key: base + (n ? '/' + n : ''), kind: 'edge', i, a: e.a, b: e.b, value: e.w === undefined ? '' : String(e.w), state: e.c || '', tag: '', ptrs: [], name: 'Edge ' + p.nodes[e.a].v + (p.dir ? ' to ' : ' and ') + p.nodes[e.b].v };
        });
        return nodes.concat(edges);
      }
      if (p.t === 'geometry') {
        return p.points.map((q, i) => ({ key: 'p' + i, kind: 'point', i, value: '(' + round(q[0]) + ', ' + round(q[1]) + ')', state: p.focus.includes(i) ? 'cmp' : '', tag: '', ptrs: [], name: 'Point ' + i }))
          .concat(p.segments.map(([a, b, c], i) => ({ key: 's' + i, kind: 'segment', i, value: '(' + a.map(round).join(', ') + ') to (' + b.map(round).join(', ') + ')', state: c || '', tag: '', ptrs: [], name: 'Segment ' + i })));
      }
      return [];
    }

    // Things connected to an item: node neighbours, edge ends. Indexes into the panel's nodes and edges.
    function connections(p, item) {
      const out = { nodes: new Set(), edges: new Set(), text: [] };
      if (!p || p.t !== 'net') return out;
      if (item.kind === 'edge') { out.nodes.add(item.a); out.nodes.add(item.b); return out; }
      if (item.kind !== 'node') return out;
      p.edges.forEach((e, i) => {
        if (e.a !== item.i && e.b !== item.i) return;
        const other = e.a === item.i ? e.b : e.a;
        out.edges.add(i);
        out.nodes.add(other);
        out.text.push((p.dir ? (e.a === item.i ? 'to ' : 'from ') : p.tree ? (e.a === item.i ? 'child ' : 'parent ') : '') + p.nodes[other].v + (e.w === undefined ? '' : ' (' + e.w + ')'));
      });
      return out;
    }

    // The same thing in the other panels. Only links that the data proves: equal positions, vertex numbers, or an equal label.
    function related(view, pi, item) {
      const out = [];
      const from = view[pi];
      if (!from || item.kind === 'edge' || item.kind === 'point' || item.kind === 'segment') return out;
      const linear = (p) => p.t === 'bars' || (p.t === 'cells' && p.index);
      const numbered = (p) => p.nodes.every((n, i) => String(n.v) === String(i));
      const mirrors = (net, arr) => net.nodes.length === arr.a.length && net.nodes.every((n, i) => String(n.v) === String(arr.a[i]));
      view.forEach((p, k) => {
        if (k === pi) return;
        if (linear(from) && linear(p)) { if (from.a.length === p.a.length) out.push([k, 'i' + item.i]); return; }
        if (item.kind === 'node') {
          if (linear(p)) {
            if (mirrors(from, p) || (numbered(from) && from.nodes.length === p.a.length)) out.push([k, 'i' + item.i]);
          } else if (p.t === 'cells') {
            if (unique(from.nodes.map((n) => n.v))) p.a.forEach((v, i) => { if (String(v) === item.value) out.push([k, 'i' + i]); });
          } else if (p.t === 'net') {
            for (const x of itemsOf(p)) if (x.kind === 'node' && x.key === item.key && !x.key.startsWith('n#')) out.push([k, x.key]);
          } else if (p.t === 'table') {
            const r = p.rh.indexOf(item.value);
            if (r >= 0 && p.rh.length === from.nodes.length && unique(p.rh)) p.ch.forEach((_, c) => out.push([k, r + ',' + c]));
          }
        } else if (p.t === 'net') {
          if (linear(from)) {
            if (mirrors(p, from) || (numbered(p) && p.nodes.length === from.a.length)) out.push([k, itemsOf(p)[item.i].key]);
          } else if (from.t === 'cells' && unique(p.nodes.map((n) => n.v)) && p.nodes.some((n) => String(n.v) === item.value)) out.push([k, 'n:' + item.value]);
        }
      });
      return out;
    }

    const samePanel = (a, b) => !!a && !!b && a.t === b.t;
    const signature = (x) => (x ? [x.value, x.state, x.tag, x.ptrs.join()].join('\u0001') : null);

    // The steps at which one item looks different from the step before.
    function history(steps, pi, key) {
      const out = [];
      let before;
      steps.forEach((s, at) => {
        const p = s.view[pi];
        const item = samePanel(p, steps[0].view[pi] || p) ? itemsOf(p).find((x) => x.key === key) : undefined;
        const sig = signature(item);
        if (sig !== before && (item || before !== undefined)) out.push({ at, item: item || null });
        before = sig;
      });
      return out;
    }

    // How much each step changes: values written, marks moved, variables changed.
    function heat(steps) {
      let prev = null;
      return steps.map((s) => {
        const h = { values: 0, marks: 0, vars: 0 };
        const maps = s.view.map((p) => new Map(itemsOf(p).map((x) => [x.key, x])));
        if (prev) {
          maps.forEach((m, k) => {
            const old = prev.maps[k] || new Map();
            for (const [key, x] of m) {
              const o = old.get(key);
              if (!o || o.value !== x.value || o.tag !== x.tag) h.values++;
              if ((o ? o.state : '') !== x.state) h.marks++;
            }
            for (const key of old.keys()) if (!m.has(key)) h.values++;
          });
          h.vars = changedVars(prev.s, s).length;
        }
        prev = { maps, s };
        return h;
      });
    }

    function changedVars(a, b) {
      if (!a || !b) return [];
      const old = new Map(a.vars);
      return b.vars.filter(([k, v]) => old.get(k) !== v).map(([k, v]) => ({ name: k, from: old.has(k) ? old.get(k) : null, to: v }));
    }

    const numberOf = (v) => (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null);

    // Variables worth a line: numeric at two or more steps, with at least two different values.
    function series(steps, limit) {
      const by = new Map();
      steps.forEach((s, at) => s.vars.forEach(([k, v]) => {
        if (!by.has(k)) by.set(k, new Array(steps.length).fill(null));
        by.get(k)[at] = numberOf(v);
      }));
      return [...by].map(([name, values]) => ({ name, values })).filter((x) => new Set(x.values.filter((v) => v !== null)).size > 1).slice(0, limit || 6);
    }

    function shuffled(a, seed) {
      const out = a.slice();
      let s = (seed + 1) * 2654435761 >>> 0;
      for (let i = out.length - 1; i > 0; i--) {
        s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
        const j = s % (i + 1);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    }

    // A question about step at + 1 with exactly one right answer, or null when the data allows none.
    function question(steps, at, legend) {
      const cur = steps[at];
      const next = steps[at + 1];
      if (!cur || !next) return null;
      const found = [];
      const words = new Map((legend || []).filter(([, text], _, all) => all.filter((x) => x[1] === text).length === 1));
      if (cur.view.length === next.view.length) cur.view.forEach((p, pi) => {
        const q = next.view[pi];
        if (!samePanel(p, q) || p.label !== q.label || (p.t === 'cells' && !p.index) || p.t === 'list') return;
        const pick = (x) => x.kind !== 'edge' && x.kind !== 'segment';
        const a = itemsOf(p).filter(pick);
        const b = itemsOf(q).filter(pick);
        if (a.length < 3 || a.length !== b.length || a.some((x, i) => x.key !== b[i].key || x.name !== b[i].name) || !unique(a.map((x) => x.name))) return;
        const ask = (i, text) => {
          const near = a.map((_, k) => k).filter((k) => k !== i).sort((x, y) => Math.abs(x - i) - Math.abs(y - i)).slice(0, 6);
          const label = (k) => a[k].name + (a[k].kind === 'cell' && a[k].value !== '' ? ' (' + a[k].value + ')' : '');
          const keys = shuffled([i].concat(shuffled(near, at).slice(0, 3)), at + pi);
          found.push({ type: 'item', pi, answer: a[i].key, text, options: keys.map((k) => ({ id: a[k].key, label: label(k) })), says: label(i) });
        };
        const where = cur.view.length > 1 && p.label ? ' in “' + p.label + '”' : '';
        const noun = NOUN[p.t];
        const groups = new Map();
        b.forEach((x, i) => { if (x.state && x.state !== a[i].state) groups.set(x.state, (groups.get(x.state) || []).concat(i)); });
        for (const [state, list] of groups) if (list.length === 1 && state !== 'dim' && words.has(state)) ask(list[0], 'One ' + noun + where + ' is about to be newly marked “' + words.get(state) + '”. Which one?');
        const wrote = b.map((x, i) => i).filter((i) => b[i].value !== a[i].value);
        if (wrote.length === 1 && p.t !== 'geometry') ask(wrote[0], 'One ' + noun + where + ' is about to get a new value. Which one?');
      });
      for (const v of changedVars(cur, next)) {
        if (v.from === null || v.to.length > 14 || next.vars.filter((x) => x[0] === v.name).length !== 1) continue;
        const wrong = [v.from];
        const n = numberOf(v.to);
        if (n !== null) wrong.push(String(round(n + 1)), String(round(n - 1)), String(round(n + 2)));
        else for (const s of steps) for (const [k, x] of s.vars) if (k === v.name && x.length <= 14) wrong.push(x);
        const options = [...new Set(wrong)].filter((x) => x !== v.to && x !== '').slice(0, 3);
        if (options.length < 2) continue;
        found.push({ type: 'var', name: v.name, answer: v.to, text: 'What will ' + v.name + ' be after the next step?', options: shuffled(options.concat(v.to), at).map((x) => ({ id: x, label: x })), says: v.name + ' = ' + v.to });
      }
      return found.length ? found[at % found.length] : null;
    }

    // An edge between moved nodes, with the same curve and the same gaps at its ends as the page draws.
    function edgeShape(a, b, bend, gapA, gapB) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 1) return null;
      const mx = (a.x + b.x) / 2 - (dy / d) * bend, my = (a.y + b.y) / 2 + (dx / d) * bend;
      const la = Math.hypot(mx - a.x, my - a.y), lb = Math.hypot(b.x - mx, b.y - my);
      const ux = (b.x - mx) / lb, uy = (b.y - my) / lb;
      const p0 = [a.x + ((mx - a.x) / la) * gapA, a.y + ((my - a.y) / la) * gapA];
      const p1 = [b.x - ux * gapB, b.y - uy * gapB];
      const f = (v) => String(Math.round(v * 10) / 10);
      return { d: 'M' + f(p0[0]) + ' ' + f(p0[1]) + 'Q' + f(mx) + ' ' + f(my) + ' ' + f(p1[0]) + ' ' + f(p1[1]), p0, c: [mx, my], p1, angle: Math.atan2(uy, ux), mid: [(a.x + b.x + 2 * mx) / 4, (a.y + b.y + 2 * my) / 4] };
    }

    // Distance from a point to that curve.
    function edgeDistance(shape, x, y) {
      let best = Infinity, px = shape.p0[0], py = shape.p0[1];
      for (let i = 1; i <= 12; i++) {
        const t = i / 12, u = 1 - t;
        const qx = u * u * shape.p0[0] + 2 * u * t * shape.c[0] + t * t * shape.p1[0];
        const qy = u * u * shape.p0[1] + 2 * u * t * shape.c[1] + t * t * shape.p1[1];
        const vx = qx - px, vy = qy - py, len = vx * vx + vy * vy;
        const k = len ? Math.max(0, Math.min(1, ((x - px) * vx + (y - py) * vy) / len)) : 0;
        best = Math.min(best, Math.hypot(x - px - k * vx, y - py - k * vy));
        px = qx; py = qy;
      }
      return best;
    }

    return { itemsOf, connections, related, history, heat, changedVars, series, question, edgeShape, edgeDistance, numberOf, shuffled };
  }

  /* ====================================================================== */
  /* Part 2: the page                                                       */
  /* ====================================================================== */
  function startPlay(core, player) {
    const $ = (id) => document.getElementById(id);
    const stage = $('stage');
    const SVG = 'http://www.w3.org/2000/svg';
    const el = (tag, cls, text, attrs) => {
      const x = document.createElement(tag);
      if (cls) x.className = cls;
      if (text !== undefined && text !== null) x.textContent = text;
      for (const k of Object.keys(attrs || {})) x.setAttribute(k, attrs[k]);
      return x;
    };
    const button = (text, title, fn, cls) => {
      const b = el('button', cls || '', text, { type: 'button', title });
      b.addEventListener('click', fn);
      return b;
    };
    const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');

    const run = { first: null, steps: [], heat: null, series: [] };
    const ui = { hover: null, pin: null, roving: null, moving: false, moved: new Map(), zoom: new Map(), predict: false, asked: null, streak: 0, right: 0, total: 0, best: 0, feedback: null };
    try { ui.best = Math.max(0, parseInt(localStorage.getItem('dsa-predict-best'), 10) || 0); } catch (e) { /* storage may be blocked */ }

    const algo = () => player.algorithm();
    const legend = () => (algo() && algo().legend) || [];
    const now = () => player.step(player.index());
    const live = () => !!algo() && player.total() > 0 && !!now();
    const stateWord = (c) => { const x = legend().find((y) => y[0] === c); return x ? x[1] : ''; };

    /* ---------- page parts ---------- */
    const tools = el('div', 'pl-tools', null, { role: 'group', 'aria-label': 'Stage tools' });
    const predictButton = button('Predict', 'Guess each step before it is shown (P)', () => setPredict(!ui.predict), 'pl-toggle');
    predictButton.setAttribute('aria-pressed', 'false');
    const netTools = el('span', 'pl-net');
    const resetButton = button('Reset layout', 'Put every moved node back', () => { ui.moved.clear(); decorate(); });
    netTools.append(
      button('\u2212', 'Zoom out (-)', () => zoomAll(1 / 1.25)), button('+', 'Zoom in (+)', () => zoomAll(1.25)),
      button('Fit', 'Fit the whole drawing (0)', fitAll), resetButton);
    netTools.children[0].setAttribute('aria-label', 'Zoom out');
    netTools.children[1].setAttribute('aria-label', 'Zoom in');
    tools.append(netTools, predictButton);
    const bar = document.querySelector('.stage-bar');
    if (bar) bar.append(tools); else stage.before(tools);

    const tip = el('div', 'pl-tip', null, { 'aria-hidden': 'true' });
    tip.hidden = true;
    document.body.append(tip);
    const dock = el('section', 'pl-dock', null, { 'aria-label': 'Pinned item' });
    dock.hidden = true;
    stage.after(dock);
    const say = el('div', 'pl-sr', null, { 'aria-live': 'polite' });
    document.body.append(say);

    const ask = el('section', 'pl-ask', null, { 'aria-label': 'Predict the next step' });
    ask.hidden = true;
    const note = $('note');
    if (note) note.before(ask);

    const strip = el('div', 'pl-heat', null, { role: 'slider', tabindex: '0', 'aria-label': 'What each step changes', 'aria-valuemin': '1' });
    strip.title = '';
    const row = document.querySelector('.scrub-row');
    if (row) row.before(strip);

    const sparks = el('div', 'pl-sparks', null, { role: 'group', 'aria-label': 'Variables over time' });
    if ($('vars')) $('vars').after(sparks);

    /* ---------- from data to elements ---------- */
    const panelEls = () => Array.from(stage.children).filter((x) => x.classList.contains('panel'));
    const PICK = { bars: '.bar-col', cells: '.cell', list: '.cell', table: 'tbody td', grid: '.g' };
    function elementsOf(pi) {
      const p = now().view[pi];
      const box = panelEls()[pi];
      if (!p || !box) return [];
      const get = (sel, n) => { const a = Array.from(box.querySelectorAll(sel)); return a.length >= n ? a.slice(0, n) : new Array(n).fill(null); };
      const both = (kind, sel, n) => { const a = box.querySelectorAll('[data-kind="' + kind + '"]'); return a.length === n ? Array.from(a) : get(sel, n); };
      if (p.t === 'net') return both('node', '.node', p.nodes.length).concat(both('edge', '.edge', p.edges.length));
      if (p.t === 'geometry') {
        const s = box.querySelectorAll('[data-kind="segment"]');
        return both('point', '.node', p.points.length).concat(s.length === p.segments.length ? Array.from(s) : new Array(p.segments.length).fill(null));
      }
      return both('cell', PICK[p.t], core.itemsOf(p).length);
    }
    // Rebuilt after every drawn step: element -> [panel, item].
    let map = new Map();
    let cards = [];
    function index() {
      map = new Map();
      cards = now().view.map((p, pi) => {
        const items = core.itemsOf(p);
        const els = elementsOf(pi);
        items.forEach((item, i) => { if (els[i]) map.set(els[i], { pi, item, el: els[i] }); });
        return { items, els, byKey: new Map(items.map((x, i) => [x.key, { pi, item: x, el: els[i] }])) };
      });
    }
    const locate = (ref) => (ref && cards[ref.pi] ? cards[ref.pi].byKey.get(ref.key) || null : null);
    function hit(target) {
      for (let x = target; x && x !== stage; x = x.parentNode) if (map.has(x)) return map.get(x);
      return null;
    }

    /* ---------- moved nodes ---------- */
    const GAP = 19; // the page draws edges from 19 units off a node's centre, 27 where an arrow head sits
    const offset = (pi, key) => ui.moved.get(pi + '|' + key) || { x: 0, y: 0 };
    function placed(pi) {
      const p = now().view[pi];
      return p.nodes.map((n, i) => { const o = offset(pi, cards[pi].items[i].key); return { x: n.x + o.x, y: n.y + o.y }; });
    }
    function shapes(pi) {
      const p = now().view[pi];
      const at = placed(pi);
      return p.edges.map((e) => core.edgeShape(at[e.a], at[e.b], e.bend || 0, GAP, p.dir ? GAP + 8 : GAP));
    }
    const style = (x, k, v) => { if (!x) return; if (v) x.style.setProperty(k, v); else x.style.removeProperty(k); };
    function place(pi) {
      const p = now().view[pi];
      if (!p || p.t !== 'net') return;
      const box = panelEls()[pi];
      const at = placed(pi);
      const els = cards[pi].els;
      const shift = (i) => ({ x: at[i].x - p.nodes[i].x, y: at[i].y - p.nodes[i].y });
      p.nodes.forEach((n, i) => { const o = shift(i); style(els[i], 'transform', o.x || o.y ? 'translate(' + o.x + 'px,' + o.y + 'px)' : ''); });
      const weights = box.querySelectorAll('.weight');
      let w = 0;
      p.edges.forEach((e, i) => {
        const edge = els[p.nodes.length + i];
        const lines = !edge ? [] : edge.tagName === 'path' ? [edge] : Array.from(edge.querySelectorAll('.edge, .hit'));
        const loop = Math.hypot(p.nodes[e.a].x - p.nodes[e.b].x, p.nodes[e.a].y - p.nodes[e.b].y) < 1;
        const head = edge && p.dir ? edge.querySelector('.head') : null;
        const weight = !loop && e.w !== undefined ? weights[w++] : null;
        const oa = shift(e.a), ob = shift(e.b);
        const same = !oa.x && !oa.y && !ob.x && !ob.y;
        if (same) { for (const x of lines) { style(x, 'd', ''); style(x, 'transform', ''); } style(head, 'transform', ''); style(weight, 'transform', ''); return; }
        if (loop) { for (const x of lines.concat(head)) style(x, 'transform', 'translate(' + oa.x + 'px,' + oa.y + 'px)'); return; }
        const gapB = p.dir ? GAP + 8 : GAP;
        const was = core.edgeShape(p.nodes[e.a], p.nodes[e.b], e.bend || 0, GAP, gapB);
        const is = core.edgeShape(at[e.a], at[e.b], e.bend || 0, GAP, gapB);
        if (!is) return;
        for (const x of lines) style(x, 'd', 'path("' + is.d + '")');
        style(head, 'transform', 'translate(' + is.p1[0] + 'px,' + is.p1[1] + 'px) rotate(' + (is.angle - was.angle) + 'rad) translate(' + -was.p1[0] + 'px,' + -was.p1[1] + 'px)');
        style(weight, 'transform', 'translate(' + (is.mid[0] - was.mid[0]) + 'px,' + (is.mid[1] - was.mid[1]) + 'px)');
      });
    }

    /* ---------- zoom ---------- */
    const svgOf = (pi) => { const b = panelEls()[pi]; return b ? b.querySelector('svg.p-net') : null; };
    const nets = () => (live() ? now().view.map((p, i) => i).filter((i) => svgOf(i)) : []);
    const zoomOf = (pi) => ui.zoom.get(pi) || { s: 1, x: 0, y: 0 };
    function applyZoom(pi) {
      const svg = svgOf(pi);
      if (!svg) return;
      const z = zoomOf(pi);
      const on = z.s !== 1 || z.x || z.y;
      style(svg, 'transform', on ? 'translate(' + z.x + 'px,' + z.y + 'px) scale(' + z.s + ')' : '');
      const wrap = svg.parentNode;
      if (on) wrap.setAttribute('data-pl-zoomed', ''); else wrap.removeAttribute('data-pl-zoomed');
    }
    function zoomAt(pi, factor, cx, cy) {
      const svg = svgOf(pi);
      if (!svg) return;
      const z = zoomOf(pi);
      const s = Math.max(0.2, Math.min(6, z.s * factor));
      const r = svg.getBoundingClientRect();
      const px = cx === undefined ? r.width / 2 : cx - r.left;
      const py = cy === undefined ? r.height / 2 : cy - r.top;
      const k = s / z.s - 1;
      ui.zoom.set(pi, Math.abs(s - 1) < 0.02 && factor < 1 ? { s: 1, x: 0, y: 0 } : { s, x: z.x - px * k, y: z.y - py * k });
      applyZoom(pi);
      hideTip();
    }
    const zoomAll = (f) => nets().forEach((pi) => zoomAt(pi, f));
    // Fit takes moved nodes into account, so nothing dragged away stays lost.
    function fitAll() { fitPanels(nets()); fitDrawing(); }
    function fitPanels(indices) {
      for (const pi of indices) {
        ui.zoom.delete(pi);
        applyZoom(pi);
        const svg = svgOf(pi), wrap = svg.parentNode;
        wrap.scrollLeft = 0;
        const base = svg.getBoundingClientRect(), box = wrap.getBoundingClientRect(), p = now().view[pi];
        const kx = base.width / svg.viewBox.baseVal.width, ky = base.height / svg.viewBox.baseVal.height, k = Math.min(kx, ky);
        const padX = (base.width - svg.viewBox.baseVal.width * k) / 2, padY = (base.height - svg.viewBox.baseVal.height * k) / 2;
        let l = 0, t = 0, r = base.width, b = base.height;
        if (p.t === 'net' && p.nodes.length) for (const n of placed(pi)) {
          l = Math.min(l, padX + (n.x - 28) * k); r = Math.max(r, padX + (n.x + 28) * k);
          t = Math.min(t, padY + (n.y - 28) * k); b = Math.max(b, padY + (n.y + 34) * k);
        }
        // Labels may be wider than their node, most of all at the edge of the picture.
        if (p.t === 'net') svg.querySelectorAll('.node .tag, .weight .num, .weight-loop .num').forEach((label) => {
          const x = label.getBoundingClientRect();
          if (!x.width) return;
          l = Math.min(l, x.left - base.left - 2); r = Math.max(r, x.right - base.left + 2);
          t = Math.min(t, x.top - base.top - 1); b = Math.max(b, x.bottom - base.top + 1);
        });
        const high = Math.min(box.height, stage.clientHeight - 30);
        const s = Math.min(1, box.width / (r - l), high / (b - t));
        if (s < 0.995 || l < 0 || t < 0) ui.zoom.set(pi, { s, fitted: true, x: (box.width - (r - l) * s) / 2 - l * s - (base.left - box.left), y: -t * s });
        applyZoom(pi);
      }
    }

    // Weights that touch the words below a node, and words that touch each other, step aside a little.
    function spreadLabels(svg) {
      const names = Array.from(svg.querySelectorAll('.node .tag')), weights = Array.from(svg.querySelectorAll('.weight > .at'));
      for (const x of names.concat(weights)) x.style.translate = '';
      const scale = svg.getScreenCTM()?.a;
      if (!(scale > 0) || names.length + weights.length > 90) return;
      const box = (x) => { const r = (x.querySelector?.('.num') || x).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top + r.height * .16, b: r.bottom - r.height * .16 }; };
      const discs = Array.from(svg.querySelectorAll('.node .disc'), box), taken = [];
      const cost = (q, own) => { let sum = 0; for (const [list, by] of [[taken, 1], [discs, .8]]) for (const o of list) { if (o === own) continue; const w = Math.min(q.r, o.r) - Math.max(q.l, o.l), h = Math.min(q.b, o.b) - Math.max(q.t, o.t); if (w > 0 && h > 0) sum += w * h * by; } return sum; };
      const settle = (x, tries) => {
        const q = box(x);
        if (!(q.r > q.l)) return;
        let best = q, least = cost(q), move = [0, 0];
        if (least > 1) for (const [dx, dy] of tries(q.r - q.l, q.b - q.t)) {
          const at = { l: q.l + dx, r: q.r + dx, t: q.t + dy, b: q.b + dy }, c = cost(at) + Math.hypot(dx, dy) * .12;
          if (c < least - 1) { least = c; best = at; move = [dx, dy]; }
        }
        if (move[0] || move[1]) x.style.translate = (move[0] / scale).toFixed(1) + 'px ' + (move[1] / scale).toFixed(1) + 'px';
        taken.push(best);
      };
      for (const x of names) settle(x, (w, h) => [[w * .35, 0], [-w * .35, 0], [w * .7, -h * .4], [-w * .7, -h * .4], [0, h * .7]]);
      for (const x of weights) settle(x, (w, h) => [[0, -h - 3], [0, h + 3], [w + 4, 0], [-w - 4, 0], [w + 4, -h - 2], [-w - 4, -h - 2], [w + 4, h + 2], [-w - 4, h + 2], [0, -2 * h - 4], [0, 2 * h + 4]]);
    }

    // Keep the axes legible in screen pixels, including in the narrow split pane.
    function sizeAxes(svg) {
      const view = svg.viewBox.baseVal;
      const scale = Math.min(svg.clientWidth / view.width, svg.clientHeight / view.height);
      if (!(scale > 0)) return;
      const px = svg.clientWidth < 395 ? 15 : 17;
      const length = n => n.toFixed(2) + 'px';
      const unit = px / scale;
      svg.style.setProperty('--point-size', length(13 / scale));
      svg.style.setProperty('--label-offset', length(Math.max(0, 12 / scale - 15)));

      svg.style.setProperty('--axis-size', length(unit));
      svg.style.setProperty('--axis-halo', length(3 / scale));
      svg.style.setProperty('--tick-down', length(Math.max(0, unit * .78 - 11)));
      svg.style.setProperty('--tick-left', length(-Math.max(0, 8 / scale - 6)));
      const ticks = Array.from(svg.querySelectorAll('.tick'));
      for (const tick of ticks) {
        tick.removeAttribute('data-crowded');
        tick.toggleAttribute('data-origin', tick.textContent === '0');
      }
      // Points that share a place get their labels one above the other.
      const names = Array.from(svg.querySelectorAll('.pt .tag')), rects = [];
      for (const x of names) x.style.translate = '';
      for (const x of names) {
        const r = x.getBoundingClientRect(); let up = 0;
        while (rects.some(q => r.left < q.right - 1 && q.left < r.right - 1 && r.top - up < q.bottom - 3 && q.top < r.bottom - up - 3) && up < 80) up += 5;
        if (up) x.style.translate = '0 ' + length(-up / scale);
        rects.push({ left: r.left, right: r.right, top: r.top - up, bottom: r.bottom - up });
      }
      // Prefer zero and whole intervals. Leave grid lines intact between labels.
      // A number on the axis gives way to the label of a point.
      const kept = Array.from(svg.querySelectorAll('.pt .tag'), tag => tag.getBoundingClientRect()).filter(r => r.width);
      const bounds = svg.parentElement.getBoundingClientRect();
      const labels = ticks.map(tick => ({tick, r:tick.getBoundingClientRect()}));
      labels.sort((a,b) => Math.abs(+a.tick.textContent) - Math.abs(+b.tick.textContent));
      for (const {tick,r} of labels) {
        const crowded = kept.some(k => r.left < k.right + 4 && r.right + 4 > k.left &&
          r.top < k.bottom + 1 && r.bottom + 1 > k.top);
        if (crowded || r.left < bounds.left - 1 || r.right > bounds.right + 1)
          tick.setAttribute('data-crowded','');
        else kept.push(r);
      }
    }
    let layoutFrame = 0;
    function fitDrawing() {
      if (layoutFrame) return;
      layoutFrame = requestAnimationFrame(() => {
        layoutFrame = 0;
        const panels = nets();
        if (!panels.length || !stage.clientHeight) return;
        const automatic = panels.filter(pi => (!ui.zoom.has(pi) || ui.zoom.get(pi).fitted) && !Array.from(ui.moved.keys()).some(key => key.startsWith(pi + '|')));
        for (const pi of panels) {
          const wrap = svgOf(pi).parentElement;
          const title = wrap.previousElementSibling;
          const heading = title ? title.offsetHeight + 8 : 0;
          wrap.style.setProperty('--plot-space', Math.max(72,Math.min(stage.clientHeight, Number(stage.dataset.room) || Infinity) - heading - 28) + 'px');
        }
        fitPanels(automatic);
        // A drawing the reader zoomed or rearranged may have been drawn anew: put their view back.
        for (const pi of panels) if (!automatic.includes(pi)) { place(pi); applyZoom(pi); }
        for (const pi of panels) {
          const svg = svgOf(pi);
          if (!svg.classList.contains('p-geo') && automatic.includes(pi)) {
            const scale = svg.getScreenCTM()?.a;
            if (scale > 0) for (const label of svg.querySelectorAll('.node .val, .num, .node .tag')) {
              const base = Number(label.getAttribute('font-size')) || 12;
              const cap = label.matches('.val') ? Math.min(34, (scale < .7 ? (label.textContent.length > 3 ? 108 : 80) : 68) / Math.max(1,label.textContent.length)) : 30;
              label.style.fontSize = Math.max(base, Math.min(cap, 13 / scale)) + 'px';
            }
          }
          // The larger labels may reach past the picture, so it is fitted once more.
          if (!svg.classList.contains('p-geo') && automatic.includes(pi)) { spreadLabels(svg); fitPanels([pi]); }
          if (svg.classList.contains('p-geo') && (!ui.zoom.has(pi) || ui.zoom.get(pi).fitted)) sizeAxes(svg);
        }
        if (player.resettle) player.resettle();
      });
    }
    if (window.ResizeObserver) new ResizeObserver(fitDrawing).observe(stage);
    document.addEventListener('viz:step', fitDrawing);
    document.addEventListener('viz:fit', fitDrawing);

    /* ---------- inspect ---------- */
    function describe(x) {
      const p = now().view[x.pi];
      const it = x.item;
      const rows = [];
      if (it.kind === 'edge') { if (it.value !== '') rows.push(['label', it.value]); } else if (it.kind !== 'node') rows.push(['value', it.value === '' ? 'empty' : it.value]);
      if (it.tag) rows.push(['tag', it.tag]);
      const word = it.state && stateWord(it.state);
      rows.push(['state', word || (it.state ? 'marked' : 'unmarked')]);
      if (it.ptrs.length) rows.push(['pointers', it.ptrs.join(', ')]);
      const links = core.connections(p, it).text;
      if (links.length) rows.push(['linked', links.slice(0, 8).join(', ') + (links.length > 8 ? ' and ' + (links.length - 8) + ' more' : '')]);
      return { title: it.name, rows, state: it.state };
    }
    const sentence = (d) => d.title + ', ' + d.rows.map(([k, v]) => k + ' ' + v).join(', ');
    function hideTip() { tip.hidden = true; }
    function showTip(x) {
      const d = describe(x);
      tip.className = 'pl-tip' + (d.state ? ' c-' + d.state : '');
      tip.textContent = '';
      tip.append(el('strong', '', d.title));
      for (const [k, v] of d.rows) { const r = el('div'); r.append(el('span', '', k), el('b', '', v)); tip.append(r); }
      tip.hidden = false;
      const r = x.el.getBoundingClientRect(), t = tip.getBoundingClientRect();
      const left = Math.max(6, Math.min(innerWidth - t.width - 6, r.left + r.width / 2 - t.width / 2));
      const above = r.top - t.height - 10;
      tip.style.left = left + 'px';
      tip.style.top = (above > 4 ? above : Math.min(innerHeight - t.height - 6, r.bottom + 10)) + 'px';
    }
    function highlight() {
      for (const x of stage.querySelectorAll('[data-pl-on],[data-pl-pin],[data-pl-near]')) for (const k of ['data-pl-on', 'data-pl-pin', 'data-pl-near']) x.removeAttribute(k);
      for (const x of panelEls()) x.removeAttribute('data-pl-dim');
      const pinned = locate(ui.pin);
      const x = locate(ui.hover) || pinned;
      if (pinned && pinned.el) pinned.el.setAttribute('data-pl-pin', '');
      if (!x || !x.el) return;
      const boxes = panelEls();
      const p = now().view[x.pi];
      x.el.setAttribute('data-pl-on', '');
      if (boxes[x.pi]) boxes[x.pi].setAttribute('data-pl-dim', '');
      const c = core.connections(p, x.item);
      const els = cards[x.pi].els;
      c.nodes.forEach((i) => els[i] && els[i].setAttribute('data-pl-near', ''));
      c.edges.forEach((i) => {
        const e = els[p.nodes.length + i];
        if (e) e.setAttribute('data-pl-near', '');
      });
      if (p.t === 'net') {
        const heads = p.dir ? boxes[x.pi].querySelectorAll('.head') : [];
        const mine = x.item.kind === 'edge' ? new Set([x.item.i]) : c.edges;
        mine.forEach((i) => heads[i] && heads[i].setAttribute('data-pl-near', ''));
        const weights = boxes[x.pi].querySelectorAll('.weight');
        let w = 0;
        p.edges.forEach((e, i) => {
          if (e.w === undefined || Math.hypot(p.nodes[e.a].x - p.nodes[e.b].x, p.nodes[e.a].y - p.nodes[e.b].y) < 1) return;
          if (mine.has(i) && weights[w]) weights[w].setAttribute('data-pl-near', '');
          w++;
        });
      }
      if (x.item.r !== undefined) cards[x.pi].items.forEach((it, i) => { if ((it.r === x.item.r || it.c === x.item.c) && els[i] && it !== x.item) els[i].setAttribute('data-pl-near', ''); });
      for (const [k, key] of core.related(now().view, x.pi, x.item)) {
        const y = locate({ pi: k, key });
        if (!y || !y.el) continue;
        y.el.setAttribute('data-pl-on', '');
        boxes[k].setAttribute('data-pl-dim', '');
      }
    }
    function hover(x) {
      const key = x ? x.pi + '|' + x.item.key : '';
      if (key === (ui.hover ? ui.hover.pi + '|' + ui.hover.key : '')) return;
      ui.hover = x ? { pi: x.pi, key: x.item.key } : null;
      highlight();
      if (x && x.el) showTip(x); else hideTip();
    }
    function pin(x) {
      const same = x && ui.pin && ui.pin.pi === x.pi && ui.pin.key === x.item.key;
      ui.pin = x && !same ? { pi: x.pi, key: x.item.key, name: x.item.name, log: core.history(run.steps, x.pi, x.item.key) } : null;
      hideTip();
      highlight();
      drawDock();
      say.textContent = ui.pin ? 'Pinned ' + sentence(describe(x)) + '. ' + plural(ui.pin.log.length, 'look') + ' over the run.' : 'Unpinned.';
    }
    function drawDock() {
      dock.hidden = !ui.pin;
      if (!ui.pin) { dock.textContent = ''; return; }
      const active = dock.contains(document.activeElement) ? document.activeElement.dataset.at || 'close' : null;
      const wasLeft = dock.querySelector('.pl-chips') ? dock.querySelector('.pl-chips').scrollLeft : 0;
      dock.textContent = '';
      const x = locate(ui.pin);
      const head = el('div', 'pl-dock-head');
      head.append(el('strong', '', ui.pin.name));
      head.append(el('span', '', x ? describe(x).rows.map(([k, v]) => k + ' ' + v).join('  ·  ') : 'not drawn at this step'));
      const close = button('Unpin', 'Unpin (Escape)', () => { pin(null); stage.focus({ preventScroll: true }); });
      head.append(close);
      const chips = el('div', 'pl-chips', null, { role: 'group', 'aria-label': 'How it changed' });
      const at = player.index();
      const log = ui.predict ? ui.pin.log.filter((h) => h.at <= at) : ui.pin.log; // no peeking while predicting
      let current = null;
      log.slice(0, 200).forEach((h, i) => {
        const it = h.item;
        const text = !it ? 'gone' : [it.kind === 'node' ? '' : it.value, it.tag, it.state ? stateWord(it.state) || 'marked' : it.ptrs.length ? '' : 'unmarked', it.ptrs.join(' ')].filter(Boolean).join(' · ');
        const b = button('', 'Go to step ' + (h.at + 1), () => player.go(h.at), 'pl-chip' + (it && it.state ? ' c-' + it.state : ''));
        b.dataset.at = String(h.at);
        b.append(el('i', '', String(h.at + 1)), el('span', '', text));
        b.setAttribute('aria-label', 'Step ' + (h.at + 1) + ': ' + text);
        const until = log[i + 1] ? log[i + 1].at : Infinity;
        if (at >= h.at && at < until) { b.setAttribute('aria-current', 'step'); current = b; }
        chips.append(b);
      });
      if (log.length > 200) chips.append(el('span', '', 'and ' + (log.length - 200) + ' more'));
      dock.append(head, chips);
      chips.scrollLeft = wasLeft;
      if (current && (current.offsetLeft < chips.scrollLeft || current.offsetLeft + current.offsetWidth > chips.scrollLeft + chips.clientWidth)) chips.scrollLeft = current.offsetLeft - chips.clientWidth / 2;
      if (active !== null) (active === 'close' ? close : dock.querySelector('[data-at="' + active + '"]') || close).focus({ preventScroll: true });
    }

    /* ---------- keyboard inside the stage ---------- */
    function rove(x, focus) {
      const target = x && x.el ? x : cards.length ? [...map.values()][0] : null;
      for (const y of stage.querySelectorAll('[data-pl-tab]')) for (const k of ['data-pl-tab', 'tabindex', 'role', 'aria-label', 'aria-pressed', 'aria-roledescription']) y.removeAttribute(k);
      if (!target) { ui.roving = null; return; }
      ui.roving = { pi: target.pi, key: target.item.key };
      const e = target.el;
      const svg = e.closest('svg');
      if (svg) { svg.removeAttribute('aria-hidden'); if (!svg.hasAttribute('role')) svg.setAttribute('role', 'group'); if (!svg.hasAttribute('aria-label')) svg.setAttribute('aria-label', now().view[target.pi].label || 'Diagram'); }
      e.setAttribute('data-pl-tab', '');
      e.setAttribute('tabindex', '0');
      e.setAttribute('role', 'button');
      e.setAttribute('aria-pressed', String(!!ui.pin && ui.pin.pi === target.pi && ui.pin.key === target.item.key));
      e.setAttribute('aria-label', sentence(describe(target)));
      if (focus) e.focus({ preventScroll: false });
    }
    function spatial(x, dx, dy) {
      const c = (y) => { const r = y.el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      const [ax, ay] = c(x);
      let best = null, cost = Infinity;
      for (const y of map.values()) {
        if (y.el === x.el || y.item.kind === 'edge' || y.item.kind === 'segment') continue;
        const [bx, by] = c(y);
        const along = (bx - ax) * dx + (by - ay) * dy, side = Math.abs((bx - ax) * dy) + Math.abs((by - ay) * dx);
        if (along > 2 && along + side * 2.5 < cost) { cost = along + side * 2.5; best = y; }
      }
      return best;
    }
    const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    stage.addEventListener('keydown', (e) => {
      if (!live() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!e.shiftKey || e.key === '+') {
        if (e.key === '+' || e.key === '=') { zoomAll(1.25); e.preventDefault(); return; }
        if (e.key === '-') { zoomAll(1 / 1.25); e.preventDefault(); return; }
        if (e.key === '0') { fitAll(); e.preventDefault(); return; }
      }
      const x = hit(e.target);
      if (!x) return;
      const d = DIR[e.key];
      const take = () => { e.preventDefault(); e.stopPropagation(); };
      if (d && ui.moving && x.item.kind === 'node') { take(); move(x, d[0] * 12, d[1] * 12); showTip(x); return; }
      if (d && (e.shiftKey || d[1])) {
        take();
        const list = [...map.values()];
        const y = e.shiftKey ? spatial(x, d[0], d[1]) : list[list.indexOf(x) + d[1]];
        if (y) rove(y, true);
        return;
      }
      if (e.key === 'Enter') { take(); if (!answerWith(x)) { pin(x); rove(locate(ui.roving), true); } return; }
      if ((e.key === 'm' || e.key === 'M') && x.item.kind === 'node') { take(); ui.moving = !ui.moving; say.textContent = ui.moving ? 'Move mode. Arrows move ' + x.item.name + '. M ends it.' : 'Move mode off.'; x.el.toggleAttribute('data-pl-moving', ui.moving); }
    });
    stage.addEventListener('focusin', (e) => {
      const x = live() && hit(e.target);
      if (!x) return;
      ui.hover = null;
      hover(x);
    });
    stage.addEventListener('focusout', () => { ui.moving = false; for (const x of stage.querySelectorAll('[data-pl-moving]')) x.removeAttribute('data-pl-moving'); hover(null); });
    document.addEventListener('keydown', (e) => {
      if (document.getElementById('shell').dataset.page) return; // another page of the site is open
      if (e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { if (!tip.hidden) hover(null); else if (ui.pin) pin(null); return; }
      if ((e.key === 'p' || e.key === 'P') && live()) { setPredict(!ui.predict); e.preventDefault(); }
    });

    /* ---------- pointer: hover, pin, drag, pan, pinch ---------- */
    function move(x, dx, dy) {
      const id = x.pi + '|' + x.item.key;
      const o = offset(x.pi, x.item.key);
      const n = now().view[x.pi].nodes[x.item.i];
      const svg = svgOf(x.pi), r = svg.parentNode.getBoundingClientRect();
      const a = local(svg, r.left, r.top), b = local(svg, r.right, r.bottom);
      // Stay inside the drawing area, so a node cannot be lost.
      const keep = (v, lo, hi) => (hi > lo ? Math.max(lo, Math.min(hi, v)) : v);
      ui.moved.set(id, { x: a ? keep(n.x + o.x + dx, a[0] + 26, b[0] - 26) - n.x : o.x + dx, y: a ? keep(n.y + o.y + dy, a[1] + 26, b[1] - 26) - n.y : o.y + dy });
      place(x.pi);
      resetButton.hidden = false;
    }
    const local = (svg, x, y) => { const m = svg.getScreenCTM(); if (!m) return null; const q = new DOMPoint(x, y).matrixTransform(m.inverse()); return [q.x, q.y]; };
    const panelOf = (target) => { const b = target.closest && target.closest('.panel'); return b ? panelEls().indexOf(b) : -1; };
    function nearEdge(e) {
      const svg = e.target.closest && e.target.closest('svg.p-net');
      const pi = svg ? panelOf(svg) : -1;
      if (pi < 0 || !now().view[pi] || now().view[pi].t !== 'net') return null;
      const q = local(svg, e.clientX, e.clientY);
      if (!q) return null;
      let best = null, d = 9;
      shapes(pi).forEach((s, i) => { const k = s ? core.edgeDistance(s, q[0], q[1]) : Infinity; if (k < d) { d = k; best = i; } });
      return best === null ? null : cards[pi].byKey.get(cards[pi].items[now().view[pi].nodes.length + best].key);
    }
    const find = (e) => (live() ? hit(e.target) || nearEdge(e) : null);
    const editable = (x) => !!x && now().view[x.pi].t === 'grid' && now().view[x.pi].editable;
    const pointers = new Map();
    let drag = null;
    let swallow = false;
    stage.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch' && !drag) hover(find(e)); });
    stage.addEventListener('pointermove', (e) => {
      if (drag || !live()) return;
      if (e.pointerType !== 'touch' && e.target.closest && e.target.closest('svg.p-net')) hover(find(e));
    });
    stage.addEventListener('pointerleave', () => { if (!drag) hover(null); });
    stage.addEventListener('scroll', hideTip, { passive: true });
    // Before the page's own handler, which paints walls on an editable grid.
    document.addEventListener('pointerdown', (e) => {
      swallow = false;
      if (!live() || e.button !== 0 || !stage.contains(e.target)) return;
      const x = hit(e.target);
      if (editable(x) && (e.altKey || wantsItem())) { e.stopPropagation(); return; }
      const svg = e.target.closest('svg.p-net');
      if (!svg) return;
      const pi = panelOf(svg);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; drag = { pi, pinch: Math.hypot(a[0] - b[0], a[1] - b[1]) }; return; }
      const p = now().view[pi];
      drag = { pi, svg, x: e.clientX, y: e.clientY, node: p && p.t === 'net' && x && x.item.kind === 'node' ? x : null, on: false, id: e.pointerId };
    }, true);
    document.addEventListener('pointermove', (e) => {
      if (!drag || !pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (drag.pinch) {
        if (pointers.size < 2) return;
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d > 10) { zoomAt(drag.pi, d / drag.pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); drag.pinch = d; swallow = true; }
        return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.hypot(dx, dy) < 4) return;
        if (!drag.node && !drag.svg.parentNode.hasAttribute('data-pl-zoomed')) { drag = null; return; }
        drag.on = true;
        stage.setAttribute('data-pl-drag', '');
        hideTip();
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* the pointer may be gone */ }
      }
      if (drag.node) {
        const a = local(drag.svg, drag.x, drag.y), b = local(drag.svg, e.clientX, e.clientY);
        if (a && b) move(drag.node, b[0] - a[0], b[1] - a[1]);
      } else {
        const z = zoomOf(drag.pi);
        ui.zoom.set(drag.pi, { s: z.s, x: z.x + dx, y: z.y + dy });
        applyZoom(drag.pi);
      }
      drag.x = e.clientX; drag.y = e.clientY;
      e.preventDefault();
    });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => {
      pointers.delete(e.pointerId);
      if (drag && (drag.on || drag.pinch)) swallow = true;
      if (!pointers.size) { drag = null; stage.removeAttribute('data-pl-drag'); }
    });
    stage.addEventListener('click', (e) => {
      if (swallow) { swallow = false; return; }
      const x = find(e);
      if (answerWith(x)) return;
      if (editable(x) && !e.altKey) return; // a click there draws walls
      if (x) { pin(x); rove(x, false); } else if (ui.pin) pin(null);
    });
    stage.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey) || !live()) return;
      const svg = e.target.closest('svg.p-net');
      if (!svg) return;
      e.preventDefault();
      zoomAt(panelOf(svg), Math.exp(-Math.max(-80, Math.min(80, e.deltaY)) / 240), e.clientX, e.clientY);
    }, { passive: false });

    /* ---------- predict ---------- */
    const wantsItem = () => ui.predict && !!ui.asked && ui.asked.type === 'item';
    function setPredict(on) {
      ui.predict = on;
      predictButton.setAttribute('aria-pressed', String(on));
      ui.feedback = null;
      if (on) { ui.streak = 0; ui.right = 0; ui.total = 0; player.pause(); }
      drawAsk();
      drawVars();
      drawDock();
    }
    function answerWith(x) {
      if (!wantsItem() || !x) return false;
      if (x.pi !== ui.asked.pi || !cards[x.pi].byKey.has(x.item.key) || x.item.kind === 'edge' || x.item.kind === 'segment') { say.textContent = 'That is not part of the question.'; return true; }
      answer(x.item.key, x.item.name);
      return true;
    }
    function answer(id, label) {
      const q = ui.asked;
      if (!q) return;
      const ok = id === q.answer;
      ui.total++;
      if (ok) {
        ui.right++; ui.streak++;
        if (ui.streak > ui.best) { ui.best = ui.streak; try { localStorage.setItem('dsa-predict-best', String(ui.best)); } catch (e) { /* storage may be blocked */ } }
      } else ui.streak = 0;
      ui.feedback = { ok, text: ok ? 'Right: ' + q.says + '.' : 'No. You chose ' + label + '; it is ' + q.says + '.', at: player.index() + 1 };
      player.go(player.index() + 1);
    }
    function drawAsk() {
      const had = ask.contains(document.activeElement);
      ask.hidden = !ui.predict || !live();
      stage.removeAttribute('data-pl-ask');
      ui.asked = null;
      ask.textContent = '';
      if (ask.hidden) return;
      const at = player.index();
      if (ui.feedback && ui.feedback.at !== at) ui.feedback = null;
      const top = el('div', 'pl-ask-top');
      const back = el('p', 'pl-back' + (ui.feedback ? (ui.feedback.ok ? ' c-ok' : ' c-bad') : ''), ui.feedback ? ui.feedback.text : 'Predict before you look.', { 'aria-live': 'polite' });
      const score = el('p', 'pl-score', 'Streak ' + ui.streak + '  ·  ' + ui.right + ' of ' + ui.total + '  ·  best ' + ui.best);
      top.append(back, score);
      ask.append(top);
      ui.asked = core.question(run.steps, at, legend());
      const q = ui.asked;
      const line = el('div', 'pl-options');
      if (q) {
        ask.append(el('p', 'pl-q', q.text));
        for (const o of q.options) line.append(button(o.label, 'Answer ' + o.label, () => answer(o.id, o.label)));
        if (q.type === 'item') { stage.setAttribute('data-pl-ask', ''); line.append(el('span', 'pl-hint', 'or click it in the drawing')); }
        line.append(button('Skip', 'Show the step without answering', () => player.go(player.index() + 1), 'pl-skip'));
        if (player.playing()) queueMicrotask(() => { if (ui.asked === q) player.pause(); }); // after the page has set its next timer
      } else if (at < player.total() - 1) {
        ask.append(el('p', 'pl-q', 'This step has no question with a single clear answer.'));
        line.append(button('Next step', 'Show the next step', () => player.go(player.index() + 1), 'pl-skip'));
      } else {
        ask.append(el('p', 'pl-q', ui.total ? 'End of the run. You called ' + ui.right + ' of ' + ui.total + '.' : 'End of the run.'));
        line.append(button('Start again', 'Back to the first step', () => { setPredict(true); player.go(0); }, 'pl-skip'));
      }
      ask.append(line);
      if (had && line.querySelector('button')) line.querySelector('button').focus({ preventScroll: true });
    }

    /* ---------- variables ---------- */
    function drawVars() {
      const box = $('vars');
      if (!box) return;
      const at = player.index();
      const changed = new Map(at > 0 ? core.changedVars(run.steps[at - 1], run.steps[at]).map((x) => [x.name, x]) : []);
      for (const r of box.children) {
        const dt = r.querySelector('dt'), dd = r.querySelector('dd');
        if (!dt || !dd) continue;
        const c = changed.get(dt.textContent);
        r.removeAttribute('data-pl-changed');
        dd.removeAttribute('data-pl-was');
        if (!c) continue;
        void r.offsetWidth; // restart the glow
        r.setAttribute('data-pl-changed', '');
        if (c.from !== null && c.from.length <= 24) dd.setAttribute('data-pl-was', c.from + ' \u2192 ');
      }
      for (const line of sparks.children) {
        const s = run.series[Number(line.dataset.n)];
        const v = s.values[at];
        line.querySelector('.now').setAttribute('x1', String(at + 0.5)); line.querySelector('.now').setAttribute('x2', String(at + 0.5));
        const veil = line.querySelector('.veil'); // no peeking while predicting
        veil.setAttribute('x', String(at + 1)); veil.setAttribute('width', ui.predict ? String(run.steps.length - at - 1) : '0');
        line.querySelector('b').textContent = v === null ? '–' : String(v);
        line.toggleAttribute('data-pl-changed', changed.has(s.name));
      }
    }
    function buildSparks() {
      sparks.textContent = '';
      sparks.hidden = !run.series.length;
      const n = run.steps.length;
      run.series.forEach((s, k) => {
        const nums = s.values.filter((v) => v !== null), lo = Math.min(...nums), hi = Math.max(...nums);
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('viewBox', '0 -2 ' + n + ' 24');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS(SVG, 'path');
        let d = '', on = false, prev = 0;
        s.values.forEach((v, i) => { if (v === null) { on = false; return; } const y = Math.round((1 - (v - lo) / (hi - lo)) * 200) / 10; d += (on ? (y === prev ? '' : 'V' + y) : 'M' + i + ' ' + y) + 'h1'; on = true; prev = y; });
        path.setAttribute('d', d);
        const mark = document.createElementNS(SVG, 'line');
        mark.setAttribute('class', 'now'); mark.setAttribute('y1', '-2'); mark.setAttribute('y2', '22');
        const veil = document.createElementNS(SVG, 'rect');
        veil.setAttribute('class', 'veil'); veil.setAttribute('y', '-3'); veil.setAttribute('height', '26'); veil.setAttribute('width', '0');
        svg.append(path, veil, mark);
        const b = el('button', 'pl-spark', null, { type: 'button', title: s.name + ' from ' + lo + ' to ' + hi + '. Click a point to go there; Enter goes to its next change.', 'aria-label': 'Next change of ' + s.name + ', which runs from ' + lo + ' to ' + hi });
        b.dataset.n = String(k);
        b.append(el('span', '', s.name), svg, el('b', '', ''));
        b.addEventListener('click', (e) => {
          const r = svg.getBoundingClientRect();
          if (e.detail && e.clientX >= r.left && e.clientX <= r.right) { player.go(Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))); return; }
          const at = player.index();
          for (let j = 1; j <= n; j++) { const i = (at + j) % n; if (i && s.values[i] !== s.values[i - 1]) { player.go(i); return; } }
        });
        sparks.append(b);
      });
    }

    /* ---------- change strip ---------- */
    let bins = [];
    function buildHeat() {
      strip.textContent = '';
      strip.hidden = run.steps.length < 2;
      const n = run.steps.length;
      const width = Math.max(1, strip.clientWidth || 600);
      const count = Math.min(n, Math.max(1, Math.floor(width / 3)));
      bins = Array.from({ length: count }, () => ({ values: 0, marks: 0, vars: 0 }));
      run.heat.forEach((h, i) => { const b = bins[Math.floor((i * count) / n)]; for (const k of ['values', 'marks', 'vars']) b[k] = Math.max(b[k], h[k]); });
      const top = {};
      for (const k of ['values', 'marks', 'vars']) top[k] = Math.max(1, ...bins.map((b) => b[k]));
      for (const b of bins) {
        const col = el('i');
        for (const k of ['values', 'marks', 'vars']) { const x = el('u', 'h-' + k); x.style.height = b[k] ? (6 + 24 * Math.sqrt(b[k] / top[k])).toFixed(1) + '%' : '0'; col.append(x); }
        strip.append(col);
      }
      strip.setAttribute('aria-valuemax', String(n));
    }
    const heatText = (i) => { const h = run.heat[i]; const t = [h.values && plural(h.values, 'value'), h.marks && plural(h.marks, 'mark'), h.vars && plural(h.vars, 'variable')].filter(Boolean); return t.length ? t.join(', ') + ' changed' : 'nothing changed'; };
    function drawHeat() {
      const at = player.index(), n = run.steps.length;
      if (!run.heat || !bins.length) return;
      const k = Math.floor((at * bins.length) / n);
      Array.from(strip.children).forEach((x, i) => { x.toggleAttribute('data-pl-now', i === k); x.toggleAttribute('data-pl-past', i < k); });
      strip.setAttribute('aria-valuenow', String(at + 1));
      strip.setAttribute('aria-valuetext', 'Step ' + (at + 1) + ', ' + heatText(at));
    }
    const stripStep = (e) => { const r = strip.getBoundingClientRect(); return Math.max(0, Math.min(run.steps.length - 1, Math.floor(((e.clientX - r.left) / r.width) * run.steps.length))); };
    let scrubbing = false;
    strip.addEventListener('pointermove', (e) => {
      if (!run.heat) return;
      const i = stripStep(e);
      if (scrubbing) player.go(i);
      const hidden = ui.predict && i > player.index(); // no peeking
      tip.className = 'pl-tip wide';
      tip.textContent = '';
      tip.append(el('strong', '', 'Step ' + (i + 1)), el('div', 'soft', hidden ? 'Hidden while you predict' : heatText(i)));
      if (!hidden) tip.append(el('div', '', run.steps[i].note));
      tip.hidden = false;
      const r = strip.getBoundingClientRect(), t = tip.getBoundingClientRect();
      tip.style.left = Math.max(6, Math.min(innerWidth - t.width - 6, e.clientX - t.width / 2)) + 'px';
      tip.style.top = Math.max(4, r.top - t.height - 8) + 'px';
    });
    strip.addEventListener('pointerdown', (e) => { if (e.button !== 0 || !run.heat) return; scrubbing = true; try { strip.setPointerCapture(e.pointerId); } catch (err) { /* the pointer may be gone */ } player.go(stripStep(e)); });
    for (const t of ['pointerup', 'pointercancel']) strip.addEventListener(t, () => { scrubbing = false; });
    strip.addEventListener('pointerleave', hideTip);
    // Left, right, Home and End are the page's own keys. These two jump between steps that write a value.
    strip.addEventListener('keydown', (e) => {
      if ((e.key !== 'PageDown' && e.key !== 'PageUp') || !run.heat) return;
      e.preventDefault();
      const d = e.key === 'PageDown' ? 1 : -1;
      for (let i = player.index() + d; i >= 0 && i < run.heat.length; i += d) if (run.heat[i].values) { player.go(i); return; }
    });
    if (typeof ResizeObserver !== 'undefined') { let w = 0, wait = 0; new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(() => { if (run.heat && live() && Math.abs(strip.clientWidth - w) > 8) { w = strip.clientWidth; buildHeat(); drawHeat(); } }, w ? 120 : 0); }).observe(strip); }

    /* ---------- after every drawn step ---------- */
    function decorate() {
      const ready = live();
      for (const x of [tools, strip, sparks]) x.hidden = !ready;
      if (!ready) { ui.pin = null; ui.hover = null; hideTip(); drawDock(); drawAsk(); map = new Map(); cards = []; run.first = null; return; }
      if (run.first !== player.step(0)) {
        // A new lesson or new input. Pins, moved nodes and zoom belong to the old one.
        run.first = player.step(0);
        run.steps = Array.from({ length: player.total() }, (_, i) => player.step(i));
        run.heat = core.heat(run.steps);
        run.series = core.series(run.steps, 6);
        ui.pin = null; ui.hover = null; ui.roving = null; ui.moved.clear(); ui.zoom.clear(); ui.feedback = null; ui.streak = 0; ui.right = 0; ui.total = 0;
        hideTip();
        buildSparks();
        buildHeat();
      }
      const focused = document.activeElement && stage.contains(document.activeElement) && document.activeElement !== stage;
      index();
      const some = nets();
      netTools.hidden = !some.length;
      resetButton.hidden = !ui.moved.size;
      some.forEach(place);
      some.forEach(applyZoom);
      rove(locate(ui.roving), false);
      if (focused && ui.roving && locate(ui.roving).el !== document.activeElement) locate(ui.roving).el.focus({ preventScroll: true });
      highlight();
      const h = locate(ui.hover);
      if (h && h.el && !tip.hidden) showTip(h); else if (!h) hideTip();
      drawDock();
      drawVars();
      sparks.hidden = !run.series.length;
      strip.hidden = run.steps.length < 2;
      drawHeat();
      drawAsk();
    }
    document.addEventListener('viz:step', decorate);
    // Errors and the test case view redraw the stage without that event.
    let queued = false;
    const later = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; if (!live() ? run.first !== null : run.first !== player.step(0)) decorate(); }); };
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(later).observe(stage, { childList: true, subtree: true });
      if ($('shell')) new MutationObserver(later).observe($('shell'), { attributes: true, attributeFilter: ['data-mode'] });
    }
    decorate();
  }
})();
