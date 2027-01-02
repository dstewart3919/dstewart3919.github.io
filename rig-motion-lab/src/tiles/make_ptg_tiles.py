"""Shared tiles from the Material Manager's own library (baked by src/tripo/materials/ptg_bake.cjs) in the form of make_tiles.py:
    node src/tripo/materials/ptg_bake.cjs stone.marble <dir>/marble 1024;  python3 src/tiles/make_ptg_tiles.py <dir> marble cotton zombie_skin"""
import sys, os, json, base64, cv2, numpy as np
D, names = sys.argv[1], sys.argv[2:]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); N = 512
pic = lambda im, q: base64.b64encode(cv2.imencode('.webp', np.clip(im + .5, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()).decode()
for n in names:
    g = lambda k, f=0: cv2.resize(cv2.imread(f'{D}/{n}/{k}.png', f), (N, N), interpolation=cv2.INTER_AREA).astype(np.float32)
    c = g('color', 1); lum = c.mean(2, keepdims=True); c = np.clip(lum / lum.mean() * 200, 0, 255).repeat(3, 2); nm = g('normal', 1) / 127.5 - 1; nm /= np.linalg.norm(nm, axis=2, keepdims=True); r = g('rough') / 255; r = np.clip(r / max(r.mean(), 1e-3) * .6, .05, 1); lin = lambda x: ((x / 255 + .055) / 1.055) ** 2.4
    o = dict(d=pic(c, 88), n=pic((nm + 1) * 127.5, 93), r=pic(np.dstack([np.zeros_like(r), r * 255, g('ao')]), 88), h=pic(np.dstack([g('height')] * 3), 85), dm=round(float(lin(c).mean()), 4), rm=round(float(r.mean()), 4))
    s = "(window.LAB_TILES = window.LAB_TILES || {}).%s = %s;\n" % (n, json.dumps(o)); open(f'{ROOT}/tile_{n}.js', 'w').write(s); print(n, len(s) // 1024, 'KB')
