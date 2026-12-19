/* Boot, title screen, main loop (game clock with pause / 1x / 2x / 4x), mouse and keyboard, sim events -> UI. */
(function () {
  const $ = id => document.getElementById(id), sim = CM.sim, R = CM.render, UI = CM.ui, t = CM.t;
  const MIN_PER_SEC = 1 / 0.15; // game minutes per real second at 1x (an 18-hour day takes about 2.7 minutes)
  const M = CM.main = { speed: 0, started: false };
  M.setSpeed = s => { M.speed = s; };

  function start(load) {
    const ok = load ? sim.load() : sim.newGame(); if (!ok) { sim.newGame(); }
    $('title').classList.add('hidden'); ['hud', 'dock', 'info'].forEach(id => $(id).classList.remove('hidden'));
    M.started = true; UI.applyLang(); CM.sfx.resume();
    if (sim.S.report) { M.speed = 1; UI.dayReport(sim.S.report); return; }
    if (sim.S.tutorial < t('tut').length) { M.speed = 0; UI.tutorial(); } else M.speed = 1;
    sim.save();
  }
  M.nextDay = () => { sim.nextDay(); sim.save(); M.speed = Math.max(1, M.prevSpeed || 1); };

  // ---------------- loop ----------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (M.started) {
      if (M.speed > 0 && !UI.modalBlocks()) { let m = dt * MIN_PER_SEC * [0, 1, 2, 4][M.speed]; while (m > 0) { const s = Math.min(1, m); sim.tick(s); m -= s; } }
      events();
      R.draw(sim.S, sim, now); UI.hud();
    }
    M.frames = (M.frames || 0) + 1; M.useTimer ? setTimeout(() => frame(performance.now()), 16) : requestAnimationFrame(frame);
  }
  UI.modalBlocks = () => UI.modal === 'dayrep' || UI.modal === 'final';
  function events() {
    const ev = sim.R.events.splice(0);
    for (const e of ev) {
      if (e.type === 'toast') UI.toast(e.text, e.long);
      else if (e.type === 'sale') { CM.sfx.sale(); R.floats.push({ x: e.x, y: e.y, text: '+' + CM.money(e.sum), t: 1.4 }); UI.fxDirty = true; }
      else if (e.type === 'door') CM.sfx.door();
      else if (e.type === 'truck') { CM.sfx.truck(); UI.fxDirty = true; }
      else if (e.type === 'report') { M.prevSpeed = M.speed || 1; UI.dayReport(e.rep); sim.save(); }
    }
  }

  // ---------------- input ----------------
  function setupInput() {
    const cv = $('cv');
    cv.addEventListener('mousemove', e => {
      if (!M.started) return; const [sx, sy] = R.toLogical(e), gh = R.ghost;
      if (gh) { const [gx, gy] = R.grid(sx, sy); const n = CM.FIXTURES[gh.type].size; gh.x = Math.floor(gx - (gh.rot === 1 ? (n - 1) / 2 : 0)); gh.y = Math.floor(gy - (gh.rot === 0 ? (n - 1) / 2 : 0)); gh.err = sim.canPlace(gh.type, gh.x, gh.y, gh.rot, gh.moving); cv.style.cursor = 'crosshair'; return; }
      const p = R.pick(sx, sy, sim.S, sim); R.hover = p; cv.style.cursor = p ? 'pointer' : 'default';
    });
    cv.addEventListener('mousedown', e => {
      if (!M.started) return; CM.sfx.resume(); const [sx, sy] = R.toLogical(e), gh = R.ghost;
      if (e.button === 2) { R.ghost = null; return; }
      if (gh) {
        if (gh.err || gh.x == null) { CM.sfx.bad(); UI.toast(t(gh.err || 'cant_place')); return; }
        if (gh.moving) { const er = sim.moveFixture(gh.moving, gh.x, gh.y, gh.rot); if (er) { UI.toast(t(er)); return; } R.ghost = null; CM.sfx.click(); return; }
        const d = CM.FIXTURES[gh.type]; if (sim.S.cash < d.price) { CM.sfx.bad(); UI.toast(t('no_money')); return; }
        sim.addFixture(gh.type, gh.x, gh.y, gh.rot); CM.sfx.sale(); if (!e.shiftKey) R.ghost = null; return;
      }
      const p = R.pick(sx, sy, sim.S, sim);
      if (p && p.litter) { sim.clean(p.litter); CM.sfx.click(); R.floats.push({ x: p.litter.x, y: p.litter.y, text: '✨', t: 1, col: '#fff' }); return; }
      if (UI.mode === 'build') { if (p && p.f) UI.buildSel(p.f); return; }
      if (p && p.f) { CM.sfx.click(); R.sel = p; UI.choosing = null; UI.showFx(p.f); } else UI.hideFx();
    });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => {
      if (!M.started) return;
      if (e.code === 'Escape') { if (R.ghost) R.ghost = null; else if (UI.modal && !UI.modalBlocks()) UI.close(); else if (UI.mode) UI.setMode(null); else UI.hideFx(); }
      else if (e.code === 'KeyR' && R.ghost) { R.ghost.rot = 1 - R.ghost.rot; if (R.ghost.x != null) R.ghost.err = sim.canPlace(R.ghost.type, R.ghost.x, R.ghost.y, R.ghost.rot, R.ghost.moving); }
      else if (e.code === 'Space') { e.preventDefault(); M.speed = M.speed ? 0 : (M.prevSpeed || 1); if (M.speed) M.prevSpeed = M.speed; }
      else if (/^Digit[1-3]$/.test(e.code)) { M.speed = +e.code.slice(5); M.prevSpeed = M.speed; }
    });
  }

  // ---------------- boot ----------------
  addEventListener('load', () => {
    R.init($('cv')); setupInput(); UI.applyLang();
    const ti = CM.ASSET_URLS && CM.ASSET_URLS.title_store; if (ti) $('title').style.backgroundImage = `url(${ti.u})`;
    $('t-cont').disabled = !sim.hasSave();
    $('t-new').onclick = () => { if (sim.hasSave() && !confirm(t('new_confirm'))) return; start(false); };
    $('t-cont').onclick = () => start(true);
    $('t-lang').onclick = () => { CM.lang = CM.lang === 'zh' ? 'en' : 'zh'; localStorage.setItem('cm_lang', CM.lang); UI.applyLang(); };
    addEventListener('pagehide', () => { if (M.started && !UI.modalBlocks()) sim.save(); });
    if (new URLSearchParams(location.search).has('autostart')) start(new URLSearchParams(location.search).get('autostart') === 'load');
    requestAnimationFrame(frame);
    setInterval(() => { if (performance.now() - last > 250) { M.useTimer = true; frame(performance.now()); } }, 250); // background / headless tabs get no animation frames
  });
})();
