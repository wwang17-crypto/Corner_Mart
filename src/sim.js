/* Store simulation: the clock, customers (arrive, find items, queue, pay, leave), stock with expiry dates, deliveries, staff
   (stats, traits, skills, energy, levels), festivals, litter, reputation, the rival store and the end-of-day accounts.
   Everything time-based runs in game minutes. */
(function () {
  const P = CM.PRODUCTS, FX = CM.FIXTURES, TR = CM.TRAITS, NEVER = 9999, OPEN = 360, CLOSE = 1440, CLOSE24 = 1800;
  const rnd = Math.random, pick = a => a[(rnd() * a.length) | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wpick = (items, w) => { let s = 0; for (const x of items) s += w(x); let r = rnd() * s; for (const x of items) { r -= w(x); if (r <= 0) return x; } return items[items.length - 1]; };
  // product mood by hour band [6-9, 9-12, 12-14, 14-17, 17-20, 20-24, 0-6]
  const HOURMOD = {
    coffee: [2.2, 1.3, 1, 1, 0.6, 0.4, 0.6], onigiri: [1.8, 1, 1.4, 0.8, 0.8, 0.8, 1], bento: [0.3, 0.8, 2.4, 0.6, 1.6, 0.8, 0.4], sandwich: [1.8, 1, 1.4, 0.8, 0.6, 0.4, 0.4],
    salad: [0.6, 0.8, 2, 0.8, 1.4, 0.6, 0.2], newspaper: [2.4, 1.4, 0.6, 0.3, 0.2, 0.1, 0.1], beer: [0.1, 0.2, 0.4, 0.6, 1.6, 2.4, 2], noodles: [0.5, 0.6, 1, 0.8, 1, 1.8, 2.4],
    icecream: [0.3, 0.8, 1.2, 1.8, 1.2, 0.6, 0.3], popsicle: [0.3, 0.8, 1.2, 1.8, 1.2, 0.5, 0.2], oden: [0.6, 0.6, 1, 1.2, 1.6, 1.4, 1.2], milk: [2, 1.2, 0.6, 0.8, 0.8, 0.4, 0.3],
    bread: [2.2, 1.2, 0.6, 0.8, 0.6, 0.3, 0.3], teaegg: [1.6, 1, 1, 1.2, 1, 0.8, 0.8], bun: [1.8, 1, 0.8, 1.2, 0.8, 0.6, 0.6] };
  const FRESH = pid => P[pid].life > 0 && P[pid].life <= 4 && P[pid].kind !== 'hot';

  let S = null;            // saved state
  const R = { cust: [], staffA: [], owner: null, nextId: 1, spawnAcc: 0, closing: false, ended: false, layoutVer: 0, queues: [], events: [], thoughts: [] };
  const dbg = k => { R.dbg = R.dbg || {}; R.dbg[k] = (R.dbg[k] || 0) + 1; };
  const emit = (type, data) => R.events.push(Object.assign({ type }, data));  // picked up by the UI each frame

  // ---------------- new game ----------------
  function newGame(easy) {
    S = { v: 1, day: 1, minute: OPEN, cash: CM.START.cash, rep: CM.START.rep, W: 12, H: 9, fixtures: [], back: {}, transit: [], prices: {}, staff: [], candidates: [],
      litter: [], weather: 'sunny', weatherTmr: rollWeather(), event: null, eventTmr: null, eventLeft: 0, today: null, history: [], lastSold: {}, goals: {},
      rival: { open: false, promo: false }, tutorial: 0, open24: false, nextFx: 1, easy: !!easy, clear: {}, seen: {}, newItem: {}, check: {}, poolDay: 1 };
    S.today = blankDay();
    for (const id in P) S.prices[id] = P[id].price;
    const put = (type, x, y, rot, prods) => { const f = addFixture(type, x, y, rot, true); (prods || []).forEach((pid, i) => { f.slots[i].pid = pid; }); return f; };
    put('counter', 8, 5, 0);
    put('fridge', 0, 1, 0, ['water', 'greentea', 'cola']);
    put('chiller', 0, 4, 0, ['onigiri', 'bento', 'sandwich']);
    put('shelf', 3, 3, 1, ['chips', 'noodles', 'bread']);
    put('shelf', 3, 6, 1, ['cookies', 'candy', null]);
    put('hot', 5, 0, 1, ['teaegg', null]);
    put('coffee', 7, 0, 1, ['coffee']);
    put('rack', 0, 7, 0, ['newspaper', null]);
    for (const p of carried()) S.seen[p] = 1;
    // opening stock: some cases in the stock room, shelves filled from it
    const start = { water: 24, greentea: 24, cola: 24, onigiri: 12, bento: 6, sandwich: 6, chips: 12, noodles: 12, bread: 6, cookies: 12, candy: 12, teaegg: 20, newspaper: 6, coffee: 50 };
    for (const id in start) addBack(id, S.easy ? Math.ceil(start[id] * 1.6 / P[id].pack) * P[id].pack : start[id], 1); // easy: a fuller stock room on day 1
    openingFill();
    S.candidates = rollCandidates(); S.today.startCash = S.cash;
    resetRuntime(); emit('toast', { text: CM.t('opened') });
    return S;
  }
  const blankDay = () => ({ rev: 0, cogs: 0, waste: 0, fees: 0, cust: 0, satSum: 0, missed: {}, soldout: {}, sold: {}, rv: {}, complaints: {}, reasons: {}, flow: {}, cmp: {}, lostN: 0, lostV: 0, walk: 0, st: {},
    startCash: S ? S.cash : 0, repStart: S ? S.rep : 50, queueHint: false });
  // cash ledger for the day: every cash movement lands in one bucket, so the report can show start + flows = end
  const flow = (k, v) => { const f = S.today.flow || (S.today.flow = {}); f[k] = (f[k] || 0) + v; };
  const reason = k => { const r = S.today.reasons || (S.today.reasons = {}); r[k] = (r[k] || 0) + 1; };
  const cmp = k => { const c = S.today.cmp || (S.today.cmp = {}); c[k] = (c[k] || 0) + 1; };
  const lost = (pid, n) => { S.today.lostN = (S.today.lostN || 0) + n; S.today.lostV = (S.today.lostV || 0) + n * S.prices[pid]; };

  // the night shift puts the stock room's goods out before opening. Empty slots are always filled to the top; topping up the rest takes time,
  // so it is limited: the owner tops up 15 items a night, each evening clerk 15 more per speed point. Hot food is heated for opening.
  function openingFill(limit) {
    let n = 0, cap = limit == null ? 1e9 : limit;
    // goods sitting in the stock room with no slot: put them on an empty slot of the right kind if there is one
    for (const pid in S.back) if (S.back[pid].length && !slotsFor(pid).length && P[pid].kind !== 'coffee') {
      for (const f of S.fixtures) { if (FX[f.type].kind !== P[pid].kind) continue; const sl = f.slots.find(x => !x.pid); if (sl) { sl.pid = pid; noteNew(pid); break; } }
    }
    const slots = []; for (const f of S.fixtures) for (const sl of f.slots) { if (!sl.pid || sl.pid === 'coffee') continue;
      if (P[sl.pid].kind === 'hot') { const k = takeBack(sl.pid, FX[f.type].cap - sl.items.length); for (let i = 0; i < k; i++) sl.items.push(S.day); n += k; } else slots.push({ f, sl }); }
    for (const { f, sl } of slots) if (!sl.items.length) n += restockSlot(f, sl, true);
    slots.sort((a, b) => a.sl.items.length / FX[a.f.type].cap - b.sl.items.length / FX[b.f.type].cap);
    let top = 0; for (const { f, sl } of slots) { if (top >= cap) break; const room = Math.min(FX[f.type].cap - sl.items.length, cap - top); const k = room > 0 ? restockSlot(f, sl, true, room) : 0; top += k; n += k; }
    return { n, top };
  }
  function restockable() { let n = 0, empty = 0; for (const f of S.fixtures) for (const sl of f.slots) { if (!sl.pid || sl.pid === 'coffee' || sl.cooking) continue; const room = FX[f.type].cap - sl.items.length; if (room > 0) { n += Math.min(room, backCount(sl.pid)); if (!sl.items.length) empty++; } } return { n, empty }; }
  function restockAll() { let n = 0; for (const f of S.fixtures) for (const sl of f.slots) if (sl.pid && sl.pid !== 'coffee' && !sl.cooking) n += restockSlot(f, sl, true); return n; }
  const backTotal = () => { let n = 0; for (const pid in S.back) n += S.back[pid].length; return n; };
  function rollWeather() { const r = rnd(); return r < 0.5 ? 'sunny' : r < 0.7 ? 'hot' : r < 0.88 ? 'rain' : 'cold'; }

  // ---------------- staff model ----------------
  const has = (s, k) => !!(s && s.skills && s.skills.includes(k));
  const round10 = v => Math.round(v / 10) * 10;
  const wageOf = s => round10((650 + (s.sta + s.spd + s.frd) * 45) * ((TR[s.trait] || {}).wage || 1) * Math.pow(1.08, s.lvl - 1));
  // how well someone works right now: base speed, trait, shift trait, tiredness
  const effOf = s => { if (has(s, 'owl') && s.shift === 'eve') return 1; const e = s.energy == null ? 100 : s.energy; return e >= 50 ? 1 : 0.55 + e / 111; };
  function spdMul(s, shift) { const tr = TR[s.trait] || {}, sh = shift || s.shift; let m = CM.staffSpeed(s) * (tr.spd || 1); if (tr.eve) m *= sh === 'eve' ? tr.eve : tr.day; return m * effOf(s); }
  const stOf = s => { const t = S.today.st || (S.today.st = {}); return t[s.id] || (t[s.id] = { xp: 0, pay: 0, stock: 0, clean: 0, saved: 0, auto: 0, bean: 0, extra: 0, fresh: 0, greet: 0, owl: 0, broke: 0 }); };
  function makeStaff(o) { const s = Object.assign({ lvl: 1, xp: 0, skills: [], pend: 0, picks: null, energy: 100, trait: 'none', look: rnd() < 0.5 ? 0 : 1 }, o); s.wage = wageOf(s); return s; }
  function rollCandidates() {
    const taken = new Set((S ? S.staff : []).map(x => x.name)), names = (CM.STAFF_NAMES[CM.lang] || CM.STAFF_NAMES.zh).filter(n => !taken.has(n)), out = [];
    // one cheaper, one middling, one strong applicant each time, with mixed traits
    const tiers = [[1, 3], [2, 3], [3, 4]];
    for (let i = 0; i < 3 && names.length; i++) {
      const [lo, hi] = tiers[i], st = () => lo + ((rnd() * (hi - lo + 1)) | 0), name = names.splice((rnd() * names.length) | 0, 1)[0];
      const trait = pick(CM.TRAIT_ORDER), c = makeStaff({ id: 'c' + Date.now().toString(36) + i + ((rnd() * 1e4) | 0), name, sta: st(), spd: st(), frd: st(), trait });
      if (trait === 'vet') { c.lvl = 2; c.skills = [pick(Object.keys(CM.SKILLS))]; c.wage = wageOf(c); }
      out.push(c);
    }
    return out;
  }
  function gainXp(s, n) {
    if (!S.staff.includes(s)) return; const m = (TR[s.trait] || {}).xp || 1; s.xp += n * m; stOf(s).xp += n * m;
    while (s.lvl < 5 && s.xp >= CM.XPN[s.lvl]) { s.xp -= CM.XPN[s.lvl]; levelUp(s); }
    if (s.lvl >= 5) s.xp = 0;
  }
  function levelUp(s) { s.lvl++; s.pend = (s.pend || 0) + 1; s.wage = wageOf(s); emit('toast', { text: CM.t('lvl_up', s.name, s.lvl), long: true }); emit('lvl', { s }); }
  function skillPicks(s) {
    if (!s.pend) return null;
    if (!s.picks || !s.picks.length) { const left = Object.keys(CM.SKILLS).filter(k => !s.skills.includes(k)); s.picks = []; while (s.picks.length < 3 && left.length) s.picks.push(left.splice((rnd() * left.length) | 0, 1)[0]); }
    return s.picks.length ? s.picks : null;
  }
  // one free re-roll of the three choices per level (so a wanted skill such as quick checkout can still turn up)
  function reroll(s) { if (!s.pend || s.rrLvl === s.lvl) return false; const old = s.picks || []; const left = Object.keys(CM.SKILLS).filter(k => !s.skills.includes(k) && !old.includes(k));
    s.picks = []; while (s.picks.length < 3 && left.length) s.picks.push(left.splice((rnd() * left.length) | 0, 1)[0]);
    const back = old.slice(); while (s.picks.length < 3 && back.length) s.picks.push(back.shift()); s.rrLvl = s.lvl; return true; }
  function learn(s, k) { if (!s.pend || !(s.picks || []).includes(k)) return false; s.skills.push(k); s.pend--; s.picks = null; emit('toast', { text: CM.t('learned', s.name, CM.nm(CM.SKILLS[k])) }); return true; }
  const trainCost = s => 1200 + 600 * (s.lvl - 1);
  function train(s, stat) {
    if (s.lvl >= 5 || s.trainDay || !['sta', 'spd', 'frd'].includes(stat)) return 'train_max'; const c = trainCost(s); if (S.cash < c) return 'no_money';
    S.cash -= c; flow('training', -c); s.trainDay = S.day + 1; s.trainStat = stat; return null; // the course is tomorrow; the stat and level come when it is over
  }
  // daily wage after a course on this stat: the level adds 8%, the stat point adds 45 before that
  const wageAfterTrain = (s, stat) => wageOf(Object.assign({}, s, { [stat]: Math.min(5, s[stat] + 1), lvl: s.lvl + 1 }));
  // who is in the shop now (off, or away training, means not here)
  const present = s => s.shift !== 'off' && s.trainDay !== S.day && onShift(s);
  const onShift = s => { const h = (S.minute / 60) % 24; return s.shift === 'day' ? h >= 6 && h < 15 : s.shift === 'eve' ? !(h >= 6 && h < 15) : false; };
  const skillOn = k => R.staffA.find(a => has(a.s, k));
  // per shift for the staff screen, in plain numbers: who works, checkout speed vs the owner alone, restocking hands, friendliness
  function coverage(shift) {
    const crew = S.staff.filter(s => s.shift === shift && s.trainDay !== S.day + (R.ended ? 1 : 0)), tills = S.fixtures.filter(f => f.type === 'counter').length;
    const byTill = crew.slice().sort((a, b) => payScore(b, shift) - payScore(a, shift)), cashiers = byTill.slice(0, Math.max(0, tills - 1)), floor = crew.filter(s => !cashiers.includes(s));
    let till = 1 + cashiers.reduce((a, s) => a + payScore(s, shift), 0) + (floor.length && tills ? 0.3 : 0);
    let stock = floor.reduce((a, s) => a + spdMul(s, shift) * (has(s, 'autostock') ? 2 : 1), 0) + cashiers.filter(s => has(s, 'autostock')).length * 0.5;
    const serve = crew.length ? crew.reduce((a, s) => a + s.frd + (has(s, 'greeter') ? 1 : 0) + (s.trait === 'kind' ? 1 : 0), 0) / crew.length : 2;
    // checkout throughput relative to the owner alone at one till (same per-item times as the clock uses)
    const helper = floor.length ? floor.reduce((b, s) => !b || payScore(s, shift) > payScore(b, shift) ? s : b, null) : null;
    let thr = 1 / (helper ? 0.5 / (has(helper, 'fastpay') ? 1.3 : 1) : ownerPer()); for (const s of cashiers) thr += payScore(s, shift) / 0.55;
    return { till: clamp(Math.round(till * 1.6), 1, 5), stock: clamp(Math.round(1 + stock * 1.5), 1, 5), serve: clamp(Math.round(serve), 1, 5), n: crew.length,
      names: crew.map(s => s.name), tillPct: Math.round(thr * 0.7 * 100), helper: helper ? helper.name : null, cashiers: cashiers.map(s => s.name), tills,
      floor: floor.map(s => s.name), stockPct: Math.round(floor.reduce((a, s) => a + spdMul(s, shift) * (has(s, 'autostock') ? 2 : 1), 0) * 100), frd: crew.length ? Math.round(serve * 10) / 10 : null };
  }
  const ownerPer = () => S.easy ? 0.5 : 0.7; // the owner alone at the till, minutes per item (a bit quicker on easy)
  const payScore = (s, shift) => spdMul(s, shift) * (has(s, 'fastpay') ? 1.2 : 1) * ((TR[s.trait] || {}).pay || 1);

  function resetRuntime() { R.cust = []; R.staffA = []; R.thoughts = []; R.spawnAcc = 0; R.closing = false; R.ended = !!S.report; R.report = S.report || null; R.layoutVer++; rebuildGrid(); }

  // ---------------- fixtures & grid ----------------
  function cellsOf(f) { const n = FX[f.type].size, out = []; for (let i = 0; i < n; i++) out.push(f.rot === 0 ? [f.x, f.y + i] : [f.x + i, f.y]); return out; }
  function frontOf(f) { return cellsOf(f).map(([x, y]) => f.rot === 0 ? [x + 1, y] : [x, y + 1]); }
  function behindOf(f) { return cellsOf(f).map(([x, y]) => f.rot === 0 ? [x - 1, y] : [x, y - 1]); }
  const door = () => [S.W - 1, S.H - 2], outside = () => [S.W + 1.2, S.H - 2];
  let grid = null; // 0 free, 1 fixture, 2 reserved (behind a counter)
  function rebuildGrid() {
    grid = new Uint8Array(S.W * S.H);
    for (const f of S.fixtures) { for (const [x, y] of cellsOf(f)) grid[y * S.W + x] = 1; if (f.type === 'counter') for (const [x, y] of behindOf(f)) if (inside(x, y) && !grid[y * S.W + x]) grid[y * S.W + x] = 2; }
    buildQueues();
  }
  const inside = (x, y) => x >= 0 && y >= 0 && x < S.W && y < S.H;
  const free = (x, y) => inside(x, y) && grid[y * S.W + x] === 0;
  function canPlace(type, x, y, rot, ignore) {
    const f = { type, x, y, rot }, cells = cellsOf(f), front = frontOf(f), [dx, dy] = door();
    const occ = new Set(); for (const g of S.fixtures) if (g !== ignore) { for (const [a, b] of cellsOf(g)) occ.add(a + ',' + b); if (g.type === 'counter') for (const [a, b] of behindOf(g)) occ.add(a + ',' + b); }
    for (const [a, b] of cells) if (!inside(a, b) || occ.has(a + ',' + b) || (a === dx && b === dy)) return 'cant_place';
    if (type !== 'plant' && type !== 'trash' && !front.some(([a, b]) => inside(a, b) && !occ.has(a + ',' + b) && !cells.some(c => c[0] === a && c[1] === b))) return 'cant_place';
    if (type === 'counter') for (const [a, b] of behindOf(f)) if (!inside(a, b) || occ.has(a + ',' + b)) return 'cant_place';
    // every fixture must still be reachable from the door
    const g2 = new Uint8Array(S.W * S.H); for (const k of occ) { const [a, b] = k.split(',').map(Number); if (inside(a, b)) g2[b * S.W + a] = 1; }
    for (const [a, b] of cells) g2[b * S.W + a] = 1; if (type === 'counter') for (const [a, b] of behindOf(f)) g2[b * S.W + a] = 1;
    const seen = flood(g2, dx, dy), all = S.fixtures.filter(g => g !== ignore).concat([f]);
    for (const g of all) { if (g.type === 'plant' || g.type === 'trash') continue; if (!frontOf(g).some(([a, b]) => inside(a, b) && seen[b * S.W + a])) return 'blocked_path'; }
    return null;
  }
  function flood(g, sx, sy) { const seen = new Uint8Array(S.W * S.H), q = [[sx, sy]]; seen[sy * S.W + sx] = 1;
    while (q.length) { const [x, y] = q.shift(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (inside(a, b) && !g[b * S.W + a] && !seen[b * S.W + a]) { seen[b * S.W + a] = 1; q.push([a, b]); } }
    return seen; }
  function addFixture(type, x, y, rot, free_) {
    const d = FX[type]; if (!free_) { if (S.cash < d.price) return null; S.cash -= d.price; flow('fixtures', -d.price); }
    const f = { id: S.nextFx++, type, x, y, rot, slots: [] };
    for (let i = 0; i < d.slots; i++) f.slots.push({ pid: d.kind === 'coffee' ? 'coffee' : null, items: [], cooking: 0, cookDone: 0 });
    S.fixtures.push(f); if (grid) rebuildGrid(); return f;
  }
  function sellFixture(f) {
    if (f.type === 'counter' && S.fixtures.filter(g => g.type === 'counter').length <= 1) return 'need_counter';
    for (const sl of f.slots) { for (const e of sl.items) addBackExp(sl.pid, e); sl.items = []; }
    S.cash += Math.round(FX[f.type].price * 0.5); flow('fxsold', Math.round(FX[f.type].price * 0.5)); S.fixtures = S.fixtures.filter(g => g !== f); rebuildGrid(); rerouteAll(); return null;
  }
  function moveFixture(f, x, y, rot) { const e = canPlace(f.type, x, y, rot, f); if (e) return e; f.x = x; f.y = y; f.rot = rot; rebuildGrid(); rerouteAll(); return null; }

  // ---------------- stock ----------------
  // stock room: pid -> sorted list of expiry days. Hot food is stored raw (never expires) and gets today's date when heated.
  const lifeOf = p => p.life + (S.easy && p.life && p.kind !== 'hot' ? 1 : 0);
  function addBack(pid, n, dayArrive) { const p = P[pid], exp = p.kind === 'hot' || !p.life ? NEVER : dayArrive + lifeOf(p) - 1; const a = S.back[pid] || (S.back[pid] = []); for (let i = 0; i < n; i++) a.push(exp); a.sort((x, y) => x - y); }
  function addBackExp(pid, exp) { if (!pid) return; const a = S.back[pid] || (S.back[pid] = []); a.push(P[pid].kind === 'hot' ? NEVER : exp); a.sort((x, y) => x - y); }
  function takeBack(pid, n) { const a = S.back[pid] || []; const k = Math.min(n, a.length); a.splice(0, k); return k; }
  const backCount = pid => (S.back[pid] || []).length;
  function restockSlot(f, sl, silent, max) {
    if (!sl.pid || sl.pid === 'coffee') return 0; const d = FX[f.type];
    if (P[sl.pid].kind === 'hot') return cook(f, sl);
    const need = Math.min(d.cap - sl.items.length, max == null ? 1e9 : max), a = S.back[sl.pid] || []; const k = Math.min(need, a.length);
    if (k > 0) { sl.items.push(...a.splice(0, k)); sl.items.sort((x, y) => x - y); }
    else if (!silent && need > 0) emit('toast', { text: CM.t('no_back') });
    return k;
  }
  function cook(f, sl) {
    if (sl.cooking) return 0; const need = FX[f.type].cap - sl.items.length, k = takeBack(sl.pid, need);
    if (k <= 0) { if (need > 0) emit('toast', { text: CM.t('no_back') }); return 0; }
    sl.cooking = k; sl.cookDone = S.minute + 15; return k;
  }
  const noteNew = pid => { if (!S.seen[pid]) { S.seen[pid] = 1; S.newItem[pid] = S.day; } };
  function setSlot(f, i, pid) { const sl = f.slots[i]; if (sl.pid === pid) return; for (const e of sl.items) addBackExp(sl.pid, e); if (sl.cooking) { addBack(sl.pid, sl.cooking, S.day); sl.cooking = 0; } sl.items = []; sl.pid = pid; if (pid) { noteNew(pid); restockSlot(f, sl, true); } }
  const carried = () => { const s = new Set(); for (const f of S.fixtures) for (const sl of f.slots) if (sl.pid) s.add(sl.pid); return s; };
  function onShelf(pid) { let n = 0; for (const f of S.fixtures) for (const sl of f.slots) if (sl.pid === pid) n += sl.items.length + (sl.cooking || 0); return n; }
  function inTransit(pid) { let n = 0; for (const t of S.transit) n += t.items[pid] || 0; return n; }
  function order(items, express) {
    let cost = 0, n = 0; for (const pid in items) { cost += items[pid] * P[pid].cost * (express ? 1.5 : 1); n += items[pid]; }
    cost = Math.round(cost); if (!n) return null; if (cost > S.cash) return 'no_money';
    S.cash -= cost; flow('orders', -cost);
    S.transit.push({ at: express ? abs() + 120 : (S.day + 1) * 1440 + OPEN - 1, items: Object.assign({}, items), express: !!express });
    emit('toast', { text: express ? CM.t('express_ok') : CM.t('ordered', n, cost.toLocaleString()) }); return null;
  }
  const abs = () => S.day * 1440 + S.minute;
  // a "per day" figure for ordering: the average of the last (up to) 3 closed days' sales, plus yesterday's unmet wants capped at half of that
  // (one empty shelf makes the same customer "miss" it many times, so the raw count runs away); a typical day before there is any history
  const dflt = pid => pid === 'coffee' ? 40 : FRESH(pid) ? 12 : 10;
  const recentSold = pid => S.history.slice(-3).map(x => (x.sold || {})[pid] || 0);
  function perDay(pid) {
    const p = P[pid]; if (p.fest) return festSuggest(p.fest, Math.max(S.day, p.fest.day - 2)) || 0;
    const r = recentSold(pid); if (!r.length) return dflt(pid);
    const avg = r.reduce((a, b) => a + b, 0) / r.length, miss = (S.lastMissed || {})[pid] || 0;
    if (!avg && !miss && (S.newItem[pid] || 0) >= S.day - 2) return dflt(pid); // just put on a shelf: no record yet
    return Math.ceil(avg + Math.min(miss, avg * 0.5 + 2));
  }
  // order target for "fill to target": fresh food at most a day's sales (best recent day, +2 if it sold out), the rest 1.5 days (the truck comes every morning)
  function target(pid) {
    const p = P[pid]; if (p.fest) return festSuggest(p.fest, S.day + 1);
    if (FRESH(pid)) { const r = recentSold(pid); if (!r.length) return dflt(pid); return Math.max(...r) + (((S.lastMissed || {})[pid] || 0) > 0 ? 2 : 0); }
    return Math.ceil(perDay(pid) * 1.5);
  }
  // how many to order: round to whole cases (to the nearest case, so 10 short of 50 beans is no case), but at least one case when really short
  function suggestQty(pid, have) { const p = P[pid], need = target(pid) - have; if (need <= 0) return 0;
    let q = Math.round(need / p.pack) * p.pack; if (!q && have < perDay(pid) * 0.5) q = p.pack; return q; }
  // a day's ordering budget for the button: 1.5 × the recent average gross profit (or NT$6,000 before the first closing)
  const orderBudget = () => { const h = S.history.slice(-3); return Math.round(1.5 * (h.length ? Math.max(2000, h.reduce((a, x) => a + (x.gross != null ? x.gross : x.rev * 0.4), 0) / h.length) : 4000)); };
  // sold on the last closed day (during the closing report that is the day before today's)
  const yestSold = pid => { const h = S.history, y = h[h.length - (R.ended ? 2 : 1)]; return y ? ((y.sold || {})[pid] || 0) : null; };

  // ---------------- festivals ----------------
  const festOn = (f, day) => day - f.day; // days relative to the festival
  function festDemand(pid) { const p = P[pid]; if (p.fest) return CM.festFactor(festOn(p.fest, S.day)); let m = 1; for (const f of CM.FESTIVALS) if (f.boost && f.boost[pid]) m *= 1 + (f.boost[pid] - 1) * Math.min(1, CM.festFactor(festOn(f, S.day)) * (festOn(f, S.day) > 0 ? 0 : 1)); return m; }
  // what a festival day sells, roughly: recent customers × share who pick it up × how close to the day it is (calibrated against the bot runs)
  function festSuggest(f, day) {
    const h = S.history.slice(-3), cust = h.length ? h.reduce((a, x) => a + x.cust, 0) / h.length : 260;
    let n = 0; for (let d = Math.max(day, f.day - 2); d <= f.day; d++) n += cust * 0.2 * CM.festFactor(d - f.day);
    return Math.max(6, Math.round(n / 6) * 6);
  }
  const festNear = () => CM.FESTIVALS.map(f => ({ f, dd: festOn(f, S.day) })).find(x => x.dd >= -3 && x.dd <= 0);

  // ---------------- pathing ----------------
  function bfs(sx, sy, goals) { // goals: array of [x,y]; returns path of cells excluding start
    const key = (x, y) => y * S.W + x, gs = new Set(goals.filter(([x, y]) => inside(x, y)).map(([x, y]) => key(x, y))); if (!gs.size) return null;
    sx = clamp(Math.floor(sx), 0, S.W - 1); sy = clamp(Math.floor(sy), 0, S.H - 1);
    const prev = new Int32Array(S.W * S.H).fill(-1), q = [key(sx, sy)]; prev[q[0]] = q[0];
    while (q.length) { const c = q.shift(); if (gs.has(c)) { const path = []; let k = c; while (k !== prev[k]) { path.push([k % S.W, (k / S.W) | 0]); k = prev[k]; } return path.reverse(); }
      const x = c % S.W, y = (c / S.W) | 0; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (!free(a, b)) continue; const k = key(a, b); if (prev[k] < 0) { prev[k] = c; q.push(k); } } }
    return null;
  }
  function walkTo(a, goals, then) { const p = bfs(a.x, a.y, goals); if (!p) return false; a.path = p; a.then = then; if (!p.length) { a.then = null; if (then) then(); } return true; } // already there: arrive now
  function rerouteAll() { for (const c of R.cust) { if (c.state === 'shop') nextWant(c); else if (c.state === 'queue') { c.state = 'shop'; c.wants = []; nextWant(c); } } for (const s of R.staffA) { s.task = null; s.path = []; s.away = false; } }

  // queue spots per counter: the cell in front of the till, then the nearest free cells (avoiding other fixtures' front cells when possible)
  function buildQueues() {
    R.queues = [];
    const fronts = new Set(); for (const f of S.fixtures) if (f.type !== 'counter') for (const [x, y] of frontOf(f)) fronts.add(x + ',' + y);
    for (const f of S.fixtures.filter(g => g.type === 'counter')) {
      const start = frontOf(f).find(([x, y]) => free(x, y)); if (!start) { R.queues.push({ f, spots: [] }); continue; }
      const spots = [start], seen = new Set([start + '']), q = [start];
      while (q.length && spots.length < 7) { const [x, y] = q.shift(); for (const [a, b] of [[x, y + 1], [x + 1, y], [x, y - 1], [x - 1, y]]) { const k = a + ',' + b; if (seen.has(k) || !free(a, b)) continue; seen.add(k); q.push([a, b]); const [dx, dy] = door(); if (!fronts.has(k) && !(a === dx && b === dy)) spots.push([a, b]); if (spots.length >= 7) break; } }
      R.queues.push({ f, spots, line: [] });
    }
    for (const c of R.cust) if (c.state === 'queue') { c.state = 'shop'; c.wants = []; }
  }

  // ---------------- customers ----------------
  const keeperOn = () => S.minute >= 17 * 60 && skillOn('fresh');
  const expiringOnShelf = pid => slotsFor(pid).some(s => s.sl.items.length && s.sl.items[0] <= S.day);
  function demandOf(pid, type) {
    const p = P[pid], b = CM.band(S.minute / 60), w = CM.WEATHER[S.weather], ev = S.event && CM.EVENTS.find(e => e.id === S.event);
    let d = (p.fest ? 2 : (CM.CUSTOMERS[type].likes[pid] || 0)) * (w.mods[pid] || 1) * ((ev && ev.mods && ev.mods[pid]) || 1) * (HOURMOD[pid] ? HOURMOD[pid][b] : 1) * festDemand(pid);
    const pr = pid === 'coffee' && skillOn('barista') ? Math.max(p.price, S.prices[pid] - 5) : S.prices[pid];
    d *= Math.pow(clamp(p.price / pr, 0.5, 2), 1.4); // cheaper = more attractive
    if (S.newItem && S.newItem[pid] >= S.day - 2) d *= 1.25;   // people try what's new
    if (FRESH(pid) && keeperOn() && expiringOnShelf(pid)) d *= 1.6; // marked-down fresh food
    if (promoOn(pid)) d *= 1.3; // on the flyer
    return (p.fest || p.day <= S.day) ? d : 0;
  }
  function spawn() {
    const b = CM.band(S.minute / 60), ev = S.event && CM.EVENTS.find(e => e.id === S.event);
    const type = wpick(CM.CUST_ORDER, t => CM.CUSTOMERS[t].hours[b] * (ev && ev.who === t ? ev.mul : 1));
    const T = CM.CUSTOMERS[type], [ox, oy] = outside(), likes = Object.keys(T.likes);
    for (const f of CM.FESTIVALS) if (CM.festFactor(festOn(f, S.day)) > 0) for (const id of f.pids) likes.push(id);
    const n = T.n[0] + ((rnd() * (T.n[1] - T.n[0] + 1)) | 0), wants = [];
    const have = carried(); // people mostly come for what this shop is known to sell
    for (let i = 0; i < n; i++) { const c = likes.filter(p => !wants.includes(p)); if (!c.length) break; const w = x => demandOf(x, type) * (have.has(x) ? 1 : 0.2); const p = wpick(c, w); if (w(p) > 0) wants.push(p); }
    if (!wants.length) return;
    const c = { id: R.nextId++, type, x: ox + 0.5, y: oy + 0.5, path: [], state: 'enter', wants, basket: [], sat: 72, tol: T.tol * (1 + rnd() * 0.12) + (ev && ev.tol || 0) + (S.easy ? 0.08 : 0), patience: T.patience, wait: 0, t: rnd() * 10, cnt: null, facing: 1, back: false };
    // staff on the floor: a warm welcome and friendly clerks lift the mood
    const g = skillOn('greeter'), kind = R.staffA.find(a => a.s.trait === 'kind'); if (g) { c.sat += 7; stOf(g.s).greet++; } if (kind) c.sat += Math.min(TR.kind.sat, 15 - (g ? 7 : 0));
    if (skillOn('fastpay')) c.patience *= 1.3;
    if (S.easy) c.patience *= 1.5;
    c.path = [[S.W, S.H - 2], door()]; c.then = () => { c.state = 'shop'; nextWant(c); };
    R.cust.push(c); S.today.cust++; emit('door', {});
  }
  // thought bubbles: one per kind + product at a time (repeats raise its ×n), a cap per game hour and on screen; every case is still tallied for the report
  function say(c, kind, pid) {
    const key = kind + ':' + (pid || ''), ex = R.thoughts.find(x => x.key === key && x.t > 0.4);
    if (ex) { ex.n++; ex.t = Math.max(ex.t, 2.2); return; }
    const hr = Math.floor(abs() / 60); if (R.thHour !== hr) { R.thHour = hr; R.thN = 0; }
    if (kind === 'happy' && (rnd() > 0.25 || R.thoughts.length >= 3)) return;
    if (R.thN >= 12 || R.thoughts.length >= 6) return;
    R.thN++; R.thoughts.push({ key, kind, pid, n: 1, x: c.x, y: c.y, t: 2.6 });
  }
  function slotsFor(pid) { const out = []; for (const f of S.fixtures) f.slots.forEach((sl, i) => { if (sl.pid === pid) out.push({ f, sl, i }); }); return out; }
  function nextWant(c) {
    while (c.wants.length) {
      const pid = c.wants[0], sl = slotsFor(pid);
      if (!sl.length) { c.wants.shift(); miss(c, pid, 6); continue; }
      const stocked = sl.filter(s => s.sl.pid === 'coffee' ? backCount('coffee') > 0 : s.sl.items.length > 0), use = stocked.length ? stocked : sl;
      const goals = []; for (const s of use) for (const g of frontOf(s.f)) goals.push(g);
      if (walkTo(c, goals, () => atShelf(c, pid))) return; c.wants.shift(); miss(c, pid, 6);
    }
    toCheckout(c);
  }
  function miss(c, pid, pen) {
    c.sat -= pen; S.today.missed[pid] = (S.today.missed[pid] || 0) + 1; lost(pid, 1);
    const k = pen > 8 ? 'soldout' : 'notsold'; reason(k); cmp(k + ':' + pid); if (pen > 8) S.today.soldout[pid] = (S.today.soldout[pid] || 0) + 1;
    if (pen > 8 || rnd() < 0.4) say(c, 'missing', pid);
  }
  function atShelf(c, pid) {
    c.wants.shift();
    const near = slotsFor(pid).filter(s => frontOf(s.f).some(([x, y]) => x === Math.floor(c.x) && y === Math.floor(c.y)));
    const has_ = s => s.sl.pid === 'coffee' ? backCount('coffee') > 0 : s.sl.items.length > 0, s = near.find(has_) || near[0];
    if (!s || !has_(s)) { if (backCount(pid) > 0) S.today.shelfOut = (S.today.shelfOut || 0) + 1; miss(c, pid, 14); c.wait = 0.6; c.state = 'browse'; return; }
    const base = P[pid].price, barista = pid === 'coffee' && skillOn('barista');
    let price = S.prices[pid]; const markdown = FRESH(pid) && s.sl.items[0] <= S.day && keeperOn(); if (markdown) price = Math.round(price * 0.7);
    const seen = barista ? Math.max(base, price - 5) : price, r = seen / base;
    if (seen > base * c.tol) { c.sat -= 12; reason('pricey'); cmp('pricey:' + pid); lost(pid, 1); S.today.complaints[pid] = (S.today.complaints[pid] || 0) + 1; say(c, 'pricey', pid); c.wait = 0.8; c.state = 'browse'; return; }
    if (r > 1.1 && rnd() < (r - 1.1) * 2) { c.sat -= 4; cmp('pricey:' + pid); say(c, 'grumble', pid); } // buys it, but grumbles
    const qty = P[pid].kind === 'fridge' && rnd() < 0.15 && s.sl.items.length > 1 ? 2 : 1;
    for (let i = 0; i < qty; i++) {
      let exp; if (s.sl.pid === 'coffee') { exp = NEVER; if (barista && rnd() < 0.2) { const st = stOf(barista.s); st.bean++; } else takeBack('coffee', 1); if (barista) stOf(barista.s).extra += Math.max(0, Math.min(5, price - base)); }
      else exp = s.sl.items.shift();
      c.basket.push({ pid, price, exp });
      if (markdown) { const k = skillOn('fresh'); if (k) stOf(k.s).fresh++; }
    }
    if (S.newItem && S.newItem[pid] >= S.day - 2 && rnd() < 0.3) say(c, 'new', pid);
    c.sat += 5 + (price < base ? 3 : 0); c.wait = 0.7; c.state = 'browse'; c.face = s.f;
  }
  function toCheckout(c) {
    if (!c.basket.length) { dbg('empty'); S.today.walk = (S.today.walk || 0) + 1; return leave(c); }
    const manned = R.queues.filter((q, i) => q.spots.length && staffAtCounter(i));
    const qs = manned.length ? manned : R.queues.filter(q => q.spots.length);
    if (!qs.length) { dbg('noq'); return leave(c); }
    const q = qs.reduce((a, b) => a.line.length <= b.line.length ? a : b);
    const fp = skillOn('fastpay'); if (q.line.length >= q.spots.length && fp && !c.retried) { c.retried = true; stOf(fp.s).saved++; c.wait = 3; c.state = 'browse'; return; } // the line moves fast: worth a second look
    if (q.line.length >= q.spots.length) { dbg('qfull'); if (c.retried && fp) stOf(fp.s).saved--; reason('wait'); cmp('wait:'); c.sat -= 10; say(c, 'wait'); for (const b of c.basket) lost(b.pid, 1); S.today.walk = (S.today.walk || 0) + 1; return leave(c, true); }
    q.line.push(c); c.state = 'queue'; c.q = q; c.wait = 0; c.payT = 0; queueWalk(c);
  }
  function queueWalk(c) { const i = c.q.line.indexOf(c), spot = c.q.spots[Math.min(i, c.q.spots.length - 1)]; if (!spot) return; walkTo(c, [spot], null); c.spot = spot; }
  function leave(c, dropBasket) {
    if (dropBasket) for (const b of c.basket) putBack(b); if (dropBasket) c.basket = [];
    c.state = 'leave'; if (c.q) { c.q.line = c.q.line.filter(x => x !== c); c.q.line.forEach(queueWalk); c.q = null; }
    const [dx, dy] = door(), [ox, oy] = outside();
    if (!walkTo(c, [[dx, dy]], () => { c.path = [[S.W, dy], [ox, oy]]; c.then = () => { c.gone = true; }; })) c.gone = true;
    finishVisit(c);
  }
  function putBack(b) { if (b.pid === 'coffee') return addBackExp('coffee', NEVER); const sl = slotsFor(b.pid).find(s => s.sl.items.length < FX[s.f.type].cap); if (sl) { sl.sl.items.push(b.exp); sl.sl.items.sort((x, y) => x - y); } else addBackExp(b.pid, b.exp); }
  function finishVisit(c) {
    if (c.done) return; c.done = true;
    const dirt = Math.min(15, S.litter.length * 3), plants = Math.min(3, S.fixtures.filter(f => f.type === 'plant').length);
    if (dirt >= 9) { say(c, 'dirty'); reason('dirty'); cmp('dirty:'); }
    const sat = clamp(c.sat - dirt + plants * 2, 0, 100);
    S.today.satSum += sat; S.rep = clamp(S.rep + (sat - S.rep) * 0.008, 0, 100); if (sat >= 75) reason('happy'); // slow-moving: one bad hour shouldn't wreck it
    const bins = S.fixtures.filter(f => f.type === 'trash').length;
    if (rnd() < 0.07 * Math.pow(0.5, bins) && S.litter.length < 10) { const cells = []; for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) if (free(x, y)) cells.push([x, y]); const [x, y] = pick(cells); S.litter.push({ x: x + 0.2 + rnd() * 0.6, y: y + 0.2 + rnd() * 0.6, k: (rnd() * 3) | 0 }); }
  }
  function pay(c, a) {
    let sum = 0; const rv = S.today.rv || (S.today.rv = {}); for (const b of c.basket) { sum += b.price; S.today.sold[b.pid] = (S.today.sold[b.pid] || 0) + 1; rv[b.pid] = (rv[b.pid] || 0) + b.price; S.today.cogs += P[b.pid].cost; }
    S.cash += sum; S.today.rev += sum; flow('sales', sum); if (S.fixtures.some(f => f.type === 'atm') && rnd() < 0.12) { S.cash += 15; S.today.fees += 15; flow('fees', 15); }
    emit('sale', { x: c.x, y: c.y, sum, q: R.queues.indexOf(c.q) }); say(c, 'happy'); c.paid = true; dbg('paid');
    if (a) { stOf(a.s).pay++; gainXp(a.s, 1); }
    const fp = skillOn('fastpay'); if (fp && c.wait > c.patience / 1.3 * (c.q.line[0] === c ? 2 : 1)) stOf(fp.s).saved++; // would have walked out without the faster line
    c.q.line.shift(); c.q.line.forEach(queueWalk); c.q = null; c.basket = []; leave(c);
  }

  // ---------------- staff on the floor ----------------
  function staffAtCounter(i) { if (i === 0) return true; return R.staffA.some(a => a.till === i && !a.away); } // the owner always runs till 0
  function syncStaff() {
    // one actor per staff member on shift; the best at the till run tills 1..n, the rest restock and clean
    const want = S.staff.filter(present);
    R.staffA = R.staffA.filter(a => want.includes(a.s));
    for (const s of want) if (!R.staffA.find(a => a.s === s)) { const [dx, dy] = door(); R.staffA.push({ s, x: dx + 0.5, y: dy + 0.5, path: [], task: null, t: rnd() * 5, wait: 0 }); }
    const counters = R.queues.length, order_ = R.staffA.slice().sort((a, b) => payScore(b.s) - payScore(a.s));
    R.staffA.forEach(a => { const i = order_.indexOf(a); a.till = i + 1 < counters ? i + 1 : -1; });
  }
  function staffTick(a, dt) {
    if (a.path.length) return;
    if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0 && a.task) { a.task.done(); a.task = null; a.away = false; } return; }
    const s = a.s, sp = 1 / spdMul(s), auto = has(s, 'autostock');
    const lowSlot = th => { let best = null, bv = th; for (const f of S.fixtures) for (const sl of f.slots) { if (!sl.pid || sl.pid === 'coffee' || sl.cooking) continue; const fill = sl.items.length / FX[f.type].cap; if (fill < bv && backCount(sl.pid) > 0) { bv = fill; best = { f, sl, fill }; } } return best; };
    const restock = (best, wait) => { if (!walkTo(a, frontOf(best.f), null)) return false;
      a.task = { done: () => { const k = restockSlot(best.f, best.sl, true); if (!k) return; const st = stOf(s); st.stock += k; gainXp(s, 1); if (auto && best.fill < 0.3) st.auto += k;
        const br = (TR[s.trait] || {}).breakage; if (br && rnd() < br && best.sl.items.length) { best.sl.items.pop(); st.broke++; S.today.broke = (S.today.broke || 0) + 1; S.today.brokeV = (S.today.brokeV || 0) + P[best.sl.pid].cost; } } };
      a.wait = wait; return true; };
    if (a.till > 0) {
      const q = R.queues[a.till];
      // auto restock: with nobody waiting, slip out and refill a nearly empty shelf
      if (auto && q && !q.line.length) { const best = lowSlot(0.3); if (best && restock(best, 1.2 * sp)) { a.away = true; return; } }
      const b = q && behindOf(q.f).find(([x, y]) => inside(x, y)); if (b && (Math.floor(a.x) !== b[0] || Math.floor(a.y) !== b[1])) { a.x = b[0] + 0.5; a.y = b[1] + 0.5; } return;
    }
    // clean litter first, then the emptiest slot that has stock waiting (auto restock: nearly empty ones first, twice as fast)
    if (S.litter.length) { const l = S.litter[0]; if (walkTo(a, [[Math.floor(l.x), Math.floor(l.y)], [Math.floor(l.x) + 1, Math.floor(l.y)], [Math.floor(l.x), Math.floor(l.y) + 1]], null)) { a.task = { done: () => { if (S.litter.includes(l)) { S.litter = S.litter.filter(x => x !== l); stOf(s).clean++; gainXp(s, 1); } } }; a.wait = 1.5 * sp; return; } }
    const best = auto ? lowSlot(0.3) : lowSlot(0.1);
    if (best && restock(best, 2 * sp * (auto ? 0.5 : 1))) return;
    if (!a.path.length && rnd() < 0.01) { const cells = []; for (let y = 0; y < S.H; y++) for (let x = 0; x < S.W; x++) if (free(x, y)) cells.push([x, y]); walkTo(a, [pick(cells)], null); }
  }

  // ---------------- movement ----------------
  const SPEED = 0.42; // tiles per game minute
  function step(a, dt) {
    if (!a.path || !a.path.length) return true;
    const [tx, ty] = a.path[0], gx = tx + 0.5, gy = ty + 0.5, dx = gx - a.x, dy = gy - a.y, d = Math.hypot(dx, dy), s = SPEED * dt * (a.fast || 1);
    if (dx || dy) { a.dir = dx - dy; a.back = dx + dy < -0.01; }
    if (d <= s) { a.x = gx; a.y = gy; a.path.shift(); if (!a.path.length && a.then) { const f = a.then; a.then = null; f(); } return !a.path.length; }
    a.x += dx / d * s; a.y += dy / d * s; return false;
  }

  // ---------------- clock ----------------
  function tick(dtMin) {
    if (!S || R.ended) return;
    const close = S.open24 ? CLOSE24 : CLOSE;
    const hr0 = Math.floor(S.minute / 60); S.minute += dtMin; if (Math.floor(S.minute / 60) !== hr0) emit('hour', {});
    // deliveries
    for (const t of S.transit.slice()) if (t.at <= abs()) { let n = 0; for (const pid in t.items) { addBack(pid, t.items[pid], S.day); n += t.items[pid]; } S.transit = S.transit.filter(x => x !== t); emit('toast', { text: CM.t('truck', n) }); emit('truck', {}); }
    // cooking
    for (const f of S.fixtures) for (const sl of f.slots) if (sl.cooking && S.minute >= sl.cookDone) { for (let i = 0; i < sl.cooking; i++) sl.items.push(S.day); sl.cooking = 0; emit('toast', { text: CM.t('cooked', CM.pname(sl.pid)) }); }
    syncStaff();
    // arrivals
    if (S.minute < close - 20) {
      const b = CM.band(S.minute / 60), ev = S.event && CM.EVENTS.find(e => e.id === S.event), w = CM.WEATHER[S.weather];
      const variety = 0.55 + 0.45 * Math.min(1, carried().size / 16), atm = S.fixtures.some(f => f.type === 'atm') ? 1.1 : 1;
      const owl = (b === 5 && S.minute >= 1200 || b === 6) && skillOn('owl');
      let rate = CM.TRAFFIC[b] / 60 * (0.45 + S.rep / 100) * w.traffic * (ev && !ev.who ? ev.mul : 1) * (1 - rivalShare()) * variety * atm * (S.easy ? 1.12 : 1) * (promoOn() ? 1.05 : 1);
      if (owl) { stOf(owl.s).owl += rate * 0.15 * dtMin; rate *= 1.15; }
      R.spawnAcc += rate * dtMin; while (R.spawnAcc >= 1) { R.spawnAcc -= 1; spawn(); }
    } else if (!R.closing) { R.closing = true; emit('toast', { text: CM.t('closing') }); }
    // customers
    for (const c of R.cust) {
      c.t += dtMin;
      if (c.state === 'browse') { c.wait -= dtMin; if (c.wait <= 0) { c.state = 'shop'; nextWant(c); } continue; }
      if (c.state === 'queue') {
        step(c, dtMin); if (!c.path.length) c.wait += dtMin; // patience only runs while standing in line
        const qi = R.queues.indexOf(c.q);
        if (c.q && c.q.line[0] === c && !c.path.length && staffAtCounter(qi)) {
          const a = qi > 0 ? R.staffA.find(x => x.till === qi) : null, helper = qi === 0 && R.staffA.find(x => x.till < 0);
          const per = a ? 0.55 / payScore(a.s) : helper ? 0.5 / (has(helper.s, 'fastpay') ? 1.3 : 1) : ownerPer(); // a clerk on the floor bags for the owner
          c.payT += dtMin; if (c.payT >= 0.6 + per * c.basket.length) pay(c, a);
        } else if (c.wait > c.patience * (c.q && c.q.line[0] === c ? 2 : 1)) { dbg('patience'); reason('wait'); cmp('wait:'); c.sat -= 25; say(c, 'wait'); for (const b of c.basket) lost(b.pid, 1); S.today.walk = (S.today.walk || 0) + 1; leave(c, true); }
        continue;
      }
      step(c, dtMin);
    }
    if (!S.today.queueHint && (S.day >= 2 || S.minute >= 480) && S.day - (S.queueHintDay || -9) >= 3 && R.queues.length === 1 && R.queues[0].line.length >= R.queues[0].spots.length - 1) { S.today.queueHint = true; S.queueHintDay = S.day; emit('toast', { text: CM.t(S.cash >= FX.counter.price + 3000 ? 'queue_hint' : 'queue_hint2'), long: true }); }
    R.cust = R.cust.filter(c => !c.gone);
    for (const a of R.staffA) { a.t += dtMin; step(a, dtMin); staffTick(a, dtMin); }
    // closing: nobody new comes in; anyone still inside 30 game minutes after closing time (stuck in a corner, or waiting on an unstaffed till) is let out
    if (R.closing && S.minute >= close + 30 && R.cust.length) { for (const c of R.cust) { for (const b of c.basket || []) { if (b.pid !== 'coffee') addBackExp(b.pid, b.exp); else addBack('coffee', 1, S.day); } c.basket = []; c.gone = true; } R.cust = []; }
    if (R.closing && !R.cust.length && S.minute >= close) endDay();
  }
  function rivalShare() { if (!S.rival.open) return 0; const pi = priceIndex(); return clamp(0.2 + (pi - 1) * 0.9 - (S.rep - 50) / 150 + (S.rival.promo ? 0.15 : 0) - (S.promo && S.promo.day === S.day ? 0.05 : 0), 0.04, 0.5); }
  // one-day sale: 20% off one product, NT$500 for flyers; draws a few more people in and that product sells more
  const PROMO_COST = 500;
  function promo(pid) { if (S.promo || R.ended || S.clear[pid]) return 'promo_busy'; if (S.cash < PROMO_COST) return 'no_money'; S.cash -= PROMO_COST; flow('promo', -PROMO_COST);
    S.promo = { pid, day: S.day, old: S.prices[pid] }; S.prices[pid] = Math.max(P[pid].cost + 1, Math.round(P[pid].price * 0.8)); emit('toast', { text: CM.t('promo_on', CM.pname(pid), S.prices[pid]) }); return null; }
  const promoOn = pid => S.promo && S.promo.day === S.day && (!pid || S.promo.pid === pid);
  // scouting the rival (NT$300): their prices against yours, today's share, whether they run a sale tomorrow, and where you are dearer
  const SCOUT_COST = 300;
  function scout() { if (!S.rival.open) return { err: 'scout_closed' }; if (S.cash < SCOUT_COST) return { err: 'no_money' }; S.cash -= SCOUT_COST; flow('scout', -SCOUT_COST);
    const dear = [...carried()].filter(p => S.prices[p] > P[p].price * 1.1).sort((a, b) => S.prices[b] / P[b].price - S.prices[a] / P[a].price).slice(0, 4);
    return { share: rivalShare(), mine: priceIndex(), theirs: S.rival.promo ? 0.9 : 1, promoTmr: !!S.rival.promoTmr, dear }; }
  // decoration: floor and wall colour schemes (looks only), NT$1,500 to repaint
  function setTheme(i) { if ((S.theme || 0) === i) return null; if (S.cash < 1500) return 'no_money'; S.cash -= 1500; flow('upgrade', -1500); S.theme = i; return null; }
  function priceIndex() { const c = [...carried()].filter(p => !S.clear[p]); if (!c.length) return 1; let s = 0; for (const p of c) s += S.prices[p] / P[p].price; return s / c.length; }

  // ---------------- end of day ----------------
  function endDay() {
    R.ended = true;
    const d = S.today, waste = { n: 0, cost: 0 }, exp = e => e <= S.day;
    // fresh-food keeper: 40% of today's expiring fresh food goes to staff at cost instead of the bin
    const keeper = S.staff.find(s => has(s, 'fresh') && s.shift !== 'off' && s.trainDay !== S.day);
    const bin = (pid, n) => { let w = n; if (keeper && FRESH(pid)) { const k = Math.round(n * 0.4); if (k) { S.cash += k * P[pid].cost; flow('clearance', k * P[pid].cost); stOf(keeper).fresh += k; w -= k; } } waste.n += w; waste.cost += w * P[pid].cost; };
    const exps = {};
    for (const f of S.fixtures) for (const sl of f.slots) { const keep = []; for (const e of sl.items) { if (exp(e)) exps[sl.pid] = (exps[sl.pid] || 0) + 1; else keep.push(e); } sl.items = keep; }
    for (const pid in S.back) { const keep = []; for (const e of S.back[pid]) { if (exp(e)) exps[pid] = (exps[pid] || 0) + 1; else keep.push(e); } S.back[pid] = keep; }
    for (const pid in exps) bin(pid, exps[pid]);
    if (d.broke) { waste.n += d.broke; waste.cost += d.brokeV || 0; }
    // staff: tiredness, warm-welcome reputation, training done (half pay on a course day; the wage rise starts tomorrow)
    const half = new Map();
    for (const s of S.staff) {
      const worked = s.shift !== 'off' && s.trainDay !== S.day, st = stOf(s);
      st.energy0 = s.energy; const drain = worked ? (30 - s.sta * 4) * (has(s, 'owl') && s.shift === 'eve' ? 0.4 : 1) : 0;
      s.energy = clamp(Math.round(s.energy - drain + (worked ? 10 : 45)), 0, 100); st.energy = s.energy; st.worked = worked;
      if (worked && has(s, 'greeter')) S.rep = clamp(S.rep + 2, 0, 100);
      if (s.trainDay === S.day) { half.set(s, round10(s.wage / 2)); s.trainDay = null; const k = s.trainStat || 'spd'; s[k] = Math.min(5, s[k] + 1); st.trained = k; s.trainStat = null; if (s.lvl < 5) levelUp(s); }
    }
    const wages = S.staff.reduce((a, s) => a + (half.has(s) ? half.get(s) : s.wage), 0), power = S.fixtures.reduce((a, f) => a + FX[f.type].power, 0) + (S.open24 ? 600 : 0), rent = S.easy ? CM.START.easyRent : CM.START.rent;
    S.cash -= wages + power + rent; flow('rent', -rent); flow('wages', -wages); flow('power', -power);
    S.debtDays = S.cash < 0 ? (S.debtDays || 0) + 1 : 0;
    const clr = (d.flow.clearance || 0), training = -(d.flow.training || 0), mkt = -((d.flow.promo || 0) + (d.flow.scout || 0)); // flyers and scouting
    const gross = d.rev - d.cogs, net = gross - wages - power - rent - waste.cost + d.fees - training - mkt;
    const soldN = Object.values(d.sold).reduce((a, b) => a + b, 0);
    const rep = {
      day: S.day, rev: d.rev, cogs: d.cogs, gross, wages, power, rent, waste: waste.cost, wasteN: waste.n, fees: d.fees, training, mkt, net, cust: d.cust, sat: d.cust ? d.satSum / d.cust : 0,
      missed: Object.entries(d.missed).sort((a, b) => b[1] - a[1]).slice(0, 4), best: Object.entries(d.sold).sort((a, b) => b[1] - a[1]).slice(0, 5),
      complaints: Object.entries(d.complaints).sort((a, b) => b[1] - a[1]).slice(0, 3), cash: S.cash, repV: S.rep, goals: [],
      cmp: Object.entries(d.cmp || {}).sort((a, b) => b[1] - a[1]).slice(0, 3), lostN: d.lostN || 0, lostV: d.lostV || 0, shelfOut: d.shelfOut || 0, soldN, walk: d.walk || 0, clr,
      staff: S.staff.map(s => Object.assign({ name: s.name, lvl: s.lvl, id: s.id }, stOf(s))), back0: S.back.coffee ? S.back.coffee.length : 0 };
    for (const g of CM.GOALS) if (g.day === S.day) { const ok = g.test(S); S.goals[g.day] = ok; rep.goals.push({ text: CM.nm(g), ok }); }
    S.history.push({ day: S.day, rev: d.rev, net, cust: d.cust, gross, cogs: d.cogs, waste: waste.cost, fixed: wages + power + rent, training, fees: d.fees, sold: Object.assign({}, d.sold), rv: Object.assign({}, d.rv || {}), flow: Object.assign({}, d.flow), startCash: d.startCash, cash: S.cash });
    if (S.history.length > 30) S.history.shift();
    S.lastSold = Object.assign({}, d.sold); S.lastMissed = Object.assign({}, d.missed);
    // tomorrow
    S.eventLeft = Math.max(0, S.eventLeft - 1); if (!S.event) S.eventLeft = 0; if (!S.eventLeft) S.event = null;
    if (!S.event && S.day >= 2 && rnd() < 0.3) { const e = pick(CM.EVENTS); S.eventTmr = e.id; } else S.eventTmr = S.event;
    rep.tmrWeather = S.weatherTmr; rep.tmrEvent = S.eventTmr && S.eventTmr !== S.event ? S.eventTmr : null;
    rep.flow = Object.assign({}, d.flow); rep.startCash = d.startCash; rep.repStart = d.repStart; rep.reasons = Object.assign({}, d.reasons); rep.debtDays = S.debtDays;
    rep.bankrupt = S.debtDays >= 3; rep.final = S.day >= CM.START.days || rep.bankrupt;
    rep.rivalSoon = S.day + 1 === CM.RIVAL.day;
    // festival coming: tell the player 1-3 days ahead, with a suggested order
    const fz = CM.FESTIVALS.find(f => f.day - S.day >= 1 && f.day - S.day <= 3); if (fz) rep.fest = { id: fz.id, inDays: fz.day - S.day, sugg: festSuggest(fz, S.day + 1) };
    R.report = rep; S.report = rep; emit('report', { rep });  // kept in the save so a reload shows the same report instead of closing twice
  }
  function nextDay() {
    const eve = S.staff.filter(s => s.shift === 'eve' && s.trainDay !== S.day); // last night's evening crew does the night fill
    S.day++; S.minute = OPEN; S.today = blankDay(); S.weather = S.weatherTmr; S.weatherTmr = rollWeather();
    if (S.eventTmr && S.eventTmr !== S.event) { const e = CM.EVENTS.find(x => x.id === S.eventTmr); S.event = e.id; S.eventLeft = e.days; if (e.weather) S.weather = e.weather; }
    S.eventTmr = null;
    if (S.day >= CM.RIVAL.day && !S.rival.open) { S.rival.open = true; emit('toast', { text: CM.t('rival_open', CM.nm(CM.RIVAL)), long: true }); }
    // the rival's sale days are decided a day ahead, so scouting can see tomorrow's; your own one-day sale ends
    S.rival.promo = S.rival.open && (S.rival.promoTmr != null ? S.rival.promoTmr : rnd() < 0.15); S.rival.promoTmr = rnd() < 0.15;
    if (S.promo && S.promo.day < S.day) { if (!S.clear[S.promo.pid]) S.prices[S.promo.pid] = S.promo.old; S.promo = null; }
    if (S.rival.promo) emit('toast', { text: CM.t('rival_promo', CM.nm(CM.RIVAL)) });
    if (S.day - (S.poolDay || 1) >= 3) { S.candidates = rollCandidates(); S.poolDay = S.day; }
    S.litter = S.litter.slice(0, 3); S.today.startCash = S.cash; S.today.repStart = S.rep;
    // festivals: announce, then mark leftovers down the day after
    for (const f of CM.FESTIVALS) { const dd = festOn(f, S.day);
      if (dd === -2 || dd === -1) emit('toast', { text: CM.t('fest_soon', f.icon, CM.nm(f), -dd, f.pids.map(CM.pname).join('、'), festSuggest(f, S.day)), long: true });
      if (dd === 0) emit('toast', { text: CM.t('fest_today', f.icon, CM.nm(f), f.pids.map(CM.pname).join('、')), long: true });
      if (dd === 1) for (const pid of f.pids) if (backCount(pid) + onShelf(pid) + inTransit(pid) > 0) { S.clear[pid] = 1; S.prices[pid] = Math.round(P[pid].price * 0.5); emit('toast', { text: CM.t('fest_after', CM.nm(f), CM.pname(pid)), long: true }); } }
    for (const pid in S.clear) if (!backCount(pid) && !onShelf(pid) && !inTransit(pid)) { delete S.clear[pid]; S.prices[pid] = P[pid].price; }
    // the morning truck (orders placed yesterday) arrives at 6:00 via tick()
    R.report = null; S.report = null; resetRuntime();
    for (const t of S.transit.slice()) if (t.at <= abs()) { for (const pid in t.items) addBack(pid, t.items[pid], S.day); S.transit = S.transit.filter(x => x !== t); } // the morning truck came before opening
    const extra = Math.round(eve.reduce((a, s) => a + s.spd * 15 * effOf(s), 0)), fill = openingFill(15 + extra);
    S.nightFill = { n: fill.n, top: fill.top, extra: Math.min(extra, Math.max(0, fill.top - 15)) };
    const un = Object.keys(S.back).filter(pid => S.back[pid].length && !slotsFor(pid).length && P[pid].kind !== 'coffee');
    emit('toast', { text: CM.t('opened') + (fill.n ? ' ' + CM.t('night_fill', fill.n) + (S.nightFill.extra ? CM.t('night_fill_staff', S.nightFill.extra) : '') : '') });
    if (un.length) emit('toast', { text: CM.t('unshelved', un.map(p => CM.pname(p) + ' ' + backCount(p)).join('、')), long: true });
  }
  CM.assets = s => { let v = s.cash; for (const f of s.fixtures) { v += FX[f.type].price * 0.5; for (const sl of f.slots) if (sl.pid && sl.pid !== 'coffee') v += sl.items.length * P[sl.pid].cost; } for (const pid in s.back) v += s.back[pid].length * P[pid].cost; return Math.round(v); };

  // ---------------- save ----------------
  function save() { try { const snap = JSON.parse(JSON.stringify(S)); for (const c of R.cust) for (const b of c.basket || []) { if (b.pid === 'coffee') continue; (snap.back[b.pid] || (snap.back[b.pid] = [])).push(b.exp); snap.back[b.pid].sort((x, y) => x - y); }
    for (const c of R.cust) for (const b of c.basket || []) if (b.pid === 'coffee') (snap.back.coffee || (snap.back.coffee = [])).push(NEVER);
    localStorage.setItem('cm_save', JSON.stringify(snap)); return true; } catch (e) { return false; } }
  // older saves: staff had a single 0-2 "skill" grade; fill in the newer fields
  function migrate(s) {
    s.clear = s.clear || {}; s.seen = s.seen || {}; s.newItem = s.newItem || {}; s.poolDay = s.poolDay || s.day; if (!s.check) s.check = { fx: 1, order: 1, price: 1, staff: 1, open: 1 };
    const up = x => { if (x.spd == null) { const g = x.skill || 0; Object.assign(x, { sta: 3, spd: 2 + g, frd: 3, lvl: 1, xp: 0, skills: [], pend: 0, energy: 100, trait: 'none' }); delete x.skill; } };
    s.staff.forEach(up); s.candidates.forEach(up); for (const k of ['soldout', 'cmp', 'st', 'rv']) if (!s.today[k]) s.today[k] = {};
  }
  function load() { try { const s = JSON.parse(localStorage.getItem('cm_save')); if (!s || s.v !== 1) return null; S = s; migrate(S); S.staff.forEach(x => { x.wage = wageOf(x); }); resetRuntime(); return S; } catch (e) { return null; } }
  const hasSave = () => !!localStorage.getItem('cm_save');

  CM.sim = { newGame, load, save, hasSave, tick, nextDay, get S() { return S; }, R, cellsOf, frontOf, behindOf, door, outside, canPlace, addFixture, sellFixture, moveFixture,
    restockSlot, restockAll, restockable, backTotal, setSlot, cook, order, addFlow: flow, backCount, onShelf, inTransit, carried, rivalShare, priceIndex, perDay, festSuggest, festNear, OPEN, NEVER, free, inside,
    wageOf, spdMul, effOf, coverage, skillPicks, learn, train, trainCost, has, FRESH, target, suggestQty, orderBudget, yestSold, wageAfterTrain, reroll, promo, promoOn, scout, setTheme, PROMO_COST, SCOUT_COST,
    cleanAll() { const n = S.litter.length; S.litter = []; S.rep = clamp(S.rep + Math.min(3, n * 0.3), 0, 100); return n; },
    hire(c) { if (!c || c.hired || S.staff.length >= 4) return false; c.hired = true; const tr = TR[c.trait] || {};
      const s = makeStaff(Object.assign({}, c, { hired: undefined, shift: tr.eveOnly ? 'eve' : S.staff.filter(x => x.shift === 'day').length <= S.staff.filter(x => x.shift === 'eve').length ? 'day' : 'eve' }));
      s.skills = (c.skills || []).slice(); s.wage = wageOf(s); S.staff.push(s); return true; },
    fire(s) { S.staff = S.staff.filter(x => x !== s); R.staffA = R.staffA.filter(a => a.s !== s); },
    setShift(s, sh) { if (sh !== 'off' && (TR[s.trait] || {}).eveOnly && sh === 'day') return false; s.shift = sh; return true; },
    clean(l) { S.litter = S.litter.filter(x => x !== l); S.rep = clamp(S.rep + 0.6, 0, 100); },
    closeTime: () => S.open24 ? CLOSE24 : CLOSE };
})();
