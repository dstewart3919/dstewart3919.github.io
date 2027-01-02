"""Gargantua Siege Ship: the furnace eye sits behind a glass dome and breathes, a glazed citadel, dull amber windows, red channels, lit bells."""
from _ships_lib import *

s = Ship('v099_gargantuasiegeship'); m = s.m; RD = (1., .08, .03); AM = (1., .62, .4)
s.beacons(); s.clear(); s.engines((1., .17, .035), hot=(1., .56, .36), skip=lambda c: c[2] > 0)
s.strips(RD, 1.6)
s.gallery((0, -3.2), 45, 47, (6.4, 8), (5.8, 7.2), .22, col=(.1, .1, .105), accent=RD, warm=AM, pane=1.2)
e = m.sel(mat='Engine glow', fn=lambda P: P[:, 2] > 25); m.reassign(e, m.lightmat((1., .13, .03), 1.5, dict(mode='breathe', rate=.3, amt=.4))); s.maps = {}
c = A([0, 19., 0]); m.lathe(c + [0, 0, 31.6], c + [0, 0, 34.6], [(0, 5.5), (.3, 5.2), (.6, 4.2), (.85, 2.6), (1, .1)], mat=m.glassmat('glass.window', tint=[1., .55, .45], alpha=.07), wear=0, angle=80, segs=32)
for i in range(8):                                                          # iris blades between eye and glass
    a = np.radians(i * 45); q = A([np.sin(a), np.cos(a), 0]); m.box(c + [0, 0, 32.0] + q * 4.1, (1.1, 2.2, .3), bev=.05, rot=rotm('z', -i * 45 - 24), color=(.05, .025, .02), rough=.5, metal=.8)
m.lathe(c + [0, 0, 31.9], c + [0, 0, 33.0], [(0, 1.5), (.5, 1.2), (1, .2)], mat=m.lightmat((1., .5, .28), 2.4, dict(mode='breathe', rate=.3, amt=.3)), wear=0, angle=80, segs=20)
s.windows([('+x -x', [[-18, 34, -22], [18, 48, 22]], 1), ('+z -z', [[-14, 34, -22], [14, 48, 26]], .9), ('+x -x', [[-28, 11, -30], [28, 34, 28]], .45), ('+z -z', [[-28, 11, -30], [28, 26, 34]], .4)], color=AM, strength=1.4, clear=False)
s.slots([('+x -x', [[-28, 10, -30], [28, 34, 30]], .2)], RD, 2., deck=1.9)
s.navs(20, 0, r=.55, strobe=('+y', (0, 0, 24)))
s.flood([(5.6, 22), (5.6, 8), (5.6, -6), (5.6, -20), (14, -2)], warm=(1., .42, .22), k=.10)
s.done()
