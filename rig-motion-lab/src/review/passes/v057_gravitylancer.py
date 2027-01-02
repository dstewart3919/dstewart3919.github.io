from _vehB_kit import *
k = Kit('v057_gravitylancer', L=10.48, top=(542, 1227, 501), bot=(542, 1227, 501), side=(345, 918, 262), sharp=.6)
m = k.m; z, y = k.z, k.y; GOLD = (.6, .4, .1); GD = dict(metal=.95, rough=.34); BLK = dict(metal=.8, rough=.45); IRON = (.05, .048, .045); C = dict(bone='body')
# lance hull: ridge-backed upper shell over a dark machinery keel
hull = k.body([(347, 183, 189, 1, .5, 2, 2), (400, 173, 195, 10, .45, 1.7, 2), (460, 162, 201, 19, .4, 1.6, 2), (520, 149, 207, 29, .4, 1.6, 2), (600, 132, 214, 43, .4, 1.6, 2.2), (660, 120, 226, 57, .42, 1.6, 2.4), (740, 112, 236, 72, .45, 1.7, 2.6), (800, 113, 238, 74, .46, 1.8, 2.6), (850, 121, 230, 64, .46, 2, 2.4), (872, 130, 222, 54, .46, 2, 2.2)], mode='side', m=64, n=17, angle=32)
# ridge crest running aft over the drive, side shells and lower chine blades: each a separate pointed armour piece
k.body([(560, 136, 150, 3, .3, 2, 3), (660, 114, 150, 13, .3, 2.6, 3), (760, 104, 150, 16, .3, 2.8, 3), (840, 110, 146, 17, .3, 2.8, 3), (885, 117, 142, 12, .3, 2.6, 3), (908, 126, 133, 2, .4, 2, 2)], mode='planar', m=30, n=9, views=('side', 'side', 'side'))
for cx, r in ((1.02, [(560, 160, 172, 2, .5, 2, 2), (610, 148, 181, 9, .5, 3, 2.4), (700, 142, 184, 13, .5, 3.2, 2.4), (800, 146, 183, 13, .5, 3.2, 2.4), (850, 156, 181, 9, .5, 3, 2.4), (882, 168, 175, 2, .5, 2, 2)]), (.62, [(430, 172, 182, 2, .5, 2, 2), (500, 164, 184, 6, .5, 2.6, 2), (600, 150, 180, 9, .5, 2.8, 2), (680, 144, 172, 6, .5, 2.6, 2), (720, 152, 162, 2, .5, 2, 2)])):
    k.body(r, cx=cx, mode='planar', m=28, n=8, views=('side', 'side', 'side'), mirror=True)
k.body([(640, 214, 236, 3, .6, 3, 3), (680, 205, 243, 10, .6, 4, 3), (760, 203, 246, 12, .6, 4, 3), (830, 206, 243, 11, .6, 4, 3), (862, 214, 234, 4, .6, 3, 3)], cx=.72, mode='planar', m=24, n=8, views=('side', 'side', 'bot'), mirror=True)
# canopy: long dark lens let into the ridge, framed
gl = k.glass(.04, .1, color=(.02, .03, .04)); can = k.body([(476, 157, 172, 2, .3, 2, 2), (510, 146, 168, 9, .3, 2, 2), (560, 134, 160, 13, .3, 2, 2), (610, 126, 148, 11, .3, 2, 2), (640, 124, 138, 3, .3, 2, 2)], mode='planar', mat=gl, m=30, n=10, views=('side', 'side', 'side'), half='up', yoff=.05)
for p in (505, 540, 578, 612): k.bow(can, z(p), .022, lift=.006, color=GOLD, a=(0, 1))
k.rail(can, z(482), z(636), .5, .02, color=GOLD); k.rail(can, z(478), z(638), .02, .032, color=GOLD)
# gravity ring: gold torus on the crest, axle rods, dark lens with a lit core
c = np.array([0, y(110), z(788)]); th = np.linspace(0, 2 * np.pi, 41); R = .56
for x0, r, col, kw in ((0, .16, GOLD, GD), (.15, .07, IRON, BLK), (-.15, .07, IRON, BLK)): m.tube([c + [x0, R * np.sin(t), R * np.cos(t)] for t in th], r, segs=12, color=col, **kw, **C)
for t in np.arange(12) * np.pi / 6: d = np.array([0, np.sin(t), np.cos(t)]); m.box(c + d * (R + .02), [.42, .13, .16], bev=.03, rot=rotm('x', -np.degrees(t) + 90), color=IRON if round(t * 6 / np.pi) % 2 else GOLD, **GD, **C); m.cyl(c + d * .36, c + d * .22, .035, segs=8, color=IRON, **BLK, **C)
m.lathe(c - [.2, 0, 0], c + [.2, 0, 0], [(0, .1), (.15, .2), (.5, .24), (.85, .2), (1, .1)], segs=24, color=IRON, **BLK, **C); m.lathe(c - [.235, 0, 0], c + [.235, 0, 0], [(0, .02), (.1, .1), (.5, .13), (.9, .1), (1, .02)], segs=20, color=(1, .75, .3), glow=(3, 1.7, .5), metal=0, rough=.3, **C)
for sx in (1,): m.cyl(c + [.2, 0, 0], c + [1.5, 0, 0], .035, segs=10, color=IRON, mirror=True, **BLK, **C); m.lathe(c + [1.42, 0, 0], c + [1.66, 0, 0], [(0, .05), (.3, .085), (.7, .085), (1, .02)], segs=14, color=GOLD, mirror=True, **GD, **C); m.box(c + [.36, -.36, 0], [.14, .7, .5], bev=.04, color=IRON, mirror=True, **BLK, **C)
# drooped blade wings with a slat gap, root fairing and tip spikes
st = [(414, 990, 1098, y(196), .3), (396, 1012, 1106, y(206), .26), (372, 1042, 1118, y(222), .2), (348, 1073, 1127, y(240), .1)]
k.wing(st, X=[.95, 1.6, 2.6, 3.65], zv='bot', views=('bot', 'bot')); wz = lambda p: k.z(p, 'bot')
m.tube([[1.0, y(196), wz(988)], [1.6, y(206), wz(1010)], [2.6, y(222), wz(1040)], [3.65, y(240), wz(1071)]], [.09, .08, .065, .04], segs=8, color=GOLD, mirror=True, **GD, **C)
m.lathe([3.66, y(240.5), wz(1050)], [3.66, y(240.5), wz(1150)], [(0, .01), (.2, .07), (.7, .075), (1, .02)], segs=12, color=IRON, mirror=True, **BLK, **C)
k.body([(690, 186, 200, 2, .5, 2, 2), (730, 180, 207, 14, .5, 3, 3), (810, 180, 207, 16, .5, 3, 3), (858, 186, 201, 4, .5, 2, 2)], cx=1.12, mode='planar', m=20, n=8, views=('side', 'side', 'bot'), mirror=True)
# single great drive: banded casing, gold lips, nested inner rings and a lit throat
o = np.array([0, y(186), z(862)])
k.ring(o, [(.35, .82), (.05, .86), (0, .86), (-.02, .82), (-.2, .84), (-.22, .88), (-.3, .88), (-.32, .83), (-.55, .82), (-.57, .87), (-.66, .87), (-.68, .8), (-.95, .72), (-.97, .76), (-1.02, .74), (-1.02, .64), (-.6, .6), (-.2, .5)], segs=40, color=IRON, **BLK, angle=25)
for dz, r in ((-.26, .885), (-.615, .875), (-1.0, .755)): m.tube([o + [r * np.cos(t), r * np.sin(t), dz] for t in th], .022, segs=6, color=GOLD, **GD, **C)
for t in np.arange(20) * np.pi / 10: d = np.array([np.cos(t), np.sin(t), 0]); m.box(o + d * .835 + [0, 0, -.44], [.07, .1, .2], bev=.015, rot=rotm('z', np.degrees(t) - 90), color=(.09, .085, .08), **BLK, **C); m.box(o + d * .59 + [0, 0, -.7], [.03, .1, .4], bev=.01, rot=rotm('z', np.degrees(t) - 90), color=IRON, **BLK, **C)
k.ring(o, [(-.3, .56), (-.3, .001)], segs=40, color=(.03, .025, .02)); k.ring(o, [(-.32, .4), (-.62, .34), (-.62, .28), (-.3, .3)], segs=32, color=GOLD, **GD); k.ring(o, [(-.36, .3), (-.36, .001)], segs=32, color=(1, .6, .2), glow=(1.6, .7, .12)); m.lathe(o - [0, 0, .3], o - [0, 0, .72], [(0, .14), (.5, .12), (1, .02)], segs=18, color=IRON, **BLK, **C)
# lance tip, keel plant, chin gun ports, sensors, vents and skids
m.lathe([0, y(186), z(352)], [0, y(186), z(345) + .28], [(0, .06), (.3, .045), (1, .004)], segs=14, color=GOLD, **GD, **C)
for p, w in ((640, .5), (690, .62), (740, .66), (790, .66), (836, .58)): b = hull.bot(0, z(p)); m.box([0, b + .02, z(p)], [w, .16, .62], bev=.04, color=IRON, **BLK, **C); m.box([0, b - .07, z(p)], [w * .55, .07, .4], bev=.02, color=(.1, .095, .09), **BLK, **C)
for x in (.36,): m.tube([[x, hull.bot(x, z(p)) - .02, z(p)] for p in (560, 620, 700, 780, 850)], .045, segs=8, color=(.12, .1, .08), mirror=True, **BLK, **C); m.tube([[x + .12, hull.bot(x + .12, z(p)) - .01, z(p)] for p in (600, 660, 740, 830)], .03, segs=8, color=GOLD, mirror=True, **GD, **C)
m.cyl([.42, y(196), z(500)], [.42, y(196), z(452)], .045, segs=12, color=IRON, mirror=True, **BLK, **C); m.cyl([.42, y(196), z(520)], [.42, y(196), z(494)], .08, segs=12, color=GOLD, mirror=True, **GD, **C)
for p in (700, 722, 744): S = hull.at(z(p))[0]; q = S[10]; m.box(q + [0, .02, 0], [.3, .05, .1], bev=.015, rot=rotm('z', -48), color=IRON, mirror=True, **BLK, **C)
for x, p in ((.75, 690), (.85, 800)):
    b = hull.bot(x, z(p)); g = k.g; m.cyl([x, b + .1, z(p)], [x * 1.25, g + .1, z(p)], .07, segs=12, color=IRON, mirror=True, **BLK, **C); m.tube([[x, b + .1, z(p) + .5], [x * 1.2, g + .25, z(p) + .05]], .035, segs=8, color=GOLD, mirror=True, **GD, **C); m.box([x * 1.25, g + .05, z(p)], [.3, .1, .75], bev=.04, color=IRON, mirror=True, **BLK, **C)
k.m.material(0, rough=.42, metal=.55, normal=.8, color=(1, .96, .9)); k.save()
