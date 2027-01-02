"""Obsidian Dagger: a low violet-glass flight deck on the spine, breathing seams, a few narrow windows, glowing bells."""
from _ships_lib import *

s = Ship('v094_obsidiandagger'); m = s.m; VI = (.5, .16, 1.)
s.beacons(VI); s.clear(); s.engines((.4, .10, 1.), hot=(.62, .3, 1.), core=3.4); s.strips(VI, 2., dict(mode='breathe', rate=.25, amt=.35))
s.gallery((0, 1.2), 9.7, 11., (4., 8.4), (2.7, 5.4), .5, col=(.035, .033, .04), accent=VI, warm=(.75, .6, 1.), tint=(.62, .5, .85), shift=(0, -.9), pane=1.1, margin=.1, strength=.9)
s.windows([('+x -x', [[-12, 6.4, -26], [12, 11, 14]], .7), ('+x -x', [[-20, -1, -30], [20, 6, 26]], .35)], color=(.78, .62, 1.), strength=1.3, w=.5, h=.16, deck=.8, clear=False)
s.navs(2.6, -34, r=.36, strobe=('+y', (0, 0, -24)))
s.flood([(3, 14), (6.8, 0), (8.4, -14), (18, -22)], warm=(.62, .4, 1.), k=.12, R=9, r=.4)
s.done()
