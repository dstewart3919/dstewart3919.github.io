"""Ironclad Harbinger: armoured glass bridge, a few guarded windows, bow searchlights behind glass, two deep furnace bells, belly lamps."""
from _ships_lib import *

s = Ship('v097_ironcladharbinger'); m = s.m; AM = (1., .48, .18)
s.beacons(); s.clear(); s.engines((1., .24, .045), hot=(1., .66, .45), segs=24, vanes=12); s.strips((1., .7, .44), 2.)
s.gallery((0, -16), 30.4, 32.2, (7, 12), (6.5, 11.2), .2, col=(.12, .13, .1), accent=AM, pane=1.4, post=.13)
for x in (3.4, 7.6): m.lens((x, 19.0, 41.02), (0, -.06, 1), .62, mirror=True, light=((1., .86, .62), 2.4), color=(.2, .13, .05), segs=20)
s.windows([('+x -x', [[-20, 25, -34], [20, 33, 16]], 1), ('+z -z', [[-10, 25, -34], [10, 33, 14]], .9), ('+x -x', [[-20, 6, -32], [20, 25, 38]], .5), ('+z', [[-14, 8, 36], [14, 20, 43]], .6)], w=.44, clear=False)
s.slots([('+x -x', [[-20, 6, -30], [20, 24, 36]], .16)], AM, 2.1, deck=1.7)
s.navs(20.4, -20, r=.45, stern=(0, 22, 0), strobe=('+y', (0, 0, 30)))
s.flood([(4, 28), (9.4, 14), (3.4, 6), (9.4, -4), (3.4, -13), (6, -25)], warm=(1., .72, .4), k=.10)
s.done()
