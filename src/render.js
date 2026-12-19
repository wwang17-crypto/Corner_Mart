/* Canvas renderer: isometric floor and walls, furniture sprites (mirrored for the second orientation) with products on display,
   customers / staff / owner sorted by depth, speech bubbles, floating money, litter, build ghost, time-of-day tint. */
(function () {
  const TW = 64, TH = 32, WALLH = 150, VW = 1280, VH = 720;
  const FX = CM.FIXTURES;
  const R = CM.render = { TW, TH, VW, VH, ox: 0, oy: 0, hover: null, ghost: null, floats: [], sel: null };
  let cv, g, imgs = {}, pats = {};

  // per sprite: flip = the painted front faces lower-LEFT (so mirror it to make rot 0 face lower-right); disp = where products show on the front face,
  // in fractions of the sprite box: [u0, v0] left end of the top row, [u1, v1] right end, rows, row step (v)
  const SPR = {
    shelf:   { disp: [[0.30, 0.34], [0.86, 0.12], 3, 0.23] },
    fridge:  { disp: [[0.36, 0.30], [0.90, 0.13], 3, 0.18], icon: 20 },
    chiller: { disp: [[0.34, 0.37], [0.80, 0.22], 3, 0.17] },
    freezer: { disp: [[0.18, 0.40], [0.68, 0.30], 1, 0.10], icon: 22 },
    hot:     { flip: true, disp: [[0.26, 0.31], [0.70, 0.39], 2, 0.21], icon: 20 },
    coffee:  { flip: true, disp: null },
    rack:    { disp: [[0.36, 0.33], [0.80, 0.20], 2, 0.26] },
    counter: { disp: null }, plant: { disp: null }, trash: { disp: null }, atm: { flip: true, disp: null },
    shelf_s: { disp: [[0.30, 0.40], [0.70, 0.24], 3, 0.205], icon: 22 },
    shelf_l: { disp: [[0.22, 0.40], [0.86, 0.13], 3, 0.17] },
    cat: { disp: null }, sample: { disp: null } };
  R.SPR = SPR;

  R.init = function (canvas) {
    cv = canvas; g = cv.getContext('2d');
    const A = CM.ASSET_URLS || {};
    for (const k in A) { const im = new Image(); im.src = A[k].u; imgs[k] = im; }
    R.imgs = imgs;
    resize(); addEventListener('resize', resize);
  };
  // the visible part of the 1280x720 scene: all of it in landscape, a crop around the shop on tall screens
  R.view = { x: 0, y: 0, w: VW, h: VH };
  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1), box = cv.parentElement.getBoundingClientRect();
    R.view = box.width / box.height < 1.1 ? { x: 368, y: 100, w: 744, h: 590 } : { x: 0, y: 0, w: VW, h: VH }; const v = R.view;
    const s = Math.min(box.width / v.w, box.height / v.h); cv.style.width = v.w * s + 'px'; cv.style.height = v.h * s + 'px';
    cv.width = Math.round(v.w * s * dpr); cv.height = Math.round(v.h * s * dpr); R.scale = s * dpr; R.cssScale = s;
  }
  R.resize = () => cv && resize();
  R.iso = (gx, gy) => [R.ox + (gx - gy) * TW / 2, R.oy + (gx + gy) * TH / 2];
  R.grid = (sx, sy) => { const a = (sx - R.ox) / (TW / 2), b = (sy - R.oy) / (TH / 2); return [(a + b) / 2, (b - a) / 2]; };
  const img = n => { const i = imgs[n]; return i && i.complete && i.naturalWidth ? i : null; };
  function pattern(name, fallback) {
    if (pats[name]) return pats[name]; const i = img(name);
    if (!i) { return fallback; } pats[name] = g.createPattern(i, 'repeat'); return pats[name];
  }

  // ---------------- frame ----------------
  R.draw = function (S, sim, now) {
    const W = S.W, H = S.H;
    R.ox = VW / 2 - (W - H) * TW / 4 + 40; R.oy = VH / 2 - (W + H) * TH / 4 + 70;
    g.setTransform(R.scale, 0, 0, R.scale, -R.view.x * R.scale, -R.view.y * R.scale);
    // backdrop: night street outside
    const hour = S.minute / 60, dark = nightness(hour);
    const bg = g.createLinearGradient(0, 0, 0, VH); bg.addColorStop(0, mix('#f3d9a8', '#1c2340', dark)); bg.addColorStop(1, mix('#d9b98a', '#151a2c', dark));
    g.fillStyle = bg; g.fillRect(0, 0, VW, VH);
    sidewalk(S); floor(S); walls(S);
    // footprint highlight
    if (R.hover && R.hover.f) foot(R.hover.f, 'rgba(255,240,180,0.35)');
    if (R.sel && R.sel.f) foot(R.sel.f, 'rgba(255,220,120,0.45)');
    // litter
    for (const l of S.litter) litter(l);
    // depth-sorted sprites
    const list = [];
    for (const f of S.fixtures) { if (R.ghost && R.ghost.moving === f) continue; const cs = sim.cellsOf(f); let d = -1; for (const [x, y] of cs) d = Math.max(d, x + y); list.push({ d: d + 0.5, f }); }
    for (const c of sim.R.cust) list.push({ d: c.x + c.y - 0.2, c });
    for (const a of sim.R.staffA) list.push({ d: a.x + a.y - 0.2, a });
    const c0 = S.fixtures.find(f => f.type === 'counter'); if (c0) { const b = sim.behindOf(c0)[0]; list.push({ d: b[0] + b[1] + 0.3, owner: { x: b[0] + 0.5, y: b[1] + 0.5 } }); }
    list.sort((a, b) => a.d - b.d);
    for (const it of list) { if (it.f) fixture(it.f, S, sim); else if (it.c) person(it.c, 'cust_' + it.c.type, now); else if (it.a) person(it.a, it.a.s.look ? 'npc_staff' : 'npc_staff', now); else person(Object.assign({ back: false, dir: 1 }, it.owner), 'npc_owner', now, true); }
    // thought bubbles on top: lift any that would overlap one already placed
    const placed = [];
    for (const th of sim.R.thoughts.slice().sort((a, b) => (b.x + b.y) - (a.x + a.y))) { const [x, y] = R.iso(th.x, th.y); g.font = '15px system-ui'; const txt = thoughtText(th), w = g.measureText(txt).width + 18; let by = y - 110;
      for (let k = 0; k < 6; k++) { const hit = placed.find(r => Math.abs(r.x - x) < (r.w + w) / 2 && Math.abs(r.y - by) < 27); if (!hit) break; by = hit.y - 28; }
      placed.push({ x, y: by, w }); bubble(th, x, y, by, txt); }
    if (R.ghost) ghost(S, sim);
    // floats
    R.floats = R.floats.filter(f => (f.t -= 1 / 60) > 0);
    for (const f of R.floats) { const [x, y] = R.iso(f.x, f.y); g.globalAlpha = Math.min(1, f.t * 2); g.font = 'bold 20px system-ui'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#3a2410'; const fy = y - 80 - (f.lift || 0) - (1.4 - f.t) * 40; g.strokeText(f.text, x, fy); g.fillStyle = f.col || '#ffe27a'; g.fillText(f.text, x, fy); g.globalAlpha = 1; }
    // evening / night tint over the store (the shop's own lights keep it readable)
    if (dark > 0.02) { g.fillStyle = `rgba(30,40,90,${dark * 0.28})`; g.fillRect(0, 0, VW, VH); }
  };
  function nightness(h) { h = h % 24; if (h >= 6 && h < 17) return 0; if (h >= 17 && h < 19.5) return (h - 17) / 2.5; if (h >= 19.5 || h < 5) return 1; return 1 - (h - 5); }
  function mix(a, b, t) { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')'; }

  function isoT(fn) { g.save(); g.transform(TW / 2, TH / 2, -TW / 2, TH / 2, R.ox, R.oy); fn(); g.restore(); }
  function floor(S) {
    isoT(() => {
      const p = pattern('floor_shop', '#efe3c8');
      if (typeof p === 'object' && p.setTransform) { const i = img('floor_shop'); p.setTransform(new DOMMatrix().scale(2 / i.width, 2 / i.height)); }
      g.fillStyle = p; g.fillRect(0, 0, S.W, S.H);
      const th = CM.THEMES[S.theme || 0]; if (th.floor) { g.fillStyle = th.floor; g.fillRect(0, 0, S.W, S.H); } // colour scheme
      g.strokeStyle = 'rgba(120,90,50,0.10)'; g.lineWidth = 0.02;
      for (let x = 0; x <= S.W; x++) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S.H); g.stroke(); }
      for (let y = 0; y <= S.H; y++) { g.beginPath(); g.moveTo(0, y); g.lineTo(S.W, y); g.stroke(); }
      // door mat
      const [dx, dy] = CM.sim.door(); g.fillStyle = 'rgba(120,60,40,0.55)'; g.fillRect(dx + 0.15, dy + 0.1, 0.85, 0.8);
    });
  }
  function sidewalk(S) {
    isoT(() => { g.fillStyle = '#9a9488'; g.fillRect(S.W, -1, 3, S.H + 2); g.fillRect(-1, S.H, S.W + 4, 2.5);
      g.strokeStyle = 'rgba(60,50,40,0.25)'; g.lineWidth = 0.03; for (let x = S.W; x <= S.W + 3; x++) { g.beginPath(); g.moveTo(x, -1); g.lineTo(x, S.H + 2.5); g.stroke(); } for (let y = -1; y <= S.H + 2.5; y++) { g.beginPath(); g.moveTo(S.W, y); g.lineTo(S.W + 3, y); g.stroke(); } });
    // low glass front along the two near edges (cutaway): a sill strip
    const sill = (a, b, c, d) => { const [x1, y1] = R.iso(a, b), [x2, y2] = R.iso(c, d); g.strokeStyle = '#6e7f86'; g.lineWidth = 6; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = 'rgba(200,235,245,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1 - 4); g.lineTo(x2, y2 - 4); g.stroke(); };
    const [, dy] = CM.sim.door(); sill(S.W, 0, S.W, dy); sill(S.W, dy + 1, S.W, S.H); sill(0, S.H, S.W, S.H);
  }
  function walls(S) {
    const p = pattern('wall_shop', '#dfe8d6');
    const wall = (ax, ay, len, along, shade) => { // along: 'x' (back-right wall, gy=0) or 'y' (back-left wall, gx=0)
      g.save(); const [x0, y0] = R.iso(ax, ay);
      if (along === 'x') g.transform(TW / 2, TH / 2, 0, WALLH, x0, y0 - WALLH); else g.transform(-TW / 2, TH / 2, 0, WALLH, x0, y0 - WALLH); // v: 0 = top of the wall, 1 = floor
      if (typeof p === 'object' && p.setTransform) { const i = img('wall_shop'); p.setTransform(new DOMMatrix().scale(2.5 / i.width, 1 / i.height)); }
      g.fillStyle = p; g.fillRect(0, 0, len, 1); const th = CM.THEMES[S.theme || 0]; if (th.wall) { g.fillStyle = th.wall; g.fillRect(0, 0, len, 1); } g.fillStyle = `rgba(40,30,20,${shade})`; g.fillRect(0, 0, len, 1);
      g.fillStyle = '#8a6a48'; g.fillRect(0, 0.965, len, 0.035); g.fillStyle = '#b98a5a'; g.fillRect(0, 0, len, 0.03);
      g.restore();
    };
    wall(0, 0, S.W, 'x', 0.02); wall(0, 0, S.H, 'y', 0.12);
    // a clock and a poster-ish window on the back-right wall
    const [cx, cy] = R.iso(S.W * 0.78, 0); g.fillStyle = '#fff8ea'; g.beginPath(); g.ellipse(cx, cy - 105, 13, 15, 0, 0, 7); g.fill(); g.strokeStyle = '#5a4030'; g.lineWidth = 2.5; g.stroke();
    const h = (CM.sim.S.minute / 60) % 12, m = CM.sim.S.minute % 60; g.beginPath(); g.moveTo(cx, cy - 105); g.lineTo(cx + Math.sin(h / 6 * Math.PI) * 7, cy - 105 - Math.cos(h / 6 * Math.PI) * 7); g.moveTo(cx, cy - 105); g.lineTo(cx + Math.sin(m / 30 * Math.PI) * 10, cy - 105 - Math.cos(m / 30 * Math.PI) * 11); g.stroke();
  }
  function foot(f, col) { const cs = CM.sim.cellsOf(f); g.fillStyle = col; for (const [x, y] of cs) cell(x, y); }
  function cell(x, y) { const a = R.iso(x, y), b = R.iso(x + 1, y), c = R.iso(x + 1, y + 1), d = R.iso(x, y + 1); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); g.fill(); }

  // sprite box for a fixture footprint
  function box(f, type) {
    const n = FX[type || f.type].size, x0 = f.x, y0 = f.y, x1 = f.rot === 0 ? f.x + 1 : f.x + n, y1 = f.rot === 0 ? f.y + n : f.y + 1;
    const L = R.iso(x0, y1), Rr = R.iso(x1, y0), B = R.iso(x1, y1), i = img('fx_' + (type || f.type));
    const w = (Rr[0] - L[0]) * 1.06, h = i ? w * i.height / i.width : 80;
    return { x: L[0] - w * 0.03, y: B[1] - h + 6, w, h, i };
  }
  R.box = box;
  function fixture(f, S, sim, alpha) {
    const b = box(f), s = SPR[f.type] || {}, mir = (f.rot === 1) !== !!s.flip;
    if (alpha) g.globalAlpha = alpha;
    if (!b.i) { g.fillStyle = '#b08a60'; g.fillRect(b.x, b.y, b.w, b.h); }
    else { g.save(); if (mir) { g.translate(b.x + b.w, b.y); g.scale(-1, 1); g.drawImage(b.i, 0, 0, b.w, b.h); } else g.drawImage(b.i, b.x, b.y, b.w, b.h); g.restore(); }
    g.globalAlpha = 1;
    if (alpha || !f.slots) return;
    // products on display
    if (s.disp && f.slots.length) {
      const [[u0, v0], [u1, v1], rows, dv] = s.disp, n = f.slots.length, cap = FX[f.type].cap, per = Math.max(2, Math.round(7 / n) );
      f.slots.forEach((sl, si) => {
        if (!sl.pid) return; const pi = img('p_' + sl.pid); if (!pi) return;
        const shown = Math.ceil((sl.items.length / cap) * per * rows);
        for (let k = 0; k < shown; k++) {
          const r = Math.floor(k / per), j = k % per; if (r >= rows) break;
          let t = (si + (j + 0.5) / per) / n, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t + r * dv; if (mir) u = 1 - u;
          const sz = Math.min(s.icon || 26, b.w / (n * per) * 1.2), k2 = sz / Math.max(pi.width, pi.height), iw = pi.width * k2, ih = pi.height * k2, px = b.x + u * b.w, py = b.y + v * b.h;
          g.drawImage(pi, px - iw / 2, py - ih + 3, iw, ih);
        }
      });
    }
    // warnings: an empty slot that is supposed to hold something
    const empty = f.slots.some(sl => sl.pid && (sl.pid === 'coffee' ? !sim.backCount('coffee') : !sl.items.length && !sl.cooking)), cooking = f.slots.some(sl => sl.cooking);
    if (empty || cooking) { const x = b.x + b.w / 2, y = b.y + 6; g.fillStyle = cooking ? '#f0a030' : '#e04a3a'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 15px system-ui'; g.textAlign = 'center'; g.fillText(cooking ? '♨' : '!', x, y + 5); }
  }
  function person(a, name, now, fixed) {
    const [x, y] = R.iso(a.x, a.y), moving = !fixed && a.path && a.path.length, back = a.back && img(name + '_b'), i = img(back ? name + '_b' : name);
    const bob = moving ? Math.abs(Math.sin(now / 110 + (a.id || 0))) * 4 : Math.sin(now / 600 + (a.id || 0)) * 0.8, H = 74;
    g.fillStyle = 'rgba(40,25,10,0.22)'; g.beginPath(); g.ellipse(x, y, 15, 6, 0, 0, 7); g.fill();
    if (!i) { g.fillStyle = '#c86'; g.fillRect(x - 10, y - 50, 20, 50); return; }
    const w = H * i.width / i.height; g.save(); g.translate(x, y - bob);
    // front sprite faces lower-left, back sprite faces upper-right: mirror when walking the other way on screen
    const flip = back ? (a.dir || 0) < 0 : (a.dir || 0) > 0; if (flip) g.scale(-1, 1);
    g.drawImage(i, -w / 2, -H, w, H); g.restore();
  }
  const TH_ICON = { pricey: '💸', grumble: '💬', missing: '❓', wait: '⏳', dirty: '🧹', new: '✨', happy: '😊', maze: '🌀' };
  const thoughtText = th => TH_ICON[th.kind] + ' ' + CM.t('th_' + th.kind, th.pid ? CM.pname(th.pid) : '') + (th.n > 1 ? ' ×' + th.n : '');
  function bubble(th, x, y, by, txt) {
    const good = th.kind === 'happy' || th.kind === 'new', bad = th.kind === 'pricey' || th.kind === 'wait' || th.kind === 'grumble';
    g.font = '15px system-ui'; const tw = g.measureText(txt).width + 18, bx = x - tw / 2;
    g.globalAlpha = Math.min(1, th.t * 2); g.fillStyle = good ? '#fffbe8' : bad ? '#ffe3dc' : '#eef3ff';
    g.strokeStyle = good ? '#c9a640' : bad ? '#d0583c' : '#7a8ab8'; g.lineWidth = 2;
    rr(bx, by, tw, 25, 9); g.fill(); g.stroke(); if (by > y - 112) { g.beginPath(); g.moveTo(x - 5, by + 25); g.lineTo(x, by + 32); g.lineTo(x + 5, by + 25); g.fill(); }
    g.fillStyle = '#3a2a1a'; g.textAlign = 'center'; g.fillText(txt, x, by + 18); g.globalAlpha = 1;
  }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function litter(l) {
    const [x, y] = R.iso(l.x, l.y); g.save(); g.translate(x, y);
    if (l.k === 0) { g.fillStyle = '#f4f0e6'; g.beginPath(); g.ellipse(0, -3, 7, 5, 0.4, 0, 7); g.fill(); g.strokeStyle = '#a09888'; g.lineWidth = 1; g.stroke(); }
    else if (l.k === 1) { g.fillStyle = '#c0392b'; g.fillRect(-7, -5, 13, 6); g.fillStyle = '#ddd'; g.fillRect(4, -5, 3, 6); }
    else { g.fillStyle = 'rgba(120,80,40,0.55)'; g.beginPath(); g.ellipse(0, -1, 10, 4, 0, 0, 7); g.fill(); }
    g.restore();
  }
  function ghost(S, sim) {
    const gh = R.ghost; if (gh.x == null) return; const f = { type: gh.type, x: gh.x, y: gh.y, rot: gh.rot };
    g.fillStyle = gh.err ? 'rgba(230,70,50,0.45)' : 'rgba(90,200,110,0.45)'; for (const [x, y] of sim.cellsOf(f)) if (sim.inside(x, y)) cell(x, y);
    g.fillStyle = 'rgba(255,255,255,0.35)'; for (const [x, y] of sim.frontOf(f)) if (sim.inside(x, y)) cell(x, y);
    fixture(f, S, sim, 0.75);
  }
  // hit test: litter first, then fixture sprites front to back
  R.pick = function (sx, sy, S, sim) {
    for (const l of S.litter) { const [x, y] = R.iso(l.x, l.y); if (Math.hypot(sx - x, sy - y + 3) < 16) return { litter: l }; }
    const [gx, gy] = R.grid(sx, sy), cx = Math.floor(gx), cy = Math.floor(gy);
    const fs = S.fixtures.slice().sort((a, b) => Math.max(...sim.cellsOf(b).map(c => c[0] + c[1])) - Math.max(...sim.cellsOf(a).map(c => c[0] + c[1])));
    for (const f of fs) if (sim.cellsOf(f).some(([x, y]) => x === cx && y === cy)) return { f };
    for (const f of fs) { const b = box(f); if (sx >= b.x + b.w * 0.1 && sx <= b.x + b.w * 0.9 && sy >= b.y + b.h * 0.1 && sy <= b.y + b.h) return { f }; }
    return null;
  };
  R.toLogical = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / R.cssScale + R.view.x, (e.clientY - r.top) / R.cssScale + R.view.y]; };
})();
