"""Shard Carrier: glazed flag bridge and forward conn, both hangar pods and the stern launch trench lit from inside, warm deck windows, blue bells."""
from _ships_lib import *

s = Ship('v088_shardcarrier'); m = s.m; BL = (.2, .5, 1.); WH = (.5, .49, .46)
s.beacons(); s.clear(); s.engines((.16, .42, 1.), hot=(.45, .72, 1.), core=3.6)
inpod = lambda c: 17 < abs(c[0]) < 23.4 and c[1] > 12
s.strips((1., .8, .5), 2.6, keep=lambda z, c: z[0] > 3 and abs(c[0]) > 16); s.strips((1., .74, .42), 2.)
s.gallery((0, -16), 27, 28.8, (6, 9), (5.6, 8.4), .24, col=WH, accent=BL); s.cut([[-1.9, 22, 8.5], [1.9, 23.3, 17.5]])
s.gallery((0, 13), 22.3, 23.7, (3.6, 8.6), (2.7, 7.4), .45, col=WH, accent=BL, remove=False, pane=1.1)
def bay(C, N): x = np.abs(C[:, 0]); return np.where((x > 17.2) & (x < 22.6) & (C[:, 1] > 7.5) & (C[:, 1] < 14.75) & (C[:, 2] > -23.4) & (C[:, 2] < -7.6) & (N[:, 0] * np.sign(C[:, 0]) > -.3), np.where(np.abs(N[:, 1]) > .7, .3, .16), np.where((x < 3.1) & (C[:, 2] < -36.4) & (C[:, 1] > 6) & (C[:, 1] < 20), .14, 0))
s.paint(bay, (1., .88, .72))
s.windows([('+x -x', [[-26, 21, -34], [26, 32, 8]], 1), ('+z -z', [[-14, 21, -34], [14, 32, 10]], .9), ('+x -x', [[-17, 8, -34], [17, 16, 38]], .5), ('+x -x', [[-26, 6.4, -26], [26, 16, -4]], .7), ('+z', [[-26, 6, -8], [26, 17, 2]], .5)], clear=False, bed=(.13, .14, .16))
s.slots([('+x -x', [[-20, 9, -34], [20, 20, 36]], .28)], BL, 2.2, deck=1.7)
s.navs(12, -26, stern=(0, 21.5, 0), strobe=('+y', (0, 0, 27)))
s.flood([(4., 22), (6.6, 10), (9, -2), (18.5, -10), (18.5, -21), (6, -29)], warm=(.85, .85, .8), k=.13, R=8)
s.done()
