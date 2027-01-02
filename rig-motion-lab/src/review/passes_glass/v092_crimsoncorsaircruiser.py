"""Crimson Corsair: a glazed wheelhouse, lamplit portholes, hanging lanterns along the catwalk, lit bells, belly lamps."""
from _ships_lib import *

s = Ship('v092_crimsoncorsaircruiser'); m = s.m; AM = (1., .52, .24)
s.beacons(); s.clear(); s.engines((1., .22, .045), hot=(1., .62, .42)); s.strips(AM, 2.)
s.gallery((0, -10.1), 31.6, 33.8, (7.4, 12), (6.6, 10.6), .2, col=(.13, .1, .08), accent=(1., .3, .1), warm=(1., .66, .32), pane=1.2, tint=(.95, .88, .72))
s.windows([('+x -x', [[-16, 28.4, -24], [16, 32, 6]], 1), ('+z -z', [[-9, 28.4, -24], [9, 34, 8]], .9), ('+x -x', [[-17, 9, -34], [17, 28, 30]], .75)], color=(1., .7, .42), tol=.06, w=.38, h=.3, clear=False)
for z in (13, 3, -7, -17, -27):
    h = s.hit('+x', (0, 16.4, z + 1.4))
    if h: p = h[0] + [.55, 0, 0]; m.box(p + [-.45, .72, 0], (1.3, .12, .12), bev=.02, mirror=True, color=(.09, .07, .06), rough=.6, metal=.7); m.lathe(p + [0, .72, 0], p + [0, .45, 0], [(0, .08), (1, .42)], segs=10, mirror=True, color=(.09, .07, .06), rough=.6, metal=.7); m.lathe(p + [0, .44, 0], p + [0, -.36, 0], [(0, .2), (.5, .24), (1, .14)], segs=8, mirror=True, mat=m.lightmat((1., .5, .15), 2.6, dict(mode='flicker', rate=1.1, amt=.25)), wear=0, angle=70); m.lathe(p + [0, .46, 0], p + [0, -.42, 0], [(0, .36), (.5, .42), (1, .3)], segs=10, mirror=True, mat=m.glassmat('glass.window', tint=[1., .82, .55], alpha=.08), wear=0, angle=70); m.cyl(p + [0, -.4, 0], p + [0, -.52, 0], .34, segs=10, mirror=True, color=(.09, .07, .06), rough=.6, metal=.7)
s.navs(20, -8, r=.4, strobe=('+y', (0, 0, 20)))
s.flood([(4.4, 18), (4.4, 4), (4.4, -11), (4.4, -25)], warm=(1., .6, .3), k=.12, R=8)
s.done()
