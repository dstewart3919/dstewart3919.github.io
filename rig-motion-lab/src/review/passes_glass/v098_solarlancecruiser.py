"""Solar Lance Cruiser: the bridge brow is glazed with a lit room behind, a glass lens over the lance, gold channels, wing-tip navigation lights, lit bells."""
from _ships_lib import *

s = Ship('v098_solarlancecruiser'); m = s.m; GO = (1., .64, .36)
s.beacons(GO); s.clear(); s.engines((1., .28, .055), hot=(1., .68, .48), skip=lambda c: c[2] > 0)
m.delete(m.sel(mat='Lights', box=[[-20, 34, -39], [20, 37, -35]])); m.delete(m.sel(mat='Bridge glass')); s.strips(GO, 1.8)
s.gallery((0, 15), 19.7, 22.4, (6.6, 12), (4.9, 8.4), .3, col=(.5, .49, .46), accent=GO, shift=(0, -1), pane=1.15, margin=.15)
m.reassign(m.sel(mat='Engine glow', fn=lambda P: P[:, 2] > 30), m.lightmat((1., .58, .3), 2., dict(mode='breathe', rate=.3, amt=.35))); s.maps = {}
m.lathe((0, 11.2, 38.0), (0, 11.2, 39.1), [(0, 2.25), (.3, 2.15), (.65, 1.6), (1, .1)], mat=m.glassmat('glass.window', tint=[1., .86, .6], alpha=.06), wear=0, angle=80, segs=28)
for x, c in ((18.5, RED), (-18.5, GREEN)): s.lamp((x, 35.5, -36.6), (0, 1, -.35), .62, c, 2.6, segs=14)
s.windows([('+x -x', [[-10, 22.4, -18], [10, 27, 8]], 1), ('+x -x', [[-17, 7, -28], [17, 22, 30]], .5)], clear=False, bed=(.17, .17, .16))
s.slots([('+x -x', [[-17, 10, -20], [17, 21, 28]], .28)], GO, 1.8, deck=1.7)
s.navs(12.2, 10, r=.34, strobe=('+y', (0, 0, -16)))
s.flood([(2, 24), (3.4, 12), (5.6, 0), (5.6, -14)], warm=(1., .82, .55), k=.09, R=8, r=.45)
s.done()
