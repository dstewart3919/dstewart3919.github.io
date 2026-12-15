#!/usr/bin/env python3
"""Pixel compare for render-farm runs (tools/ge_farm.cjs). Frames are drawn with a fixed clock and seed, so an unchanged engine gives identical pixels.
  python3 tools/ge_farm_diff.py [NEW] [BASE]     compare (default /tmp/ge_farm against tools/farm_baseline)
  python3 tools/ge_farm_diff.py --accept [NEW]   make NEW the baseline
  python3 tools/ge_farm_diff.py --sheet [DIR]    write DIR/sheet.jpg: every view's first frame on one page
One line per frame: 'same' (every pixel equal), or the mean change (0-255), the share of pixels that changed at all and by more than 8, the largest change,
and where (a 4x8 grid, '#' = changed). For each changed frame a picture NEW/diff_<name>.png shows the change, brightened. Exit code 1 when anything changed."""
import json, os, shutil, sys
from PIL import Image, ImageChops, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = os.path.join(HERE, 'farm_baseline')
args = [a for a in sys.argv[1:] if not a.startswith('--')]; NEW = args[0] if args else '/tmp/ge_farm'
if len(args) > 1: BASE = args[1]
def load(d): return json.load(open(os.path.join(d, 'manifest.json')))
def sheet(d):
    M = load(d); pics = []
    for v in M['views']:
        s = json.load(open(os.path.join(d, v['file']))); f = s['frames'][0]['file']
        if f: pics.append((v['name'], Image.open(os.path.join(d, f)).convert('RGB')))
    if not pics: return None
    tw = 215; th = int(pics[0][1].height * tw / pics[0][1].width); cols = min(8, len(pics)); rows = (len(pics) + cols - 1) // cols
    S = Image.new('RGB', (cols * tw, rows * (th + 14)), (18, 20, 26)); D = ImageDraw.Draw(S)
    for i, (n, im) in enumerate(pics):
        x, y = (i % cols) * tw, (i // cols) * (th + 14); S.paste(im.resize((tw, th), Image.BILINEAR), (x, y + 14)); D.text((x + 3, y + 1), n[:34], fill=(230, 230, 230))
    out = os.path.join(d, 'sheet.jpg'); S.save(out, quality=86); return out
if '--sheet' in sys.argv: print(sheet(NEW)); sys.exit()
if '--accept' in sys.argv:
    if os.path.isdir(BASE): shutil.rmtree(BASE)
    os.makedirs(BASE)
    n = 0
    for f in os.listdir(NEW):
        if f.endswith(('.png', '.jpg', '.json')) and not f.startswith('diff_'): shutil.copy(os.path.join(NEW, f), os.path.join(BASE, f)); n += 1
    print('baseline updated:', n, 'files ->', BASE); sys.exit()
if not os.path.exists(os.path.join(BASE, 'manifest.json')): print('no baseline yet: run with --accept'); sys.exit()
A, B = load(NEW), load(BASE); old = {v['name']: v for v in B['views']}; changed = same = 0
for v in A['views']:
    o = old.get(v['name'])
    if not o: print('%-18s new view (not in the baseline)' % v['name']); continue
    sa, sb = json.load(open(os.path.join(NEW, v['file']))), json.load(open(os.path.join(BASE, o['file'])))
    for k, (fa, fb) in enumerate(zip(sa['frames'], sb['frames'])):
        tag = '%-18s frame %d' % (v['name'], k)
        if fa['hash'] == fb['hash']: same += 1; continue
        changed += 1
        if not (fa['file'] and fb['file']): print(tag, 'changed (hashes only, no pictures)'); continue
        x, y = Image.open(os.path.join(NEW, fa['file'])).convert('RGB'), Image.open(os.path.join(BASE, fb['file'])).convert('RGB')
        if x.size != y.size: print(tag, 'size changed', y.size, '->', x.size); continue
        d = ImageChops.difference(x, y); g = Image.eval(d.convert('L'), lambda q: q); r, gg, bb = d.split(); m = ImageChops.lighter(ImageChops.lighter(r, gg), bb)   # the largest of the three channels
        h = m.histogram(); n = m.width * m.height; mean = sum(i * c for i, c in enumerate(h)) / n; anyc = (n - h[0]) / n * 100; big = sum(h[9:]) / n * 100; top = max(i for i, c in enumerate(h) if c)
        q = m.point(lambda p: 255 if p > 0 else 0).resize((4, 8), Image.BOX); grid = '/'.join(''.join('#' if q.getpixel((c, r_)) > 2 else '.' for c in range(4)) for r_ in range(8))
        m.point(lambda p: min(255, p * 12)).save(os.path.join(NEW, 'diff_%s' % fa['file'].rsplit('.', 1)[0] + '.png'))
        print('%s mean %5.2f | any %5.1f%% | >8 %5.1f%% | max %3d | %s' % (tag, mean, anyc, big, top, grid))
gone = [n for n in old if n not in {v['name'] for v in A['views']}]
if gone: print('missing from this run:', ', '.join(gone))
print('%d frames identical, %d changed' % (same, changed)); sys.exit(1 if changed else 0)
