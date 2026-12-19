/* HTML interface: HUD, toolbar, fixture panel (restock / change product / heat), order sheet, price list, layout mode palette,
   staff, end-of-day report, menu, tutorial and toasts. */
(function () {
  const $ = id => document.getElementById(id), t = CM.t, P = CM.PRODUCTS, FX = CM.FIXTURES, sim = () => CM.sim, S = () => CM.sim.S;
  const icon = (pid, cls = 'pi') => { const a = CM.ASSET_URLS && CM.ASSET_URLS['p_' + pid]; return a ? `<img class="${cls}" src="${a.u}">` : '📦'; };
  const fxIcon = type => { const a = CM.ASSET_URLS && CM.ASSET_URLS['fx_' + type]; return a ? `<img src="${a.u}">` : '🧱'; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = CM.money;
  const UI = CM.ui = { mode: null, modal: null };

  // ---------------- toasts ----------------
  UI.toast = (text, long) => { const old = [...$('toasts').children].find(x => x.textContent === text); if (old) { clearTimeout(old._t); old._t = setTimeout(() => old.remove(), long ? 6500 : 2600); return; }
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = text; $('toasts').appendChild(d); d._t = setTimeout(() => d.remove(), long ? 6500 : 2600); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); };

  // ---------------- static labels ----------------
  UI.applyLang = function () {
    document.documentElement.lang = CM.lang === 'zh' ? 'zh-Hant' : 'en';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
    $('t-title').textContent = t('title'); $('t-sub').textContent = t('subtitle'); $('t-new').textContent = t('new_game'); $('t-cont').textContent = t('cont'); $('t-lang').textContent = t('lang');
    const dock = [['order', '📦'], ['prices', '🏷️'], ['build', '🛠️'], ['staff', '👥'], ['report', '📊'], ['menu', '⚙️']];
    $('dock').innerHTML = dock.map(([k, e]) => `<button data-k="${k}" class="${UI.modal === k || (k === 'build' && UI.mode === 'build') ? 'on' : ''}"><span>${e}</span>${t(k)}</button>`).join('');
    $('dock').querySelectorAll('button').forEach(b => b.onclick = () => { CM.sfx.click(); UI.open(b.dataset.k); });
    const sp = t('speed_lbl'); $('speed').innerHTML = ['⏸', '▶', '⏩', '⏭', '🚀'].map((e, i) => `<button data-s="${i}" title="${sp[i]}">${e}</button>`).join('');
    $('speed').querySelectorAll('button').forEach(b => b.onclick = () => { CM.main.setSpeed(+b.dataset.s); });
    if (UI.modal) UI.open(UI.modal, true); if (UI.fx) UI.showFx(UI.fx);
    if (UI.mode === 'build') palette();
    $('restock-all').dataset.m = '';
    $('restock-all').onclick = () => { if ($('restock-all').dataset.m === 'order') { CM.sfx.click(); return UI.open('order'); } const k = sim().restockAll(); if (k) { CM.sfx.click(); UI.toast(t('fill_from_back', k)); } else { CM.sfx.bad(); UI.toast(t('no_back')); } UI.fxDirty = true; };
  };

  // ---------------- HUD ----------------
  UI.hud = function () {
    const s = S(); if (!s) return;
    const h = Math.floor(s.minute / 60) % 24, m = Math.floor(s.minute % 60);
    $('h-day').textContent = t('day', s.day) + ' / ' + CM.START.days; const cl = sim().closeTime(); $('h-time').textContent = s.minute >= cl ? (cl === 1440 ? '24:00' : String((cl / 60) % 24).padStart(2, '0') + ':00') + ' ' + t('closing_clock') : String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    const w = CM.WEATHER[s.weather], ev = s.event && CM.EVENTS.find(e => e.id === s.event);
    $('h-wlbl').textContent = CM.nm(w); $('h-weather').textContent = w.icon + (ev ? ' 🎪' : ''); $('h-weather').parentElement.title = ev ? CM.nm(ev) : '';
    $('h-cash').textContent = money(s.cash); $('h-cash').style.color = s.cash < 0 ? '#b8402a' : '';
    $('h-repn').textContent = Math.round(s.rep); $('h-rep').style.width = s.rep + '%';
    $('h-rival').classList.toggle('hidden', !s.rival.open); $('h-rsep').classList.toggle('hidden', !s.rival.open);
    if (s.rival.open) $('h-rv').textContent = Math.round(sim().rivalShare() * 100) + '%' + (s.rival.promo ? ' 🔥' : '');
    $('speed').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.s === CM.main.speed));
    // side info: queue, today so far, event
    const q = sim().R.queues.map(x => x.line.length).reduce((a, b) => a + b, 0), d = s.today;
    const staffedTills = sim().R.staffA.filter(a => a.till > 0).length, tills = sim().R.queues.length;
    const qtip = q >= 5 && (tills < 2 || staffedTills < tills - 1) ? `<br><span class="tag warn">${esc(t('queue_tip', q))}</span>` : '';
    const it = `<b>${CM.lang === 'zh' ? '今日' : 'Today'}</b><br>${t('revenue')}: ${money(d.rev)}<br>${t('customers')}: ${d.cust} · ${CM.lang === 'zh' ? '排隊' : 'Queue'} ${q}` +
      qtip + (ev ? `<br><span class="tag">🎪 ${esc(CM.nm(ev))}</span>` : '') + (s.rival.promo ? `<br><span class="tag">🔥 ${esc(t('rival_promo', CM.nm(CM.RIVAL)))}</span>` : '') +
      (s.cash < 0 ? `<br><span style="color:#b8402a;font-weight:700">${esc(t('debt_warn'))}</span>` : '') + `<br><span style="opacity:.7">${t('h_open')}${s.open24 ? ' · 24h' : ''}</span>`;
    if (it !== UI._info) { $('info-t').innerHTML = it; UI._info = it; }
    // Restock all: disabled when shelves are full, turns into a shortcut to ordering when the stock room has nothing for the empty slots
    const ra = sim().restockable(), rb = $('restock-all'), mode = ra.n ? 'fill' : ra.empty ? 'order' : 'full';
    if (rb.dataset.m !== mode) { rb.dataset.m = mode; rb.disabled = mode === 'full'; rb.className = (mode === 'order' ? '' : 'pri ') + 'btn'; rb.textContent = mode === 'fill' ? '🧺 ' + t('restock_all_btn') : mode === 'order' ? t('go_order_all') : '✓ ' + t('all_full'); }
    if (UI.fx && UI.fxDirty) UI.showFx(UI.fx);
    UI.fxDirty = false;
  };

  // ---------------- fixture panel ----------------
  UI.showFx = function (f) {
    UI.fx = f; const d = FX[f.type], el = $('fxp'); el.classList.remove('hidden');
    let h = `<h2><span>${esc(CM.nm(d))}</span><button class="sm" id="fx-x">✕</button></h2>`;
    if (f.type === 'counter') { const qi = sim().R.queues.findIndex(q => q.f === f), q = sim().R.queues[qi]; h += `<div>${CM.lang === 'zh' ? '排隊人數' : 'In line'}: <b>${q ? q.line.length : 0}</b></div><div style="opacity:.75;font-size:13px;margin-top:6px">${t('staff_hint')}</div>`; }
    else if (!f.slots.length) h += `<div style="opacity:.75">${f.type === 'atm' ? (CM.lang === 'zh' ? '吸引更多客人，每次提款收手續費。' : 'Draws more customers; earns a fee per withdrawal.') : (CM.lang === 'zh' ? '讓店裡更舒服：提升客人滿意度。' : 'Makes the shop nicer: customers are happier.')}</div>`;
    else {
      f.slots.forEach((sl, i) => {
        const cap = d.cap, n = sl.items.length;
        if (sl.pid === 'coffee') { const nb = sim().backCount('coffee'); h += `<div class="slot">${icon('coffee')}<div style="flex:1"><b>${esc(CM.pname('coffee'))}</b> · ${money(S().prices.coffee)}<br><span style="font-size:12px;opacity:.75">${esc(t('beans'))}: <b style="color:${nb ? '' : '#b8402a'}">${nb}</b> · ${esc(t('coffee_note'))}</span></div>${nb < 20 ? '<button class="sm" data-go="1">' + t('go_order') + '</button>' : ''}</div>`; return; }
        const nb = sl.pid ? sim().backCount(sl.pid) : 0;
        h += `<div class="slot">${sl.pid ? icon(sl.pid) : '<span class="pi" style="display:inline-block"></span>'}<div style="flex:1"><b>${sl.pid ? esc(CM.pname(sl.pid)) : t('slot_empty')}</b>` +
          (sl.pid ? `<div style="display:flex;align-items:center;gap:6px;font-size:12px"><div class="bar"><i style="width:${n / cap * 100}%;background:${n === 0 ? '#c8503a' : n < cap / 3 ? '#e8a040' : ''}"></i></div>${n}/${cap}</div><div style="font-size:12px;opacity:.75">${t('back')}: ${sim().backCount(sl.pid)}${sl.cooking ? ' · ' + t('cooking') : ''}</div>` : '') +
          `</div><div style="display:flex;flex-direction:column;gap:3px">` +
          (sl.pid ? (nb || n >= cap || sl.cooking ? `<button class="sm pri" data-r="${i}" ${sl.cooking || n >= cap ? 'disabled' : ''}>${d.kind === 'hot' ? t('cook') : t('restock')}</button>` : `<button class="sm" data-go="1">📦 ${t('go_order')}</button>`) : '') + `<button class="sm" data-c="${i}">${t('choose')}</button></div></div>`;
        if (UI.choosing === i) {
          const opts = CM.PORDER.filter(id => P[id].kind === d.kind && P[id].day <= S().day);
          h += `<div class="chooser">${opts.map(id => `<button data-p="${id}" data-i="${i}">${icon(id)}${esc(CM.pname(id))}<span style="opacity:.6">${t('back')} ${sim().backCount(id)}</span></button>`).join('')}<button data-p="" data-i="${i}">✕ ${t('slot_empty')}</button></div><div style="font-size:12px;opacity:.7;margin-top:4px">${esc(t('slot_change_note'))}</div>`;
        }
      });
      const anyBack = f.slots.some(sl => sl.pid && sl.pid !== 'coffee' && sim().backCount(sl.pid) && sl.items.length < d.cap && !sl.cooking);
      if (f.slots.length > 1 && d.kind !== 'coffee') h += `<div style="margin-top:8px;text-align:right"><button class="pri" id="fx-all" ${anyBack ? '' : 'disabled'}>${t('restock_all')}</button></div>`;
    }
    el.innerHTML = h;
    $('fx-x').onclick = () => UI.hideFx();
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const sl = f.slots[+b.dataset.r]; const k = sim().restockSlot(f, sl); if (k) { CM.sfx.click(); UI.toast(d.kind === 'hot' ? t('cooking') : t('fill_from_back', k)); } else CM.sfx.bad(); UI.showFx(f); });
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { CM.sfx.click(); UI.open('order'); });
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { UI.choosing = UI.choosing === +b.dataset.c ? null : +b.dataset.c; UI.showFx(f); });
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { sim().setSlot(f, +b.dataset.i, b.dataset.p || null); UI.choosing = null; CM.sfx.click(); UI.showFx(f); });
    const all = $('fx-all'); if (all) all.onclick = () => { let k = 0; for (const sl of f.slots) if (sl.pid) k += sim().restockSlot(f, sl, true); k ? (CM.sfx.click(), UI.toast(t('fill_from_back', k))) : (CM.sfx.bad(), UI.toast(t('no_back'))); UI.showFx(f); };
  };
  UI.hideFx = () => { $('fxp').classList.add('hidden'); UI.fx = null; UI.choosing = null; CM.render.sel = null; };

  // ---------------- modals ----------------
  UI.open = function (k, refresh) {
    if (k === 'build') { UI.close(); UI.setMode(UI.mode === 'build' ? null : 'build'); return; }
    if (!refresh && UI.modal === k) return UI.close();
    UI.setMode(null); UI.modal = k; const el = $('modal'); el.classList.remove('hidden'); const st = el.scrollTop; el.style.maxWidth = { menu: '460px', staff: '660px', report: '660px' }[k] || '';
    ({ order: orderSheet, prices: priceList, staff: staffPanel, report: reportPanel, menu: menuPanel })[k](el);
    el.scrollTop = refresh ? st : 0;
    UI.applyDock();
  };
  UI.close = () => { $('modal').classList.add('hidden'); UI.modal = null; UI.applyDock(); if (CM.main.afterClose) { const f = CM.main.afterClose; CM.main.afterClose = null; f(); } };
  UI.applyDock = () => $('dock').querySelectorAll('button').forEach(b => b.classList.toggle('on', UI.modal === b.dataset.k || (b.dataset.k === 'build' && UI.mode === 'build')));
  const head = (title, extra = '') => `<h2><span>${title}</span><span>${extra}<button class="sm" id="m-x">✕</button></span></h2>`;
  const bindClose = el => { el.querySelector('#m-x').onclick = () => UI.close(); };

  // order sheet: quantities in packs; edits update the row in place (so holding + repeats and the scroll stays put)
  const cart = {};
  const MAXQ = 999;
  function orderSheet(el) {
    const s = S(), kinds = [['fridge', '🧊'], ['chill', '🍙'], ['hot', '♨️'], ['coffee', '☕'], ['frozen', '🍦'], ['shelf', '🛒'], ['rack', '📰']];
    const kname = { fridge: FX.fridge, chill: FX.chiller, hot: FX.hot, coffee: FX.coffee, frozen: FX.freezer, shelf: FX.shelf, rack: FX.rack };
    let rows = '';
    for (const [k, e] of kinds) {
      const ids = CM.PORDER.filter(id => P[id].kind === k && P[id].day <= s.day); if (!ids.length) continue;
      rows += `<tr class="grp"><td colspan="10">${e} ${esc(CM.nm(kname[k]))}</td></tr>`;
      for (const id of ids) { const p = P[id], q = cart[id] || 0, sold = s.lastSold[id];
        rows += `<tr data-row="${id}"><td>${icon(id)}</td><td class="nm">${esc(id === 'coffee' ? t('beans') : CM.pname(id))}${sim().carried().has(id) ? '' : ' <span class="tag">' + (CM.lang === 'zh' ? '未上架' : 'not shelved') + '</span>'}<span class="ow"></span></td>` +
          `<td class="n">${sim().backCount(id)}</td><td class="n">${id === 'coffee' ? '—' : sim().onShelf(id)}</td><td class="n">${sim().inTransit(id)}</td><td class="n">${sold == null ? '—' : sold}</td>` +
          `<td class="n">${p.cost}</td><td class="n">${p.kind === 'hot' ? t('today_eat') : p.life ? t('days_n', p.life) : t('no_exp')}</td>` +
          `<td><span class="qty"><button class="sm" data-d="${id}" data-v="-1">−</button><input type="number" inputmode="numeric" min="0" max="${MAXQ}" step="${p.pack}" data-q="${id}" value="${q}"><button class="sm" data-d="${id}" data-v="1">＋</button></span></td><td class="n sub">${q ? money(q * p.cost) : ''}</td></tr>`; }
    }
    el.innerHTML = head('📦 ' + t('order'), `<span style="font-size:14px;margin-right:10px">${t('cash')} ${money(s.cash)}</span>`) +
      `<table><tr><th></th><th></th><th class="n">${t('back')}</th><th class="n">${t('shelf')}</th><th class="n">${t('transit')}</th><th class="n">${t('est_daily')}</th><th class="n">${t('cost')}</th><th class="n">${t('life')}</th><th>${t('qty')}</th><th class="n">${t('total')}</th></tr>${rows}</table>` +
      `<div style="display:flex;gap:10px;justify-content:flex-end;align-items:center;flex-wrap:wrap;margin-top:10px;position:sticky;bottom:-14px;background:var(--paper);padding:8px 0"><button class="sm" id="o-clr">${t('clear_all')}</button><b id="o-tot"></b><span id="o-short" class="neg" style="font-size:13px"></span>` +
      `<button id="o-exp"></button><button class="pri" id="o-go"></button></div>`;
    bindClose(el);
    const foot = () => { let tot = 0, n = 0; for (const id in cart) { tot += cart[id] * P[id].cost; n += cart[id]; }
      const late = s.minute > 22 * 60, ex = Math.round(tot * 1.5); $('o-exp').title = late ? t('late_express') : '';
      $('o-tot').textContent = t('total') + ': ' + money(tot);
      $('o-short').textContent = late && n ? t('late_express') + (tot > s.cash ? ' · ' : '') : ''; $('o-short').textContent += n && tot > s.cash ? t('short_cash', money(tot - s.cash)) : n && ex > s.cash ? t('short_cash', money(ex - s.cash)) + ' (' + t('express_short') + ')' : '';
      $('o-exp').textContent = t('express') + (n ? ' ' + money(ex) : ''); $('o-exp').disabled = !n || late || ex > s.cash;
      $('o-go').textContent = t('place_order'); $('o-go').disabled = !n || tot > s.cash;
      $('o-clr').disabled = !n; };
    const row = (id, typing) => { const tr = el.querySelector(`[data-row="${id}"]`), q = cart[id] || 0, p = P[id];
      if (!typing) tr.querySelector('input').value = q; tr.querySelector('.sub').textContent = q ? money(q * p.cost) : '';
      // warn only well above a normal day: yesterday's sales plus what people asked for and didn't get (or a typical day before there is any history)
      const have = sim().backCount(id) + sim().onShelf(id) + sim().inTransit(id) + q, per = Math.max(((s.lastSold || {})[id] || 0) + ((s.lastMissed || {})[id] || 0), s.day === 1 && !s.history.length ? 20 : p.pack);
      tr.querySelector('.ow').innerHTML = q && p.life && p.life <= 2 && have > per * p.life * 1.6 ? ` <span class="tag warn">${t('over_warn')}</span>` : ''; foot(); };
    const setQ = (id, v, typing) => { const pk = P[id].pack; v = Math.max(0, Math.min(MAXQ, Math.ceil((+v || 0) / pk) * pk)); if (v) cart[id] = v; else delete cart[id]; row(id, typing); };
    el.querySelectorAll('[data-d]').forEach(b => { const step = () => setQ(b.dataset.d, (cart[b.dataset.d] || 0) + P[b.dataset.d].pack * +b.dataset.v); let tmr = null;
      const stop = () => { clearTimeout(tmr); clearInterval(tmr); tmr = null; };
      b.onpointerdown = e => { e.preventDefault(); step(); CM.sfx.click(); tmr = setTimeout(() => { tmr = setInterval(step, 70); }, 380); };
      b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.onclick = e => { if (e.detail === 0) step(); }; }); // keyboard Enter/Space still works
    el.querySelectorAll('[data-q]').forEach(i => { i.oninput = () => setQ(i.dataset.q, i.value, true); i.onchange = i.onblur = () => setQ(i.dataset.q, i.value); i.onfocus = () => i.select(); });
    for (const id in cart) row(id); foot();
    $('o-clr').onclick = () => { for (const id of Object.keys(cart)) { delete cart[id]; row(id); } };
    const send = ex => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); const e = sim().order(Object.assign({}, cart), ex); if (e) { CM.sfx.bad(); UI.toast(t(e)); return; } for (const k in cart) delete cart[k]; CM.sfx.truck(); const st = el.scrollTop; orderSheet(el); el.scrollTop = st; };
    $('o-go').onclick = () => send(false); $('o-exp').onclick = () => send(true);
  }

  function priceList(el) {
    const s = S(), ids = CM.PORDER.filter(id => P[id].day <= s.day);
    const rows = ids.map(id => { const p = P[id], pr = s.prices[id], mg = Math.round((pr - p.cost) / pr * 100), diff = pr - p.price, lo = pr <= p.cost + 1 ? 'disabled' : '', hi = pr >= p.price * 2 ? 'disabled' : '';
      return `<tr><td>${icon(id)}</td><td class="nm">${esc(CM.pname(id))}</td><td class="n">${p.cost}</td><td class="n">${p.price}</td>` +
        `<td><span class="qty"><button class="sm" data-p="${id}" data-v="-5" ${lo}>−5</button><button class="sm" data-p="${id}" data-v="-1" ${lo}>−</button><b style="color:${diff > 0 ? '#b8402a' : diff < 0 ? '#2c7a42' : ''}">${pr}</b><button class="sm" data-p="${id}" data-v="1" ${hi}>＋</button><button class="sm" data-p="${id}" data-v="5" ${hi}>+5</button></span></td>` +
        `<td class="n">${mg}%</td><td class="n">${s.lastSold[id] || 0}</td></tr>`; }).join('');
    el.innerHTML = head('🏷️ ' + t('prices'), `<button class="sm" id="pr-reset" style="margin-right:8px">${CM.lang === 'zh' ? '全部恢復建議價' : 'Reset all'}</button>`) + `<div style="font-size:13px;opacity:.75;margin-bottom:6px">${t('price_hint')}</div>` +
      `<table><tr><th></th><th></th><th class="n">${t('cost')}</th><th class="n">${t('sugg')}</th><th>${t('price')} (${CM.lang === 'zh' ? '上限 2 倍' : 'max 2×'})</th><th class="n">${t('margin')}</th><th class="n">${t('sold_y')}</th></tr>${rows}</table>`;
    bindClose(el);
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const id = b.dataset.p, p = P[id]; s.prices[id] = Math.max(p.cost + 1, Math.min(p.price * 2, s.prices[id] + +b.dataset.v)); CM.sfx.click(); const st = el.scrollTop; priceList(el); el.scrollTop = st; });
    $('pr-reset').onclick = () => { for (const id in P) s.prices[id] = P[id].price; const st = el.scrollTop; priceList(el); el.scrollTop = st; };
  }

  function staffPanel(el) {
    const s = S(), sk = t('skill');
    const mine = s.staff.map((x, i) => `<tr><td class="nm">👤 <b>${esc(x.name)}</b></td><td>${sk[x.skill]} ${'★'.repeat(x.skill + 1)}</td><td><button class="sm" data-sh="${i}">${x.shift === 'day' ? t('shift_day') : t('shift_eve')}</button></td><td class="n">${money(x.wage)}</td><td><button class="sm warn" data-f="${i}">${UI.firing === x ? t('fire_confirm') : t('fire')}</button></td></tr>`).join('') || `<tr><td colspan="5" style="opacity:.6">${t('none_yet')}</td></tr>`;
    const cand = s.candidates.map((x, i) => `<tr><td class="nm">👤 <b>${esc(x.name)}</b></td><td>${sk[x.skill]} ${'★'.repeat(x.skill + 1)}</td><td></td><td class="n">${money(x.wage)}</td><td>${x.hired ? `<button class="sm" disabled>✓ ${t('hired')}</button>` : `<button class="sm pri" data-h="${i}" ${s.staff.length >= 4 || UI.hireLock ? 'disabled' : ''}>${t('hire')}</button>`}</td></tr>`).join('');
    el.innerHTML = head('👥 ' + t('staff')) + `<div style="font-size:13px;opacity:.75;margin-bottom:8px">${t('staff_hint')}</div>` +
      (s.staff.length && !s.staff.some(x => x.shift === 'day') ? `<div class="neg">${t('no_day_shift')}</div>` : '') + (s.staff.length && !s.staff.some(x => x.shift === 'eve') ? `<div class="neg">${t('no_eve_shift')}</div>` : '') +
      `<h3 style="margin:6px 0">${t('your_staff')}</h3><table><tr><th></th><th>${t('speed')}</th><th></th><th class="n">${t('wage')}</th><th></th></tr>${mine}</table>` +
      `<h3 style="margin:14px 0 6px">${t('candidates')}</h3><table>${cand}</table>`;
    bindClose(el);
    // a fast double click must not hire the next applicant: rows never move and buttons stay locked for a moment
    el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { if (UI.hireLock) return; if (sim().hire(s.candidates[+b.dataset.h])) { CM.sfx.click(); UI.toast(t('hired') + '：' + s.candidates[+b.dataset.h].name); } UI.hireLock = true; setTimeout(() => { UI.hireLock = false; if (UI.modal === 'staff') staffPanel(el); }, 600); staffPanel(el); });
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const x = s.staff[+b.dataset.f]; if (UI.firing !== x) { UI.firing = x; clearTimeout(UI.fireT); UI.fireT = setTimeout(() => { UI.firing = null; if (UI.modal === 'staff') staffPanel(el); }, 3000); return staffPanel(el); } UI.firing = null; sim().fire(x); CM.sfx.bad(); staffPanel(el); });
    el.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => { const x = s.staff[+b.dataset.sh]; x.shift = x.shift === 'day' ? 'eve' : 'day'; staffPanel(el); });
  }

  function chart(hist) {
    const h = hist.slice(-14); if (!h.length) return '';
    const top = Math.max(1000, ...h.map(x => x.rev)) * 1.12, lo = Math.min(0, ...h.map(x => x.net)) * 1.25, span = top - lo, H = 120, W = 560, L = 50, slot = Math.min(72, (W - L - 8) / h.length), bw = slot * 0.8;
    const k = v => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v));
    const y = v => 6 + (top - v) / span * H, bars = h.map((x, i) => { const cx = L + 8 + i * slot;
      return `<rect x="${cx}" y="${y(x.rev)}" width="${bw * 0.6}" height="${y(0) - y(x.rev)}" fill="#7cb88e"><title>${t('day', x.day)} ${t('revenue')} ${money(x.rev)}</title></rect>` +
        `<rect x="${cx + bw * 0.6}" y="${Math.min(y(0), y(x.net))}" width="${bw * 0.4}" height="${Math.max(3, Math.abs(y(x.net) - y(0)))}" fill="${x.net < 0 ? '#c8503a' : '#2c6a42'}"><title>${t('day', x.day)} ${t('net')} ${money(x.net)}</title></rect>` +
        (slot >= 34 ? `<text x="${cx + bw * 0.3}" y="${y(x.rev) - 3}" font-size="10" text-anchor="middle" fill="#3a6a4a">${k(x.rev)}</text><text x="${cx + bw * 0.8}" y="${x.net < 0 ? y(x.net) + 11 : y(x.net) - 3}" font-size="10" text-anchor="middle" fill="${x.net < 0 ? '#b8402a' : '#2c6a42'}">${k(x.net)}</text>` : '') +
        `<text x="${cx + bw / 2}" y="${H + 22}" font-size="11" text-anchor="middle" fill="#7a6a50">${x.day}</text>`; }).join('');
    const ax = v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#d8c8a0" stroke-dasharray="${v ? '3 3' : ''}"/><text x="${L - 4}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#7a6a50">${v ? Math.round(v / 1000) + 'k' : '0'}</text>`;
    return `<div style="font-size:13px;margin-top:8px"><b>${t('report_hist')}</b> &nbsp; <span style="color:#7cb88e">■</span> ${t('revenue')} &nbsp; <span style="color:#2c6a42">■</span> ${t('net')} + &nbsp; <span style="color:#c8503a">■</span> ${t('net')} −</div>` +
      `<svg viewBox="0 0 ${W} ${H + 28}" style="width:100%;max-width:${W}px">${ax(top)}${ax(Math.round(top / 2))}${lo < 0 ? ax(lo) : ''}${ax(0)}${bars}</svg>`;
  }
  function reportPanel(el) {
    const s = S(), h = s.history[s.history.length - 1];
    el.innerHTML = head('📊 ' + t('report')) + (h ? `<div>${t('day', h.day)} · ${t('revenue')} <b>${money(h.rev)}</b> · ${t('net')} <b class="${h.net >= 0 ? 'pos' : 'neg'}">${money(h.net)}</b> · ${t('customers')} ${h.cust}</div>` : `<div style="opacity:.7">${CM.lang === 'zh' ? '第一天打烊後會有報表。' : 'Reports appear after the first closing.'}</div>`) +
      chart(s.history) + `<div style="margin-top:8px">${t('assets')}: <b>${money(CM.assets(s))}</b></div>` +
      `<h3 style="margin:12px 0 4px">${t('goal')}</h3>` + CM.GOALS.map(g => `<div>${s.goals[g.day] === true ? '✅' : s.goals[g.day] === false ? '❌' : '⏳'} ${esc(CM.nm(g))}</div>`).join('');
    bindClose(el);
  }
  // end-of-day report (pauses the game until continued)
  UI.dayReport = function (r) {
    UI.setMode(null); UI.hideFx(); UI.modal = 'dayrep'; const el = $('modal'); el.classList.remove('hidden'); el.style.maxWidth = ''; el.scrollTop = 0;
    const row = (k, v, neg) => `<tr><td>${t(k)}</td><td class="n ${neg ? 'neg' : ''}">${neg && v ? '−' : ''}${money(v)}</td></tr>`;
    const list = (a, f) => a.length ? a.map(([id, n]) => `<div>${icon(id)} ${esc(CM.pname(id))} × ${n}${f || ''}</div>`).join('') : '<div style="opacity:.6">—</div>';
    const w = CM.WEATHER[r.tmrWeather], ev = r.tmrEvent && CM.EVENTS.find(e => e.id === r.tmrEvent);
    const fl = r.flow || {}, order = ['sales', 'fees', 'fxsold', 'orders', 'fixtures', 'upgrade', 'rent', 'wages', 'power'];
    const cf = r.startCash == null ? '' : `<h3 style="margin:10px 0 4px">${t('cash_flow')}</h3><table class="cf"><tr><td>${t('cf_start')}</td><td class="n">${money(r.startCash)}</td></tr>` +
      order.filter(k => fl[k]).map(k => `<tr><td>${t('f_' + k)}</td><td class="n ${fl[k] < 0 ? 'neg' : 'pos'}">${fl[k] < 0 ? '−' : '+'}${money(Math.abs(fl[k]))}</td></tr>`).join('') +
      `<tr class="tot"><td>${t('cf_end')}</td><td class="n">${money(r.cash)}</td></tr></table>`;
    const rs = r.reasons || {}, rkeys = ['soldout', 'notsold', 'pricey', 'wait', 'dirty', 'happy'].filter(k => rs[k]);
    const repLine = r.repStart == null ? '' : `<div style="margin-top:4px">${t('rep_change', Math.round(r.repStart), Math.round(r.repV))}</div>` +
      (rkeys.length ? `<div style="font-size:13px;opacity:.85">${t('reasons_title')}: ${rkeys.map(k => `<span class="tag ${k === 'happy' ? '' : 'warn'}">${t('r_' + k)} ×${rs[k]}</span>`).join('')}</div>` : '');
    el.innerHTML = `<h2><span>🌙 ${t('day', r.day)} · ${t('end_day')}</span></h2>` + (r.bankrupt ? `<div class="neg" style="font-weight:700;margin-bottom:8px">💸 ${esc(t('bankrupt'))}</div>` : r.cash < 0 ? `<div class="neg" style="font-weight:700;margin-bottom:8px">${esc(t('debt_warn'))} (${r.debtDays}/3)</div>` : '') + `<div class="rep-grid"><div><table>` + row('revenue', r.rev) + row('cogs', r.cogs, 1) + `<tr><td><b>${t('gross')}</b></td><td class="n"><b>${money(r.gross)}</b></td></tr>` +
      row('rent', r.rent, 1) + row('wages', r.wages, 1) + row('power', r.power, 1) + row('waste', r.waste, 1) + (r.fees ? row('fees', r.fees) : '') +
      `</table><div style="font-size:12px;opacity:.7;margin-top:4px">${esc(t('net_note'))}</div><div style="margin-top:8px">${t('net')}: <span class="net ${r.net >= 0 ? 'pos' : 'neg'}">${money(r.net)}</span></div><div style="margin-top:4px">${t('cash')}: <b>${money(r.cash)}</b></div>` +
      `<div style="margin-top:4px">${t('customers')}: <b>${r.cust}</b> · ${t('sat')}: <b>${Math.round(r.sat)}</b></div>` + repLine + cf +
      (r.wasteN ? `<div style="margin-top:4px;color:#b8402a">${t('expired', r.wasteN)}</div>` : '') + chart(S().history) +
      `</div><div><b>${t('best')}</b>${list(r.best)}<div style="height:8px"></div><b>${t('missed')}</b>${list(r.missed)}<div style="height:8px"></div><b>${t('worst')}</b>${list(r.complaints, CM.lang === 'zh' ? '（嫌貴）' : ' (too pricey)')}` +
      `<div style="height:10px"></div><b>${t('weather_tmr')}</b>: ${w.icon} ${esc(CM.nm(w))}` + (ev ? `<div>🎪 <b>${t('event_tmr')}</b>: ${esc(CM.nm(ev))}</div>` : '') + (r.rivalSoon ? `<div style="color:#b8402a">⚠️ ${esc(t('rival_open', CM.nm(CM.RIVAL)))}</div>` : '') +
      r.goals.map(g => `<div style="margin-top:6px;font-weight:700;color:${g.ok ? '#2c7a42' : '#b8402a'}">${g.ok ? '🏆 ' + t('goal_ok', g.text) : '❌ ' + t('goal_fail', g.text)}</div>`).join('') +
      `</div></div><div style="text-align:right;margin-top:12px"><button class="pri" id="r-go" style="font-size:17px">${r.final ? t('final') + ' ▶' : t('next_day', r.day + 1) + ' ▶'}</button></div>`;
    $('r-go').onclick = () => { CM.sfx.click(); $('modal').classList.add('hidden'); UI.modal = null; r.final ? UI.finalScreen() : CM.main.nextDay(); };
  };
  UI.finalScreen = function () {
    const s = S(), a = CM.assets(s), grade = a >= 300000 ? 'S' : a >= 220000 ? 'A' : a >= 180000 ? 'B' : a >= 120000 ? 'C' : 'D';
    UI.modal = 'final'; const el = $('modal'); el.classList.remove('hidden');
    el.innerHTML = `<h2>🏁 ${s.debtDays >= 3 ? esc(t('bankrupt')) : t('final')}</h2><div style="text-align:center;font-size:20px">${t('assets')}: <b>${money(a)}</b><div style="font-size:72px;font-weight:900;color:#c8902a;text-shadow:0 3px 0 #7a4a24">${grade}</div>${t('grade')}</div>` +
      chart(s.history) + CM.GOALS.map(g => `<div>${s.goals[g.day] ? '✅' : '❌'} ${esc(CM.nm(g))}</div>`).join('') +
      `<div style="text-align:right;margin-top:12px"><button class="pri" id="f-new">${t('play_again')}</button></div>`;
    $('f-new').onclick = () => { localStorage.removeItem('cm_save'); CM.main.leaving = true; location.reload(); };
  };
  function menuPanel(el) {
    const s = S(), can24 = s.day >= 10 && !s.open24;
    el.innerHTML = head('⚙️ ' + t('menu')) + `<div style="display:flex;flex-direction:column;gap:9px;max-width:420px">` +
      `<div style="font-size:12px;opacity:.7">${t('autosave_note')}</div><button id="mn-save">💾 ${t('save')}</button><button id="mn-lang">🌐 ${t('lang')}</button><button id="mn-snd">${CM.sfx.on ? '🔊 ' + t('sound_on') : '🔇 ' + t('sound_off')}</button>` +
      `<button id="mn-24" ${can24 ? '' : 'disabled'}>🌙 ${t('open24')} · ${money(30000)} ${s.open24 ? '✅' : s.day < 10 ? '(' + t('locked_day', 10) + ')' : ''}</button>` +
      `<button id="mn-tut">❓ ${CM.lang === 'zh' ? '教學' : 'Tutorial'}</button><button class="warn" id="mn-title">🏠 ${t('quit_title')}</button></div>`;
    bindClose(el);
    $('mn-save').onclick = () => { CM.sim.save(); UI.toast(t('saved')); };
    $('mn-lang').onclick = () => { CM.lang = CM.lang === 'zh' ? 'en' : 'zh'; localStorage.setItem('cm_lang', CM.lang); UI.applyLang(); };
    $('mn-snd').onclick = () => { CM.sfx.toggle(); menuPanel(el); };
    $('mn-24').onclick = () => { if (s.cash < 30000) return UI.toast(t('no_money')); s.cash -= 30000; sim().addFlow('upgrade', -30000); s.open24 = true; menuPanel(el); };
    $('mn-tut').onclick = () => { UI.close(); s.tutorial = 0; UI.tutorial(CM.main.speed); };
    $('mn-title').onclick = () => { CM.sim.save(); CM.main.leaving = true; location.reload(); };
  }

  // ---------------- layout mode ----------------
  UI.setMode = function (m) {
    UI.mode = m; CM.render.ghost = null; $('palette').classList.toggle('hidden', m !== 'build'); if (m === 'build') { UI.hideFx(); palette(); } UI.applyDock();
  };
  function palette() {
    const s = S(), el = $('palette');
    const gh = CM.render.ghost;
    el.innerHTML = `<div class="bar2"><span class="hint">${gh ? t('tap_again') + ' · ' : ''}${t('build_hint')}</span>${gh ? `<button class="sm" id="pl-rot">⟳ ${t('rotate')}</button><button class="sm" id="pl-x">✕ ${t('cancel')}</button>` : ''}</div><div class="row">` + CM.FIX_ORDER.map(k => { const d = FX[k], lock = d.day > s.day; return `<button data-b="${k}" ${lock ? 'disabled' : ''} title="${d.slots ? t('fx_slots', d.slots, d.cap || '∞') : ''} ${d.power ? t('fx_power', d.power) : ''}">${fxIcon(k)}<b>${esc(CM.nm(d))}</b>${lock ? t('locked_day', d.day) : money(d.price)}</button>`; }).join('') + '</div>';
    if (gh) { $('pl-rot').onclick = () => CM.main.rotateGhost(); $('pl-x').onclick = () => { CM.render.ghost = null; palette(); }; }
    el.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { CM.sfx.click(); CM.render.ghost = Object.assign({ type: b.dataset.b, rot: 0 }, freeSpot(b.dataset.b)); CM.render.sel = null; palette(); });
  }
  // first place the new piece fits, searched from the middle of the shop outwards, so the preview shows before the mouse moves
  function freeSpot(type) { const s = S(), cx = s.W / 2, cy = s.H / 2, cand = [];
    for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) for (const rot of [0, 1]) cand.push([Math.hypot(x - cx, y - cy) + rot * 0.1, x, y, rot]);
    cand.sort((a, b) => a[0] - b[0]); for (const [, x, y, rot] of cand) if (!sim().canPlace(type, x, y, rot)) return { x, y, rot, err: null };
    return { x: null, y: null, err: 'cant_place' }; }
  UI.palette = () => { if (UI.mode === 'build') palette(); };
  UI.buildSel = function (f) { // a placed fixture clicked in layout mode
    CM.render.sel = { f }; const el = $('fxp'); el.classList.remove('hidden'); UI.fx = null;
    el.innerHTML = `<h2><span>${esc(CM.nm(FX[f.type]))}</span><button class="sm" id="b-x">✕</button></h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="b-mv">✋ ${t('move')}</button><button id="b-rot">⟳ ${t('rotate')}</button><button class="warn" id="b-sell">💰 ${t('sell')} ${money(FX[f.type].price / 2)}</button></div>`;
    $('b-x').onclick = () => { el.classList.add('hidden'); CM.render.sel = null; };
    $('b-mv').onclick = () => { CM.render.ghost = { type: f.type, rot: f.rot, x: f.x, y: f.y, moving: f, err: null }; el.classList.add('hidden'); CM.render.sel = null; palette(); };
    $('b-rot').onclick = () => { const e = CM.sim.moveFixture(f, f.x, f.y, 1 - f.rot); if (e) { CM.sfx.bad(); UI.toast(t(e)); } };
    $('b-sell').onclick = () => { const e = CM.sim.sellFixture(f); if (e) { CM.sfx.bad(); UI.toast(t(e)); return; } CM.sfx.sale(); el.classList.add('hidden'); CM.render.sel = null; };
  };

  // ---------------- tutorial ----------------
  UI.tutorial = function (prevSpeed) {
    const s = S(), steps = t('tut'), el = $('tut');
    if (prevSpeed !== undefined) { UI.tutPrev = prevSpeed; CM.main.setSpeed(0); }
    if (s.tutorial >= steps.length) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `<h2><span>💡 ${s.tutorial + 1}/${steps.length}</span><button class="sm" id="tu-x" title="Esc">✕</button></h2><p>${esc(steps[s.tutorial])}</p><div style="text-align:right"><button class="pri" id="tu-n">${s.tutorial === steps.length - 1 ? t('tut_done') : t('tut_next')}</button></div>`;
    $('tu-n').onclick = () => { s.tutorial++; UI.tutorial(); if (s.tutorial >= steps.length) UI.endTutorial(); };
    $('tu-x').onclick = () => UI.endTutorial();
  };
  UI.tutOpen = () => !$('tut').classList.contains('hidden');
  UI.endTutorial = () => { S().tutorial = t('tut').length; $('tut').classList.add('hidden'); CM.main.setSpeed(UI.tutPrev == null ? 1 : UI.tutPrev); UI.tutPrev = null; };

  // in-page confirm (native dialogs can be blocked or auto-cancelled)
  UI.confirm = (title, text, ok, cancel, okText) => { const el = $('confirm'); el.classList.remove('hidden');
    el.innerHTML = `<h2><span>${esc(title)}</span></h2><p>${esc(text)}</p><div style="display:flex;gap:8px;justify-content:flex-end"><button id="cf-n">${t('cancel')}</button><button class="warn" id="cf-y">${okText || t('confirm')}</button></div>`;
    $('cf-n').onclick = () => { el.classList.add('hidden'); if (cancel) cancel(); }; $('cf-y').onclick = () => { el.classList.add('hidden'); ok(); }; $('cf-n').focus(); };
})();
