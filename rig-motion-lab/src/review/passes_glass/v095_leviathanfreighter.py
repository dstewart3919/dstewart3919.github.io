"""Leviathan Freighter: glazed pilot deck, crew windows, work lamps over the container stacks, six lit bells, belly lamps."""
from _ships_lib import *

s = Ship('v095_leviathanfreighter'); m = s.m; AM = (1., .6, .22)
s.beacons(AM); s.clear(); s.engines((1., .24, .045), hot=(1., .66, .45)); s.strips((1., .7, .44), 2.)
s.gallery((0, 9.55), 32, 33.3, (10, 9), (9.7, 8.7), .18, col=(.13, .128, .12), accent=(.3, .75, 1.), pane=1.2); s.gallery((0, 9.15), 35.4, 36.4, (7, 5.6), (6.8, 5.4), .18, col=(.13, .128, .12), accent=(.3, .75, 1.), pane=1.2)
L = [(18.95, 23.4 if 0 else 21.4, 19.4 - i * 9.8) for i in range(5)]
for x, y, z in L: h = s.hit('+x', (0, y, z)); h and (m.box(h[0] + [.5, .25, 0], (1.2, .2, .5), bev=.04, mirror=True, color=(.05, .05, .052), rough=.5, metal=.7), s.lamp(h[0] + [.95, .1, 0], (-.25, -1, 0), .3, (1., .74, .42), 2.8, mirror=True, dome=False))
def work(C, N): d = np.min([np.hypot((C[:, 1] - y) * .55, C[:, 2] - z) for _, y, z in L], 0); return np.where((np.abs(C[:, 0]) > 13) & (np.abs(C[:, 0]) < 19.6) & (C[:, 1] < 26) & (C[:, 1] > 5) & (np.abs(C[:, 2]) < 21), (.24 * np.clip(1.05 - d / 7, 0, 1) ** 1.4), 0)
s.paint(work, (1., .7, .4))
s.windows([('+x -x', [[-12, 23.4, -10], [12, 40, 22]], 1), ('+z -z', [[-10, 23.4, -26], [10, 40, 24]], 1), ('+x -x', [[-18, 4.6, 20.5], [18, 21, 40]], .6), ('+x -x', [[-18, 6, -36], [18, 21, -20.5]], .6), ('+z', [[-12, 8, 30], [12, 19, 42]], .7)], clear=False)
s.navs(16, 24, r=.5, stern=(0, 20, 0), strobe=('+y', (0, 0, -22)))
s.flood([(5, 24), (5, 10), (5, -4), (5, -18), (11.5, 16), (11.5, -12)], warm=(1., .72, .42), k=.10)
s.done()
