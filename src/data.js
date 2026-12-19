/* Game data: products, fixtures, customer types, weather, events, staff names, UI text (zh / en). */
window.CM = window.CM || {};
(function () {
  // ---- products. kind = which fixture holds it; cost / price in NT$; life = days it keeps (0 = never expires, hot food expires the same night);
  // case = order pack size; day = first day it can be ordered
  const P = [
    // id,        zh,        en,              kind,    cost, price, life, case, day
    ['water',     '礦泉水',   'Mineral water', 'fridge', 9,  20, 0, 12, 1],
    ['greentea',  '綠茶',     'Green tea',     'fridge', 12, 25, 0, 12, 1],
    ['milktea',   '奶茶',     'Milk tea',      'fridge', 15, 30, 0, 12, 1],
    ['cola',      '可樂',     'Cola',          'fridge', 14, 30, 0, 12, 1],
    ['sports',    '運動飲料', 'Sports drink',  'fridge', 15, 30, 0, 12, 3],
    ['milk',      '鮮奶',     'Fresh milk',    'fridge', 22, 40, 4, 1, 1],
    ['beer',      '啤酒',     'Beer',          'fridge', 28, 50, 0, 12, 5],
    ['onigiri',   '飯糰',     'Rice ball',     'chill',  14, 30, 1, 1, 1],
    ['bento',     '便當',     'Lunch box',     'chill',  45, 85, 1, 1, 1],
    ['sandwich',  '三明治',   'Sandwich',      'chill',  18, 35, 2, 1, 1],
    ['salad',     '沙拉',     'Salad',         'chill',  25, 55, 1, 1, 4],
    ['teaegg',    '茶葉蛋',   'Tea egg',       'hot',    5,  13, 0, 10, 1],
    ['bun',       '肉包',     'Meat bun',      'hot',    12, 25, 0, 10, 2],
    ['oden',      '關東煮',   'Oden',          'hot',    20, 45, 0, 10, 6],
    ['coffee',    '咖啡',     'Coffee',        'coffee', 12, 45, 0, 50, 1],   // stock = coffee beans, sold by the cup
    ['icecream',  '冰淇淋',   'Ice cream',     'frozen', 15, 35, 0, 12, 2],
    ['popsicle',  '冰棒',     'Popsicle',      'frozen', 8,  20, 0, 12, 2],
    ['chips',     '洋芋片',   'Potato chips',  'shelf',  18, 35, 0, 12, 1],
    ['cookies',   '餅乾',     'Cookies',       'shelf',  20, 40, 0, 12, 1],
    ['noodles',   '泡麵',     'Cup noodles',   'shelf',  16, 32, 0, 12, 1],
    ['chocolate', '巧克力',   'Chocolate',     'shelf',  15, 30, 0, 12, 3],
    ['candy',     '水果糖',   'Fruit candy',   'shelf',  8,  18, 0, 12, 1],
    ['bread',     '麵包',     'Bread',         'shelf',  14, 30, 3, 1, 1],
    ['umbrella',  '雨傘',     'Umbrella',      'shelf',  45, 99, 0, 6, 2],
    ['tissues',   '面紙',     'Tissues',       'shelf',  12, 25, 0, 12, 4],
    ['batteries', '電池',     'Batteries',     'shelf',  35, 69, 0, 6, 7],
    ['newspaper', '報紙',     'Newspaper',     'rack',   7,  15, 1, 1, 1],
    ['magazine',  '雜誌',     'Magazine',      'rack',   45, 90, 7, 6, 5],
    // festival goods (day 99 = only around their festival, see CM.FESTIVALS): dearer to buy, sell hugely for a few days, then hardly at all
    ['giftchoc',  '巧克力禮盒', 'Chocolate gift box', 'shelf', 70, 120, 0, 6, 99],
    ['zongzi',    '粽子',     'Rice dumpling', 'chill',  28, 50, 3, 1, 99],
    ['mooncake',  '月餅',     'Mooncake',      'shelf',  34, 60, 0, 6, 99]];
  CM.PRODUCTS = {}; CM.PORDER = [];
  for (const [id, zh, en, kind, cost, price, life, pack, day] of P) { CM.PRODUCTS[id] = { id, zh, en, kind, cost, price, life, pack, day }; CM.PORDER.push(id); }

  // ---- festivals (30-day calendar, compressed): their goods can be ordered from 3 days before; demand builds 2 days before, peaks on the day,
  // collapses the day after (leftovers are marked down to half price automatically). boost = extra demand for ordinary goods in the same window.
  CM.FESTIVALS = [
    { id: 'valentine', day: 8, zh: '情人節', en: "Valentine's Day", pids: ['giftchoc'], boost: { chocolate: 2.2, magazine: 1.3 }, icon: '💝' },
    { id: 'dragon', day: 16, zh: '端午節', en: 'Dragon Boat Festival', pids: ['zongzi'], boost: { greentea: 1.4, sports: 1.4 }, icon: '🐉' },
    { id: 'moon', day: 24, zh: '中秋節', en: 'Mid-Autumn Festival', pids: ['mooncake'], boost: { beer: 1.8, cola: 1.4, chips: 1.4 }, icon: '🥮' }];
  for (const f of CM.FESTIVALS) for (const id of f.pids) CM.PRODUCTS[id].fest = f;
  CM.festFactor = dd => dd < -2 ? 0 : dd === -2 ? 0.35 : dd === -1 ? 0.7 : dd === 0 ? 1 : dd === 1 ? 0.12 : 0.04;
  // can it be ordered / shelved on this day? festival goods: from 3 days before the festival (and while any are left)
  CM.avail = (id, day) => { const p = CM.PRODUCTS[id]; return p.fest ? day >= p.fest.day - 3 && day <= p.fest.day : p.day <= day; };

  // ---- staff: three stats (1-5), a level (1-5) with experience, one inborn trait (good and bad side), skills picked on level-up
  CM.TRAITS = {
    none:    { zh: '沒有特別', en: 'Nothing special', dz: '—', de: '—' },
    quick:   { zh: '手腳快但粗心', en: 'Quick but careless', dz: '速度 +25%；補貨時 6% 機率摔壞 1 件（算報廢）', de: 'Speed +25%; 6% chance to break 1 item when restocking (counts as waste)', spd: 1.25, breakage: 0.06 },
    kind:    { zh: '親切但慢', en: 'Friendly but slow', dz: '在班時客人滿意度 +15%；結帳 −15%', de: 'Customers +15% satisfaction on their shift; checkout −15%', sat: 11, pay: 0.85 },
    nightp:  { zh: '夜型人', en: 'Night person', dz: '晚班效率 +30%；早班 −20%', de: 'Evening shift +30%; day shift −20%', eve: 1.3, day: 0.8 },
    student: { zh: '學生打工', en: 'Student', dz: '薪水 −30%；只能排晚班；經驗 +50%', de: 'Wage −30%; evening shift only; +50% experience', wage: 0.7, eveOnly: true, xp: 1.5 },
    vet:     { zh: '老手', en: 'Veteran', dz: '從 2 級起跳、帶 1 個技能；薪水 +15%', de: 'Starts at level 2 with one skill; wage +15%', wage: 1.15 }};
  CM.TRAIT_ORDER = ['none', 'none', 'quick', 'kind', 'nightp', 'student', 'vet'];
  CM.SKILLS = {
    fastpay:   { zh: '快手結帳', en: 'Fast checkout', icon: '⚡', dz: '結帳速度 +20%（在旁幫忙裝袋也快 30%）；排隊滿了客人會再等一下，在班時客人多等 30% 才走', de: 'Checkout +20% faster (bagging for the owner 30% faster); when the line is full people wait a moment instead of leaving; customers wait 30% longer' },
    autostock: { zh: '自動補架', en: 'Auto restock', icon: '🧺', dz: '所有店員都會補低於 30% 的貨架；有這個技能的低於一半就補、快一倍，顧收銀台沒客人時也會去補', de: 'Every clerk refills shelves below 30%; with this skill from half down, twice as fast, even slipping away from an empty till' },
    barista:   { zh: '咖啡師', en: 'Barista', icon: '☕', dz: '在班時每杯咖啡省 20% 豆子；咖啡漲價 5 元內客人不會嫌貴', de: 'Coffee uses 20% fewer beans; up to +NT$5 on coffee without losing customers' },
    fresh:     { zh: '鮮食管家', en: 'Fresh-food keeper', icon: '🍙', dz: '17 點後當天到期的鮮食自動打 7 折；打烊時 4 成到期鮮食以進價出清（不算報廢）', de: 'After 17:00 fresh food expiring today is 30% off; at closing 40% of expiring fresh food is sold off at cost instead of wasted' },
    greeter:   { zh: '親切招呼', en: 'Warm welcome', icon: '😊', dz: '在班時客人滿意度 +10%；有上班的日子口碑額外 +2', de: 'Customers +10% satisfaction on their shift; +2 reputation each day they work' },
    owl:       { zh: '夜貓子', en: 'Night owl', icon: '🦉', dz: '排晚班不會累；20–6 點來客 +15%', de: 'No fatigue on the evening shift; +15% customers 20:00–6:00' }};
  CM.XPN = [0, 50, 130, 210, 290]; // experience needed to go from level n to n+1
  CM.staffSpeed = s => 0.7 + 0.15 * s.spd; // x1.15 at speed 3

  // ---- fixtures. size = tiles along its long side (depth is always 1); slots = product kinds it holds, cap = items per slot;
  // price = buy cost, power = daily electricity; flip = sprite drawn facing the other way (so every sprite's front faces lower-right at rot 0)
  CM.FIXTURES = {
    shelf:   { zh: '貨架',     en: 'Shelf',         size: 2, kind: 'shelf',  slots: 3, cap: 12, price: 3000,  power: 0,   day: 1 },
    fridge:  { zh: '飲料冰箱', en: 'Drinks fridge', size: 2, kind: 'fridge', slots: 3, cap: 12, price: 8000,  power: 150, day: 1 },
    chiller: { zh: '鮮食冷藏櫃', en: 'Fresh chiller', size: 2, kind: 'chill', slots: 3, cap: 8, price: 9000,  power: 150, day: 1 },
    freezer: { zh: '冰櫃',     en: 'Freezer',       size: 2, kind: 'frozen', slots: 2, cap: 12, price: 7000,  power: 120, day: 2 },
    hot:     { zh: '熱食保溫櫃', en: 'Hot food case', size: 1, kind: 'hot',  slots: 2, cap: 10, price: 6000,  power: 100, day: 1 },
    coffee:  { zh: '咖啡機',   en: 'Coffee machine', size: 1, kind: 'coffee', slots: 1, cap: 0, price: 12000, power: 80,  day: 1 },
    rack:    { zh: '書報架',   en: 'News rack',     size: 1, kind: 'rack',   slots: 2, cap: 10, price: 2000,  power: 0,   day: 1 },
    counter: { zh: '收銀台',   en: 'Checkout',      size: 2, kind: 'counter', slots: 0, cap: 0, price: 10000, power: 30,  day: 1 },
    plant:   { zh: '盆栽',     en: 'Potted plant',  size: 1, kind: 'decor',  slots: 0, cap: 0, price: 800,   power: 0,   day: 1, rep: 1 },
    trash:   { zh: '回收站',   en: 'Recycling bins', size: 1, kind: 'decor', slots: 0, cap: 0, price: 1500,  power: 0,   day: 1, litter: 0.5 },
    atm:     { zh: '提款機',   en: 'ATM',           size: 1, kind: 'atm',    slots: 0, cap: 0, price: 20000, power: 60,  day: 8 },
    // sizes: a small one-cell shelf and a long three-cell one (same goods as the shelf)
    shelf_s: { zh: '小貨架',   en: 'Small shelf',   size: 1, kind: 'shelf',  slots: 2, cap: 8,  price: 1800,  power: 0,   day: 1 },
    shelf_l: { zh: '長貨架',   en: 'Long shelf',    size: 3, kind: 'shelf',  slots: 4, cap: 12, price: 4200,  power: 0,   day: 1 },
    // little helpers: what they do is written on the button
    cat:     { zh: '招財貓',   en: 'Lucky cat',     size: 1, kind: 'decor', slots: 0, cap: 0, price: 2800,  power: 0,   day: 1, limit: 1, traffic: 0.04 },
    sample:  { zh: '試吃台',   en: 'Tasting table', size: 1, kind: 'decor', slots: 0, cap: 0, price: 2500,  power: 0,   day: 1, limit: 1 }};
  // what each decor piece does, shown in the layout palette and the fixture panel
  CM.FX_NOTE = {
    plant:  { zh: '每盆：滿意度 +2、垃圾少 15%（最多 3 盆）', en: 'Each: +2 satisfaction, 15% less litter (up to 3)' },
    trash:  { zh: '垃圾少一半（可疊加）', en: 'Halves litter (stacks)' },
    cat:    { zh: '來客 +4%（限 1 隻）', en: '+4% customers (one only)' },
    sample: { zh: '新品（上架 3 天內）多賣 4 成（限 1 台）', en: 'New items (first 3 days) sell 40% more (one only)' } };
  CM.FIX_ORDER = ['shelf', 'shelf_s', 'shelf_l', 'fridge', 'chiller', 'freezer', 'hot', 'coffee', 'rack', 'counter', 'plant', 'trash', 'cat', 'sample', 'atm'];

  // ---- customers. hours = arrival weight per time band [6-9, 9-12, 12-14, 14-17, 17-20, 20-24, 0-6];
  // tol = how far over the usual price they still buy; patience = game minutes they wait in the queue; likes = product weights
  CM.CUSTOMERS = {
    salaryman: { zh: '上班族', en: 'Office worker', hours: [5, 1, 2, 1, 4, 2, 0.3], tol: 1.25, patience: 24, n: [1, 3],
      likes: { coffee: 6, onigiri: 5, sandwich: 3, bento: 3, greentea: 3, newspaper: 3, beer: 3, noodles: 1, milktea: 1, batteries: 0.5, umbrella: 1 } },
    student:   { zh: '學生', en: 'Student', hours: [3, 0.5, 1, 5, 3, 1, 0.2], tol: 1.05, patience: 30, n: [1, 3],
      likes: { milktea: 5, chips: 4, cola: 4, icecream: 4, popsicle: 3, chocolate: 3, onigiri: 2, bun: 2, teaegg: 2, magazine: 1, cookies: 2, sports: 2 } },
    grandma:   { zh: '阿嬤', en: 'Grandma', hours: [5, 4, 1, 2, 1, 0.2, 0], tol: 1.0, patience: 42, n: [1, 3],
      likes: { bread: 5, milk: 5, newspaper: 4, teaegg: 3, tissues: 3, water: 2, bun: 2, cookies: 1, candy: 1 } },
    worker:    { zh: '工人', en: 'Builder', hours: [3, 1, 5, 2, 2, 0.5, 0.2], tol: 1.15, patience: 21, n: [1, 3],
      likes: { bento: 6, sports: 5, teaegg: 3, water: 3, coffee: 2, bun: 3, oden: 2, beer: 2, noodles: 2 } },
    kid:       { zh: '小朋友', en: 'Kid', hours: [0.5, 0.5, 0.5, 5, 2, 0.2, 0], tol: 1.0, patience: 18, n: [1, 2],
      likes: { candy: 6, icecream: 5, popsicle: 5, chocolate: 4, chips: 3, cola: 2, cookies: 2 } },
    ol:        { zh: '上班族小姐', en: 'Office lady', hours: [4, 1, 4, 1, 3, 1, 0.1], tol: 1.2, patience: 27, n: [1, 3],
      likes: { salad: 5, coffee: 5, sandwich: 4, milktea: 3, greentea: 3, oden: 2, chocolate: 2, magazine: 2, tissues: 1, umbrella: 1 } },
    owl:       { zh: '夜貓族', en: 'Night owl', hours: [0.2, 0.3, 0.3, 0.5, 2, 5, 4], tol: 1.3, patience: 27, n: [1, 3],
      likes: { noodles: 6, cola: 4, chips: 4, beer: 4, oden: 3, batteries: 1, coffee: 2, magazine: 1, onigiri: 2 } }};
  CM.CUST_ORDER = Object.keys(CM.CUSTOMERS);
  // customers per game hour by time band, before reputation / weather / rival
  CM.TRAFFIC = [20, 13, 20, 14, 19, 11, 4];
  CM.band = h => { h = ((h % 24) + 24) % 24; return h < 6 ? 6 : h < 9 ? 0 : h < 12 ? 1 : h < 14 ? 2 : h < 17 ? 3 : h < 20 ? 4 : 5; };

  // ---- weather: traffic multiplier and per-product demand multipliers
  CM.WEATHER = {
    sunny: { icon: '☀️', zh: '晴天', en: 'Sunny', traffic: 1, mods: {} },
    hot:   { icon: '🥵', zh: '炎熱', en: 'Hot', traffic: 1, mods: { water: 1.8, sports: 2, greentea: 1.5, cola: 1.6, icecream: 2.6, popsicle: 2.8, beer: 1.5, oden: 0.4, bun: 0.6, coffee: 0.8 } },
    rain:  { icon: '🌧️', zh: '下雨', en: 'Rain', traffic: 0.8, mods: { umbrella: 12, noodles: 1.4, oden: 1.4, icecream: 0.5, popsicle: 0.5, tissues: 1.5 } },
    cold:  { icon: '🥶', zh: '寒流', en: 'Cold', traffic: 0.9, mods: { oden: 2.4, bun: 1.8, teaegg: 1.6, coffee: 1.5, milktea: 1.3, noodles: 1.5, icecream: 0.3, popsicle: 0.2, beer: 0.7 } }};

  // ---- random events (a day or a few). who = customer type boosted; mul = its traffic multiplier
  CM.EVENTS = [
    { id: 'sports_day', zh: '附近學校運動會：下午學生特別多', en: 'School sports day nearby: lots of students this afternoon', who: 'student', mul: 2.5, days: 1 },
    { id: 'site',       zh: '對面工地開工：工人連續幾天會來買午餐', en: 'Construction starts across the street: builders come for lunch for a few days', who: 'worker', mul: 2.4, days: 4 },
    { id: 'match',      zh: '晚上有棒球轉播：夜貓族和啤酒需求大增', en: 'Big baseball game tonight: night owls and beer sell well', who: 'owl', mul: 2.2, days: 1, mods: { beer: 2.5, chips: 1.8 } },
    { id: 'fair',       zh: '廟口市集：今天整天人潮多', en: 'Temple fair down the road: busy all day', who: null, mul: 1.5, days: 1 },
    { id: 'typhoon',    zh: '颱風來襲：人少，但雨傘、泡麵、水會被搶購', en: 'Typhoon: few customers, but umbrellas, noodles and water fly off the shelves', who: null, mul: 0.5, days: 1, weather: 'rain', mods: { umbrella: 3, noodles: 3, water: 3, batteries: 4, bread: 2 } },
    { id: 'payday',     zh: '發薪日：上班族比較捨得花錢', en: 'Payday: office workers spend more', who: 'salaryman', mul: 1.6, days: 1, tol: 0.15 }];

  CM.STAFF_NAMES = { zh: ['小美', '阿傑', '小芸', '阿凱', '佩佩', '小宇', '阿芳', '志明', '春嬌', '小安'], en: ['Mia', 'Jay', 'Yun', 'Kai', 'Pei', 'Yu', 'Fang', 'Ming', 'Joy', 'Ann'] };
  CM.RIVAL = { zh: '星光超商', en: 'StarLite Mart', day: 8 };
  // decoration colour schemes: a wash over the floor and walls (sw = swatch on the button)
  CM.THEMES = [
    { zh: '原色', en: 'Original', sw: '#efe3c8' },
    { zh: '暖陽', en: 'Sunny', sw: '#f4c27a', floor: 'rgba(255,170,80,0.16)', wall: 'rgba(255,190,110,0.22)' },
    { zh: '薄荷', en: 'Mint', sw: '#9fd8c0', floor: 'rgba(120,200,170,0.15)', wall: 'rgba(110,200,170,0.26)' },
    { zh: '夜藍', en: 'Night blue', sw: '#8ea0d8', floor: 'rgba(90,110,190,0.14)', wall: 'rgba(80,100,190,0.28)' },
    { zh: '櫻花', en: 'Blossom', sw: '#f2b8c6', floor: 'rgba(240,150,170,0.13)', wall: 'rgba(240,150,180,0.24)' }];
  CM.START = { cash: 60000, rent: 2000, wage: 900, days: 30, rep: 50, easyRent: 1500 };
  CM.GOALS = [ // checked at the end of the day
    { day: 7, zh: '第 7 天結束時現金達 NT$65,000', en: 'Have NT$65,000 cash at the end of day 7', test: s => s.cash >= 65000 },
    { day: 14, zh: '第 14 天結束時口碑達 60', en: 'Reach 60 reputation by the end of day 14', test: s => s.rep >= 60 },
    { day: 30, zh: '第 30 天結束時總資產達 NT$180,000', en: 'Total assets of NT$180,000 by the end of day 30', test: s => CM.assets(s) >= 180000 }];

  CM.T = {
    zh: {
      promo: '特價', promo_tag: '今日特價', promo_hint: '一天一項：打 8 折、印傳單 NT$500。這項會多賣約 3 成，來客也多一點，還能抵掉對手一些客人；明天自動恢復原價。', promo_used: '今天的特價已經用掉了', promo_busy: '今天已經有特價了（一天一項）', promo_on: '📣 今日特價：{0} NT${1}，傳單已發', f_promo: '特價傳單', f_scout: '偵查對手', f_mkt: '傳單／偵查',
      theme: '配色', theme_ok: '店面換成「{0}」配色', cal_title: '30 天行事曆', cal_legend: '💝🐉🥮 節慶（前 3 天起可訂節慶商品，黃底）· 🏆 目標檢查日 · 🏪 對手開幕', cal_window: '{0}備貨期', cal_from: '第 {0} 天起可訂',
      scout: '偵查對手', scout_btn: '派人去看 {0}', scout_what: '看對手今天搶走多少客人、價格比較，以及明天會不會特價', scout_closed: '對手還沒開幕（第 8 天）', scout_share: '今天被搶走的客人：{0}', scout_idx: '價格指數：你 {0}／對手 {1}（100 = 建議價）', scout_promo_yes: '⚠️ 對手明天要特價：可以在「價格」排一天特價抵銷', scout_promo_no: '對手明天沒有特價', scout_dear: '你比建議價貴 1 成以上', scout_ok: '你的價格不比對手貴，主要差在口碑和缺貨',
      filled: '補滿', loss_goal_ok: '流失率 {0}%，{1}目標 ≤{2}% ✓ 做得好！', loss_goal_no: '流失率 {0}%，{1}目標 ≤{2}%（看看上面的抱怨和缺貨）', lvl_easy: '新手', lvl_std: '標準', not_carried: '另有 {0} 件是店裡沒賣的商品（不算流失；常被問的可以考慮上架）',
      th_maze: '結帳要繞好遠', r_maze: '要繞一大圈才能結帳', fix_maze: '→ 把擋在門口和收銀台之間的家具移開',
      cost_week: '新的一週：{0} 類進貨變貴、{1} 類變便宜（看「訂貨」上方）', cost_now: '本週進價', cost_next: '下週進價', cost_flat: '持平', cost_tmr: '明天起生效',
      joke_valentine: '💝 單身的店員默默把巧克力禮盒擺得更整齊了。', joke_dragon: '🐉 今天的粽子比客人還早到。', joke_moon: '🥮 有人問烤肉醬……我們只有月餅和可樂。',
      hidden_name: '傳說店員 阿神', task_done: '任務完成：{0}，獎金 +{1}', tasks: '今日任務',
      task_pay: '今天結帳 {0} 位客人', task_stock: '補貨上架 {0} 件（你或店員）', task_lunch: '午餐 11–14 點架上不斷貨', task_item: '賣出{1} {0} 件', task_rep: '打烊時口碑 ≥ {0}', task_clean: '整天地上垃圾不超過 3 處',
      auto_ordered: '🤖 自動進貨：明早到 {0} 件，NT${1}', auto_order: '每晚 21 點自動補到目標量', auto_order_on: '開啟自動進貨：每晚 21 點依目標量和預算下單', auto_order_off: '已關閉自動進貨',
      auto_clear: '17 點後，當天到期的鮮食自動打 7 折（減少報廢）',
      lay_empty: '這個範本還是空的', lay_bad: '這個範本現在擺不下（家具不同或會擋路），已保持原樣', layouts: '範本', lay_save: '存成範本', lay_load: '套用範本', lay_saved: '已存成範本 {0}', lay_loaded: '已套用範本 {0}', lay_missing: '（範本裡的 {0} 你現在沒有）',
      cheat_no: '沒有這個密技', cheat_used: '這個密技已經用過了', cheat_cash: '💰 十萬元從天而降……街坊議論紛紛（口碑 −20）', cheat_cat: '🐱 一隻招財貓出現在店裡（口碑 −5）', cheat_cat_has: '店裡已經有招財貓了', cheat_ding: '🔔 叮咚～歡迎光臨！', code_ph: '輸入密技…', code_go: '輸入', cheated: '（用了密技）',
      fx_limit: '這個只能擺一個', fx_size: '{0} 格 · {1} 層 · 每層 {2}',
      match_ok: '{0}很適合：{1}高 +10%', match_no: '{0}看{1}（目前 {2}，4 以上 +10%）', match_alt: '比較適合{0}',
      buy_diff: '進價差（週波動／急件）', f_task: '任務獎金', f_cheat: '密技',
      eff_title: '小道具與店面', eff_cat: '招財貓：多來約 {0} 位客人', eff_sample: '試吃台：新品多賣約 {0} 件', eff_plant: '盆栽：少掉約 {0} 處垃圾', eff_range_ok: '品項多樣（{0} 類）：來客 +5%、滿意度 +3', eff_range_no: '上架 {0} 類（6 類以上有來客加成）', eff_maze: '動線繞路 ×{0}：客人不太高興', eff_markdown: '即期鮮食打折賣出 {0} 件', eff_impulse: '收銀台旁的商品被順手多買 {0} 件',
      rival_line: '{0} 今天搶走 {1} 的客人', scout_hot: '對手今天主打', scout_band: '（比建議價便宜約 1 成，你這幾項會少賣一點）',
      you: '你的店', grocer: '老街雜貨', standing: '街區排名（總資產）', rival_end_win: '{0} 縮短了營業時間，店長說要「重新思考經營方向」。', rival_end_lose: '{0} 宣布在街尾再開一家分店……下個月見真章！',
      title_S: '🌟 巷口傳奇', title_A: '🏅 人氣店長', title_B: '👍 稱職店長', title_C: '📘 見習店長', title_D: '🧹 還在打工',
      flow_ok: '動線順暢', flow_bad: '動線繞路 ×{0}', flow_tip: '從門口走到收銀台要繞多遠；超過 1.6 倍客人會不高興。門口和收銀台旁的商品賣得比較好（+20%）。', near_tag: '黃金位置', near_tip: '靠近門口或收銀台：這裡的商品銷量 +20%，收銀台旁的還會被排隊的客人順手買',
      title: '巷口小舖', subtitle: 'Corner Mart · 懷舊便利商店經營', new_game: '開新店', cont: '繼續經營', lang: 'English',
      day: '第 {0} 天', cash: '現金', rep: '口碑', order: '訂貨', prices: '價格', build: '擺設', staff: '員工', report: '報表', menu: '選單',
      close: '關閉', ok: '確定', cancel: '取消', save: '存檔', saved: '已存檔', quit_title: '回標題畫面',
      back: '倉庫', shelf: '架上', transit: '在途', cost: '進價', price: '售價', life: '保存', qty: '訂購量', total: '合計', place_order: '下單（明早 6 點到貨）',
      express: '急件（2 小時到，進價 ×1.5）', ordered: '已下單：{0} 件，NT${1}', express_ok: '急件已下單：2 小時後到貨', no_money: '現金不夠',
      days_n: '{0} 天', no_exp: '—', today_eat: '當天',
      sugg: '建議價', margin: '毛利', sold_y: '昨日售出', price_hint: '價格越低客人越多、口碑越好；太貴的話客人會放回去。',
      build_hint: '點選家具放到店裡；R 旋轉，右鍵或 Esc 取消。點店裡的家具可以移動或賣掉。', rotate: '旋轉', move: '移動', sell: '賣掉（退 50%）',
      cant_place: '這裡放不下', need_counter: '店裡至少要有一個收銀台', locked_day: '第 {0} 天解鎖', blocked_path: '這樣會擋住走道',
      slot_empty: '（空）', restock: '補貨', restock_all: '全部補滿', choose: '換商品', cook: '加熱', cooking: '加熱中…', no_back: '倉庫沒貨了', fill_from_back: '從倉庫補上 {0} 件',
      hire: '雇用', fire: '解雇', shift_day: '早班 6–15', shift_eve: '晚班 15–24', wage: '日薪', speed: '手腳', staff_hint: '店員會顧收銀台、自動補貨、打掃。沒有店員時由店長（你）顧收銀台，補貨要自己點。',
      skill: ['普通', '俐落', '超快'], candidates: '應徵者', your_staff: '你的店員', none_yet: '還沒有',
      rep_lbl: '口碑', weather_tmr: '明天天氣', event_tmr: '明天', end_day: '打烊結算', next_day: '開始第 {0} 天',
      revenue: '營業額', cogs: '已售商品成本', gross: '毛利', rent: '租金', wages: '薪水', power: '電費', waste: '過期報廢', fees: '其他收入', net: '本日淨利',
      customers: '來客數', sat: '平均滿意度', missed: '缺貨錯失', best: '暢銷商品', worst: '客人抱怨',
      c_missing: '沒有{0}', c_pricey: '{0}太貴了', c_wait: '排太久', c_dirty: '店裡好髒', c_happy: '買到了！',
      opened: '開門營業！', closing: '打烊時間到，正在結帳…', truck: '貨車到了：{0} 件進倉庫', expired: '{0} 件商品過期報廢', cooked: '{0} 熱好了',
      rival_open: '{0} 在對街開幕了！客人會被分走一些，要用價格和口碑贏回來。', rival_promo: '{0} 今天大促銷，客人變少了', rival_share: '對手分走',
      goal: '目標', goal_ok: '達成目標：{0}', goal_fail: '未達成目標：{0}', final: '30 天經營結束', grade: '評等', assets: '總資產', play_again: '再開一間',
      tut: ['歡迎來到巷口小舖！你剛頂下這間小店。每天 6:00 開門、24:00 打烊。',
        '點貨架或冰箱可以「補貨」或「換商品」。每天開門前，夜班會自動把倉庫的貨補上架；營業中賣完了，按右邊「全部補貨」一次補滿。',
        '倉庫的貨靠「訂貨」：明早 6 點到，急件 2 小時到但貴 50%。鮮食會過期，參考「日銷」別訂太多。咖啡也要訂咖啡豆。',
        '客人會排隊結帳，頭上的泡泡會告訴你他們在想什麼（太貴、沒貨、排太久）。隊伍一直很長，再加收銀台、雇店員；雇人前先看「員工」裡的固定成本和毛利，薪水每天都要付。',
        '打烊後有報表和現金流水。打烊時連續 3 天現金為負就會破產。30 天內把小店經營起來吧！'],
      tut_next: '下一步', tut_done: '開始營業',
      speed_lbl: ['暫停', '1×', '2×', '4×', '8×'], new_confirm: '開新店會覆蓋目前的存檔，確定嗎？', lang_btn: 'EN',
      litter: '垃圾', clean: '+1 口碑：清乾淨了', open24: '24 小時營業', h_open: '營業時間 6:00–24:00',
      fx_slots: '{0} 格 × {1} 件', fx_power: '電費 NT${0}/天', buy: '購買',
      backroom: '倉庫存貨', express_short: '急件', report_hist: '近日營收', loading: '載入中…',
      auto_filled: '夜班已把倉庫的貨補上架 {0} 件。', queue_hint: '排隊快滿了！到「擺設」加一台收銀台，再雇店員顧第二台，客人就不會排到走掉。',
      restock_all_btn: '全部補貨', go_order: '去訂貨', short_cash: '現金不足（差 {0}）', hired: '已雇用', fire_confirm: '確定解雇？', clear_all: '清除全部',
      est_daily: '日銷', over_warn: '量偏多，可能過期', coffee_note: '每杯用 1 份咖啡豆，豆子要訂貨', beans: '咖啡豆',
      cash_flow: '現金流水', cf_start: '開店現金', cf_end: '打烊現金', f_sales: '營業收入', f_orders: '進貨付款（含明天到貨）', f_fixtures: '購買家具', f_fxsold: '賣出家具', f_rent: '租金', f_wages: '薪水', f_power: '電費', f_fees: '提款手續費', f_upgrade: '店面升級',
      rep_change: '口碑 {0} → {1}', reasons_title: '影響口碑的原因', r_soldout: '架上賣完', r_notsold: '店裡沒賣', r_pricey: '嫌太貴', r_wait: '排隊太久', r_dirty: '店裡髒亂', r_happy: '很滿意',
      debt_warn: '⚠️ 現金是負的！打烊時連續 3 天現金為負就會破產。', bankrupt: '破產了…連續 3 天打烊時現金為負，小店只好收起來。',
      loaded_note: '已讀取 {0} 的存檔，遊戲暫停中。店裡的客人已離開，他們手上的商品已放回倉庫。',
      sound_on: '音效：開', sound_off: '音效：關', tap_again: '再點一次同一格就會放下', autosave_note: '每遊戲小時自動存檔', slot_change_note: '換商品時，原本架上的貨會退回倉庫，新商品會從倉庫補上。',
      new_title: '開新店？', confirm: '確定',
      net_note: '淨利只算「賣掉的商品」的進價；今天訂的貨（包括明天才到的）是在下方現金流水裡付的，不會算進今天淨利。',
      late_express: '22:00 後不能叫急件（來不及送）', closing_clock: '打烊中', queue_tip: '排隊 {0} 人！加一台收銀台並雇店員顧',
      no_day_shift: '⚠️ 早班（6–15）沒有店員', no_eve_shift: '⚠️ 晚班（15–24）沒有店員', go_order_all: '📦 倉庫空了：去訂貨', all_full: '貨架都是滿的',
      leave_title: '離開遊戲？', leave_text: '進度已自動存檔，下次可以「繼續經營」。', leave: '離開', day_start: '第 {0} 天開門了（1× 速度）', ghost_hint: '移動滑鼠或點店裡的地板選位置',
      // round 3
      th_pricey: '{0}太貴', th_missing: '沒有{0}', th_wait: '排太久了', th_dirty: '店裡好髒', th_new: '{0}新品不錯', th_happy: '買到了', th_grumble: '{0}有點貴',
      pack_adj: '箱裝 {0}：已調整為 {1}（多 {2} 件 +{3}）', shortage: '缺貨／快不夠', fill_target: '補到目標量', today_sold: '今日售', product: '商品', target_note: '目標量：近 3 日平均日銷 × 1.5 天 − 現有（鮮食最多 1 天份）；總額不超過近 3 日平均毛利 × 1.5', fill_cut: '已按預算上限 {0} 縮減建議量', fill_none: '存貨都夠，不用補', clean_all: '🧹 打掃（{0} 處垃圾）', cleaned: '打掃了 {0} 處垃圾，口碑回升', press_play: '準備好了就按上方 ▶ 開門營業', queue_hint2: '排隊快滿了！先雇一位店員在場幫忙裝袋（結帳快約 40%），有錢再加第二台收銀台。',
      out_order: '📦 {0} 格賣完、倉庫沒貨：去訂貨', unshelved: '未上架：{0}（點貨架「換商品」放上去）', night_fill: '夜班補上架 {0} 件', night_fill_staff: '（晚班店員多補 {0} 件）',
      paused_modal: '⏸ 面板開著時暫停', over_sugg: '建議 ≤ {0}',
      cmp_title: '客人抱怨 Top 3', lost_title: '缺貨與流失', lost_line: '想買沒買到 {0} 件（流失率 {1}%），錯失營收 {2}', walkout: '空手離開 {0} 人',
      fix_pricey: '→ 降價', fix_soldout: '→ 訂貨／補貨', fix_notsold: '→ 上架這項商品', fix_wait: '→ 加收銀台、雇店員', fix_dirty: '→ 撿垃圾、放回收站', fix_beans: '→ 訂咖啡豆',
      sale_n: '{0} 筆', sale_h: '{0} 點',
      // staff
      st_sta: '體力', st_spd: '速度', st_frd: '親和', st_lvl: 'Lv{0}', st_xp: '經驗 {0}/{1}', st_energy: '精神', st_trait: '特質', st_skills: '技能', st_noskill: '還沒有技能（升級時三選一）',
      shift_off: '休假', shift_train: '明天受訓', shift_train_now: '今日受訓中', train: '訓練', train_cost: '訓練 {0}', train_pick: '要加強哪一項？明天整天去上課（不上班、付半薪）；當天下班時該屬性 +1、升 1 級、可選新技能。', train_ok: '{0} 明天去受訓，課後升級', train_wage: '日薪 {0}→{1}', train_max: '已滿級',
      lvl_up: '{0} 升到 {1} 級！到「員工」選一個新技能', pick_skill: '⬆ 升級了！選一個技能：', learned: '{0} 學會了「{1}」',
      fixed_cost: '每日固定成本 {0}（租金 {1} ＋ 薪水 {2} ＋ 電費 {3}）', avg_gross: '近 {0} 日平均毛利 {1}', after_hire: '雇用後固定成本 {0}', cost_warn: '⚠️ 固定成本比毛利高，雇人前先確定生意夠',
      coverage: '本班覆蓋', cov_till: '收銀', cov_stock: '補貨', cov_serve: '服務', next_pool: '應徵者每 3 天換一批，下次：第 {0} 天', eve_only: '只能排晚班',
      wage_up: '日薪：每升 1 級 +8%，訓練加的屬性每點另加約 NT$45。', reroll: '🔄 換一組（每級一次）', cov_note: '店長固定顧第 1 台收銀；有店員在場會幫忙裝袋，或顧第 2 台以後的收銀台。補貨由不在收銀台的店員負責。', cov_line: '{0}（{1}）', cov_crew: '{0} 人：{1}', cov_owner: '只有店長', cov_tillp: '結帳速度 {0}', cov_bag: '{0} 幫忙裝袋', cov_till2: '{0} 顧第 2 台', cov_stockp: '補貨人力 {0}', cov_nostock: '沒人補貨（靠你和夜間補架）', cov_frd: '親和 {0}/5', trained_k: '🎓 受訓完成：{0} +1，升 Lv{1}', staff_rep: '👥 員工表現', st_day: '+{0} 經驗 · 精神 {1}%',
      c_fastpay: '快手結帳：留住 {0} 位差點排隊走掉的客人', c_autostock: '自動補架：從倉庫把 {0} 件補上快空的貨架', c_barista: '咖啡師：多賺 {0}（省豆 {1} 份）', c_fresh: '鮮食管家：少報廢 {0} 件',
      c_greeter: '親切招呼：{0} 位客人滿意度 +10%，口碑 +2', c_owl: '夜貓子：夜間多約 {0} 位客人', c_broke: '粗心：摔壞 {0} 件', c_tired: '太累了：效率只有 {0}%',
      f_training: '員工訓練', f_clearance: '鮮食員工價出清',
      // festivals / clearance
      fest_soon: '{0} {1}還有 {2} 天！{3}需求會大增，建議進貨約 {4} 件', fest_today: '{0} 今天是{1}！{2}賣最好的一天', fest_after: '{0}過了：剩下的{1}已自動 5 折清倉', clear_tag: '清倉', fest_tag: '節慶',
      // checklist / difficulty / panels
      check_title: '開店清單', ck_fx: '點店裡的貨架（不用進擺設）：補貨、換商品', ck_order: '「訂貨」：下明天的貨', ck_price: '「價格」：看看售價', ck_staff: '「員工」：看排班與成本', ck_open: '按 ▶ 開門營業', ck_next: '下一步：{0}', ck_hide: '收起',
      diff_title: '選擇難度', diff_text: '輕鬆：客人多一點、比較不嫌貴、鮮食多放 1 天、租金 1,500。標準：原本的挑戰。', diff_easy: '🌱 輕鬆（新手）', diff_std: '🏪 標準', easy_tag: '輕鬆',
      week_title: '近 7 日損益', wk_rev: '營業額', wk_gross: '毛利', wk_fixed: '租金＋薪水＋電費', wk_waste: '報廢', wk_net: '淨利', wk_cash: '現金 {0} → {1}（流水加總相符 ✓）', cat_title: '品類毛利排行（近 7 日）', go_price: '調價', yest: '昨日', gm: '毛利率', need_fest: '節慶商品要先放上貨架（點貨架「換商品」）'
    },
    en: {
      promo: 'Sale', promo_tag: 'On sale today', promo_hint: 'One item a day: 20% off plus NT$500 of flyers. It sells about 30% more, a few more people come in, and it wins back some customers from the rival; the price goes back tomorrow.', promo_used: "Today's sale is used", promo_busy: 'There is already a sale today (one a day)', promo_on: '📣 On sale today: {0} NT${1}; flyers are out', f_promo: 'Sale flyers', f_scout: 'Scouting', f_mkt: 'Flyers / scouting',
      theme: 'Colours', theme_ok: 'The shop is now "{0}"', cal_title: '30-day calendar', cal_legend: '💝🐉🥮 festivals (their goods can be ordered from 3 days before, yellow) · 🏆 goal check · 🏪 rival opens', cal_window: '{0} stock-up', cal_from: 'order from day {0}',
      scout: 'Scout the rival', scout_btn: 'Send someone {0}', scout_what: "See how many customers they take today, prices compared, and whether they run a sale tomorrow", scout_closed: 'The rival is not open yet (day 8)', scout_share: 'Customers lost to them today: {0}', scout_idx: 'Price index: you {0} / them {1} (100 = list price)', scout_promo_yes: '⚠️ They run a sale tomorrow: plan a one-day sale in Prices to answer it', scout_promo_no: 'No sale from them tomorrow', scout_dear: 'More than 10% over list', scout_ok: 'You are not dearer than them; the gap is reputation and empty shelves',
      filled: 'Full', loss_goal_ok: '{0}% lost; {1} goal ≤{2}% ✓ Well done!', loss_goal_no: '{0}% lost; {1} goal ≤{2}% (see the complaints and sold-out items above)', lvl_easy: 'beginner', lvl_std: 'standard', not_carried: '{0} more were things the shop doesn\'t sell (not counted; carry what people keep asking for)',
      th_maze: 'Long way to the till', r_maze: 'A long way round to pay', fix_maze: '→ move what stands between the door and the till',
      cost_week: 'A new week: {0} kinds of goods cost more, {1} cost less (see the top of Order)', cost_now: 'This week\'s cost', cost_next: 'Next week', cost_flat: 'flat', cost_tmr: 'from tomorrow',
      joke_valentine: '💝 The single clerk quietly straightens the chocolate boxes again.', joke_dragon: '🐉 The rice dumplings arrived before the customers did.', joke_moon: '🥮 Someone asked for barbecue sauce... we have mooncakes and cola.',
      hidden_name: 'Legendary clerk Ace', task_done: 'Task done: {0}, bonus +{1}', tasks: 'Today\'s tasks',
      task_pay: 'Check out {0} customers today', task_stock: 'Put {0} items out (you or staff)', task_lunch: 'No empty shelf over lunch (11–14)', task_item: 'Sell {0} {1}', task_rep: 'Reputation ≥ {0} at closing', task_clean: 'Never more than 3 litter all day',
      auto_ordered: '🤖 Auto order: {0} items arrive tomorrow, NT${1}', auto_order: 'Fill to target every night at 21:00', auto_order_on: 'Auto order on: every night at 21:00, within the budget', auto_order_off: 'Auto order off',
      auto_clear: 'After 17:00, fresh food expiring today is 30% off (less waste)',
      lay_empty: 'That slot is empty', lay_bad: 'That layout does not fit now (different furniture, or it would block the way); nothing moved', layouts: 'Layouts', lay_save: 'Save layout', lay_load: 'Use layout', lay_saved: 'Saved layout {0}', lay_loaded: 'Layout {0} in place', lay_missing: '(you no longer have: {0})',
      cheat_no: 'No such code', cheat_used: 'That code was used already', cheat_cash: '💰 NT$100,000 falls from the sky... the neighbours talk (reputation −20)', cheat_cat: '🐱 A lucky cat appears in the shop (reputation −5)', cheat_cat_has: 'There is already a lucky cat', cheat_ding: '🔔 Ding-dong, welcome!', code_ph: 'Enter a code…', code_go: 'Enter', cheated: '(codes used)',
      fx_limit: 'Only one of these', fx_size: '{0} cells · {1} tiers · {2} each',
      match_ok: 'Good fit for {0}: high {1}, +10%', match_no: '{0} wants {1} (now {2}; 4+ gives +10%)', match_alt: 'better on {0}',
      buy_diff: 'Cost difference (weekly swing / express)', f_task: 'Task bonuses', f_cheat: 'Codes',
      eff_title: 'Helpers and the shop', eff_cat: 'Lucky cat: about {0} more customers', eff_sample: 'Tasting table: about {0} more new items sold', eff_plant: 'Plants: about {0} less litter', eff_range_ok: 'Varied range ({0} kinds): +5% customers, +3 satisfaction', eff_range_no: '{0} kinds on sale (6+ brings more customers)', eff_maze: 'Long way round ×{0}: customers grumble', eff_markdown: '{0} expiring fresh items sold at a markdown', eff_impulse: '{0} impulse buys from displays by the till',
      rival_line: '{0} took {1} of the customers today', scout_hot: 'Their specials today', scout_band: '(about 10% under list; you sell a bit less of these)',
      you: 'Your shop', grocer: 'Old Lane Grocer', standing: 'The block\'s standings (total assets)', rival_end_win: '{0} cuts its opening hours; its manager speaks of "rethinking the business".', rival_end_lose: '{0} announces a second branch at the end of the street... see you next month!',
      title_S: '🌟 Corner legend', title_A: '🏅 Neighbourhood favourite', title_B: '👍 Solid manager', title_C: '📘 Manager in training', title_D: '🧹 Still a part-timer',
      flow_ok: 'Easy to walk', flow_bad: 'Long way round ×{0}', flow_tip: 'How far round the door-to-till walk is; over 1.6× annoys customers. Goods by the door and the till sell 20% more.', near_tag: 'Prime spot', near_tip: 'By the door or the till: goods here sell 20% more, and people in line grab things by the till',
      title: 'Corner Mart', subtitle: '巷口小舖 · a nostalgic convenience-store sim', new_game: 'New store', cont: 'Continue', lang: '中文',
      day: 'Day {0}', cash: 'Cash', rep: 'Reputation', order: 'Order', prices: 'Prices', build: 'Layout', staff: 'Staff', report: 'Reports', menu: 'Menu',
      close: 'Close', ok: 'OK', cancel: 'Cancel', save: 'Save', saved: 'Saved', quit_title: 'Title screen',
      back: 'Stock', shelf: 'Shelf', transit: 'Coming', cost: 'Cost', price: 'Price', life: 'Keeps', qty: 'Qty', total: 'Total', place_order: 'Order (arrives 6:00 tomorrow)',
      express: 'Express (2 h, cost ×1.5)', ordered: 'Ordered {0} items, NT${1}', express_ok: 'Express order: arrives in 2 hours', no_money: 'Not enough cash',
      days_n: '{0} d', no_exp: '—', today_eat: 'same day',
      sugg: 'Usual', margin: 'Margin', sold_y: 'Sold yesterday', price_hint: 'Lower prices bring more customers and reputation; too expensive and customers put it back.',
      build_hint: 'Pick furniture and place it; R rotates, right-click or Esc cancels. Click furniture in the store to move or sell it.', rotate: 'Rotate', move: 'Move', sell: 'Sell (50% back)',
      cant_place: "It doesn't fit there", need_counter: 'The store needs at least one checkout', locked_day: 'Unlocks on day {0}', blocked_path: 'That would block the aisle',
      slot_empty: '(empty)', restock: 'Restock', restock_all: 'Fill all', choose: 'Change', cook: 'Heat', cooking: 'Heating…', no_back: 'None left in stock', fill_from_back: 'Put {0} out from stock',
      hire: 'Hire', fire: 'Let go', shift_day: 'Day 6–15', shift_eve: 'Evening 15–24', wage: 'Daily wage', speed: 'Speed', staff_hint: 'Clerks run the checkout, restock shelves and clean. Without a clerk you (the owner) run the till and restock by hand.',
      skill: ['Steady', 'Quick', 'Lightning'], candidates: 'Applicants', your_staff: 'Your staff', none_yet: 'None yet',
      rep_lbl: 'Reputation', weather_tmr: "Tomorrow's weather", event_tmr: 'Tomorrow', end_day: 'Closing time', next_day: 'Start day {0}',
      revenue: 'Sales', cogs: 'Cost of goods sold', gross: 'Gross profit', rent: 'Rent', wages: 'Wages', power: 'Electricity', waste: 'Expired stock', fees: 'Other income', net: 'Net profit',
      customers: 'Customers', sat: 'Avg. satisfaction', missed: 'Missed (out of stock)', best: 'Best sellers', worst: 'Complaints',
      c_missing: 'No {0}?', c_pricey: '{0}? Too pricey', c_wait: 'This queue…', c_dirty: 'So messy', c_happy: 'Got it!',
      opened: "We're open!", closing: 'Closing time, cashing up…', truck: 'Delivery: {0} items into stock', expired: '{0} items expired', cooked: '{0} is ready',
      rival_open: '{0} opened across the street! It will take some customers: win them back with prices and reputation.', rival_promo: '{0} has a big sale today: fewer customers', rival_share: 'Rival takes',
      goal: 'Goal', goal_ok: 'Goal met: {0}', goal_fail: 'Goal missed: {0}', final: '30 days are up', grade: 'Grade', assets: 'Total assets', play_again: 'Open a new store',
      tut: ['Welcome to Corner Mart! You just took over this little shop. It opens at 6:00 and closes at 24:00.',
        'Click a shelf or fridge to Restock it or Change the product. Before opening, the night shift puts stock out by itself; when things sell out during the day, press "Restock all" on the right.',
        'Stock comes from Order: it arrives at 6:00 tomorrow, or in 2 hours by express for 50% more. Fresh food expires, so use the "Per day" column. Coffee needs beans too.',
        'Customers line up to pay; their thought bubbles tell you what they think (too pricey, sold out, waiting too long). If the line stays long, add a checkout and hire a clerk, but check fixed costs vs gross profit in Staff first: wages are paid every day.',
        'After closing you get a report with the cash flow. Three closings in a row with negative cash means bankruptcy. Build the shop up in 30 days!'],
      tut_next: 'Next', tut_done: 'Open the shop',
      speed_lbl: ['Pause', '1×', '2×', '4×', '8×'], new_confirm: 'A new store overwrites the current save. Continue?', lang_btn: '中',
      litter: 'Litter', clean: '+1 reputation: all clean', open24: 'Open 24 h', h_open: 'Open 6:00–24:00',
      fx_slots: '{0} slots × {1}', fx_power: 'Power NT${0}/day', buy: 'Buy',
      backroom: 'Stock room', express_short: 'Express', report_hist: 'Recent sales', loading: 'Loading…',
      auto_filled: 'The night shift put {0} items out from stock.', queue_hint: 'The line is almost full! Add a second checkout in Layout and hire a clerk to run it, so customers don\'t walk out.',
      restock_all_btn: 'Restock all', go_order: 'Order', short_cash: 'Not enough cash ({0} short)', hired: 'Hired', fire_confirm: 'Sure?', clear_all: 'Clear all',
      est_daily: 'Per day', over_warn: 'a lot: may expire', coffee_note: 'Each cup uses 1 portion of beans: order beans', beans: 'Coffee beans',
      cash_flow: 'Cash flow', cf_start: 'Cash at opening', cf_end: 'Cash at closing', f_sales: 'Sales', f_orders: 'Stock bought (incl. arriving tomorrow)', f_fixtures: 'Furniture bought', f_fxsold: 'Furniture sold', f_rent: 'Rent', f_wages: 'Wages', f_power: 'Electricity', f_fees: 'ATM fees', f_upgrade: 'Store upgrade',
      rep_change: 'Reputation {0} → {1}', reasons_title: 'What moved reputation', r_soldout: 'Sold out on the shelf', r_notsold: "Not sold here", r_pricey: 'Too pricey', r_wait: 'Waited too long', r_dirty: 'Messy floor', r_happy: 'Very happy',
      debt_warn: '⚠️ Cash is negative! Three closings in a row below zero and the shop goes bankrupt.', bankrupt: 'Bankrupt… cash was below zero at three closings in a row.',
      loaded_note: 'Loaded the save from {0}; the game is paused. Customers in the shop left and their items went back to stock.',
      sound_on: 'Sound: on', sound_off: 'Sound: off', tap_again: 'Tap the same spot again to place it', autosave_note: 'Saves automatically every game hour', slot_change_note: 'Changing a product sends the old goods back to stock and fills the new one from stock.',
      new_title: 'New store?', confirm: 'OK',
      net_note: 'Net profit only counts what the goods you sold cost. Stock bought today (including tomorrow\'s delivery) is paid in the cash flow below and isn\'t part of today\'s profit.',
      late_express: 'No express orders after 22:00 (too late to deliver)', closing_clock: 'Closing', queue_tip: '{0} in line! Add a checkout and hire a clerk for it',
      no_day_shift: '⚠️ Nobody on the day shift (6–15)', no_eve_shift: '⚠️ Nobody on the evening shift (15–24)', go_order_all: '📦 Stock room empty: order', all_full: 'Shelves are full',
      leave_title: 'Leave the game?', leave_text: 'Your progress is saved; use Continue next time.', leave: 'Leave', day_start: 'Day {0} is open (1× speed)', ghost_hint: 'Move the mouse or tap the floor to pick a spot',
      th_pricey: '{0}? Too pricey', th_missing: 'No {0}?', th_wait: 'This line…', th_dirty: 'So messy', th_new: 'New {0}, nice', th_happy: 'Got it', th_grumble: '{0} is a bit pricey',
      pack_adj: 'Case of {0}: rounded to {1} (+{2} items, +{3})', shortage: 'Out / running low', fill_target: 'Fill to target', today_sold: 'Today', product: 'Product', target_note: 'Target: 3-day average sales × 1.5 days − on hand (fresh food at most 1 day); total kept under 1.5 × the 3-day average gross profit', fill_cut: 'Cut to the budget of {0}', fill_none: 'Stock is enough; nothing to add', clean_all: '🧹 Clean up ({0} litter)', cleaned: 'Cleaned {0} litter; reputation up', press_play: 'When ready, press ▶ at the top to open', queue_hint2: 'The line is almost full! Hire a clerk to bag at the till first (about 40% faster), then add a second checkout when you can afford it.',
      out_order: '📦 {0} slots sold out, none in stock: order', unshelved: 'Not on a shelf: {0} (use Change on a shelf)', night_fill: 'The night shift put {0} items out', night_fill_staff: ' (evening clerks added {0})',
      paused_modal: '⏸ Paused while a panel is open', over_sugg: 'suggest ≤ {0}',
      cmp_title: 'Top 3 complaints', lost_title: 'Missed sales', lost_line: '{0} items wanted but not bought ({1}% lost), {2} of sales missed', walkout: '{0} left with nothing',
      fix_pricey: '→ lower the price', fix_soldout: '→ order / restock', fix_notsold: '→ put it on a shelf', fix_wait: '→ add a checkout, hire a clerk', fix_dirty: '→ pick up litter, add bins', fix_beans: '→ order coffee beans',
      sale_n: '{0} sales', sale_h: '{0}:00',
      st_sta: 'Stamina', st_spd: 'Speed', st_frd: 'Charm', st_lvl: 'Lv{0}', st_xp: 'XP {0}/{1}', st_energy: 'Energy', st_trait: 'Trait', st_skills: 'Skills', st_noskill: 'No skills yet (pick 1 of 3 on level-up)',
      shift_off: 'Day off', shift_train: 'Training tomorrow', shift_train_now: 'On a course today', train: 'Train', train_cost: 'Train {0}', train_pick: 'Which stat? Tomorrow is a course day (not in the shop, half pay); at closing that stat +1, +1 level and a new skill.', train_ok: '{0} trains tomorrow, levels up after', train_wage: 'wage {0}→{1}', train_max: 'Max level',
      lvl_up: '{0} reached level {1}! Pick a new skill in Staff', pick_skill: '⬆ Level up! Pick a skill:', learned: '{0} learned "{1}"',
      fixed_cost: 'Fixed cost per day {0} (rent {1} + wages {2} + power {3})', avg_gross: 'Avg. gross profit, last {0} days {1}', after_hire: 'Fixed cost after hiring {0}', cost_warn: '⚠️ Fixed costs are above gross profit: make sure trade is there before hiring',
      coverage: 'Shift coverage', cov_till: 'Till', cov_stock: 'Restock', cov_serve: 'Service', next_pool: 'New applicants every 3 days; next on day {0}', eve_only: 'Evenings only',
      wage_up: 'Wage: +8% per level, plus about NT$45 per stat point added by training.', reroll: '🔄 Other choices (once per level)', cov_note: 'The owner always runs till 1; a clerk on the floor bags for them, or runs till 2 and up. Clerks not at a till restock.', cov_line: '{0} ({1})', cov_crew: '{0} on shift: {1}', cov_owner: 'owner only', cov_tillp: 'checkout speed {0}', cov_bag: '{0} bags', cov_till2: '{0} on till 2', cov_stockp: 'restocking {0}', cov_nostock: 'nobody restocks (you and the night fill)', cov_frd: 'charm {0}/5', trained_k: '🎓 Course done: {0} +1, now Lv{1}', staff_rep: '👥 Staff', st_day: '+{0} XP · energy {1}%',
      c_fastpay: 'Fast checkout: kept {0} customers who nearly walked out of the line', c_autostock: 'Auto restock: refilled {0} items on nearly empty shelves', c_barista: 'Barista: {0} extra ({1} portions of beans saved)', c_fresh: 'Fresh-food keeper: {0} fewer items wasted',
      c_greeter: 'Warm welcome: {0} customers +10% satisfaction, +2 reputation', c_owl: 'Night owl: about {0} extra night customers', c_broke: 'Careless: broke {0} items', c_tired: 'Tired: working at {0}%',
      f_training: 'Staff training', f_clearance: 'Fresh food sold off to staff',
      fest_soon: '{0} {1} in {2} days! {3} will sell big: order about {4}', fest_today: "{0} It's {1}! The best day for {2}", fest_after: '{0} is over: leftover {1} marked down 50%', clear_tag: 'Clearance', fest_tag: 'Festival',
      check_title: 'Opening checklist', ck_fx: 'Click a shelf in the shop (not Layout): restock, change product', ck_order: 'Order: tomorrow\'s stock', ck_price: 'Prices: check them', ck_staff: 'Staff: shifts and costs', ck_open: 'Press ▶ to open', ck_next: 'Next: {0}', ck_hide: 'Hide',
      diff_title: 'Difficulty', diff_text: 'Easy: a few more customers, less fussy about prices, fresh food keeps 1 more day, rent 1,500. Standard: the full challenge.', diff_easy: '🌱 Easy', diff_std: '🏪 Standard', easy_tag: 'Easy',
      week_title: 'Last 7 days', wk_rev: 'Sales', wk_gross: 'Gross profit', wk_fixed: 'Rent + wages + power', wk_waste: 'Waste', wk_net: 'Net profit', wk_cash: 'Cash {0} → {1} (matches the daily cash flows ✓)', cat_title: 'Gross profit by category (7 days)', go_price: 'Prices', yest: 'Yest.', gm: 'Margin', need_fest: 'Put festival goods on a shelf first (Change on a shelf)'
    }};
  CM.lang = (localStorage.getItem('cm_lang') || 'zh');
  CM.t = (k, ...a) => { let s = (CM.T[CM.lang] || CM.T.zh)[k]; if (s === undefined) s = CM.T.zh[k] !== undefined ? CM.T.zh[k] : k; if (typeof s === 'string') a.forEach((v, i) => { s = s.replace('{' + i + '}', () => v); }); return s; };
  CM.pname = id => CM.PRODUCTS[id][CM.lang] || CM.PRODUCTS[id].zh;
  CM.nm = o => o[CM.lang] || o.zh;
  CM.money = n => 'NT$' + Math.round(n).toLocaleString('en-US');
})();
