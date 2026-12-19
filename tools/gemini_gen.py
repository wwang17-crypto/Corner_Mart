"""Generate the game art with the Gemini API into assets/ (one image per asset; existing files are skipped, so it can be stopped and resumed).
Style: hand-painted cozy look; the optional reference image tools/refs/village_style.png (not in git) is attached to every request.

Key:    ~/.config/gemini/api_key  (or GEMINI_API_KEY)
Usage:  python3 tools/gemini_gen.py --list              batches and what is still missing
        python3 tools/gemini_gen.py fixtures            one batch
        python3 tools/gemini_gen.py p_cola cust_kid     specific assets
        python3 tools/gemini_gen.py all                 everything missing
Options: --redo (regenerate existing)   --model NAME
Then:   python3 tools/build_assets.py"""
import base64, json, os, pathlib, sys, time, urllib.request, urllib.error

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
API = 'https://generativelanguage.googleapis.com/v1beta'
REF = ROOT / 'tools' / 'refs' / 'village_style.png'

STYLE = ('Art style: stylized hand-painted cozy game art like a polished isometric city-builder: warm rich colours, soft but well-defined painterly shading, '
         'chunky readable shapes, slightly exaggerated proportions, light from the top-left (NOT pixel art, NOT photo, NOT 3D render). '
         + ('Use the attached image only as the art STYLE reference (brushwork, colours, shading), not for its content. ' if REF.exists() else ''))
NOLOGO = ' No brand names, no logos, no readable text or letters anywhere (labels are plain colour shapes).'
SPRITE = (' ONE object only, centered with a small margin. Background: perfectly flat solid #00FF00 green, no ground, no shadow, no text. '
          'Do not use any green close to #00FF00 inside the object.' + NOLOGO)
TILE = ' Seamless tileable texture filling the whole square image edge to edge, flat even lighting, edges wrap perfectly. No objects, no border.' + NOLOGO

JOBS = {}
EXTRA_REFS = {}  # name -> more reference images from assets/ (stems)
def add(batch, name, prompt, ar='1:1'): JOBS[name] = (batch, prompt, ar)

# ---- store fixtures: front view from slightly above (about 30 degrees down), like furniture in a cozy management game
FX = (' A piece of convenience-store furniture in classic 2:1 isometric game view (like the reference): its long side runs from lower-left to upper-right '
      'and its FRONT (the side customers use) faces the lower-RIGHT; the left end side is visible.' + SPRITE)
FX1 = ' A piece of convenience-store furniture in classic 2:1 isometric game view (like the reference): its FRONT faces the lower-RIGHT.' + SPRITE
add('fixtures', 'fx_shelf', 'A low double-sided grocery gondola shelf unit, light wood and white metal, three EMPTY shelves, wider than tall.' + FX, '4:3')
add('fixtures', 'fx_fridge', 'A tall drinks refrigerator with two glass doors, white frame, softly lit EMPTY wire shelves inside, a little frost.' + FX, '3:4')
add('fixtures', 'fx_chiller', 'An open-front refrigerated display case for fresh food (rice balls, lunch boxes), chrome and white, three EMPTY tiers, cool blue light.' + FX, '4:3')
add('fixtures', 'fx_freezer', 'A low chest ice-cream freezer with sliding glass lid on top, white and pastel blue, EMPTY inside, wider than tall.' + FX, '4:3')
add('fixtures', 'fx_hot', 'A countertop hot-food warmer cabinet with glass front, warm orange light and a little steam, two EMPTY trays, on a small wooden counter.' + FX1, '4:3')
add('fixtures', 'fx_coffee', 'A self-service coffee machine on a small wooden counter with paper cups stacked beside it, a little steam.' + FX1, '3:4')
add('fixtures', 'fx_rack', 'A small wooden magazine and newspaper rack with three slanted EMPTY tiers.' + FX1, '3:4')
add('fixtures', 'fx_counter', 'A checkout counter with a cash register, a small card reader and a few candy jars, light wood front panel, wider than tall.' + FX, '16:9')
add('fixtures', 'fx_plant', 'A potted leafy indoor plant in a round ceramic pot.' + FX1, '3:4')
add('fixtures', 'fx_trash', 'A tidy recycling station: three small bins side by side with coloured lids.' + FX1, '4:3')
add('fixtures', 'fx_atm', 'A compact automated teller machine kiosk with a small screen and keypad, plain colours.' + FX1, '3:4')
add('fixtures2', 'fx_shelf_s', 'A small single-sided grocery shelf unit, light wood and white metal, three EMPTY shelves, about as wide as it is tall, compact.' + FX1, '3:4')
add('fixtures2', 'fx_shelf_l', 'A LONG double-sided grocery gondola shelf unit (half again as long as a normal one), light wood and white metal, three EMPTY shelves, much wider than tall.' + FX, '16:9')
add('fixtures2', 'fx_cat', 'A small wooden stand with a white Japanese beckoning lucky cat figurine (maneki-neko) raising one paw, red collar with a gold bell, a few gold coins at its feet.' + FX1, '3:4')
add('fixtures2', 'fx_sample', 'A small free-sample tasting table with a checked tablecloth, a tray of tiny snack cups with toothpicks and a little blank sign stand.' + FX1, '4:3')

# ---- floor and wall
add('tiles', 'floor_shop', 'Shop floor seen straight down: large square cream and pale beige vinyl tiles in a gentle checker pattern, subtle shine and scuffs.' + TILE)
add('tiles', 'wall_shop', 'Interior shop wall seen straight on: soft mint-cream painted wall with a light wooden wainscot panel along the bottom third.' + TILE)

# ---- products: inventory icons
PI = ' Inventory icon of a convenience-store product: a single item, front view slightly from above, bold readable silhouette even at 40px.' + SPRITE
for n, d in [('water', 'a clear plastic bottle of mineral water with a light blue cap and plain blue label'),
             ('greentea', 'a plastic bottle of cold green tea, green label with a tea leaf picture'),
             ('milktea', 'a plastic bottle of milk tea, caramel brown drink, beige label'),
             ('cola', 'a red aluminium soda can with plain white wave stripes'),
             ('sports', 'a plastic bottle of light blue sports drink with a white label'),
             ('milk', 'a small paper carton of fresh milk, white and blue with a cow-spots pattern'),
             ('beer', 'a golden aluminium beer can with a plain green band'),
             ('onigiri', 'a triangular rice ball wrapped in seaweed in a clear plastic wrapper'),
             ('bento', 'a rectangular lunch box with a clear lid showing rice, fried chicken, egg and vegetables'),
             ('sandwich', 'a triangular egg and ham sandwich in a clear plastic pack'),
             ('salad', 'a clear plastic bowl of fresh green salad with tomatoes and corn'),
             ('teaegg', 'two brown marbled tea eggs in a small paper cup, steaming'),
             ('bun', 'a fluffy white steamed meat bun, steaming'),
             ('oden', 'a paper cup of oden: skewers of fish cake, radish and tofu in broth, steaming'),
             ('coffee', 'a paper cup of hot coffee with a lid and a cardboard sleeve, steaming'),
             ('icecream', 'a vanilla and chocolate soft ice cream cone'),
             ('popsicle', 'a bright orange popsicle on a wooden stick'),
             ('chips', 'a puffy bag of potato chips, yellow and red bag'),
             ('cookies', 'a box of chocolate chip cookies with two cookies in front'),
             ('noodles', 'a cup of instant noodles with a paper lid, red and white cup'),
             ('chocolate', 'a chocolate bar half unwrapped from brown paper and foil'),
             ('bread', 'a soft milk bread loaf in a clear plastic bag'),
             ('umbrella', 'a folded clear plastic umbrella with a white handle'),
             ('tissues', 'a pack of soft tissues, pastel pink pack'),
             ('batteries', 'a blister pack of two AA batteries, plain orange and black'),
             ('newspaper', 'a folded newspaper with grey columns (no readable text)'),
             ('magazine', 'a glossy colourful magazine with a smiling cover photo shape (no readable text)'),
             ('candy', 'a small bag of colourful fruit candies'),
             ('giftchoc', 'a heart-shaped red gift box of chocolates tied with a pink ribbon'),
             ('zongzi', 'just two small pyramid-shaped rice dumplings wrapped in green bamboo leaves and tied with string, nothing else: no table, no stall, no sign, no ground'),
             ('mooncake', 'two round golden-brown baked mooncakes with a plain flower pattern pressed on top, one cut to show the filling')]:
    add('products', 'p_' + n, d.capitalize() + '.' + PI)

# ---- people: full body, standing, front view facing the viewer slightly to the left
PP = (' A single chibi character (big head, about 3 heads tall), full body standing, isometric game sprite: front three-quarter view, body and face turned toward the lower-LEFT, friendly cozy look, '
      'painted in the same style.' + SPRITE)
for n, d in [('owner', 'a cheerful young store owner in a green store apron over a white shirt, short black hair'),
             ('staff', 'a young part-time store clerk in a green store apron and cap, ponytail'),
             ('salaryman', 'an office worker in a grey suit and tie carrying a briefcase'),
             ('student', 'a high school student in a navy school uniform with a backpack'),
             ('grandma', 'a kind grandmother with grey hair in a bun, cardigan, carrying a cloth shopping bag'),
             ('worker', 'a construction worker in an orange vest, work boots and a yellow helmet'),
             ('kid', 'a small kid in a red t-shirt and shorts with a cap'),
             ('ol', 'a young office lady in a beige blazer and skirt with a small handbag'),
             ('owl', 'a sleepy night-owl young man in a hoodie with headphones around his neck')]:
    nm = ('npc_' if n in ('owner', 'staff') else 'cust_') + n
    add('people', nm, d.capitalize() + '.' + PP, '3:4')
    add('people_back', nm + '_b', 'The SAME character as in the second attached image, identical outfit, colours and proportions, but seen from BEHIND, '
        'walking away toward the upper-right (back three-quarter view, face not visible).' + SPRITE, '3:4'); EXTRA_REFS[nm + '_b'] = [nm]

# ---- title illustration
add('title', 'title_store', 'A cozy small corner convenience store on a quiet street corner at dusk, seen from across the street in 3/4 view: big bright glass front, '
    'warm light inside, shelves visible through the glass, a striped awning, a bicycle and a vending machine outside, a cat on the step, power lines and a purple-orange sky. '
    'The shop sign is a plain blank colour band with NO text.' + NOLOGO + ' Fill the whole image, no border.', '16:9')


def key():
    k = os.environ.get('GEMINI_API_KEY'); p = pathlib.Path.home() / '.config' / 'gemini' / 'api_key'
    if not k and p.exists(): k = p.read_text().strip()
    if not k: sys.exit('No API key: save it to %s (or set GEMINI_API_KEY)' % p)
    return k

def call(url, body=None, k=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None, headers={'Content-Type': 'application/json', 'x-goog-api-key': k})
    with urllib.request.urlopen(req, timeout=180) as r: return json.load(r)

def pick_model(k):
    ms = call(API + '/models?pageSize=1000', k=k).get('models', [])
    ms = [m['name'].split('/')[-1] for m in ms if 'image' in m['name'] and 'generateContent' in m.get('supportedGenerationMethods', []) and 'imagen' not in m['name']]
    if not ms: sys.exit('This key has no Gemini image model available')
    return sorted(ms, key=lambda n: ('preview' not in n, 'lite' not in n, 'flash' in n, n))[-1]

def existing(name): return [p for p in ASSETS.glob(name + '.*') if p.stem == name]

def gen(name, k, model):
    batch, prompt, ar = JOBS[name]
    refs = [{'inline_data': {'mime_type': 'image/png', 'data': base64.b64encode(REF.read_bytes()).decode()}}] if REF.exists() else []
    for f in EXTRA_REFS.get(name, []):
        q = existing(f)
        if q: refs = refs + [{'inline_data': {'mime_type': 'image/jpeg' if q[0].suffix == '.jpg' else 'image/png', 'data': base64.b64encode(q[0].read_bytes()).decode()}}]
    body = {'contents': [{'parts': refs + [{'text': STYLE + prompt}]}], 'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': ar}}}
    for attempt in range(4):
        try:
            r = call('%s/models/%s:generateContent' % (API, model), body, k)
            for part in r.get('candidates', [{}])[0].get('content', {}).get('parts', []):
                d = part.get('inlineData') or part.get('inline_data')
                if d:
                    for old in existing(name): old.unlink()
                    p = ASSETS / (name + '.png'); p.write_bytes(base64.b64decode(d['data']))
                    try:  # store as <=768 px JPG
                        from PIL import Image
                        im = Image.open(p).convert('RGB'); im.thumbnail((768, 768), Image.LANCZOS); im.save(ASSETS / (name + '.jpg'), quality=88); p.unlink(); p = ASSETS / (name + '.jpg')
                    except ImportError: pass
                    return p.name
            raise RuntimeError('no image in reply: ' + json.dumps(r)[:300])
        except urllib.error.HTTPError as e:
            msg = e.read().decode()[:300]
            if e.code in (429, 500, 503) and attempt < 3: time.sleep(20 * (attempt + 1)); continue
            raise RuntimeError('HTTP %d %s' % (e.code, msg))
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < 3: time.sleep(10); continue
            raise

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    redo = '--redo' in sys.argv
    model = sys.argv[sys.argv.index('--model') + 1] if '--model' in sys.argv else None
    if model in args: args.remove(model)
    batches = sorted({b for b, _, _ in JOBS.values()})
    if not args or '--list' in sys.argv:
        for b in batches:
            ns = [n for n, j in JOBS.items() if j[0] == b]
            print('%-9s %3d total, %3d missing' % (b, len(ns), len([n for n in ns if not existing(n)])))
        return
    unknown = [a for a in args if a != 'all' and a not in batches and a not in JOBS]
    if unknown: sys.exit('unknown: ' + ', '.join(unknown))
    todo = [n for n, j in JOBS.items() if ('all' in args or j[0] in args or n in args) and (redo or not existing(n))]
    if not todo: print('nothing to do'); return
    k = key(); model = model or pick_model(k)
    print('model:', model, '| generating', len(todo), flush=True)
    fails = []
    for i, n in enumerate(todo, 1):
        try: print('[%d/%d] %s' % (i, len(todo), gen(n, k, model)), flush=True)
        except Exception as e: fails.append(n); print('[%d/%d] %s FAILED: %s' % (i, len(todo), n, e), flush=True)
    if fails: print('failed:', ' '.join(fails))
    print('done. next: python3 tools/build_assets.py')

if __name__ == '__main__':
    main()
