from _vehB_kit import *
k = Kit('v039_stormcrownaval', L=17.97, top=(30, 613, 500), bot=(660, 1243, 500), side=(308, 935, 272), sharp=.5)
m = k.m; Z = lambda p: k.z(p, 'top'); z, y = k.z, k.y; IRON = (.03, .03, .032); BLU = (.09, .15, .22); GRY = (.36, .38, .4); BLK = dict(metal=.7, rough=.5); PT = dict(metal=.15, rough=.55); C = dict(bone='body')
fus = k.body([(308, 186, 190, .6, .5, 2, 2), (340, 177, 198, 8, .5, 2, 2), (380, 166, 205, 16, .5, 2, 2), (420, 154, 209, 23, .5, 2.1, 2.1), (470, 147, 211, 28, .5, 2.2, 2.2), (510, 140, 211, 31, .5, 2.2, 2.3), (548, 124, 211, 33, .45, 1.9, 2.4), (600, 124, 212, 37, .42, 1.8, 2.6), (700, 134, 210, 37, .42, 1.9, 2.8), (780, 147, 205, 26, .45, 2, 2.6), (860, 162, 199, 13, .5, 2, 2), (900, 174, 194, 7, .5, 2, 2), (935, 184, 190, 2, .5, 2, 2)], mode='arc', m=80, n=20)
# canopy with arch, sill and seat rails
gl = k.glass(.04, .1, color=(.35, .42, .48)); can = k.body([(414, 158, 163, 3, .2, 2, 2), (436, 142, 162, 14, .2, 2, 2), (464, 122, 160, 20, .2, 2.1, 2), (495, 113, 158, 22, .2, 2.1, 2), (525, 115, 152, 19, .2, 2.1, 2), (552, 124, 146, 9, .2, 2, 2)], mode='planar', mat=gl, views=('top', 'side', 'side'), bias=(1.6, 1, 1), m=36, n=16, half='up')
for p, r in ((468, .055), (532, .045)): k.bow(can, z(p), r, lift=.008, color=BLU, a=(0, 1))
k.rail(can, z(417), z(550), .02, .06, color=BLU)
# intake trunks beside the hull running back to the engines
k.body([(578, 178, 216, 13, .5, 7, 6), (620, 174, 221, 15, .5, 6, 5), (700, 167, 222, 17, .5, 4.5, 4.5), (800, 163, 210, 17, .5, 2.8, 2.8), (892, 164, 196, 15.5, .5, 2, 2)], cx=1.12, mode='planar', views=('top', 'side', 'bot'), m=40, n=18, mirror=True, caps=(0, 1), angle=26)
k.mouth(1.12, y(197), z(578), .8, 1.08, 1.6, n=7, rake=.35, lip=.035, color=GRY, taper=.8); k.fan(1.12, y(197), z(578) - 1.45, .3, blades=14); m.plate([[.72, y(180), z(560)], [.72, y(180), z(600)], [.72, y(215), z(600)], [.72, y(215), z(574)]], .05, color=GRY, mirror=True, **PT, **C)
k.nozzle(1.12, y(180), z(888), .4, 1.05, color=(.12, .11, .1), petals=18, r0=.47)
# leading-edge extensions and wings, flaps with fairings, tip rails
wy = [y(168), y(170), y(172), y(173), y(176), y(180)]; st = [(478, 190, 474, wy[0], .3), (462, 206, 472, wy[1], .3), (440, 246, 470, wy[2], .34), (418, 300, 467, wy[3], .32), (380, 345, 464, wy[4], .22), (338, 397, 457, wy[5], .1)]
k.wing(st, sub=4); S = np.array(st, float); I = lambda r, c: np.interp(-r, -S[:, 0], S[:, c]); pt = lambda r, u: np.array([k.x(r), I(r, 3), Z(I(r, 1) + (I(r, 2) - I(r, 1)) * u)])
for r0, r1, u, col in ((436, 390, .78, GRY), (386, 342, .74, BLU)):
    for sd in (1, -1):
        O = [pt(r0, u), pt(r1, u), pt(r1, .995), pt(r0, .995)]; tt = [I(r0, 4) * .33, I(r1, 4) * .33, .02, .02]; O = [p + [0, sd * q, 0] for p, q in zip(O, tt)]; m.plate(O if sd < 0 else O[::-1], .035, color=col, mirror=True, **PT, **C)
    r = (r0 + r1) / 2; m.lathe(pt(r, .55) - [0, I(r, 4) * .5, 0], pt(r, 1.02) - [0, .05, 0], [(0, .02), (.3, .08), (.7, .08), (1, .02)], segs=12, color=GRY, mirror=True, **PT, **C)
m.tube([pt(r, 0) + [0, 0, .01] for r in np.linspace(416, 339, 10)], np.linspace(.055, .035, 10), segs=8, color=GRY, mirror=True, **PT, **C)
x = k.x(334); m.lathe([x, y(180), Z(456)], [x, y(180), Z(362)], [(0, .06), (.05, .085), (.8, .085), (.9, .06), (1, .008)], segs=14, color=GRY, mirror=True, **PT, **C)
for a in (0, 90): m.box([x, y(180), Z(448)], [.5, .025, .34], rot=rotm('z', 45 + a), bev=.008, color=GRY, mirror=True, **PT, **C); m.box([x, y(180), Z(385)], [.36, .02, .2], rot=rotm('z', 45 + a), bev=.006, color=GRY, mirror=True, **PT, **C)
# tail: canted twin fins, all-moving stabilators
f = k.fin([(166, 768, 886, .26), (142, 782, 888, .2), (62, 850, 889, .08)], 1.52, cant=17); g = [f(t, .7) for t in np.linspace(.16, .9, 6)]
for o in (.05, -.05): m.tube([p + [o * (1.9 - i * .2), 0, 0] for i, p in enumerate(g)], .012, segs=5, color=(.01, .01, .012), mirror=True, **C)
m.lathe(f(.98, .2) + [0, 0, .1], f(.98, 1.05), [(0, .01), (.3, .05), (.8, .05), (1, .01)], segs=10, color=GRY, mirror=True, **PT, **C); m.cyl(f(.62, .97), f(.62, 1.03), .04, segs=10, color=(1, .1, .06), glow=(1.4, .1, .05), mirror=True, **C)
k.wing([(462, 1098, 1158, y(188), .2), (441, 1102, 1181, y(189), .17), (402, 1140, 1184, y(192), .1), (384, 1164, 1187, y(194), .05)], zv='bot', views=('bot', 'bot'), sub=3)
# spine lights and blades, radome boom, hook, gun trough, underside doors and stores
m.lathe([0, y(188), z(312)], [0, y(188), z(308) + .75], [(0, .07), (.15, .035), (1, .01)], segs=10, color=IRON, **BLK, **C); m.box([0, fus.top(0, z(610)) + .12, z(610)], [.05, .34, .34], bev=.02, color=IRON, **C); m.box([0, fus.bot(0, z(405)) - .08, z(405)], [.05, .26, .3], bev=.02, color=IRON, **C)
m.tube([[0, y(202), z(858)], [0, y(222), z(893)], [0, y(236), z(905)]], [.07, .06, .06], segs=10, color=IRON, **BLK, **C); m.box([0, y(238), z(910)], [.34, .12, .3], bev=.05, color=IRON, **BLK, **C)
m.lathe([0, y(187), z(925)], [0, y(187), z(935) - .1], [(0, .1), (.5, .13), (1, .05)], segs=14, color=IRON, **BLK, **C)
for p in (640, 662, 684): m.box([.55, fus.top(.55, z(p)) + .012, z(p)], [.34, .04, .1], bev=.015, rot=rotm('z', -22), color=IRON, mirror=True, **BLK, **C)
m.cyl([.28, fus.top(.28, z(372)) - .02, z(352)], [.28, fus.top(.28, z(372)) - .02, z(392)], .035, segs=10, color=IRON, mirror=True, **BLK, **C)
for p0, p1 in ((430, 482), (600, 690)): k.panel(fus.bot, z(p0), z(p1), .32, .34, .05, side=-1)
for r in (398,): p = pt(r, .3); m.box(p + [0, -.32, -.1], [.09, .45, 1.1], bev=.03, color=GRY, mirror=True, **PT, **C); m.lathe(p + [0, -.72, 1.75], p + [0, -.72, -2.0], [(0, .01), (.06, .1), (.2, .23), (.45, .27), (.7, .24), (.92, .1), (1, .02)], segs=22, color=GRY, mirror=True, **PT, **C)
for r in (398,): p = pt(r, .3) + [0, -.72, -1.6]; [m.box(p + [0, 0, 0], [.75, .025, .42], rot=rotm('z', a), bev=.008, color=BLU, mirror=True, **PT, **C) for a in (0, 90)]
k.gear(0, z(500), y(206), .33, .17, twin=.1, color=(.72, .73, .72), door=(1.0, .5, .04), doorcol=GRY, brace=1); k.gear(1.5, z(733), y(205), .43, .27, lean=.35, color=(.72, .73, .72), door=(.9, .6, .04), doorcol=GRY, brace=1)
k.m.material(0, rough=.6, metal=.1, normal=.7, color=(.62, .68, .76)); k.sheen(0, .6); k.save()
