"""Crab Skirmisher: wet glass eyes over a lit retina, teal light in the belly and wing slots that breathes, two lit bells."""
from _ships_lib import *

s = Ship('v048_crabskirmisher', .02); m = s.m; TE = (.16, 1., .74)
s.engines((.10, .95, .62), hot=(.5, 1., .86)); s.strips(TE, 1.9, dict(mode='breathe', rate=.3, amt=.4))
eyes = s.cells('Engine glow', (100, 1e9), lambda c: c[2] > 3); skin = m.glassmat('glass.window', name='Wet cornea', tint=[.7, 1., .92], alpha=.06, rough=.02); lt = m.lightmat((.2, 1., .74), 1.7); print(len(eyes))
for c in eyes:
    s.copy(c, .82, lt, kn=.6); s.copy(c, 1.12, skin, kn=1.25, drop=True); n, r = c['n'], c['r']; p = c['b'] + n * c['h'] * .62; m.lathe(p - n * .004, p + n * r * .16, [(0, r * .34), (.6, r * .25), (1, r * .03)], segs=10, bone=c['bone'], color=(.003, .006, .005), rough=.05, metal=0, angle=80, wear=0)
# compound sensor domes on the brow: glass beads in horn sockets
gl = s.glow(m.glassmat('gem.emerald', name='Sensor bead', tint=[.10, .85, .62], solid=.9, depth=1., rough=.03), (.05, .6, .42), .7, dict(mode='breathe', rate=.3, amt=.4))
for z, a, r in ((3.0, .42, .13), (2.4, .62, .15), (1.7, .8, .16)):
    h = s.hit('+y', (a, 0, z))
    if h: p, n = h; m.lathe(p - n * r * .5, p + n * r * .35, [(0, r * 1.45), (.5, r * 1.45), (1, r * 1.02)], segs=14, mirror=True, color=(.2, .14, .07), rough=.4, metal=.5, angle=50); m.lathe(p, p + n * r * .95, [(0, r), (.35, r * .96), (.7, r * .68), (1, r * .08)], segs=14, mirror=True, mat=gl, wear=0, angle=80)
s.flood([(0, 2.6), (0, .6), (0, -1.6), (3.4, -.8)], warm=(.35, 1., .8), k=.10, R=2., lamps=False)
s.done()
