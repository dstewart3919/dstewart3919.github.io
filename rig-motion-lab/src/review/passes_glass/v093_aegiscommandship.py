"""Aegis Command Ship: the dome sits on a real glass gallery with a lit command ring, rim windows, a glowing lift ring under glass, lit bells."""
from _ships_lib import *

s = Ship('v093_aegiscommandship'); m = s.m; GO = (1., .74, .52); TE = (.15, .9, .75); DK = (.1, .105, .105)
s.beacons(); s.clear(); s.engines((1., .3, .07), hot=(1., .7, .5))
b = lambda P: (np.abs(np.hypot(P[:, 0], P[:, 2]) - 9.5) < 1.2) & (P[:, 1] > 31.2) & (P[:, 1] < 32.4)
for i, p in enumerate(m.P):                                                 # the 24 blocks of the old gallery
    V = p['A']['POSITION']; k = b(V); L = m.L[i]
    for l in np.unique(L[k]):
        q = L == l
        if k[q].all() and q.sum() < 40: p['F'] = p['F'][~q[p['F']].all(1)]
s.maps = {}; n = 48; t = np.arange(n + 1) * 2 * np.pi / n; P = lambda r, y, a: A([r * np.sin(a), y, r * np.cos(a)]); y0, y1 = 31.22, 32.5
s.quads([[P(9.44, y0, a), P(9.44, y0, c), P(9.44, y1, c), P(9.44, y1, a)] for a, c in zip(t[:-1], t[1:])], color=(.07, .06, .05), rough=.7, metal=0., glow=(.2, .15, .1)); s.quads([[P(9.44, y1 - .02, a), P(9.44, y1 - .02, c), P(9.8, y1 - .02, c), P(9.8, y1 - .02, a)][::-1] for a, c in zip(t[:-1], t[1:])], mat=m.lightmat(WARM, 1.1, name='Bridge light'))
s.quads([[P(9.5, 31.6, a + .02), P(9.5, 31.6, c - .02), P(9.5, 32.15, c - .02), P(9.5, 32.15, a + .02)] for i, (a, c) in enumerate(zip(t[:-1], t[1:])) if i % 4 != 0], mat=m.lightmat(TE, .8, name='Bridge screens'))
s.quads([[P(9.95, y0, a), P(9.95, y0, c), P(9.88, y1, c), P(9.88, y1, a)] for a, c in zip(t[:-1], t[1:])], mat=m.glassmat('glass.window', tint=(.78, .95, .92), alpha=.05))
for a in t[:-1:2]: e = A([np.sin(a), 0, np.cos(a)]); m.box(e * 9.92 + [0, (y0 + y1) / 2, 0], (.13, y1 - y0 + .1, .2), bev=.02, rot=np.stack([[e[2], 0, -e[0]], [0, 1, 0], e], 1), color=(.45, .44, .41), rough=.45, metal=.4)
m.reassign(m.sel(mat='Lights', fn=lambda Q: (Q[:, 1] < 3.2) & (np.hypot(Q[:, 0], Q[:, 2]) < 6)), m.lightmat(GO, 2., dict(mode='breathe', rate=.3, amt=.35)))
m.lathe((0, 2.35, 0), (0, 1.75, 0), [(0, 5.15), (.3, 5.1), (1, 3.7), (1, 3.5), (.5, 3.6)], segs=40, mat=m.glassmat('glass.window', tint=[1., .9, .7], alpha=.07), wear=0, angle=60); s.strips(GO, 2.1); s.maps = {}
s.windows([('+x -x +z -z', [[-41, 10, -41], [41, 19, 41]], .8), ('+x -x +z -z', [[-32, 22, -34], [32, 30.6, 34]], .8, dict(ny=(-.3, .9))), ('+x -x +z -z', [[-10, 33.6, -10], [10, 41, 10]], .5)], w=.46, clear=False, bed=(.17, .17, .16))
s.slots([('+x -x +z -z', [[-41, 12.6, -41], [41, 15.6, 41]], .4)], TE, 2., deck=.8, w=1.5, pitch=2.)
s.navs(14.2, 5, r=.5, stern=(0, 14, 0), strobe=('+y', (0, 0, 34)))
s.flood([(8, 24), (24, 8), (24, -10), (9, -26), (15, 15), (14, -17)], warm=(1., .84, .6), k=.05, R=9)
s.done()
