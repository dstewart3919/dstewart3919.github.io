"""Hive Drone Fighter: the round eye gets a slit pupil behind a violet-coated lens, wet glass over gills, brow and belly cores, breathing light."""
from _ships_lib import *

s = Ship('v060_hivedronefighter', .015); m = s.m; VI = (.5, .18, 1.); o = A([0, 3.0, 5.95])
br = dict(mode='breathe', rate=.28, amt=.4); lt = m.lightmat(VI, 1.5, br); skin = m.glassmat('glass.window', name='Wet membrane', tint=[.82, .7, 1.], alpha=.07, rough=.02)
def near(P): return (np.hypot(P[:, 0], P[:, 1] - 3.0) < .85) & (P[:, 2] > 6.1)
m.reassign(m.sel(mat='Engine glow', fn=near), m.lightmat((.55, .22, 1.), 1.25, br))
for a in range(0, 360, 30): e = A([np.sin(np.radians(a)), np.cos(np.radians(a)), 0]); m.box(o + e * .43 + [0, 0, .43], (.035, .2, .06), bev=.004, rot=rotm('z', -a) @ rotm('x', 24), color=(.02, .015, .03), rough=.4, metal=.6)
P = o + [0, 0, .53] + A([[0, y, -abs(y) ** 2 * .9] for y in np.linspace(-.34, .34, 9)]); m.tube(P, .075 * np.sqrt(np.clip(1 - (np.linspace(-1, 1, 9)) ** 2, .01, 1)), segs=8, color=(.003, .002, .006), rough=.08, metal=0, wear=0)
m.lathe(o + [0, 0, .46], o + [0, 0, .80], [(0, .70), (.25, .68), (.55, .56), (.82, .34), (1, .03)], segs=36, mat=m.glassmat('car.windscreen', name='Eye lens', tint=[.86, .78, 1.], alpha=.05, solid=0., coat=[.10, .04, .30]), wear=0, angle=80)
for n, k in (('Lights', (100, 115)), ('Engine glow', (150, 170))):
    for c in s.cells(n, k): s.copy(c, .78, lt, kn=.55); s.copy(c, 1.05, skin, kn=1.2, drop=True)
for c in s.cells('Engine glow', (55, 65)): r = c['r']; p = c['c']; s.copy(c, 1., lt, drop=True); m.lathe(p + [0, .03, 0], p - [0, r * .55, 0], [(0, r * 1.12), (.4, r * 1.), (.75, r * .66), (1, r * .05)], segs=20, mat=skin, bone=c['bone'], wear=0, angle=80)
s.strips(VI, 1.7, br); s.maps = {}
s.flood([(0, .8), (0, -2.8), (1.5, 2.9), (1.5, -1.5)], warm=(.62, .4, 1.), k=.12, R=2., lamps=False)
s.done()
