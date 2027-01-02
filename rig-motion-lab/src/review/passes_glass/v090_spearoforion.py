"""Spear of Orion: the solid blue bridge panes become clear glass over a lit flight deck, deck windows, blue channels in the flank slots, seven lit bells."""
from _ships_lib import *

s = Ship('v090_spearoforion'); m = s.m; BL = (.2, .5, 1.)
s.beacons(BL); s.clear(); s.engines((.14, .4, 1.), hot=(.4, .68, 1.), core=3.6); s.strips(BL, 2.2)
m.reassign(m.sel(mat='Bridge glass'), m.glassmat('glass.window', tint=[.7, .86, 1.], alpha=.06))
DK = (.05, .052, .058)
m.box((0, 18.62, 18.2), (3.2, .3, 6.6), color=DK, rough=.6, metal=.4); m.box((0, 19.1, 20.6), (2.2, .7, .5), color=DK, rough=.5, metal=.4); m.box((0, 19.7, 15.1), (3., 2., .3), color=(.09, .085, .08), rough=.6, metal=.2)
Q = lambda x, y, z, w, h, a=0: (lambda R: [A([x, y, z]) + R @ A(v) for v in ([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0])])(rotm('x', a))
s.quads([Q(x, 19.9, 15.28, .5, .42) for x in (-1.1, -.4, .4, 1.1)] + [Q(0, 19.3, 15.28, 2.4, .2)], mat=m.lightmat(BL, 1.5, name='Bridge screens')); s.quads([Q(0, 20.72, 16.6, 2., .5, 80), Q(0, 20.45, 15.3, 2.6, .16)], mat=m.lightmat(WARM, 1.6, name='Bridge light'))
s.quads([Q(x, 19.5, 20.42, .55, .24, -60)[::-1] for x in (-.65, 0, .65)], mat=m.lightmat(WARM, 1.2, name='Bridge desk'))
for x in (-.75, .75): m.box((x, 19.1, 18.6), (.5, .8, .5), color=(.1, .07, .05), rough=.8, metal=0); m.box((x, 19.7, 18.3), (.5, .7, .14), color=(.1, .07, .05), rough=.8, metal=0)
s.windows([('+x -x', [[-12, 16.4, 8], [12, 21.4, 24]], 1), ('+x -x', [[-12, 18, -32], [12, 24, -8]], 1), ('+z', [[-6, 18, -14], [6, 24, -4]], 1), ('+x -x', [[-12, 9, -31], [12, 18, 22]], .5)], deck=.85, h=.24, pitch=.66, clear=False, bed=(.17, .175, .18))
s.slots([('+x -x', [[-12, 11.5, -30], [12, 14.4, 30]], .55)], BL, 2.3, deck=.85, w=1.2, pitch=1.6, tol=.09)
s.navs(13.8, -20, strobe=('+y', (0, 0, -14)))
s.flood([(1.6, 14), (2.6, 4), (3.4, -6), (4., -17)], warm=(.7, .85, 1.), k=.06, R=8, r=.42)
s.done()
