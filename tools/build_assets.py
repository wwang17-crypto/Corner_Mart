"""Turns the Gemini art in assets/ into assets_data.js (what the game loads).
For every image (png / jfif / jpg / webp, except hero_hunter.png): shrink it, remove the flat #00FF00 background,
trim the empty margin and embed the result as a transparent WebP data URL. Ground / floor / wall / cliff tiles are only shrunk.
Usage:  python tools/build_assets.py      (needs Google Chrome; run again whenever assets/ changes)"""
import os, re, sys, json, html, subprocess, tempfile, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
EXT = {'.png', '.jfif', '.jpg', '.jpeg', '.webp'}
CHROMES = [r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
           r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
           '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
           '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']

PAGE = """<html><body><pre id="out"></pre><script>
const FILES = %s, MAXD = {fx: 520, cust: 300, npc: 300, p: 128, floor: 512, wall: 512, title: 1600, default: 320}, TILE = /^(floor|wall|title)_/;
const out = {}; let left = FILES.length;
const finish = () => { if (--left === 0) document.getElementById('out').textContent = JSON.stringify(out); };
function key(c) { // flood-fill the green background from the border, then clean the fringe
  const g = c.getContext('2d'), W = c.width, H = c.height, im = g.getImageData(0, 0, W, H), d = im.data, gr = i => d[i + 1] - Math.max(d[i], d[i + 2]);
  const bg = new Uint8Array(W * H), q = []; const push = p => { if (!bg[p]) { const i = p * 4; if (gr(i) > 50 && d[i + 1] > 100) { bg[p] = 1; q.push(p); } } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (q.length) { const p = q.pop(), x = p %% W, y = (p / W) | 0; if (x > 0) push(p - 1); if (x < W - 1) push(p + 1); if (y > 0) push(p - W); if (y < H - 1) push(p + W); }
  for (let p = 0; p < W * H; p++) { const i = p * 4; if (!bg[p] && gr(i) > 140 && d[i + 1] > 180) bg[p] = 1; } // enclosed pockets of pure green
  const edge = new Uint8Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const p = y * W + x; if (bg[p]) continue; if (bg[p - 1] || bg[p + 1] || bg[p - W] || bg[p + W] || bg[p - W - 1] || bg[p - W + 1] || bg[p + W - 1] || bg[p + W + 1]) edge[p] = 1; }
  for (let p = 0; p < W * H; p++) { const i = p * 4; if (bg[p]) d[i + 3] = 0; else if (edge[p]) { const v = gr(i); if (v > 60) d[i + 3] = 0; else if (v > 0) d[i + 1] = Math.max(d[i], d[i + 2]); } }
  g.putImageData(im, 0, 0);
}
function trim(c) {
  const g = c.getContext('2d'), W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return c; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(W - 1, x1 + 1); y1 = Math.min(H - 1, y1 + 1);
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
}
FILES.forEach(([name, url]) => { const im = new Image(); im.onload = () => {
  const m = name.split('_')[0], max = MAXD[m] || MAXD.default, s = Math.min(1, max / Math.max(im.width, im.height));
  let c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
  const g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height);
  if (!TILE.test(name)) { key(c); c = trim(c); }
  out[name] = { u: c.toDataURL('image/webp', 0.92), w: c.width, h: c.height }; finish(); };
  im.onerror = () => { out[name] = null; finish(); }; im.src = url; });
</script></body></html>"""

def main():
    SKIP = ('_unused',)
    files = sorted(p for p in ASSETS.iterdir() if p.suffix.lower() in EXT and not p.stem.lower().startswith(SKIP))
    if not files:
        print('no images found in', ASSETS); return 1
    chrome = next((c for c in CHROMES if os.path.exists(c)), None)
    if not chrome:
        print('Chrome / Edge not found'); return 1
    entries = [[p.stem.lower(), p.resolve().as_uri()] for p in files]
    tmp = pathlib.Path(tempfile.mkdtemp()) / 'build.html'
    tmp.write_text(PAGE % json.dumps(entries), encoding='utf-8')
    prof = tempfile.mkdtemp()
    r = subprocess.run([chrome, '--headless', '--disable-gpu', '--allow-file-access-from-files', '--user-data-dir=' + prof,
                        '--virtual-time-budget=60000', '--dump-dom', tmp.as_uri()], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
    m = re.search(r'<pre id="out">(.*?)</pre>', r.stdout, re.S)
    if not m or not m.group(1).strip():
        print('processing failed'); print(r.stderr[-500:]); return 1
    data = json.loads(html.unescape(m.group(1)))
    bad = [k for k, v in data.items() if not v]
    data = {k: v for k, v in data.items() if v}
    js = '/* generated by tools/build_assets.py - do not edit */\nwindow.CM = window.CM || {};\nCM.ASSET_URLS = ' + json.dumps(data, separators=(',', ':')) + ';\n'
    (ROOT / 'assets_data.js').write_text(js, encoding='utf-8')
    for k, v in sorted(data.items()):
        print('%-22s %4dx%-4d %6d KB' % (k, v['w'], v['h'], len(v['u']) // 1024))
    if bad: print('could not read:', ', '.join(bad))
    print('wrote assets_data.js (%d KB)' % (len(js) // 1024))
    return 0

if __name__ == '__main__':
    sys.exit(main())
