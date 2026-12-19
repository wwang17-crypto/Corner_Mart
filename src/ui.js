/* HTML interface: HUD, toolbar, fixture panel (restock / change product / heat), order sheet, price list, layout mode palette,
   staff, end-of-day report, menu, tutorial, opening checklist and toasts. Any open panel pauses the clock. */
(function () {
  const $ = id => document.getElementById(id), t = CM.t, P = CM.PRODUCTS, FX = CM.FIXTURES, sim = () => CM.sim, S = () => CM.sim.S;
  const icon = (pid, cls = 'pi') => { const a = CM.ASSET_URLS && CM.ASSET_URLS['p_' + pid]; return a ? `<img class="${cls}" src="${a.u}">` : '📦'; };
  const fxIcon = type => { const a = CM.ASSET_URLS && CM.ASSET_URLS['fx_' + type]; return a ? `<img src="${a.u}">` : '🧱'; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = CM.money, zh = () => CM.lang === 'zh';
  const UI = CM.ui = { mode: null, modal: null };
  const stars = n => `<span class="stars">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
  const dots = n => `<span class="dots">${'●'.repeat(n)}<i>${'●'.repeat(5 - n)}</i></span>`;
  const KINDS = [['fridge', '🧊', 'fridge'], ['chill', '🍙', 'chiller'], ['hot', '♨️', 'hot'], ['coffee', '☕', 'coffee'], ['frozen', '🍦', 'freezer'], ['shelf', '🛒', 'shelf'], ['rack', '📰', 'rack']];
  const pnameO = id => id === 'coffee' ? t('beans') : CM.pname(id);
  const check = k => { const s = S(); if (s && s.check && !s.check[k]) { s.check[k] = 1; UI._info = null; } };
  UI.check = check;

  // ---------------- toasts ----------------
  UI.toast = (text, long) => { const old = [...$('toasts').children].find(x => x.textContent === text); if (old) { clearTimeout(old._t); old._t = setTimeout(() => old.remove(), long ? 6500 : 2600); return; }
    const d = document.createElement('div'); d.className = 'toast'; d.textContent = text; $('toasts').appendChild(d); d._t = setTimeout(() => d.remove(), long ? 6500 : 2600); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); };

  // ---------------- static labels ----------------
  UI.applyLang = function () {
    document.documentElement.lang = zh() ? 'zh-Hant' : 'en';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
    $('t-title').textContent = t('title'); $('t-sub').textContent = t('subtitle'); $('t-new').textContent = t('new_game'); $('t-cont').textContent = t('cont'); $('t-lang').textContent = t('lang');
    const dock = [['order', '📦'], ['prices', '🏷️'], ['build', '🛠️'], ['staff', '👥'], ['report', '📊'], ['menu', '⚙️']];
    $('dock').innerHTML = dock.map(([k, e]) => `<button data-k="${k}"><span>${e}</span>${t(k)}<em class="badge hidden"></em></button>`).join('');
    $('dock').querySelectorAll('button').forEach(b => b.onclick = () => { CM.sfx.click(); UI.open(b.dataset.k); });
    const sp = t('speed_lbl'); $('speed').innerHTML = ['⏸', '▶', '⏩', '⏭', '🚀'].map((e, i) => `<button data-s="${i}" title="${sp[i]}">${e}</button>`).join('');
    $('speed').querySelectorAll('button').forEach(b => b.onclick = () => { CM.main.setSpeed(+b.dataset.s); if (+b.dataset.s) check('open'); });
    const snd = document.createElement('button'); snd.id = 'h-snd'; snd.title = t('sound_on'); snd.textContent = CM.sfx.on ? '🔊' : '🔇'; $('speed').appendChild(snd); // sound on / off, always in reach
    snd.onclick = () => { const on = CM.sfx.toggle(); snd.textContent = on ? '🔊' : '🔇'; if (on) CM.sfx.click(); };
    UI.applyDock(); UI._info = null;
    if (UI.modal && !UI.modalFixed()) UI.open(UI.modal, true); if (UI.fx) UI.showFx(UI.fx);
    if (UI.mode === 'build') palette();
    $('restock-all').dataset.m = '';
    $('restock-all').onclick = () => { if ($('restock-all').dataset.m === 'order') { CM.sfx.click(); return UI.open('order'); } const k = sim().restockAll(); if (k) { CM.sfx.click(); UI.toast(t('fill_from_back', k)); } else { CM.sfx.bad(); UI.toast(t('no_back')); } UI.fxDirty = true; };
  };
  UI.modalFixed = () => UI.modal === 'dayrep' || UI.modal === 'final';

  // ---------------- HUD ----------------
  UI.hud = function () {
    const s = S(); if (!s) return;
    const h = Math.floor(s.minute / 60) % 24, m = Math.floor(s.minute % 60);
    $('h-day').textContent = t('day', s.day) + ' / ' + CM.START.days + (s.easy ? ' · ' + t('easy_tag') : ''); const cl = sim().closeTime(); $('h-time').textContent = s.minute >= cl ? (cl === 1440 ? '24:00' : String((cl / 60) % 24).padStart(2, '0') + ':00') + ' ' + t('closing_clock') : String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    const w = CM.WEATHER[s.weather], ev = s.event && CM.EVENTS.find(e => e.id === s.event), fz = sim().festNear();
    $('h-wlbl').textContent = CM.nm(w); $('h-weather').textContent = w.icon + (ev ? ' 🎪' : '') + (fz ? ' ' + fz.f.icon : ''); $('h-weather').parentElement.title = [ev ? CM.nm(ev) : '', fz ? CM.nm(fz.f) : ''].filter(Boolean).join(' · ');
    $('h-cash').textContent = money(s.cash); $('h-cash').style.color = s.cash < 0 ? '#b8402a' : '';
    $('h-repn').textContent = Math.round(s.rep); $('h-rep').style.width = s.rep + '%';
    $('h-rival').classList.toggle('hidden', !s.rival.open); $('h-rsep').classList.toggle('hidden', !s.rival.open);
    if (s.rival.open) $('h-rv').textContent = Math.round(sim().rivalShare() * 100) + '%' + (s.rival.promo ? ' 🔥' : '');
    const eff = CM.main.effSpeed(); $('speed').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.s === eff));
    // side info: queue, today so far, festival, event, checklist
    const q = sim().R.queues.map(x => x.line.length).reduce((a, b) => a + b, 0), d = s.today;
    const staffedTills = sim().R.staffA.filter(a => a.till > 0).length, tills = sim().R.queues.length;
    const qtip = q >= 5 && (tills < 2 || staffedTills < tills - 1) ? `<br><span class="tag warn">${esc(t('queue_tip', q))}</span>` : '';
    const fest = fz ? `<br><span class="tag fest">${fz.f.icon} ${esc(fz.dd ? t('fest_soon', '', CM.nm(fz.f), -fz.dd, fz.f.pids.map(CM.pname).join('、'), sim().festSuggest(fz.f, s.day + (CM.sim.R.ended ? 1 : 0))) : t('fest_today', '', CM.nm(fz.f), fz.f.pids.map(CM.pname).join('、')))}</span>` : '';
    const it = `<b>${zh() ? '今日' : 'Today'}</b><br>${t('revenue')}: ${money(d.rev)}<br>${t('customers')}: ${d.cust} · ${zh() ? '排隊' : 'Queue'} ${q}` +
      qtip + fest + (ev ? `<br><span class="tag">🎪 ${esc(CM.nm(ev))}</span>` : '') + (s.rival.promo ? `<br><span class="tag">🔥 ${esc(t('rival_promo', CM.nm(CM.RIVAL)))}</span>` : '') +
      (s.cash < 0 ? `<br><span style="color:#b8402a;font-weight:700">${esc(t('debt_warn'))}</span>` : '') + tasksHtml(s) + (s.litter.length >= 3 ? `<br><button class="sm" id="clean-all">${t('clean_all', s.litter.length)}</button>` : '') + checklist() + `<br class="hb"><span class="hrs" style="opacity:.7">${t('h_open')}${s.open24 ? ' · 24h' : ''}</span>`;
    if (it !== UI._info) { $('info-t').innerHTML = it; UI._info = it; $('info-t').querySelectorAll('[data-ck]').forEach(b => b.onclick = () => ckGo(b.dataset.ck)); const hb = $('ck-hide'); if (hb) hb.onclick = () => { s.check.hide = 1; UI._info = null; }; const ca = $('clean-all'); if (ca) ca.onclick = () => { const n = sim().cleanAll(); CM.sfx.click(); UI.toast(t('cleaned', n)); UI._info = null; }; if (document.body.classList.contains('portrait')) CM.main.fit(); }
    // Restock all: disabled when shelves are full; a shortcut to ordering when what's sold out has nothing in the stock room
    const ra = sim().restockable(), rb = $('restock-all'), mode = ra.n ? 'fill' : ra.empty ? 'order' : 'full', lbl = mode === 'fill' ? '🧺 ' + t('restock_all_btn') : mode === 'order' ? (sim().backTotal() ? t('out_order', ra.empty) : t('go_order_all')) : '✓ ' + t('all_full');
    if (rb.dataset.m !== mode || rb.textContent !== lbl) { rb.dataset.m = mode; rb.disabled = mode === 'full'; rb.className = (mode === 'order' ? '' : 'pri ') + 'btn'; rb.textContent = lbl; }
    // dock badge: a staff member waiting to pick a skill
    const pend = s.staff.some(x => x.pend), bd = $('dock').querySelector('[data-k="staff"] .badge'); if (bd) { bd.classList.toggle('hidden', !pend); bd.textContent = '⬆'; }
    if (UI.fx && UI.fx.type === 'counter' && performance.now() - (UI.fxAt || 0) > 400) { UI.fxAt = performance.now(); UI.fxDirty = true; } // the line count stays live
    if (UI.fx && UI.fxDirty) UI.showFx(UI.fx);
    UI.fxDirty = false;
  };
  // today's three little tasks with progress
  function tasksHtml(s) { if (!s.tasks || !s.tasks.length) return ''; if (document.body.classList.contains('portrait')) { const d = s.tasks.filter(x => x.done).length; return `<br><span class="tag">🎯 ${t('tasks')} ${d}/${s.tasks.length}</span>`; }
    return `<div class="tasks"><b>🎯 ${t('tasks')}</b>` + s.tasks.map(x => { const pr = sim().taskProg(x); return `<div class="${x.done ? 'done' : x.failed ? 'fail' : ''}">${x.done ? '✅' : x.failed ? '✖' : '◻'} ${esc(sim().taskText(x))}${pr != null && !x.done && x.n ? ` <span class="mut">${Math.min(pr, x.n)}/${x.n}</span>` : ''} <span class="mut">+${x.bonus}</span></div>`; }).join('') + '</div>'; }
  // opening checklist: layout -> stock -> prices -> shifts -> open (ticks itself off as you go; saved with the game)
  const CK = [['fx', 'ck_fx'], ['order', 'ck_order'], ['price', 'ck_price'], ['staff', 'ck_staff'], ['open', 'ck_open']];
  function checklist() {
    const s = S(), c = s.check || {}; if (c.hide || CK.every(([k]) => c[k])) return '';
    const done = CK.filter(([k]) => c[k]).length, next = CK.find(([k]) => !c[k]);
    if (document.body.classList.contains('portrait')) return `<br><span class="tag fest" data-ck="${next[0]}" style="cursor:pointer">📝 ${t('check_title')} ${done}/5 · ${esc(t('ck_next', t(next[1])))}</span>`;
    return `<div class="ck"><b>📝 ${t('check_title')} ${done}/5</b> <button class="sm" id="ck-hide">${t('ck_hide')}</button>` + CK.map(([k, l]) => `<div data-ck="${k}" class="${c[k] ? 'done' : ''}">${c[k] ? '☑' : '☐'} ${esc(t(l))}</div>`).join('') + '</div>';
  }
  function ckGo(k) { if (k === 'order') UI.open('order'); else if (k === 'price') UI.open('prices'); else if (k === 'staff') UI.open('staff'); else if (k === 'open') { UI.close(); CM.main.setSpeed(1); } else if (k === 'fx') { const f = S().fixtures.find(x => x.type === 'shelf'); if (f) { CM.render.sel = { f }; UI.showFx(f); } } }

  // ---------------- fixture panel ----------------
  UI.showFx = function (f) {
    if (UI.modal && !UI.modalFixed()) UI.close(); // one panel at a time
    UI.fx = f; check('fx'); const d = FX[f.type], el = $('fxp'); el.classList.remove('hidden');
    let h = `<h2><span>${esc(CM.nm(d))}${sim().R.near && sim().R.near.has(f.id) ? ` <span class="tag fest" title="${esc(t('near_tip'))}">📍 ${t('near_tag')}</span>` : ''}</span><button class="sm" id="fx-x">✕</button></h2>`;
    if (f.type === 'counter') { const qi = sim().R.queues.findIndex(q => q.f === f), q = sim().R.queues[qi]; h += `<div>${zh() ? '排隊人數' : 'In line'}: <b>${q ? q.line.length : 0}</b></div><div style="opacity:.75;font-size:13px;margin-top:6px">${t('staff_hint')}</div>`; }
    else if (!f.slots.length && CM.FX_NOTE[f.type]) h += `<div style="opacity:.8">${esc(CM.nm(CM.FX_NOTE[f.type]))}</div>`;
    else if (!f.slots.length) h += `<div style="opacity:.75">${f.type === 'atm' ? (zh() ? '吸引更多客人，每次提款收手續費。' : 'Draws more customers; earns a fee per withdrawal.') : (zh() ? '讓店裡更舒服：提升客人滿意度。' : 'Makes the shop nicer: customers are happier.')}</div>`;
    else {
      f.slots.forEach((sl, i) => {
        const cap = d.cap, n = sl.items.length;
        if (sl.pid === 'coffee') { const nb = sim().backCount('coffee'); h += `<div class="slot">${icon('coffee')}<div style="flex:1"><b>${esc(CM.pname('coffee'))}</b> · ${money(S().prices.coffee)}<br><span style="font-size:12px;opacity:.75">${esc(t('beans'))}: <b style="color:${nb ? '' : '#b8402a'}">${nb}</b> · ${esc(t('coffee_note'))}</span></div>${nb < 20 ? '<button class="sm" data-go="1">📦 ' + t('go_order') + '</button>' : ''}</div>`; return; }
        const nb = sl.pid ? sim().backCount(sl.pid) : 0, tag = sl.pid && S().clear[sl.pid] ? ` <span class="tag warn">${t('clear_tag')}</span>` : sl.pid && P[sl.pid].fest ? ` <span class="tag fest">${t('fest_tag')}</span>` : '';
        h += `<div class="slot">${sl.pid ? icon(sl.pid) : '<span class="pi" style="display:inline-block"></span>'}<div style="flex:1"><b>${sl.pid ? esc(CM.pname(sl.pid)) : t('slot_empty')}</b>${tag}` +
          (sl.pid ? `<div style="display:flex;align-items:center;gap:6px;font-size:12px"><div class="bar"><i style="width:${n / cap * 100}%;background:${n === 0 ? '#c8503a' : n < cap / 3 ? '#e8a040' : ''}"></i></div>${n}/${cap}</div><div style="font-size:12px;opacity:.75">${t('back')}: <b style="color:${nb ? '' : '#b8402a'}">${nb}</b>${sl.cooking ? ' · ' + t('cooking') : ''}</div>` : '') +
          `</div><div style="display:flex;flex-direction:column;gap:3px">` +
          (sl.pid ? (nb || n >= cap || sl.cooking ? `<button class="sm pri" data-r="${i}" ${sl.cooking || n >= cap ? 'disabled' : ''}>${d.kind === 'hot' ? t('cook') : t('restock')}</button>` : `<button class="sm" data-go="1">📦 ${t('go_order')}</button>`) : '') + `<button class="sm" data-c="${i}">${t('choose')}</button></div></div>`;
        if (UI.choosing === i) {
          const opts = CM.PORDER.filter(id => P[id].kind === d.kind && (CM.avail(id, S().day) || sim().backCount(id)));
          h += `<div class="chooser">${opts.map(id => `<button data-p="${id}" data-i="${i}">${icon(id)}${esc(CM.pname(id))}<span style="opacity:.6">${t('back')} ${sim().backCount(id)}</span>${P[id].fest ? `<span class="tag fest">${P[id].fest.icon}</span>` : ''}</button>`).join('')}<button data-p="" data-i="${i}">✕ ${t('slot_empty')}</button></div><div style="font-size:12px;opacity:.7;margin-top:4px">${esc(t('slot_change_note'))}</div>`;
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

  // ---------------- modals (each one pauses the clock while open) ----------------
  UI.open = function (k, refresh) {
    if (k === 'build') { UI.close(); UI.setMode(UI.mode === 'build' ? null : 'build'); return; }
    if (!refresh && UI.modal === k) return UI.close();
    UI.hideFx(); UI.setMode(null); UI.modal = k; const el = $('modal'); el.classList.remove('hidden'); const st = el.scrollTop; el.style.maxWidth = { menu: '460px', staff: '720px', report: '680px' }[k] || '';
    if (k === 'prices') check('price'); if (k === 'staff') check('staff');
    ({ order: orderSheet, prices: priceList, staff: staffPanel, report: reportPanel, menu: menuPanel })[k](el);
    el.scrollTop = refresh ? st : 0;
    UI.applyDock();
  };
  UI.close = () => { $('modal').classList.add('hidden'); UI.modal = null; UI.applyDock(); if (CM.main.afterClose) { const f = CM.main.afterClose; CM.main.afterClose = null; f(); } };
  UI.applyDock = () => $('dock').querySelectorAll('button').forEach(b => b.classList.toggle('on', UI.modal === b.dataset.k || (b.dataset.k === 'build' && UI.mode === 'build')));
  const head = (title, extra = '') => `<h2><span>${title}</span><span class="hx">${extra}<span class="tag pz">${t('paused_modal')}</span><button class="sm" id="m-x">✕</button></span></h2>`;
  const bindClose = el => { el.querySelector('#m-x').onclick = () => UI.close(); };

  // order sheet: shortages pinned on top; typed quantities apply at once (case goods round up to the case, and say so)
  const cart = {}, adj = {};
  const MAXQ = 999;
  function orderSheet(el) {
    const s = S(), car = sim().carried();
    if (UI.cartDay !== s.day + (sim().R.ended ? 0.5 : 0)) { for (const k in cart) delete cart[k]; for (const k in adj) delete adj[k]; UI.cartDay = s.day + (sim().R.ended ? 0.5 : 0); } // an unsent draft doesn't carry over to another day
    const ids = CM.PORDER.filter(id => CM.avail(id, s.day) || sim().backCount(id) + sim().onShelf(id) > 0);
    const have = id => sim().backCount(id) + (id === 'coffee' ? 0 : sim().onShelf(id)) + sim().inTransit(id);
    const per = id => sim().perDay(id);
    const low = id => (car.has(id) || id === 'coffee') && !s.clear[id] && (have(id) < per(id) || (!sim().backCount(id) && !sim().onShelf(id) && !sim().inTransit(id)));
    const lows = ids.filter(low).sort((a, b) => have(a) / Math.max(1, per(a)) - have(b) / Math.max(1, per(b)));
    const tr = id => { const p = P[id], q = cart[id] || 0, nb = sim().backCount(id), isLow = lows.includes(id);
      const tags = (car.has(id) || id === 'coffee' ? '' : ' <span class="tag">' + (zh() ? '未上架' : 'not shelved') + '</span>') + (p.fest ? ` <span class="tag fest">${p.fest.icon} ${t('fest_tag')}</span>` : '') + (s.clear[id] ? ` <span class="tag warn">${t('clear_tag')}</span>` : '');
      return `<tr data-row="${id}" class="${isLow ? 'low' : ''}"><td>${icon(id)}</td><td class="nm">${esc(pnameO(id))}${tags}<span class="ow"></span></td>` +
        `<td class="n${nb ? '' : ' zero'}">${nb}</td><td class="n">${id === 'coffee' ? '—' : sim().onShelf(id)}</td><td class="n">${sim().inTransit(id) || ''}</td><td class="n">${s.today.sold[id] || 0}</td><td class="n opt">${sim().yestSold(id) == null ? '—' : sim().yestSold(id)}</td>` +
        `<td class="n opt">${sim().costOf(id)}${sim().costMul(id) >= 1.03 ? '<span class="neg">↑</span>' : sim().costMul(id) <= 0.97 ? '<span class="pos">↓</span>' : ''}</td><td class="n opt">${p.kind === 'hot' ? t('today_eat') : p.life ? t('days_n', p.life) : t('no_exp')}</td>` +
        `<td><span class="qty"><button class="sm" data-d="${id}" data-v="-1">−</button><input type="number" inputmode="numeric" min="0" max="${MAXQ}" step="${p.pack}" data-q="${id}" value="${q}"><button class="sm" data-d="${id}" data-v="1">＋</button></span></td><td class="n sub opt">${q ? money(q * p.cost) : '—'}</td></tr>`; };
    let rows = lows.length ? `<tr class="grp lowg"><td colspan="11">⚠️ ${t('shortage')}</td></tr>` + lows.map(tr).join('') : '';
    for (const [k, e, fx] of KINDS) { const g = ids.filter(id => P[id].kind === k && !lows.includes(id)); if (!g.length) continue; rows += `<tr class="grp"><td colspan="11">${e} ${esc(CM.nm(FX[fx]))}</td></tr>` + g.map(tr).join(''); }
    const wk = costLine(s.cost.now), nx = s.day % 7 >= 5 || s.day % 7 === 0 ? costLine(s.cost.next) : '';
    el.innerHTML = head('📦 ' + t('order'), `<span style="font-size:14px">${t('cash')} <b id="o-cash">${money(s.cash)}</b></span>`) +
      `<div class="mut" style="font-size:12px;margin-bottom:4px">💹 ${t('cost_now')}：${wk || t('cost_flat')}${nx ? ' · ' + t('cost_next') + '：' + nx : ''}</div>` +
      `<table><tr><th></th><th>${t('product')}</th><th class="n">${t('back')}</th><th class="n">${t('shelf')}</th><th class="n">${t('transit')}</th><th class="n">${t('today_sold')}</th><th class="n opt">${t('yest')}</th><th class="n opt">${t('cost')}</th><th class="n opt">${t('life')}</th><th>${t('qty')}</th><th class="n opt">${t('total')}</th></tr>${rows}</table>` +
      `<div class="foot"><div style="font-size:12px;opacity:.7;flex-basis:100%">${esc(t('target_note'))}</div><button class="sm" id="o-clr">${t('clear_all')}</button><button class="sm" id="o-fill">🎯 ${t('fill_target')}</button><label class="sw2"><input type="checkbox" id="o-auto" ${s.auto.order ? 'checked' : ''}> ${t('auto_order')}</label><b id="o-tot"></b><span id="o-short" class="neg" style="font-size:13px"></span>` +
      `<button id="o-exp"></button><button class="pri" id="o-go"></button></div>`;
    bindClose(el);
    const foot = () => { let tot = 0, n = 0; for (const id in cart) { tot += cart[id] * sim().costOf(id); n += cart[id]; }
      const late = s.minute > 22 * 60, ex = Math.round(tot * 1.5); $('o-exp').title = late ? t('late_express') : '';
      $('o-tot').textContent = t('total') + ': ' + (n ? money(tot) : '—'); $('o-cash').textContent = money(s.cash);
      $('o-short').textContent = late && n ? t('late_express') + (tot > s.cash ? ' · ' : '') : ''; $('o-short').textContent += n && tot > s.cash ? t('short_cash', money(tot - s.cash)) : n && ex > s.cash && !late ? t('short_cash', money(ex - s.cash)) + ' (' + t('express_short') + ')' : '';
      $('o-exp').textContent = t('express') + (n ? ' ' + money(ex) : ''); $('o-exp').disabled = !n || late || ex > s.cash;
      $('o-go').textContent = t('place_order'); $('o-go').disabled = !n || tot > s.cash;
      $('o-clr').disabled = !n; };
    const row = (id, typing) => { const tr_ = el.querySelector(`[data-row="${id}"]`), q = cart[id] || 0, p = P[id];
      if (!typing) tr_.querySelector('input').value = q; tr_.querySelector('.sub').textContent = q ? money(q * sim().costOf(id)) : '—';
      // fresh food: warn only well above a normal day, and say how much would be sensible
      const pd = per(id), cap = Math.floor(pd * Math.max(1, p.life) * 1.6), over = q && p.life && p.life <= 2 && have(id) + q > cap;
      tr_.querySelector('.ow').innerHTML = (adj[id] ? ` <span class="tag">${esc(adj[id])}</span>` : '') + (over ? ` <span class="tag warn">${t('over_warn')} · ${t('over_sugg', Math.max(0, cap - have(id)))}</span>` : ''); foot(); };
    const setQ = (id, v, typing) => { const pk = P[id].pack, raw = Math.max(0, Math.min(MAXQ, Math.round(+v || 0))), r = Math.min(MAXQ, Math.ceil(raw / pk) * pk);
      adj[id] = r !== raw ? t('pack_adj', pk, r, r - raw, money((r - raw) * sim().costOf(id))) : ''; if (r) cart[id] = r; else delete cart[id]; row(id, typing); };
    el.querySelectorAll('[data-d]').forEach(b => { const step = () => { adj[b.dataset.d] = ''; setQ(b.dataset.d, (cart[b.dataset.d] || 0) + P[b.dataset.d].pack * +b.dataset.v); }; let tmr = null;
      const stop = () => { clearTimeout(tmr); clearInterval(tmr); tmr = null; };
      b.onpointerdown = e => { e.preventDefault(); step(); CM.sfx.click(); tmr = setTimeout(() => { tmr = setInterval(step, 70); }, 380); };
      b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.onclick = e => { if (e.detail === 0) step(); }; }); // keyboard Enter/Space still works
    el.querySelectorAll('[data-q]').forEach(i => { i.oninput = () => setQ(i.dataset.q, i.value, true); i.onchange = i.onblur = () => setQ(i.dataset.q, i.value); i.onfocus = () => i.select(); });
    for (const id in cart) if (el.querySelector(`[data-row="${id}"]`)) row(id); else delete cart[id]; foot();
    $('o-clr').onclick = () => { for (const id of Object.keys(cart)) { delete cart[id]; adj[id] = ''; row(id); } };
    // fill to target (sim.target): recent sales, capped misses, fresh food at most a day, whole cases; then the whole order kept within a day's budget, shortages first
    $('o-fill').onclick = () => { CM.sfx.click(); const pl = sim().planOrder(), want = pl.want;
      for (const id of Object.keys(cart)) { delete cart[id]; adj[id] = ''; if (el.querySelector(`[data-row="${id}"]`)) row(id); }
      for (const id in want) if (el.querySelector(`[data-row="${id}"]`)) { cart[id] = want[id]; adj[id] = ''; row(id); }
      if (!Object.keys(want).length) UI.toast(t('fill_none')); else if (pl.cut) UI.toast(t('fill_cut', money(pl.budget)));
      const fz = sim().festNear(); if (fz && fz.f.pids.some(id => !car.has(id))) UI.toast(t('need_fest')); };
    const send = ex => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); const e = sim().order(Object.assign({}, cart), ex); if (e) { CM.sfx.bad(); UI.toast(t(e)); return; } for (const k in cart) { delete cart[k]; adj[k] = ''; } CM.sfx.truck(); check('order'); const st = el.scrollTop; orderSheet(el); el.scrollTop = st; };
    $('o-auto').onchange = e => { s.auto.order = e.target.checked; UI.toast(t(s.auto.order ? 'auto_order_on' : 'auto_order_off')); };
    $('o-go').onclick = () => send(false); $('o-exp').onclick = () => send(true);
  }

  // this week's (or next week's) wholesale swings, only the kinds that moved
  const KIND_NM = { fridge: 'fridge', chill: 'chiller', shelf: 'shelf', hot: 'hot', coffee: 'coffee', frozen: 'freezer', rack: 'rack' };
  const costLine = m => Object.keys(m || {}).filter(k => Math.abs(m[k] - 1) >= 0.03).map(k => `${esc(CM.nm(FX[KIND_NM[k]]))} ${m[k] > 1 ? '+' : ''}${Math.round((m[k] - 1) * 100)}%`).join('、');
  function priceList(el) {
    const s = S(), ids = CM.PORDER.filter(id => CM.avail(id, s.day) || sim().backCount(id) + sim().onShelf(id) > 0);
    const rows = ids.map(id => { const p = P[id], pr = s.prices[id], mg = Math.round((pr - p.cost) / pr * 100), diff = pr - p.price, lo = pr <= p.cost + 1 ? 'disabled' : '', hi = pr >= p.price * 2 ? 'disabled' : '';
      return `<tr><td>${icon(id)}</td><td class="nm">${esc(CM.pname(id))}${s.clear[id] ? ` <span class="tag warn">${t('clear_tag')}</span>` : p.fest ? ` <span class="tag fest">${p.fest.icon}</span>` : ''}</td><td class="n opt">${p.cost}</td><td class="n">${p.price}</td>` +
        `<td><span class="qty"><button class="sm" data-p="${id}" data-v="-5" ${lo}>−5</button><button class="sm" data-p="${id}" data-v="-1" ${lo}>−</button><b style="color:${diff > 0 ? '#b8402a' : diff < 0 ? '#2c7a42' : ''}">${pr}</b><button class="sm" data-p="${id}" data-v="1" ${hi}>＋</button><button class="sm" data-p="${id}" data-v="5" ${hi}>+5</button></span></td>` +
        `<td class="n${mg < 0 ? ' neg' : ''}">${mg}%</td><td class="n">${sim().yestSold(id) || 0}</td><td>${sim().promoOn(id) ? `<span class="tag fest">📣 ${t('promo_tag')}</span>` : s.clear[id] ? '' : `<button class="sm" data-promo="${id}" ${s.promo || sim().R.ended ? 'disabled' : ''} title="${esc(t('promo_hint'))}">📣</button>`}</td></tr>`; }).join('');
    el.innerHTML = head('🏷️ ' + t('prices'), `<button class="sm" id="pr-reset">${zh() ? '全部恢復建議價' : 'Reset all'}</button>`) + `<div style="font-size:13px;opacity:.75;margin-bottom:6px">${t('price_hint')}<br>📣 ${esc(t('promo_hint'))}${s.promo ? ' · ' + esc(t('promo_used')) : ''}<br><label class="sw2"><input type="checkbox" id="pr-auto" ${s.auto.clear ? 'checked' : ''}> ${esc(t('auto_clear'))}</label></div>` +
      `<table><tr><th></th><th>${t('product')}</th><th class="n opt">${t('cost')}</th><th class="n">${t('sugg')}</th><th>${t('price')} (${zh() ? '上限 2 倍' : 'max 2×'})</th><th class="n">${t('margin')}</th><th class="n">${t('yest')}</th><th>${t('promo')}</th></tr>${rows}</table>`;
    bindClose(el);
    el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const id = b.dataset.p, p = P[id]; s.prices[id] = Math.max(p.cost + 1, Math.min(p.price * 2, s.prices[id] + +b.dataset.v)); delete s.clear[id]; CM.sfx.click(); const st = el.scrollTop; priceList(el); el.scrollTop = st; });
    el.querySelectorAll('[data-promo]').forEach(b => b.onclick = () => { const e = sim().promo(b.dataset.promo); if (e) { CM.sfx.bad(); UI.toast(t(e)); } else CM.sfx.sale(); const st = el.scrollTop; priceList(el); el.scrollTop = st; });
    $('pr-auto').onchange = e => { s.auto.clear = e.target.checked; };
    $('pr-reset').onclick = () => { for (const id in P) if (!s.clear[id] && !sim().promoOn(id)) s.prices[id] = P[id].price; const st = el.scrollTop; priceList(el); el.scrollTop = st; };
  }

  // ---------------- staff ----------------
  const fixedCost = s => { const rent = s.easy ? CM.START.easyRent : CM.START.rent, wages = s.staff.reduce((a, x) => a + x.wage, 0), power = s.fixtures.reduce((a, f) => a + FX[f.type].power, 0) + (s.open24 ? 600 : 0); return { rent, wages, power, all: rent + wages + power }; };
  const pct = v => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
  function statLine(x) { const tr = CM.TRAITS[x.trait] || {}, sp = CM.staffSpeed(x) * (tr.spd || 1);
    return `<div class="sl">${t('st_sta')} ${dots(x.sta)} <span class="mut">${zh() ? '每班累' : 'tires'} −${30 - x.sta * 4}%</span></div><div class="sl">${t('st_spd')} ${dots(x.spd)} <span class="mut">${zh() ? '結帳／補貨' : 'till / restock'} ${pct(sp - 1)}</span></div><div class="sl">${t('st_frd')} ${dots(x.frd)} <span class="mut">${t('cov_serve')} ${x.frd}/5</span></div>`; }
  // which stat the shift wants, and whether this person has it (4+ = +10%); suggest the other shift when it fits better
  function matchLine(x) { if (x.shift === 'off' || x.trainDay) return ''; const need = sim().MATCH[x.shift], ok = sim().matched(x), other = x.shift === 'day' ? 'eve' : 'day', alt = !ok && x[sim().MATCH[other]] >= 4 && !(CM.TRAITS[x.trait] || {}).eveOnly;
    return `<div class="${ok ? 'pos' : 'mut'}" style="font-size:12px">${ok ? '✓ ' + t('match_ok', t(x.shift === 'day' ? 'shift_day' : 'shift_eve'), t('st_' + need)) : t('match_no', t(x.shift === 'day' ? 'shift_day' : 'shift_eve'), t('st_' + need), x[need])}${alt ? ' · ' + t('match_alt', t(other === 'day' ? 'shift_day' : 'shift_eve')) : ''}</div>`; }
  function traitLine(x) { const tr = CM.TRAITS[x.trait]; return x.trait === 'none' ? '' : `<div class="mut">${t('st_trait')}：<b>${esc(CM.nm(tr))}</b>（${esc(zh() ? tr.dz : tr.de)}）</div>`; }
  const skillTags = x => x.skills.length ? x.skills.map(k => `<span class="tag sk" title="${esc(zh() ? CM.SKILLS[k].dz : CM.SKILLS[k].de)}">${CM.SKILLS[k].icon} ${esc(CM.nm(CM.SKILLS[k]))}</span>`).join('') : `<span class="mut">${t('st_noskill')}</span>`;
  function staffPanel(el) {
    const s = S(), fc = fixedCost(s), h = s.history.slice(-3), g = h.length ? Math.round(h.reduce((a, x) => a + (x.gross != null ? x.gross : 0), 0) / h.length) : null;
    const shLbl = x => x.trainDay ? (x.trainDay === s.day && !sim().R.ended ? t('shift_train_now') : t('shift_train')) : x.shift === 'day' ? t('shift_day') : x.shift === 'eve' ? t('shift_eve') : t('shift_off');
    // per shift in plain numbers: who, checkout speed vs the owner alone, restocking hands, friendliness
    const cov = sh => { const c = sim().coverage(sh), parts = [t('cov_tillp', c.tillPct + '%') + (c.helper ? '（' + t('cov_bag', c.helper) + '）' : '') + (c.cashiers.length ? '（' + t('cov_till2', c.cashiers.join('、')) + '）' : ''),
        c.floor.length ? t('cov_stockp', c.stockPct + '%') : t('cov_nostock')]; if (c.frd != null) parts.push(t('cov_frd', c.frd));
      return `<div class="cov"><b>${sh === 'day' ? t('shift_day') : t('shift_eve')}</b> <span>${c.n ? esc(t('cov_crew', c.n, c.names.join('、'))) : t('cov_owner')}</span><br><span class="mut">${esc(parts.join(' · '))}</span></div>`; };
    const mine = s.staff.map((x, i) => { const tired = x.energy < 50, picks = sim().skillPicks(x);
      return `<div class="card"><div class="ch"><b>👤 ${esc(x.name)}</b><span class="tag">${t('st_lvl', x.lvl)}</span>${x.lvl < 5 ? `<span class="xp"><i style="width:${x.xp / CM.XPN[x.lvl] * 100}%"></i></span><span class="mut">${t('st_xp', Math.floor(x.xp), CM.XPN[x.lvl])}</span>` : ''}<span class="sp"></span><span class="w">${t('wage')} <b>${money(x.wage)}</b></span></div>` +
        traitLine(x) + matchLine(x) + `<div class="stats">${statLine(x)}<div class="sl">${t('st_energy')} <span class="bar en"><i style="width:${x.energy}%;background:${tired ? '#e8a040' : ''}"></i></span> ${x.energy}%${tired ? ` <span class="neg">${t('c_tired', Math.round(sim().effOf(x) * 100))}</span>` : ''}</div></div>` +
        `<div>${t('st_skills')}：${skillTags(x)}</div>` +
        (picks ? `<div class="pick"><b>${t('pick_skill')}</b>${picks.map(k => `<button class="sm pri" data-learn="${i}:${k}">${CM.SKILLS[k].icon} ${esc(CM.nm(CM.SKILLS[k]))}</button><div class="mut">${esc(zh() ? CM.SKILLS[k].dz : CM.SKILLS[k].de)}</div>`).join('')}${x.rrLvl !== x.lvl ? `<button class="sm" data-rr="${i}">${t('reroll')}</button>` : ''}</div>` : '') +
        (UI.training === x ? `<div class="pick">${esc(t('train_pick'))}<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${['sta', 'spd', 'frd'].map(k => `<button class="sm pri" data-tr="${i}:${k}" ${x[k] >= 5 ? 'disabled' : ''}>+${t('st_' + k)}<br><span style="font-size:11px;font-weight:400">${t('train_wage', money(x.wage), money(sim().wageAfterTrain(x, k)))}</span></button>`).join('')}<button class="sm" id="tr-x">${t('cancel')}</button></div></div>` : '') +
        `<div class="acts"><button class="sm" data-sh="${i}" ${x.trainDay ? 'disabled' : ''}>${shLbl(x)} ▸</button><button class="sm" data-tn="${i}" ${x.lvl >= 5 || x.trainDay ? 'disabled' : ''}>🎓 ${x.lvl >= 5 ? t('train_max') : t('train_cost', money(sim().trainCost(x)))}</button><span class="sp"></span><button class="sm warn" data-f="${i}">${UI.firing === x ? t('fire_confirm') : t('fire')}</button></div></div>`; }).join('') || `<div class="mut">${t('none_yet')}</div>`;
    const cand = s.candidates.map((x, i) => { const after = fc.all + x.wage, bad = g != null && after > g;
      return `<div class="card cand"><div class="ch"><b>👤 ${esc(x.name)}</b><span class="tag">${t('st_lvl', x.lvl)}</span>${(CM.TRAITS[x.trait] || {}).eveOnly ? `<span class="tag">${t('eve_only')}</span>` : ''}<span class="sp"></span><span class="w">${t('wage')} <b>${money(x.wage)}</b></span></div>` + traitLine(x) + `<div class="stats">${statLine(x)}</div>` +
        (x.skills && x.skills.length ? `<div>${t('st_skills')}：${skillTags(x)}</div>` : '') +
        `<div class="acts"><span class="${bad ? 'neg' : 'mut'}">${t('after_hire', money(after))}${g != null ? ' / ' + t('avg_gross', h.length, money(g)) : ''}</span><span class="sp"></span>${x.hired ? `<button class="sm" disabled>✓ ${t('hired')}</button>` : `<button class="sm pri" data-h="${i}" ${s.staff.length >= 4 || UI.hireLock ? 'disabled' : ''}>${t('hire')}</button>`}</div></div>`; }).join('');
    el.innerHTML = head('👥 ' + t('staff')) + `<div style="font-size:13px;opacity:.75;margin-bottom:6px">${t('staff_hint')} ${t('wage_up')}</div>` +
      `<div class="costbox">${t('fixed_cost', `<b>${money(fc.all)}</b>`, money(fc.rent), money(fc.wages), money(fc.power))}${g != null ? '<br>' + t('avg_gross', h.length, `<b>${money(g)}</b>`) : ''}${g != null && fc.all > g ? `<div class="neg">${t('cost_warn')}</div>` : ''}</div>` +
      `<h3>${t('coverage')}</h3><div class="mut" style="font-size:12px">${t('cov_note')}</div>${cov('day')}${cov('eve')}` +
      (s.staff.length && !s.staff.some(x => x.shift === 'day') ? `<div class="neg">${t('no_day_shift')}</div>` : '') + (s.staff.length && !s.staff.some(x => x.shift === 'eve') ? `<div class="neg">${t('no_eve_shift')}</div>` : '') +
      `<h3>${t('your_staff')}</h3><div class="cards">${mine}</div><h3>${t('candidates')} <span class="mut" style="font-weight:400">${t('next_pool', (s.poolDay || 1) + 3)}</span></h3><div class="cards">${cand}</div>`;
    bindClose(el);
    const redraw = () => { const st = el.scrollTop; staffPanel(el); el.scrollTop = st; };
    // a fast double click must not hire the next applicant: rows never move and buttons stay locked for a moment
    el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { if (UI.hireLock) return; if (sim().hire(s.candidates[+b.dataset.h])) { CM.sfx.click(); UI.toast(t('hired') + '：' + s.candidates[+b.dataset.h].name); } UI.hireLock = true; setTimeout(() => { UI.hireLock = false; if (UI.modal === 'staff') redraw(); }, 600); redraw(); });
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { const x = s.staff[+b.dataset.f]; if (UI.firing !== x) { UI.firing = x; clearTimeout(UI.fireT); UI.fireT = setTimeout(() => { UI.firing = null; if (UI.modal === 'staff') redraw(); }, 3000); return redraw(); } UI.firing = null; sim().fire(x); CM.sfx.bad(); redraw(); });
    el.querySelectorAll('[data-sh]').forEach(b => b.onclick = () => { const x = s.staff[+b.dataset.sh], cyc = (CM.TRAITS[x.trait] || {}).eveOnly ? ['eve', 'off'] : ['day', 'eve', 'off']; sim().setShift(x, cyc[(cyc.indexOf(x.shift) + 1) % cyc.length]); CM.sfx.click(); redraw(); });
    el.querySelectorAll('[data-rr]').forEach(b => b.onclick = () => { if (sim().reroll(s.staff[+b.dataset.rr])) CM.sfx.click(); redraw(); });
    el.querySelectorAll('[data-learn]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.learn.split(':'); if (sim().learn(s.staff[+i], k)) CM.sfx.sale(); redraw(); });
    el.querySelectorAll('[data-tn]').forEach(b => b.onclick = () => { const x = s.staff[+b.dataset.tn]; UI.training = UI.training === x ? null : x; redraw(); });
    el.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.tr.split(':'), x = s.staff[+i], e = sim().train(x, k); if (e) { CM.sfx.bad(); UI.toast(t(e)); } else { CM.sfx.sale(); UI.toast(t('train_ok', x.name)); } UI.training = null; redraw(); });
    const tx = $('tr-x'); if (tx) tx.onclick = () => { UI.training = null; redraw(); };
  }

  // ---------------- reports ----------------
  function chart(hist) {
    const h = hist.slice(-14); if (!h.length) return '';
    const top = Math.max(1000, ...h.map(x => x.rev)) * 1.15, lo = Math.min(0, ...h.map(x => x.net)) * 1.3, span = top - lo, H = 120, W = 560, L = 50, slot = Math.min(64, (W - L - 8) / h.length), bw = slot * 0.8;
    const x0 = L + 8 + ((W - L - 8) - slot * h.length) / 2; // a few days sit in the middle instead of squeezed to the left
    const k = v => (Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v));
    const y = v => 8 + (top - v) / span * H, bars = h.map((x, i) => { const cx = x0 + i * slot + (slot - bw) / 2;
      return `<rect x="${cx}" y="${y(x.rev)}" width="${bw * 0.55}" height="${y(0) - y(x.rev)}" fill="#7cb88e"><title>${t('day', x.day)} ${t('revenue')} ${money(x.rev)}</title></rect>` +
        `<rect x="${cx + bw * 0.55}" y="${Math.min(y(0), y(x.net))}" width="${bw * 0.45}" height="${Math.max(3, Math.abs(y(x.net) - y(0)))}" fill="${x.net < 0 ? '#c8503a' : '#2c6a42'}"><title>${t('day', x.day)} ${t('net')} ${money(x.net)}</title></rect>` +
        (slot >= 34 ? `<text x="${cx + bw * 0.27}" y="${y(x.rev) - 3}" font-size="10" text-anchor="middle" fill="#3a6a4a">${k(x.rev)}</text><text x="${cx + bw * 0.78}" y="${x.net < 0 ? Math.min(y(x.net) + 11, H + 14) : y(x.net) - 3}" font-size="10" text-anchor="middle" fill="${x.net < 0 ? '#b8402a' : '#2c6a42'}">${k(x.net)}</text>` : '') +
        `<text x="${cx + bw / 2}" y="${H + 30}" font-size="11" text-anchor="middle" fill="#7a6a50">${zh() ? '第' + x.day + '天' : 'D' + x.day}</text>`; }).join('');
    const ax = v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#d8c8a0" stroke-dasharray="${v ? '3 3' : ''}"/><text x="${L - 4}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#7a6a50">${v ? Math.round(v / 1000) + 'k' : '0'}</text>`;
    return `<div style="font-size:13px;margin-top:8px"><b>${t('report_hist')}</b> &nbsp; <span style="color:#7cb88e">■</span> ${t('revenue')} &nbsp; <span style="color:#2c6a42">■</span> ${t('net')} + &nbsp; <span style="color:#c8503a">■</span> ${t('net')} −</div>` +
      `<svg viewBox="0 0 ${W} ${H + 36}" style="width:100%;max-width:${W}px">${ax(top)}${ax(Math.round(top / 2))}${lo < 0 ? ax(lo) : ''}${ax(0)}${bars}</svg>`;
  }
  function week(s) {
    const h = s.history.slice(-7); if (!h.length) return '';
    const sum = k => h.reduce((a, x) => a + (x[k] || 0), 0), first = h[0], last = h[h.length - 1];
    let flows = 0; for (const x of h) for (const k in x.flow || {}) flows += x.flow[k];
    const ok = first.startCash != null && Math.abs(first.startCash + flows - last.cash) < 1;
    const cats = KINDS.map(([k, e, fx]) => { let rev = 0, cost = 0; for (const x of h) for (const id in x.sold || {}) if (P[id].kind === k) { rev += (x.rv || {})[id] || x.sold[id] * P[id].price; cost += x.sold[id] * P[id].cost; } return { k, e, fx, rev, g: rev - cost }; }).filter(c => c.rev).sort((a, b) => b.g - a.g);
    const r = (l, v, neg) => `<tr><td>${l}</td><td class="n ${neg ? 'neg' : ''}">${neg && v ? '−' : ''}${money(v)}</td></tr>`;
    return `<h3>${t('week_title')} <span class="mut" style="font-weight:400">(${first.day === last.day ? t('day', first.day) : zh() ? '第 ' + first.day + '–' + last.day + ' 天' : 'days ' + first.day + '–' + last.day})</span></h3><table class="cf">` + r(t('wk_rev'), sum('rev')) + r(t('wk_gross'), sum('gross')) + r(t('wk_fixed'), sum('fixed'), 1) + r(t('wk_waste'), sum('waste'), 1) + (sum('training') ? r(t('f_training'), sum('training'), 1) : '') +
      `<tr class="tot"><td>${t('wk_net')}</td><td class="n ${sum('net') >= 0 ? 'pos' : 'neg'}">${money(sum('net'))}</td></tr></table>` + (first.startCash != null ? `<div class="mut">${t('wk_cash', money(first.startCash), money(last.cash))}${ok ? '' : ' ✗'}</div>` : '') +
      `<h3>${t('cat_title')}</h3><table><tr><th></th><th class="n">${t('revenue')}</th><th class="n">${t('gross')}</th><th class="n">${t('gm')}</th><th></th></tr>` +
      cats.map((c, i) => `<tr><td>${i + 1}. ${c.e} ${esc(CM.nm(FX[c.fx]))}</td><td class="n">${money(c.rev)}</td><td class="n">${money(c.g)}</td><td class="n">${Math.round(c.g / c.rev * 100)}%</td><td><button class="sm" data-gop="1">${t('go_price')}</button></td></tr>`).join('') + '</table>';
  }
  function reportPanel(el) {
    const s = S(), h = s.history[s.history.length - 1];
    el.innerHTML = head('📊 ' + t('report')) + (h ? `<div>${t('day', h.day)} · ${t('revenue')} <b>${money(h.rev)}</b> · ${t('net')} <b class="${h.net >= 0 ? 'pos' : 'neg'}">${money(h.net)}</b> · ${t('customers')} ${h.cust}</div>` : `<div style="opacity:.7">${zh() ? '第一天打烊後會有報表。' : 'Reports appear after the first closing.'}</div>`) +
      chart(s.history) + `<div style="margin-top:8px">${t('assets')}: <b>${money(CM.assets(s))}</b></div>` + week(s) +
      `<h3>${t('goal')}</h3>` + CM.GOALS.map(g => `<div>${s.goals[g.day] === true ? '✅' : s.goals[g.day] === false ? '❌' : '⏳'} ${esc(CM.nm(g))}</div>`).join('') + calendar(s) + scoutBox(s);
    bindClose(el); el.querySelectorAll('[data-gop]').forEach(b => b.onclick = () => UI.open('prices'));
    const sc = $('sc-go'); if (sc) sc.onclick = () => { const r = sim().scout(); if (r.err) { CM.sfx.bad(); return UI.toast(t(r.err)); } CM.sfx.click(); UI.scoutRes = Object.assign(r, { day: s.day }); const st = el.scrollTop; reportPanel(el); el.scrollTop = st; };
  }
  // 30-day calendar: festivals (with their order window), goals, the rival's opening, today
  function calendar(s) {
    const cell = d => { const f = CM.FESTIVALS.find(x => x.day === d), win = CM.FESTIVALS.find(x => d >= x.day - 3 && d < x.day), g = CM.GOALS.find(x => x.day === d), rv = d === CM.RIVAL.day;
      const ic = (f ? f.icon : '') + (g ? '🏆' : '') + (rv ? '🏪' : ''), tip = [f ? CM.nm(f) : '', win ? t('cal_window', CM.nm(win)) : '', g ? CM.nm(g) : '', rv ? t('rival_open', CM.nm(CM.RIVAL)) : ''].filter(Boolean).join(' · ');
      return `<div class="cal${d === s.day ? ' now' : ''}${d < s.day ? ' past' : ''}${win ? ' win' : ''}" title="${esc(tip)}"><b>${d}</b><span>${ic}</span></div>`; };
    let h = ''; for (let d = 1; d <= CM.START.days; d++) h += cell(d);
    return `<h3>📅 ${t('cal_title')}</h3><div class="calg">${h}</div><div class="mut" style="font-size:12px">${esc(t('cal_legend'))}</div>` +
      CM.FESTIVALS.filter(f => f.day >= s.day).map(f => `<div class="mut">${f.icon} ${t('day', f.day)} ${esc(CM.nm(f))}：${esc(f.pids.map(CM.pname).join('、'))}（${esc(t('cal_from', f.day - 3))}）</div>`).join('');
  }
  function scoutBox(s) {
    if (!s.rival.open) return `<h3>🔍 ${t('scout')}</h3><div class="mut">${esc(t('scout_closed'))}</div>`;
    const r = UI.scoutRes && UI.scoutRes.day === s.day ? UI.scoutRes : null;
    return `<h3>🔍 ${t('scout')}</h3>` + (r ? `<div>${t('scout_share', Math.round(r.share * 100) + '%')} · ${t('scout_idx', Math.round(r.mine * 100), Math.round(r.theirs * 100))}</div><div class="${r.promoTmr ? 'neg' : 'mut'}">${t(r.promoTmr ? 'scout_promo_yes' : 'scout_promo_no')}</div>` +
      (r.hot && r.hot.length ? `<div>${t('scout_hot')}：${r.hot.map(p => `${icon(p)} ${esc(CM.pname(p))}`).join('　')} <span class="mut">${t('scout_band')}</span></div>` : '') +
      (r.dear.length ? `<div>${t('scout_dear')}：${r.dear.map(p => `${icon(p)} ${esc(CM.pname(p))} ${s.prices[p]}/${P[p].price}`).join('　')} <button class="sm" data-gop="1">${t('go_price')}</button></div>` : `<div class="mut">${t('scout_ok')}</div>`)
      : `<button class="sm pri" id="sc-go">🔍 ${t('scout_btn', money(sim().SCOUT_COST))}</button> <span class="mut">${esc(t('scout_what'))}</span>`);
  }
  const CMP_ICON = { pricey: '💸', soldout: '❓', notsold: '🚫', wait: '⏳', dirty: '🧹', maze: '🌀' };
  function cmpLine([key, n]) { const [k, pid] = key.split(':'), nm = pid ? CM.pname(pid) : '';
    const what = k === 'pricey' ? t('th_pricey', nm) : k === 'soldout' ? (zh() ? nm + '賣完了' : nm + ' sold out') : k === 'notsold' ? (zh() ? '店裡沒賣' + nm : nm + ' not sold here') : k === 'wait' ? t('r_wait') : k === 'maze' ? t('r_maze') : t('r_dirty');
    const fix = k === 'soldout' && pid === 'coffee' ? t('fix_beans') : t('fix_' + k);
    return `<div>${pid ? icon(pid) : ''} ${CMP_ICON[k] || ''} <b>${esc(what)}</b> ×${n} <span class="mut">${esc(fix)}</span></div>`; }
  // tasks, little helpers, range, layout, rival trend, next week's wholesale prices
  function extraRep(r) { const L = [];
    if (r.tasks && r.tasks.length) L.push(`<h3>🎯 ${t('tasks')}</h3>` + r.tasks.map(x => `<div class="${x.done ? 'pos' : 'mut'}">${x.done ? '✅' : '✖'} ${esc(sim().taskText(x))}${x.done ? ' +' + money(x.bonus) : ''}</div>`).join(''));
    const d = r.decor || {}, fx = [];
    if (d.cat >= 1) fx.push(t('eff_cat', Math.round(d.cat))); if (d.sample >= 1) fx.push(t('eff_sample', Math.round(d.sample))); if (d.plant >= 1) fx.push(t('eff_plant', Math.round(d.plant)));
    if (r.kinds != null) fx.push(r.kinds >= 6 ? t('eff_range_ok', r.kinds) : t('eff_range_no', r.kinds)); if (r.detour > 1.6) fx.push(t('eff_maze', r.detour)); if (r.markdown) fx.push(t('eff_markdown', r.markdown)); if (r.impulse) fx.push(t('eff_impulse', r.impulse));
    if (fx.length) L.push(`<h3>🪴 ${t('eff_title')}</h3>` + fx.map(x => `<div class="mut">· ${esc(x)}</div>`).join(''));
    if (r.rivalShare != null) { const a = Math.round(r.rivalShare * 100), b = r.rivalPrev != null ? Math.round(r.rivalPrev * 100) : null; L.push(`<div style="margin-top:6px">🏪 ${t('rival_line', CM.nm(CM.RIVAL), a + '%')}${b != null ? ` <span class="${a > b ? 'neg' : 'pos'}">(${t('yest')} ${b}% ${a > b ? '↑' : a < b ? '↓' : '→'})</span>` : ''}</div>`); }
    if (r.costNext) { const c = costLine(r.costNext); L.push(`<div class="mut" style="margin-top:4px">💹 ${t('cost_next')}：${c || t('cost_flat')}${r.costWkNext ? ' · ' + t('cost_tmr') : ''}</div>`); }
    return L.join(''); }
  function staffRep(r) {
    if (!r.staff || !r.staff.length) return '';
    return `<h3>${t('staff_rep')}</h3>` + r.staff.map(x => { const L = [];
      if (x.saved) L.push(t('c_fastpay', x.saved)); if (x.auto) L.push(t('c_autostock', x.auto)); if (x.bean || x.extra) L.push(t('c_barista', money(x.bean * P.coffee.cost + x.extra), x.bean)); if (x.fresh) L.push(t('c_fresh', x.fresh));
      if (x.greet) L.push(t('c_greeter', x.greet)); if (x.owl >= 1) L.push(t('c_owl', Math.round(x.owl))); if (x.broke) L.push(t('c_broke', x.broke));
      return `<div class="srep"><b>👤 ${esc(x.name)}</b> <span class="tag">${t('st_lvl', x.lvl)}</span> <span class="mut">${x.trained ? t('trained_k', t('st_' + (x.trained === true ? 'spd' : x.trained)), x.lvl) : x.worked === false ? t('shift_off') : t('st_day', Math.round(x.xp), x.energy)}</span>${L.map(l => `<div class="mut">· ${esc(l)}</div>`).join('')}</div>`; }).join('');
  }
  // end-of-day report (pauses the game until continued)
  UI.dayReport = function (r) {
    UI.setMode(null); UI.hideFx(); const first = UI.repShown !== r.day; UI.repShown = r.day; UI.modal = 'dayrep'; const el = $('modal'); el.classList.remove('hidden'); el.style.maxWidth = ''; el.scrollTop = 0;
    if (first) setTimeout(() => (r.net >= 0 ? CM.sfx.good() : CM.sfx.meh()), 150); // a jingle once per closing, not on every return to the report
    const row = (k, v, neg) => `<tr><td>${t(k)}</td><td class="n ${neg ? 'neg' : ''}">${neg && v ? '−' : ''}${money(v)}</td></tr>`;
    const remedy = id => { const b = sim().backCount(id), on = sim().carried().has(id); return !on ? t('fix_notsold') : id === 'coffee' && !b ? t('fix_beans') : !b ? t('back') + ' 0 ' + t('fix_soldout') : ''; };
    const list = (a, f, rem) => a.length ? a.map(([id, n]) => `<div>${icon(id)} ${esc(CM.pname(id))} × ${n}${f || ''}${rem ? ` <span class="mut">${esc(remedy(id))}</span>` : ''}</div>`).join('') : '<div style="opacity:.6">—</div>';
    const w = CM.WEATHER[r.tmrWeather], ev = r.tmrEvent && CM.EVENTS.find(e => e.id === r.tmrEvent), fz = r.fest && CM.FESTIVALS.find(f => f.id === r.fest.id);
    const fl = r.flow || {}, order = ['sales', 'fees', 'fxsold', 'clearance', 'orders', 'fixtures', 'upgrade', 'training', 'promo', 'scout', 'task', 'cheat', 'rent', 'wages', 'power'];
    const cf = r.startCash == null ? '' : `<h3>${t('cash_flow')}</h3><table class="cf"><tr><td>${t('cf_start')}</td><td class="n">${money(r.startCash)}</td></tr>` +
      order.filter(k => fl[k]).map(k => `<tr><td>${t('f_' + k)}</td><td class="n ${fl[k] < 0 ? 'neg' : 'pos'}">${fl[k] < 0 ? '−' : '+'}${money(Math.abs(fl[k]))}</td></tr>`).join('') +
      `<tr class="tot"><td>${t('cf_end')}</td><td class="n">${money(r.cash)}</td></tr></table>`;
    const rs = r.reasons || {}, rkeys = ['soldout', 'notsold', 'pricey', 'wait', 'dirty', 'happy'].filter(k => rs[k]);
    const repLine = r.repStart == null ? '' : `<div style="margin-top:4px">${t('rep_change', Math.round(r.repStart), Math.round(r.repV))}</div>` +
      (rkeys.length ? `<div style="font-size:13px;opacity:.85">${t('reasons_title')}: ${rkeys.map(k => `<span class="tag ${k === 'happy' ? '' : 'warn'}">${t('r_' + k)} ×${rs[k]}</span>`).join('')}</div>` : '');
    // loss rate against a goal for the difficulty (easy: day 1 ≤35%, then ≤25%; standard ≤45% / ≤30%), so a good day reads as one
    const lr = Math.round(100 * r.lostN / Math.max(1, r.lostN + r.soldN)), goal = S().easy ? (r.day <= 1 ? 35 : 25) : (r.day <= 1 ? 45 : 30);
    const lostBox = r.lostN == null ? '' : `<h3>${t('lost_title')}</h3><div>${t('lost_line', r.lostN, lr, `<b class="neg">${money(r.lostV)}</b>`)}</div><div class="${lr <= goal ? 'pos' : 'neg'}" style="font-weight:700">${t(lr <= goal ? 'loss_goal_ok' : 'loss_goal_no', lr, S().easy ? t('lvl_easy') : t('lvl_std'), goal)}</div>` + (r.notN ? `<div class="mut">${t('not_carried', r.notN)}</div>` : '') + (r.walk ? `<div class="mut">${t('walkout', r.walk)}</div>` : '');
    el.innerHTML = `<h2><span>🌙 ${t('day', r.day)} · ${t('end_day')}</span></h2>` + (r.bankrupt ? `<div class="neg" style="font-weight:700;margin-bottom:8px">💸 ${esc(t('bankrupt'))}</div>` : r.cash < 0 ? `<div class="neg" style="font-weight:700;margin-bottom:8px">${esc(t('debt_warn'))} (${r.debtDays}/3)</div>` : '') +
      (fz ? `<div class="festbox">${fz.icon} ${esc(t('fest_soon', '', CM.nm(fz), r.fest.inDays, fz.pids.map(CM.pname).join('、'), r.fest.sugg))}</div>` : '') +
      `<div class="rep-grid"><div><table>` + row('revenue', r.rev) + row('cogs', r.cogs, 1) + `<tr><td><b>${t('gross')}</b></td><td class="n"><b>${money(r.gross)}</b></td></tr>` +
      row('rent', r.rent, 1) + row('wages', r.wages, 1) + row('power', r.power, 1) + row('waste', r.waste, 1) + (r.training ? row('f_training', r.training, 1) : '') + (r.mkt ? row('f_mkt', r.mkt, 1) : '') + (r.buyDiff ? row('buy_diff', Math.abs(r.buyDiff), r.buyDiff > 0) : '') + (r.bonus ? row('f_task', r.bonus) : '') + (r.fees ? row('fees', r.fees) : '') +
      `</table><div style="font-size:12px;opacity:.7;margin-top:4px">${esc(t('net_note'))}</div><div style="margin-top:8px">${t('net')}: <span class="net pop ${r.net >= 0 ? 'pos' : 'neg'}">${r.net >= 0 ? '+' : ''}${money(r.net)}</span></div><div style="margin-top:4px">${t('cash')}: <b>${money(r.cash)}</b></div>` +
      `<div style="margin-top:4px">${t('customers')}: <b>${r.cust}</b> · ${t('sat')}: <b>${Math.round(r.sat)}</b></div>` + repLine + cf +
      (r.wasteN ? `<div style="margin-top:4px;color:#b8402a">${t('expired', r.wasteN)}</div>` : '') + chart(S().history) +
      `</div><div>${r.cmp && r.cmp.length ? `<h3 style="margin-top:0">${t('cmp_title')}</h3>` + r.cmp.map(cmpLine).join('') : ''}${lostBox}` +
      extraRep(r) + `<h3>${t('best')}</h3>${list(r.best)}<h3>${t('missed')}</h3>${list(r.missed, '', true)}` + staffRep(r) +
      `<div style="height:10px"></div><b>${t('weather_tmr')}</b>: ${w.icon} ${esc(CM.nm(w))}` + (ev ? `<div>🎪 <b>${t('event_tmr')}</b>: ${esc(CM.nm(ev))}</div>` : '') + (r.rivalSoon ? `<div style="color:#b8402a">⚠️ ${esc(t('rival_open', CM.nm(CM.RIVAL)))}</div>` : '') +
      r.goals.map(g => `<div style="margin-top:6px;font-weight:700;color:${g.ok ? '#2c7a42' : '#b8402a'}">${g.ok ? '🏆 ' + t('goal_ok', g.text) : '❌ ' + t('goal_fail', g.text)}</div>`).join('') +
      `</div></div><div class="foot"><button class="pri" id="r-go" style="font-size:17px">${r.final ? t('final') + ' ▶' : t('next_day', r.day + 1) + ' ▶'}</button></div>`;
    $('r-go').onclick = () => { CM.sfx.click(); $('modal').classList.add('hidden'); UI.modal = null; r.final ? UI.finalScreen() : CM.main.nextDay(); };
  };
  // the end of the month: the block's standings, what became of the rival, and your title
  function finale(s, grade) { const st = sim().standings(), me = st.findIndex(x => x.id === 'you') + 1, nm = { you: t('you'), rival: CM.nm(CM.RIVAL), grocer: t('grocer') };
    const rv = st.findIndex(x => x.id === 'rival') + 1, ending = t(me < rv ? 'rival_end_win' : 'rival_end_lose', CM.nm(CM.RIVAL));
    return `<div class="finale"><div class="ttl">${t('title_' + grade)}${s.cheats && Object.keys(s.cheats).some(k => k !== 'ding') ? ' <span class="mut">' + t('cheated') + '</span>' : ''}</div><h3>🏆 ${t('standing')}</h3>` +
      st.map((x, i) => `<div class="rank${x.id === 'you' ? ' me' : ''}"><b>${['🥇', '🥈', '🥉'][i]} ${esc(nm[x.id])}</b><span>${money(x.v)}</span></div>`).join('') + `<div class="mut" style="margin-top:6px">${esc(ending)}</div></div>`; }
  UI.finalScreen = function () {
    const s = S(), a = CM.assets(s), grade = a >= 300000 ? 'S' : a >= 220000 ? 'A' : a >= 180000 ? 'B' : a >= 120000 ? 'C' : 'D';
    UI.modal = 'final'; const el = $('modal'); el.classList.remove('hidden'); setTimeout(() => CM.sfx.good(), 200); setTimeout(() => CM.sfx.level(), 900);
    el.innerHTML = `<h2>🏁 ${s.debtDays >= 3 ? esc(t('bankrupt')) : t('final')}${s.easy ? ' · ' + t('easy_tag') : ''}</h2><div style="text-align:center;font-size:20px">${t('assets')}: <b>${money(a)}</b><div style="font-size:72px;font-weight:900;color:#c8902a;text-shadow:0 3px 0 #7a4a24">${grade}</div>${t('grade')}</div>` +
      finale(s, grade) + chart(s.history) + CM.GOALS.map(g => `<div>${s.goals[g.day] ? '✅' : '❌'} ${esc(CM.nm(g))}</div>`).join('') +
      `<div style="text-align:right;margin-top:12px"><button class="pri" id="f-new">${t('play_again')}</button></div>`;
    $('f-new').onclick = () => { localStorage.removeItem('cm_save'); CM.main.leaving = true; location.reload(); };
  };
  function menuPanel(el) {
    const s = S(), can24 = s.day >= 10 && !s.open24;
    el.innerHTML = head('⚙️ ' + t('menu')) + `<div style="display:flex;flex-direction:column;gap:9px;max-width:420px">` +
      `<div style="font-size:12px;opacity:.7">${t('autosave_note')}</div><button id="mn-save">💾 ${t('save')}</button><button id="mn-lang">🌐 ${t('lang')}</button><button id="mn-snd">${CM.sfx.on ? '🔊 ' + t('sound_on') : '🔇 ' + t('sound_off')}</button>` +
      `<button id="mn-24" ${can24 ? '' : 'disabled'}>🌙 ${t('open24')} · ${money(30000)} ${s.open24 ? '✅' : s.day < 10 ? '(' + t('locked_day', 10) + ')' : ''}</button>` +
      `<div style="display:flex;gap:6px"><input id="mn-code" placeholder="${t('code_ph')}" style="flex:1;min-width:0"><button class="sm" id="mn-cgo">${t('code_go')}</button></div>` +
      `<button id="mn-tut">❓ ${zh() ? '教學' : 'Tutorial'}</button><button class="warn" id="mn-title">🏠 ${t('quit_title')}</button></div>`;
    bindClose(el);
    $('mn-save').onclick = () => { CM.sim.save(); UI.toast(t('saved')); };
    $('mn-cgo').onclick = () => { const r = sim().cheat($('mn-code').value); $('mn-code').value = ''; UI.toast(t(r), true); if (r === 'cheat_ding') CM.sfx.door(); else if (/^cheat_(cash|cat)$/.test(r)) CM.sfx.level(); else CM.sfx.bad(); };
    $('mn-lang').onclick = () => { CM.lang = zh() ? 'en' : 'zh'; localStorage.setItem('cm_lang', CM.lang); UI.applyLang(); };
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
    el.innerHTML = `<div class="bar2"><span class="hint">${gh ? t('tap_again') + ' · ' : ''}${t('build_hint')}</span>${gh ? `<button class="sm" id="pl-rot">⟳ ${t('rotate')}</button><button class="sm" id="pl-x">✕ ${t('cancel')}</button>` : `<span class="thm" title="${esc(t('flow_tip'))}">${sim().R.detour > 1.6 ? `<span class="neg">🌀 ${t('flow_bad', sim().R.detour)}</span>` : `<span class="pos">🚶 ${t('flow_ok')}</span>`}</span><span class="thm">📐 ${t('layouts')} ${[0, 1, 2].map(i => `<button class="sm lay" data-ls="${i}" title="${t('lay_save')}">💾${i + 1}</button><button class="sm lay" data-ll="${i}" ${s.layouts[i] ? '' : 'disabled'} title="${t('lay_load')}">📂${i + 1}</button>`).join('')}</span><span class="thm">🎨 ${t('theme')} <span class="mut">${money(1500)}</span>${CM.THEMES.map((th, i) => `<button class="sw${(s.theme || 0) === i ? ' on' : ''}" data-th="${i}" title="${esc(CM.nm(th))}" style="background:${th.sw}">${(s.theme || 0) === i ? '✓' : ''}</button>`).join('')}</span>`}</div><div class="row">` + CM.FIX_ORDER.map(k => { const d = FX[k], lock = d.day > s.day; return `<button data-b="${k}" ${lock ? 'disabled' : ''} title="${d.slots ? t('fx_slots', d.slots, d.cap || '∞') : ''} ${d.power ? t('fx_power', d.power) : ''}">${fxIcon(k)}<b>${esc(CM.nm(d))}</b>${lock ? t('locked_day', d.day) : money(d.price)}${CM.FX_NOTE[k] ? `<span class="fxn">${esc(CM.nm(CM.FX_NOTE[k]))}</span>` : d.size !== 2 && d.slots ? `<span class="fxn">${t('fx_size', d.size, d.slots, d.cap)}</span>` : ''}</button>`; }).join('') + '</div>';
    el.querySelectorAll('[data-ls]').forEach(b => b.onclick = () => { sim().saveLayout(+b.dataset.ls); CM.sfx.click(); UI.toast(t('lay_saved', +b.dataset.ls + 1)); palette(); });
    el.querySelectorAll('[data-ll]').forEach(b => b.onclick = () => { const r = sim().loadLayout(+b.dataset.ll); if (r.err) { CM.sfx.bad(); UI.toast(t(r.err)); } else { CM.sfx.sale(); UI.toast(t('lay_loaded', +b.dataset.ll + 1) + (r.missing.length ? ' ' + t('lay_missing', r.missing.map(k => CM.nm(FX[k])).join('、')) : ''), !!r.missing.length); } palette(); });
    el.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { const e = sim().setTheme(+b.dataset.th); if (e) { CM.sfx.bad(); UI.toast(t(e)); } else { CM.sfx.sale(); UI.toast(t('theme_ok', CM.nm(CM.THEMES[+b.dataset.th]))); } palette(); });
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
  // a new game waits for the player to press ▶ (the checklist's last step); a replayed tutorial goes back to the speed it interrupted
  UI.endTutorial = () => { S().tutorial = t('tut').length; $('tut').classList.add('hidden'); const p = UI.tutPrev; UI.tutPrev = null; if (p === 'new') { CM.main.setSpeed(0); CM.main.prevSpeed = 1; UI.toast(t('press_play'), true); } else CM.main.setSpeed(p == null ? 1 : p); };

  // in-page confirm (native dialogs can be blocked or auto-cancelled)
  UI.confirm = (title, text, ok, cancel, okText) => UI.choose(title, text, [{ label: t('cancel'), fn: cancel }, { label: okText || t('confirm'), cls: 'warn', fn: ok }]);
  UI.choose = (title, text, opts) => { const el = $('confirm'); el.classList.remove('hidden');
    el.innerHTML = `<h2><span>${esc(title)}</span></h2><p>${esc(text)}</p><div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">${opts.map((o, i) => `<button class="${o.cls || ''}" data-ch="${i}">${esc(o.label)}</button>`).join('')}</div>`;
    el.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { el.classList.add('hidden'); const f = opts[+b.dataset.ch].fn; if (f) f(); }); el.querySelector('[data-ch]').focus(); };
})();
