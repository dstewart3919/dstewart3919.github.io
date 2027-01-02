"""Biomech Hiveship: brood cells are wet glass skins over glowing sacs, the large ones with a curled embryo inside; green light in the cracks of the flesh, clusters of wet eyes, hot throats."""
from _ships_lib import *

s = Ship('v089_biomechhiveship'); m = s.m; GR = (.26, 1., .07)
thr = s.cells('Brood glow', (0, 60), lambda c: c[2] < -27); big = [c for c in s.cells('Brood glow', (61, 1e9)) if c['r'] > 1.9]; hot = {(c['i'], c['l']) for c in thr}; bl = {(c['i'], c['l']) for c in big}; small = [c for c in s.cells('Brood glow') if (c['i'], c['l']) not in hot | bl]; print(len(thr), len(big), len(small))
skin = m.glassmat('glass.window', name='Wet membrane', tint=[.62, .95, .42], alpha=.10, rough=.05); sac = [m.lightmat(GR, .75, dict(mode='breathe', rate=.22, amt=.45, phase=p)) for p in (0, .37, .7)]
dew = s.glow(m.glassmat('liquid.slime', name='Wet cell', tint=[.32, .85, .12], solid=.9, depth=1., rough=.06), (.16, .62, .04), .75, dict(mode='breathe', rate=.3, amt=.35)); dr = m.lightmat((.24, 1., .10), 1.7, dict(mode='flicker', rate=.8, amt=.2))
for i, c in enumerate(sorted(big, key=lambda c: -c['c'][2])):
    s.copy(c, .99, sac[i // 2 % 3], kn=.42); n, r = c['n'], c['r']; u = unit(np.cross(n, [0, 1, 0])); v = np.cross(n, u); a = np.linspace(-.6, 4.0, 8) + i * 1.3 * (1 if c['c'][0] > 0 else -1); q = np.linspace(.40, .22, 8)[:, None] * r
    P = c['b'] + n * (c['h'] * .56) + q * (np.outer(np.cos(a), u) + np.outer(np.sin(a), v)); m.tube(P, r * A([.10, .17, .15, .13, .11, .08, .05, .02]), segs=7, bone=c['bone'], color=(.018, .04, .01), rough=.35, metal=0., wear=0)
    s.copy(c, 1.02, skin, drop=True)
for c in small: s.copy(c, 1.04, dew, drop=True)
for c in thr: s.copy(c, 1., dr, drop=True)
s.maps = {}; s.veins(1, (.2, 1., .05), 1.1, dict(mode='breathe', rate=.22, amt=.45), size=11, lo=.05, hi=.16, cloud=.6)
eye = s.glow(m.glassmat('gem.peridot', name='Wet eye', tint=[.55, .95, .12], solid=.9, depth=.9, rough=.02), (.30, .85, .05), .8)
for x, y, z, r in ((2.0, 14.6, 33.4, .62), (2.7, 13.4, 32.4, .5), (3.3, 14.9, 30.9, .55), (1.3, 13.8, 34.9, .42), (3.9, 13.6, 30., .4)):
    h = s.hit('+x', (0, y, z))
    if not h: continue
    p, n = h; f = unit(n + [0, .1, .45]); m.lathe(p - f * r * .5, p + f * r * .3, [(0, r * 1.5), (.6, r * 1.45), (1, r * 1.02)], segs=12, mirror=True, color=(.16, .13, .08), rough=.5, metal=0, angle=70); m.lathe(p, p + f * r * 1.0, [(0, r * 1.05), (.35, r * 1.), (.7, r * .7), (1, r * .1)], segs=14, mirror=True, mat=eye, wear=0, angle=80)
    u = unit(np.cross(f, [1, 0, 0])); m.lathe(p + f * r * .78, p + f * r * 1.05, [(0, r * .32), (.7, r * .22), (1, r * .02)], segs=8, mirror=True, color=(.004, .006, .003), rough=.05, metal=0, angle=80)
s.done(8500)
