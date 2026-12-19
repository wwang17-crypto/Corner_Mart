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
  UI.toast = (text, long) => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = text; $('toasts').appendChild(d); setTimeout(() => d.remove(), long ? 6500 : 2600); while ($('toasts').children.length > 4) $('toasts').firstChild.remove(); };

  // ---------------- static labels ----------------
  UI.applyLang = function () {
    document.documentElement.lang = CM.lang === 'zh' ? 'zh-Hant' : 'en';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
    $('t-title').textContent = t('title'); $('t-sub').textContent = t('subtitle'); $('t-new').textContent = t('new_game'); $('t-cont').textContent = t('cont'); $('t-lang').textContent = t('lang');
    const dock = [['order', '📦'], ['prices', '🏷️'], ['build', '🛠️'], ['staff', '👥'], ['report', '📊'], ['menu', '⚙️']];
    $('dock').innerHTML = dock.map(([k, e]) => `<button data-k="${k}" class="${UI.modal === k || (k === 'build' && UI.mode === 'build') ? 'on' : ''}"><span>${e}</span>${t(k)}</button>`).join('');
    $('dock').querySelectorAll('button').forEach(b => b.onclick = () => { CM.sfx.click(); UI.open(b.dataset.k); });
    const sp = t('speed_lbl'); $('speed').innerHTML = ['⏸', '▶', '⏩', '⏭'].map((e, i) => `<button data-s="${i}" title="${sp[i]}">${e}</button>`).join('');
    $('speed').querySelectorAll('button').forEach(b => b.onclick = () => { CM.main.setSpeed(+b.dataset.s); });
    if (UI.modal) UI.open(UI.modal, true); if (UI.fx) UI.showFx(UI.fx);
    if (UI.mode === 'build') palette();
  };

  // ---------------- HUD ----------------
  UI.hud = function () {
    const s = S(); if (!s) return;
    const h = Math.floor(s.minute / 60) % 24, m = Math.floor(s.minute % 60);
    $('h-day').textContent = t('day', s.day) + ' / ' + CM.START.days; $('h-time').textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    const w = CM.WEATHER[s.weather], ev = s.event && CM.EVENTS.find(e => e.id === s.event);
    $('h-wlbl').textContent = CM.nm(w); $('h-weather').textContent = w.icon + (ev ? ' 🎪' : ''); $('h-weather').parentElement.title = ev ? CM.nm(ev) : '';
    $('h-cash').textContent = money(s.cash); $('h-cash').style.color = s.cash < 0 ? '#b8402a' : '';
    $('h-repn').textContent = Math.round(s.rep); $('h-rep').style.width = s.rep + '%';
    $('h-rival').classList.toggle('hidden', !s.rival.open); $('h-rsep').classList.toggle('hidden', !s.rival.open);
    if (s.rival.open) $('h-rv').textContent = Math.round(sim().rivalShare() * 100) + '%' + (s.rival.promo ? ' 🔥' : '');
    $('speed').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.s === CM.main.speed));
    // side info: queue, today so far, event
    const q = sim().R.queues.map(x => x.line.length).reduce((a, b) => a + b, 0), d = s.today;
    $('info').innerHTML = `<b>${CM.lang === 'zh' ? '今日' : 'Today'}</b><br>${t('revenue')}: ${money(d.rev)}<br>${t('customers')}: ${d.cust} · ${CM.lang === 'zh' ? '排隊' : 'Queue'} ${q}` +
      (ev ? `<br><span class="tag">🎪 ${esc(CM.nm(ev))}</span>` : '') + (s.rival.promo ? `<br><span class="tag">🔥 ${esc(t('rival_promo', CM.nm(CM.RIVAL)))}</span>` : '') +
      `<br><span style="opacity:.7">${t('h_open')}${s.open24 ? ' · 24h' : ''}</span>`;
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
        if (sl.pid === 'coffee') { h += `<div class="slot">${icon('coffee')}<div style="flex:1"><b>${esc(CM.pname('coffee'))}</b><br><span style="font-size:12px;opacity:.75">${CM.lang === 'zh' ? '現煮，賣一杯扣成本' : 'Brewed per cup'} · ${money(S().prices.coffee)}</span></div></div>`; return; }
        h += `<div class="slot">${sl.pid ? icon(sl.pid) : '<span class="pi" style="display:inline-block"></span>'}<div style="flex:1"><b>${sl.pid ? esc(CM.pname(sl.pid)) : t('slot_empty')}</b>` +
          (sl.pid ? `<div style="display:flex;align-items:center;gap:6px;font-size:12px"><div class="bar"><i style="width:${n / cap * 100}%;background:${n === 0 ? '#c8503a' : n < cap / 3 ? '#e8a040' : ''}"></i></div>${n}/${cap}</div><div style="font-size:12px;opacity:.75">${t('back')}: ${sim().backCount(sl.pid)}${sl.cooking ? ' · ' + t('cooking') : ''}</div>` : '') +
          `</div><div style="display:flex;flex-direction:column;gap:3px">` +
          (sl.pid ? `<button class="sm pri" data-r="${i}" ${sl.cooking || n >= cap ? 'disabled' : ''}>${d.kind === 'hot' ? t('cook') : t('restock')}</button>` : '') + `<button class="sm" data-c="${i}">${t('choose')}</button></div></div>`;
        if (UI.choosing === i) {
          const opts = CM.PORDER.filter(id => P[id].kind === d.kind && P[id].day <= S().day);
          h += `<div class="chooser">${opts.map(id => `<button data-p="${id}" data-i="${i}">${icon(id)}${esc(CM.pname(id))}<span style="opacity:.6">${t('back')} ${sim().backCount(id)}</span></button>`).join('')}<button data-p="" data-i="${i}">✕ ${t('slot_empty')}</button></div>`;
        }
      });
      if (f.slots.length > 1 && d.kind !== 'coffee') h += `<div style="margin-top:8px;text-align:right"><button class="pri" id="fx-all">${t('restock_all')}</button></div>`;
    }
    el.innerHTML = h;
    $('fx-x').onclick = () => UI.hideFx();
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const sl = f.slots[+b.dataset.r]; const k = sim().restockSlot(f, sl); if (k) { CM.sfx.click(); UI.toast(d.kind === 'hot' ? t('cooking') : t('fill_from_back', k)); } else CM.sfx.bad(); UI.showFx(f); });
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { UI.choosing = UI.choosing === +b.dataset.c ? null : +b.dataset.c; UI.showFx(f); });
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { sim().setSlot(f, +b.dataset.i, b.dataset.p || null); UI.choosing = null; CM.sfx.click(); UI.showFx(f); });
    const all = $('fx-all'); if (all) all.onclick = () => { let k = 0; for (const sl of f.slots) if (sl.pid) k += sim().restockSlot(f, sl, true); k ? (CM.sfx.click(), UI.toast(t('fill_from_back', k))) : (CM.sfx.bad(), UI.toast(t('no_back'))); UI.showFx(f); };
  };
  UI.hideFx = () => { $('fxp').classList.add('hidden'); UI.fx = null; UI.choosing = null; CM.render.sel = null; };

  // ---------------- modals ----------------
  UI.open = function (k, refresh) {
    if (k === 'build') { UI.close(); UI.setMode(UI.mode === 'build' ? null : 'build'); return; }
    if (!refresh && UI.modal === k) return UI.close();
    UI.setMode(null); UI.modal = k; const el = $('modal'); el.classList.remove('hidden');
    ({ order: orderSheet, prices: priceList, staff: staffPanel, report: reportPanel, menu: menuPanel })[k](el);
    UI.applyDock();
  };
  UI.close = () => { $('modal').classList.add('hidden'); UI.modal = null; UI.applyDock(); if (CM.main.afterClose) { const f = CM.main.afterClose; CM.main.afterClose = null; f(); } };
  UI.applyDock = () => $('dock').querySelectorAll('button').forEach(b => b.classList.toggle('on', UI.modal === b.dataset.k || (b.dataset.k === 'build' && UI.mode === 'build')));
  const head = (title, extra = '') => `<h2><span>${title}</span><span>${extra}<button class="sm" id="m-x">✕</button></span></h2>`;
  const bindClose = el => { el.querySelector('#m-x').onclick = () => UI.close(); };

  // order sheet: quantities in packs; total and two ways to send it
  const cart = {};
  function orderSheet(el) {
    const s = S(), kinds = [['fridge', '🧊'], ['chill', '🍙'], ['hot', '♨️'], ['frozen', '🍦'], ['shelf', '🛒'], ['rack', '📰']];
    const kname = { fridge: CM.FIXTURES.fridge, chill: CM.FIXTURES.chiller, hot: CM.FIXTURES.hot, frozen: CM.FIXTURES.freezer, shelf: CM.FIXTURES.shelf, rack: CM.FIXTURES.rack };
    let rows = '';
    for (const [k, e] of kinds) {
      const ids = CM.PORDER.filter(id => P[id].kind === k && P[id].day <= s.day); if (!ids.length) continue;
      rows += `<tr class="grp"><td colspan="9">${e} ${esc(CM.nm(kname[k]))}</td></tr>`;
      for (const id of ids) { const p = P[id], q = cart[id] || 0;
        rows += `<tr><td>${icon(id)}</td><td>${esc(CM.pname(id))}${sim().carried().has(id) ? '' : ' <span class="tag">' + (CM.lang === 'zh' ? '未上架' : 'not shelved') + '</span>'}</td><td class="n">${sim().backCount(id)}</td><td class="n">${sim().onShelf(id)}</td><td class="n">${sim().inTransit(id) || ''}</td>` +
          `<td class="n">${p.cost}</td><td class="n">${p.kind === 'hot' ? t('today_eat') : p.life ? t('days_n', p.life) : t('no_exp')}</td>` +
          `<td><span class="qty"><button class="sm" data-d="${id}" data-v="-1">−</button><b>${q}</b><button class="sm" data-d="${id}" data-v="1">＋</button></span></td><td class="n">${q ? money(q * p.cost) : ''}</td></tr>`; }
    }
    let tot = 0, n = 0; for (const id in cart) { tot += cart[id] * P[id].cost; n += cart[id]; }
    const late = s.minute > 22 * 60;
    el.innerHTML = head('📦 ' + t('order'), `<span style="font-size:14px;margin-right:10px">${t('cash')} ${money(s.cash)}</span>`) +
      `<table><tr><th></th><th></th><th class="n">${t('back')}</th><th class="n">${t('shelf')}</th><th class="n">${t('transit')}</th><th class="n">${t('cost')}</th><th class="n">${t('life')}</th><th>${t('qty')}</th><th class="n">${t('total')}</th></tr>${rows}</table>` +
      `<div style="display:flex;gap:10px;justify-content:flex-end;align-items:center;margin-top:10px"><b>${t('total')}: ${money(tot)}</b>` +
      `<button id="o-exp" ${!n || late ? 'disabled' : ''}>${t('express')} ${n ? money(tot * 1.5) : ''}</button><button class="pri" id="o-go" ${!n ? 'disabled' : ''}>${t('place_order')}</button></div>`;
    bindClose(el);
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const id = b.dataset.d, pk = P[id].pack; cart[id] = Math.max(0, (cart[id] || 0) + pk * +b.dataset.v); if (!cart[id]) delete cart[id]; CM.sfx.click(); const st = el.scrollTop; orderSheet(el); el.scrollTop = st; });
    const send = ex => { const e = sim().order(Object.assign({}, cart), ex); if (e) { CM.sfx.bad(); UI.toast(t(e)); return; } for (const k in cart) delete cart[k]; CM.sfx.truck(); orderSheet(el); };
    $('o-go').onclick = () => send(false); $('o-exp').onclick = () => send(true);
  }

  function priceList(el) {
    const s = S(), ids = CM.PORDER.filter(id => P[id].day <= s.day);
    const rows = ids.map(id => { const p = P[id], pr = s.prices[id], mg = Math.round((pr - p.cost) / pr * 100), diff = pr - p.price;
      return `<tr><td>${icon(id)}</td><td>${esc(CM.pname(id))}</td><td class="n">${p.cost}</td><td class="n">${p.price}</td>` +
        `<td><span class="qty"><button class="sm" data-p="${id}" data-v="-5">−5</button><button class="sm" data-p="${id}" data-v="-1">−</button><b style="color:${diff > 0 ? '#b8402a' : diff < 0 ? '#2c7a42' : ''}">${pr}</b><button class="sm" data-p="${id}" data-v="1">＋</button><button class="sm" data-p="${id}" data-v="5">+5</button></span></td>` +
        `<td class="n">${mg}%</td><td class="n">${s.lastSold[id] || 0}</td></tr>`; }).join('');
    el.innerHTML = head('🏷️ ' + t('prices'), `<button class="sm" id="pr-reset" style="margin-right:8px">${CM.lang === 'zh' ? '全部恢復建議價' : 'Reset all'}</button>`) + `<div style="font-size:13px;opacity:.75;margin-bottom:6px">${t('price_hint')}</div>` +
      `<table><tr><th></th><th></th><th class="n">${t('cost')}</th><th class="n">${t('sugg')}</th><th>${t('price')}</th><th class="n">${t('margin')}</th><th class="n">${t('sold_y')}</th></tr>${rows}</table>`;
    bindClose(el);
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const id = b.dataset.p, p = P[id]; s.prices[id] = Math.max(p.cost + 1, Math.min(p.price * 2, s.prices[id] + +b.dataset.v)); CM.sfx.click(); const st = el.scrollTop; priceList(el); el.scrollTop = st; });
    $('pr-reset').onclick = () => { for (const id in P) s.prices[id] = P[id].price; priceList(el); };
  }

  function staffPanel(el) {
    const s = S(), sk = t('skill');
    const mine = s.staff.map((x, i) => `<tr><td>👤 <b>${esc(x.name)}</b></td><td>${sk[x.skill]} ${'★'.repeat(x.skill + 1)}</td><td><button class="sm" data-sh="${i}">${x.shift === 'day' ? t('shift_day') : t('shift_eve')}</button></td><td class="n">${money(x.wage)}</td><td><button class="sm warn" data-f="${i}">${t('fire')}</button></td></tr>`).join('') || `<tr><td colspan="5" style="opacity:.6">${t('none_yet')}</td></tr>`;
    const cand = s.candidates.map((x, i) => `<tr><td>👤 <b>${esc(x.name)}</b></td><td>${sk[x.skill]} ${'★'.repeat(x.skill + 1)}</td><td></td><td class="n">${money(x.wage)}</td><td><button class="sm pri" data-h="${i}" ${s.staff.length >= 4 ? 'disabled' : ''}>${t('hire')}</button></td></tr>`).join('');
    el.innerHTML = head('👥 ' + t('staff')) + `<div style="font-size:13px;opacity:.75;margin-bottom:8px">${t('staff_hint')}</div>` +
      `<h3 style="margin:6px 0">${t('your_staff')}</h3><table><tr><th></th><th>${t('speed')}</th><th></th><th class="n">${t('wage')}</th><th></th></tr>${mine}</table>` +
      `<h3 style="margin:14px 0 6px">${t('candidates')}</h3><table>${cand}</table>`;
    bindClose(el);
    el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { sim().hire(s.candidates[+b.dataset.h]); CM.sfx.click(); staffPanel(el); });
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { sim().fire(s.staff[+b.dataset.f]); staffPanel(el); });
    el.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => { const x = s.staff[+b.dataset.sh]; x.shift = x.shift === 'day' ? 'eve' : 'day'; staffPanel(el); });
  }

  function chart(hist) {
    if (!hist.length) return ''; const mx = Math.max(1, ...hist.map(h => Math.abs(h.net)), ...hist.map(h => h.rev));
    return `<div style="font-size:13px;opacity:.75;margin-top:8px">${t('report_hist')}</div><div class="chart">${hist.slice(-14).map(h => `<div class="${h.net < 0 ? 'neg' : ''}" style="height:${Math.max(2, Math.abs(h.net) / mx * 100)}%" title="${t('day', h.day)}: ${money(h.rev)} / ${money(h.net)}"><span>${h.day}</span></div>`).join('')}</div><div style="height:14px"></div>`;
  }
  function reportPanel(el) {
    const s = S(), h = s.history[s.history.length - 1];
    el.innerHTML = head('📊 ' + t('report')) + (h ? `<div>${t('day', h.day)} · ${t('revenue')} <b>${money(h.rev)}</b> · ${t('net')} <b class="${h.net >= 0 ? 'pos' : 'neg'}">${money(h.net)}</b> · ${t('customers')} ${h.cust}</div>` : `<div style="opacity:.7">${CM.lang === 'zh' ? '第一天打烊後會有報表。' : 'Reports appear after the first closing.'}</div>`) +
      chart(s.history) + `<div style="margin-top:8px">${t('assets')}: <b>${money(CM.assets(s))}</b></div>` +
      `<h3 style="margin:12px 0 4px">${t('goal')}</h3>` + CM.GOALS.map(g => `<div>${s.goals[g.day] === true ? '✅' : s.goals[g.day] === false ? '❌' : '⬜'} ${esc(CM.nm(g))}</div>`).join('');
    bindClose(el);
  }
  // end-of-day report (pauses the game until continued)
  UI.dayReport = function (r) {
    UI.setMode(null); UI.hideFx(); UI.modal = 'dayrep'; const el = $('modal'); el.classList.remove('hidden');
    const row = (k, v, neg) => `<tr><td>${t(k)}</td><td class="n ${neg ? 'neg' : ''}">${neg && v ? '−' : ''}${money(v)}</td></tr>`;
    const list = (a, f) => a.length ? a.map(([id, n]) => `<div>${icon(id)} ${esc(CM.pname(id))} × ${n}${f || ''}</div>`).join('') : '<div style="opacity:.6">—</div>';
    const w = CM.WEATHER[r.tmrWeather], ev = r.tmrEvent && CM.EVENTS.find(e => e.id === r.tmrEvent);
    el.innerHTML = `<h2><span>🌙 ${t('day', r.day)} · ${t('end_day')}</span></h2><div class="rep-grid"><div><table>` + row('revenue', r.rev) + row('cogs', r.cogs, 1) + `<tr><td><b>${t('gross')}</b></td><td class="n"><b>${money(r.gross)}</b></td></tr>` +
      row('rent', r.rent, 1) + row('wages', r.wages, 1) + row('power', r.power, 1) + row('waste', r.waste, 1) + (r.fees ? row('fees', r.fees) : '') +
      `</table><div style="margin-top:8px">${t('net')}: <span class="net ${r.net >= 0 ? 'pos' : 'neg'}">${money(r.net)}</span></div><div style="margin-top:4px">${t('cash')}: <b>${money(r.cash)}</b></div>` +
      `<div style="margin-top:4px">${t('customers')}: <b>${r.cust}</b> · ${t('sat')}: <b>${Math.round(r.sat)}</b> · ${t('rep')}: <b>${Math.round(r.repV)}</b></div>` +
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
    el.innerHTML = `<h2>🏁 ${t('final')}</h2><div style="text-align:center;font-size:20px">${t('assets')}: <b>${money(a)}</b><div style="font-size:72px;font-weight:900;color:#c8902a;text-shadow:0 3px 0 #7a4a24">${grade}</div>${t('grade')}</div>` +
      chart(s.history) + CM.GOALS.map(g => `<div>${s.goals[g.day] ? '✅' : '❌'} ${esc(CM.nm(g))}</div>`).join('') +
      `<div style="text-align:right;margin-top:12px"><button class="pri" id="f-new">${t('play_again')}</button></div>`;
    $('f-new').onclick = () => { localStorage.removeItem('cm_save'); location.reload(); };
  };
  function menuPanel(el) {
    const s = S(), can24 = s.day >= 10 && !s.open24;
    el.innerHTML = head('⚙️ ' + t('menu')) + `<div style="display:flex;flex-direction:column;gap:9px;max-width:420px">` +
      `<button id="mn-save">💾 ${t('save')}</button><button id="mn-lang">🌐 ${t('lang')}</button><button id="mn-snd">${CM.sfx.on ? '🔊' : '🔇'} ${CM.lang === 'zh' ? '音效' : 'Sound'}</button>` +
      `<button id="mn-24" ${can24 ? '' : 'disabled'}>🌙 ${t('open24')} · ${money(30000)} ${s.open24 ? '✅' : s.day < 10 ? '(' + t('locked_day', 10) + ')' : ''}</button>` +
      `<button id="mn-tut">❓ ${CM.lang === 'zh' ? '教學' : 'Tutorial'}</button><button class="warn" id="mn-title">🏠 ${t('quit_title')}</button></div>`;
    bindClose(el);
    $('mn-save').onclick = () => { CM.sim.save(); UI.toast(t('saved')); };
    $('mn-lang').onclick = () => { CM.lang = CM.lang === 'zh' ? 'en' : 'zh'; localStorage.setItem('cm_lang', CM.lang); UI.applyLang(); };
    $('mn-snd').onclick = () => { CM.sfx.toggle(); menuPanel(el); };
    $('mn-24').onclick = () => { if (s.cash < 30000) return UI.toast(t('no_money')); s.cash -= 30000; s.open24 = true; menuPanel(el); };
    $('mn-tut').onclick = () => { UI.close(); s.tutorial = 0; UI.tutorial(); };
    $('mn-title').onclick = () => { CM.sim.save(); location.reload(); };
  }

  // ---------------- layout mode ----------------
  UI.setMode = function (m) {
    UI.mode = m; CM.render.ghost = null; $('palette').classList.toggle('hidden', m !== 'build'); if (m === 'build') { UI.hideFx(); palette(); } UI.applyDock();
  };
  function palette() {
    const s = S(), el = $('palette');
    el.innerHTML = CM.FIX_ORDER.map(k => { const d = FX[k], lock = d.day > s.day; return `<button data-b="${k}" ${lock ? 'disabled' : ''} title="${d.slots ? t('fx_slots', d.slots, d.cap || '∞') : ''} ${d.power ? t('fx_power', d.power) : ''}">${fxIcon(k)}<b>${esc(CM.nm(d))}</b>${lock ? t('locked_day', d.day) : money(d.price)}</button>`; }).join('') + `<div class="hint">${t('build_hint')}</div>`;
    el.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { CM.sfx.click(); CM.render.ghost = { type: b.dataset.b, rot: 0, x: null, y: null }; CM.render.sel = null; });
  }
  UI.buildSel = function (f) { // a placed fixture clicked in layout mode
    CM.render.sel = { f }; const el = $('fxp'); el.classList.remove('hidden'); UI.fx = null;
    el.innerHTML = `<h2><span>${esc(CM.nm(FX[f.type]))}</span><button class="sm" id="b-x">✕</button></h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="b-mv">✋ ${t('move')}</button><button id="b-rot">⟳ ${t('rotate')}</button><button class="warn" id="b-sell">💰 ${t('sell')} ${money(FX[f.type].price / 2)}</button></div>`;
    $('b-x').onclick = () => { el.classList.add('hidden'); CM.render.sel = null; };
    $('b-mv').onclick = () => { CM.render.ghost = { type: f.type, rot: f.rot, x: null, y: null, moving: f }; el.classList.add('hidden'); CM.render.sel = null; };
    $('b-rot').onclick = () => { const e = CM.sim.moveFixture(f, f.x, f.y, 1 - f.rot); if (e) { CM.sfx.bad(); UI.toast(t(e)); } };
    $('b-sell').onclick = () => { const e = CM.sim.sellFixture(f); if (e) { CM.sfx.bad(); UI.toast(t(e)); return; } CM.sfx.sale(); el.classList.add('hidden'); CM.render.sel = null; };
  };

  // ---------------- tutorial ----------------
  UI.tutorial = function () {
    const s = S(), steps = t('tut'), el = $('tut');
    if (s.tutorial >= steps.length) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `<h2><span>💡 ${s.tutorial + 1}/${steps.length}</span><button class="sm" id="tu-x">✕</button></h2><p>${esc(steps[s.tutorial])}</p><div style="text-align:right"><button class="pri" id="tu-n">${s.tutorial === steps.length - 1 ? t('tut_done') : t('tut_next')}</button></div>`;
    $('tu-n').onclick = () => { s.tutorial++; UI.tutorial(); if (s.tutorial >= steps.length) CM.main.setSpeed(1); };
    $('tu-x').onclick = () => { s.tutorial = steps.length; UI.tutorial(); CM.main.setSpeed(1); };
  };
})();
