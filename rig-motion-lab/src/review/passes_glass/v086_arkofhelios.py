"""Ark of Helios: glazed conn on the roof, deck windows on the drum and the cargo town, a glass collector lens over the bow glow, gold channels, lit bells."""
from _ships_lib import *

s = Ship('v086_arkofhelios'); m = s.m; GO = (1., .62, .34); C = 17.2
s.beacons(GO); s.clear(); s.engines((1., .26, .05), hot=(1., .68, .48), skip=lambda c: c[2] > 0)
s.strips(GO, 1.7, keep=lambda z, c: z[2] > 2)
s.gallery((0, -13), 33.6, 35.2, (4.4, 6.8), (4.8, 7.4), .3, col=(.42, .26, .07), accent=GO, pane=.9)
# bow collector: the glow becomes a deep breathing core behind a domed glass lens
c = m.sel(mat='Engine glow', fn=lambda P: P[:, 2] > 30); m.reassign(c, m.lightmat((1., .55, .15), 2.2, dict(mode='breathe', rate=.3, amt=.35)))
m.lathe((0, C, 38.7), (0, C, 40.3), [(0, 2.6), (.3, 2.5), (.6, 2.05), (.85, 1.25), (1, .1)], mat=m.glassmat('glass.window', tint=[1., .86, .6], alpha=.06), wear=0, angle=80, segs=28)
for a in range(0, 360, 45): e = A([np.sin(np.radians(a)), np.cos(np.radians(a)), 0]); m.box(A([0, C, 38.4]) + e * 1.95, (.16, 1.3, .22), bev=.02, rot=rotm('z', -a), color=(.35, .21, .05), rough=.4, metal=.8)
s.maps = {}
s.windows([('+x -x', [[-20, 2.4, -24], [20, 10, 18]], 1), ('+x -x', [[-20, 30.6, -20], [20, 34, 0]], 1), ('+x -x', [[-20, 10, -28], [20, 29, 25]], .42, dict(minrun=3)), ('+z', [[-14, 2.4, 6], [14, 10, 24]], .8)], clear=False, bed=(.17, .16, .14))
s.slots([('+x -x', [[-20, 12, -20], [20, 24, 18]], .3)], GO, 1.8, deck=2.3)
s.navs(17.6, -5, r=.5, strobe=('+y', (0, 0, -3)))
s.flood([(9.7, 14), (9.7, -1.4), (9.7, -17.4), (4.6, 6), (4.6, -9)], warm=(1., .72, .36), k=.05, R=8)
s.done()
