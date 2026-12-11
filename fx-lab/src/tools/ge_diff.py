#!/usr/bin/env python3
"""Before-and-after check for the fixed test shots: compares /tmp/ge_test/*.png with tools/baseline/*.png and prints one line per shot.
  python3 tools/ge_diff.py            compare
  python3 tools/ge_diff.py --accept   make the current shots the new baseline
A line reads: shot, mean change (0-255), share of pixels that changed by more than 24, and which parts changed (a 4x8 grid, top to bottom, '#' = changed).
The read-out text at the bottom of each shot is cut off before comparing."""
import os, shutil, sys
from PIL import Image, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__)); BASE = os.path.join(HERE, 'baseline'); NEW = '/tmp/ge_test'
os.makedirs(BASE, exist_ok=True)
shots = sorted(f for f in os.listdir(NEW) if f.endswith('.png')) if os.path.isdir(NEW) else []
if '--accept' in sys.argv:
    for f in shots: shutil.copy(os.path.join(NEW, f), os.path.join(BASE, f))
    print('baseline updated:', len(shots), 'shots'); sys.exit()
for f in shots:
    b = os.path.join(BASE, f)
    if not os.path.exists(b): print(f[:-4], ': no baseline'); continue
    x, y = Image.open(os.path.join(NEW, f)).convert('L'), Image.open(b).convert('L')
    if x.size != y.size: print(f[:-4], ': size changed', y.size, '->', x.size); continue
    h = int(x.height * .58)   # above the read-out text
    d = ImageChops.difference(x.crop((0, 0, x.width, h)), y.crop((0, 0, y.width, h)))
    mean = sum(i * c for i, c in enumerate(d.histogram())) / (d.width * d.height)
    big = sum(d.histogram()[25:]) / (d.width * d.height) * 100
    g = d.point(lambda v: 255 if v > 24 else 0).resize((4, 8), Image.BOX)
    grid = '/'.join(''.join('#' if g.getpixel((c, r)) > 40 else '.' for c in range(4)) for r in range(8))
    print('%-9s mean %4.1f | changed %5.1f%% | %s' % (f[:-4], mean, big, grid))
