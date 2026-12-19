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
    ['milk',      '鮮奶',     'Fresh milk',    'fridge', 22, 40, 4, 3, 1],
    ['beer',      '啤酒',     'Beer',          'fridge', 28, 50, 0, 12, 5],
    ['onigiri',   '飯糰',     'Rice ball',     'chill',  14, 30, 1, 3, 1],
    ['bento',     '便當',     'Lunch box',     'chill',  45, 85, 1, 3, 1],
    ['sandwich',  '三明治',   'Sandwich',      'chill',  18, 35, 2, 3, 1],
    ['salad',     '沙拉',     'Salad',         'chill',  25, 55, 1, 3, 4],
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
    ['bread',     '麵包',     'Bread',         'shelf',  14, 30, 3, 3, 1],
    ['umbrella',  '雨傘',     'Umbrella',      'shelf',  45, 99, 0, 6, 2],
    ['tissues',   '面紙',     'Tissues',       'shelf',  12, 25, 0, 12, 4],
    ['batteries', '電池',     'Batteries',     'shelf',  35, 69, 0, 6, 7],
    ['newspaper', '報紙',     'Newspaper',     'rack',   7,  15, 1, 3, 1],
    ['magazine',  '雜誌',     'Magazine',      'rack',   45, 90, 7, 6, 5]];
  CM.PRODUCTS = {}; CM.PORDER = [];
  for (const [id, zh, en, kind, cost, price, life, pack, day] of P) { CM.PRODUCTS[id] = { id, zh, en, kind, cost, price, life, pack, day }; CM.PORDER.push(id); }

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
    atm:     { zh: '提款機',   en: 'ATM',           size: 1, kind: 'atm',    slots: 0, cap: 0, price: 20000, power: 60,  day: 8 }};
  CM.FIX_ORDER = ['shelf', 'fridge', 'chiller', 'freezer', 'hot', 'coffee', 'rack', 'counter', 'plant', 'trash', 'atm'];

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
  CM.START = { cash: 60000, rent: 2000, wage: 900, days: 30, rep: 50 };
  CM.GOALS = [ // checked at the end of the day
    { day: 7, zh: '第 7 天結束時現金達 NT$65,000', en: 'Have NT$65,000 cash at the end of day 7', test: s => s.cash >= 65000 },
    { day: 14, zh: '第 14 天結束時口碑達 60', en: 'Reach 60 reputation by the end of day 14', test: s => s.rep >= 60 },
    { day: 30, zh: '第 30 天結束時總資產達 NT$180,000', en: 'Total assets of NT$180,000 by the end of day 30', test: s => CM.assets(s) >= 180000 }];

  CM.T = {
    zh: {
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
        '客人會排隊結帳。隊伍太長就到「擺設」加一台收銀台，再雇店員來顧。地上有垃圾記得點一下清掉。',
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
      leave_title: '離開遊戲？', leave_text: '進度已自動存檔，下次可以「繼續經營」。', leave: '離開', day_start: '第 {0} 天開門了（1× 速度）', ghost_hint: '移動滑鼠或點店裡的地板選位置'
    },
    en: {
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
        'Customers line up to pay. If the line gets long, add a second checkout in Layout and hire a clerk for it. Click litter on the floor to clean it.',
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
      leave_title: 'Leave the game?', leave_text: 'Your progress is saved; use Continue next time.', leave: 'Leave', day_start: 'Day {0} is open (1× speed)', ghost_hint: 'Move the mouse or tap the floor to pick a spot'
    }};
  CM.lang = (localStorage.getItem('cm_lang') || 'zh');
  CM.t = (k, ...a) => { let s = (CM.T[CM.lang] || CM.T.zh)[k]; if (s === undefined) s = CM.T.zh[k] !== undefined ? CM.T.zh[k] : k; if (typeof s === 'string') a.forEach((v, i) => { s = s.replace('{' + i + '}', v); }); return s; };
  CM.pname = id => CM.PRODUCTS[id][CM.lang] || CM.PRODUCTS[id].zh;
  CM.nm = o => o[CM.lang] || o.zh;
  CM.money = n => 'NT$' + Math.round(n).toLocaleString('en-US');
})();
