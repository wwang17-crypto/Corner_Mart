/* Boot, title screen, main loop (game clock with pause / 1x / 2x / 4x / 8x), mouse, touch and keyboard, sim events -> UI, responsive fit. */
(function () {
  const $ = id => document.getElementById(id), sim = CM.sim, R = CM.render, UI = CM.ui, t = CM.t;
  const MIN_PER_SEC = 1 / 0.15; // game minutes per real second at 1x (an 18-hour day takes about 2.7 minutes)
  const SPEEDS = [0, 1, 2, 4, 8];
  const M = CM.main = { speed: 0, started: false };
  M.setSpeed = s => { M.speed = s; if (s) M.prevSpeed = s; };
  M.effSpeed = () => (M.speed && !UI.modalBlocks() ? M.speed : 0); // what the clock is really doing (any open panel pauses it)
  const clock = () => { const m = sim.S.minute; return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0'); };

  function start(load, easy) {
    const ok = load ? sim.load() : sim.newGame(easy); if (!ok) { sim.newGame(easy); }
    $('title').classList.add('hidden'); ['hud', 'dock', 'info'].forEach(id => $(id).classList.remove('hidden'));
    M.started = true; UI.applyLang(); CM.sfx.resume(); fit(); history.pushState({ cm: 1 }, '');
    if (sim.S.report) { M.speed = 1; UI.dayReport(sim.S.report); return; }
    if (sim.S.tutorial < t('tut').length) { UI.tutorial(load ? 1 : 'new'); }
    else if (load) { M.speed = 0; M.prevSpeed = 1; UI.toast(t('loaded_note', t('day', sim.S.day) + ' ' + clock()), true); } // a reload resumes paused
    else M.setSpeed(1);
    if (document.body.classList.contains('portrait') && !sessionStorage.getItem('cm_rot')) {
      const r = $('rot'); r.innerHTML = `📱↻ ${CM.lang === 'zh' ? '橫放手機，店面會更大' : 'Turn your phone sideways for a bigger view'} <button class="sm">✕</button>`; r.classList.remove('hidden');
      r.querySelector('button').onclick = () => { r.classList.add('hidden'); sessionStorage.setItem('cm_rot', 1); };
      setTimeout(() => r.classList.add('hidden'), 9000);
    }
    sim.save();
  }
  M.nextDay = () => { sim.nextDay(); sim.save(); M.setSpeed(1); UI.toast(t('day_start', sim.S.day)); };

  // ---------------- loop ----------------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (M.started) {
      if (M.effSpeed() > 0) { let m = dt * MIN_PER_SEC * SPEEDS[M.speed]; while (m > 0) { const s = Math.min(1, m); sim.tick(s); m -= s; }
        sim.R.thoughts = sim.R.thoughts.filter(x => (x.t -= dt) > 0); } // bubbles last a real-time moment at any speed, and hold still while paused
      events();
      // the closing report comes back whenever nothing else is open (after a look at ordering or staff from the report, or if it was ever lost)
      if (sim.R.ended && sim.S.report && !UI.modal && !UI.mode && !R.ghost && $('confirm').classList.contains('hidden')) UI.dayReport(sim.S.report);
      R.draw(sim.S, sim, now); UI.hud();
    }
    M.frames = (M.frames || 0) + 1; M.useTimer ? setTimeout(() => frame(performance.now()), 16) : requestAnimationFrame(frame);
  }
  UI.modalBlocks = () => !!UI.modal || !$('confirm').classList.contains('hidden') || UI.tutOpen(); // the tutorial card pauses too
  function events() {
    const ev = sim.R.events.splice(0);
    for (const e of ev) {
      if (e.type === 'toast') UI.toast(e.text, e.long);
      else if (e.type === 'sale') { CM.sfx.sale(); saleFloat(e.x, e.y, e.sum, e.q); UI.fxDirty = true; }
      else if (e.type === 'lvl') { const a = sim.R.staffA.find(x => x.s === e.s); if (a) floatAt(a.x, a.y, '⬆ Lv' + e.s.lvl, '#9be37a'); CM.sfx.level(); }
      else if (e.type === 'filled') { const f = e.f, n = performance.now(); if (n - (f._fx || 0) > 1500) { f._fx = n; const c = sim.cellsOf(f), m = c[(c.length / 2) | 0]; floatAt(m[0] + 0.5, m[1] + 0.5, '✨ ' + t('filled'), '#bff3ff'); CM.sfx.pop(); } UI.fxDirty = true; }
      else if (e.type === 'task') { UI.toast('🎉 ' + e.text, true); CM.sfx.level(); }
      else if (e.type === 'door') CM.sfx.door();
      else if (e.type === 'truck') { CM.sfx.truck(); UI.fxDirty = true; }
      else if (e.type === 'hour') sim.save(); // autosave every game hour
      else if (e.type === 'report') { M.prevSpeed = M.speed || 1; UI.dayReport(e.rep); sim.save(); }
    }
  }
  // stack floating texts that start close together instead of drawing them on top of each other
  function floatAt(x, y, text, col) { const n = R.floats.filter(f => f.t > 0.9 && Math.abs(f.x - x) < 2 && Math.abs(f.y - y) < 2).length; R.floats.push({ x, y, text, t: 1.4, col, lift: n * 20 }); }
  M.floatAt = floatAt;
  // sales at the same till within the same game hour add up into one number, labelled with how many sales and which hour
  function saleFloat(x, y, sum, q) { const hr = Math.floor(sim.S.minute / 60) % 24, f = R.floats.find(f => f.sum && f.q === q && f.hr === hr && f.t > 0.5);
    if (f) { f.sum += sum; f.n++; f.text = '+' + CM.money(f.sum) + '（' + t('sale_n', f.n) + ' · ' + t('sale_h', hr) + '）'; f.t = Math.max(f.t, 1.2); return; }
    floatAt(x, y, '+' + CM.money(sum)); Object.assign(R.floats[R.floats.length - 1], { sum, n: 1, q, hr }); }

  // ---------------- input ----------------
  M.rotateGhost = () => { const gh = R.ghost; if (!gh) return; gh.rot = 1 - gh.rot; if (gh.x != null) gh.err = sim.canPlace(gh.type, gh.x, gh.y, gh.rot, gh.moving); };
  function aimGhost(e) {
    const gh = R.ghost, [sx, sy] = R.toLogical(e), [gx, gy] = R.grid(sx, sy), n = CM.FIXTURES[gh.type].size;
    gh.x = Math.floor(gx - (gh.rot === 1 ? (n - 1) / 2 : 0)); gh.y = Math.floor(gy - (gh.rot === 0 ? (n - 1) / 2 : 0)); gh.err = sim.canPlace(gh.type, gh.x, gh.y, gh.rot, gh.moving);
  }
  function setupInput() {
    const cv = $('cv'); let touchAt = 0;
    cv.addEventListener('touchstart', () => { touchAt = performance.now(); }, { passive: true });
    cv.addEventListener('mousemove', e => {
      if (!M.started || performance.now() - touchAt < 900) return;
      if (R.ghost) { aimGhost(e); cv.style.cursor = 'crosshair'; return; }
      const [sx, sy] = R.toLogical(e), p = R.pick(sx, sy, sim.S, sim); R.hover = p; cv.style.cursor = p ? 'pointer' : 'default';
    });
    cv.addEventListener('mousedown', e => {
      if (!M.started) return; CM.sfx.resume(); const [sx, sy] = R.toLogical(e), gh = R.ghost;
      if (e.button === 2) { R.ghost = null; UI.palette(); return; }
      if (gh) {
        // touch: the first tap shows where it would go, a second tap on the same spot places it
        if (performance.now() - touchAt < 900) { const px = gh.x, py = gh.y; aimGhost(e); if (px !== gh.x || py !== gh.y) return; } else aimGhost(e);
        if (gh.err || gh.x == null) { CM.sfx.bad(); UI.toast(t(gh.err || 'cant_place')); return; }
        if (gh.moving) { const er = sim.moveFixture(gh.moving, gh.x, gh.y, gh.rot); if (er) { UI.toast(t(er)); return; } R.ghost = null; CM.sfx.click(); UI.palette(); return; }
        const d = CM.FIXTURES[gh.type]; if (sim.S.cash < d.price) { CM.sfx.bad(); UI.toast(t('no_money')); return; }
        sim.addFixture(gh.type, gh.x, gh.y, gh.rot); CM.sfx.sale(); if (!e.shiftKey) { R.ghost = null; UI.palette(); } return;
      }
      const p = R.pick(sx, sy, sim.S, sim);
      if (p && p.litter) { sim.clean(p.litter); CM.sfx.click(); floatAt(p.litter.x, p.litter.y, '✨', '#fff'); return; }
      if (UI.mode === 'build') { if (p && p.f) UI.buildSel(p.f); return; }
      if (p && p.f) { CM.sfx.click(); R.sel = p; UI.choosing = null; UI.showFx(p.f); } else UI.hideFx();
    });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('keydown', e => {
      if (!M.started || /INPUT/.test(document.activeElement && document.activeElement.tagName)) return;
      if (e.code === 'Escape') {
        if (!$('confirm').classList.contains('hidden')) $('confirm').classList.add('hidden');
        else if (UI.tutOpen()) UI.endTutorial();
        else if (R.ghost) { R.ghost = null; UI.palette(); } else if (UI.modal && !UI.modalFixed()) UI.close(); else if (UI.mode) UI.setMode(null); else UI.hideFx();
      }
      else if (e.code === 'KeyR' && R.ghost) M.rotateGhost();
      else if (e.code === 'Space' && !/BUTTON/.test(document.activeElement && document.activeElement.tagName)) { e.preventDefault(); M.speed = M.speed ? 0 : (M.prevSpeed || 1); if (M.speed) UI.check('open'); }
      else if (/^Digit[1-4]$/.test(e.code)) { M.setSpeed(+e.code.slice(5)); UI.check('open'); }
    });
  }

  // ---------------- responsive fit ----------------
  // UI chrome is zoomed to the window; tall (portrait) screens get a top bar, a bottom dock and the canvas cropped to the shop between them
  function fit() {
    const w = innerWidth, h = innerHeight, portrait = w / h < 1.1;
    document.body.classList.toggle('portrait', portrait);
    const z = portrait ? Math.max(0.62, Math.min(1, w / 560)) : Math.max(0.55, Math.min(1, w / 1180, h / 700));
    document.documentElement.style.setProperty('--z', z.toFixed(3));
    const st = $('stage');
    if (portrait && M.started) {
      const hud = $('hud').getBoundingClientRect(), dock = $('dock').getBoundingClientRect(), info = $('info');
      info.style.bottom = ((h - dock.top) / z + 6) + 'px';
      const ib = info.getBoundingClientRect();
      st.style.top = (hud.bottom + 4) + 'px'; st.style.bottom = (h - ib.top + 4) + 'px';
    } else { st.style.top = st.style.bottom = ''; $('info').style.bottom = ''; }
    R.resize();
  }
  M.fit = fit;

  // ---------------- boot ----------------
  addEventListener('load', () => {
    R.init($('cv')); setupInput(); UI.applyLang();
    const ti = CM.ASSET_URLS && CM.ASSET_URLS.title_store; if (ti) $('title').style.backgroundImage = `url(${ti.u})`;
    $('t-cont').disabled = !sim.hasSave();
    const pickDiff = () => UI.choose(t('diff_title'), t('diff_text'), [{ label: t('cancel') }, { label: t('diff_easy'), fn: () => start(false, true) }, { label: t('diff_std'), cls: 'pri', fn: () => start(false, false) }]);
    $('t-new').onclick = () => { if (sim.hasSave()) return UI.confirm(t('new_title'), t('new_confirm'), pickDiff); pickDiff(); };
    $('t-cont').onclick = () => start(true);
    $('t-lang').onclick = () => { CM.lang = CM.lang === 'zh' ? 'en' : 'zh'; localStorage.setItem('cm_lang', CM.lang); UI.applyLang(); };
    addEventListener('pagehide', () => { if (M.started && !UI.modalFixed()) sim.save(); });
    addEventListener('popstate', () => { if (!M.started || M.leaving) return; history.pushState({ cm: 1 }, ''); const sp = M.speed; M.speed = 0;
      UI.confirm(t('leave_title'), t('leave_text'), () => { sim.save(); M.leaving = true; history.go(-2); }, () => { M.speed = sp; }, t('leave')); });
    addEventListener('beforeunload', e => { if (M.started && !M.leaving) { sim.save(); e.preventDefault(); e.returnValue = ''; } });
    addEventListener('resize', () => setTimeout(fit, 30)); fit();
    const as = new URLSearchParams(location.search).get('autostart'); if (as) start(as === 'load', as === 'easy');
    requestAnimationFrame(frame);
    setInterval(() => { if (performance.now() - last > 250) { M.useTimer = true; frame(performance.now()); } }, 250); // background / headless tabs get no animation frames
  });
})();
