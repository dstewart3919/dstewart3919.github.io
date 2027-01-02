from _vehB_kit import *
k = Kit('v041_silverarrow', L=16.45, zn=8.98, top=(45, 577, 479), bot=(688, 1198, 486), side=(388, 888, 254), sharp=.6)
m = k.m; Z = lambda p: k.z(p, 'top'); z, y = k.z, k.y; IRON = (.03, .03, .032); AL = (.62, .63, .64); LT = (.5, .51, .52); BLK = dict(metal=.75, rough=.42); PT = dict(metal=.85, rough=.32); C = dict(bone='body')
fus = k.body([(390, 137, 189, 20, .5, 2, 2), (396, 134, 191, 22, .5, 2, 2), (410, 130, 194, 26, .5, 2, 2), (445, 124, 200, 32, .5, 2.05, 2.05), (500, 121, 206, 36, .5, 2.1, 2.1), (560, 121, 209, 38, .5, 2.1, 2.1), (640, 124, 209, 38, .5, 2.1, 2.1), (720, 131, 205, 35, .5, 2, 2), (800, 139, 198, 28, .5, 2, 2), (850, 145, 193, 21, .5, 2, 2), (874, 149, 189, 18, .5, 2, 2)], mode='arc', m=60, n=20, caps=(0, 0))
# nose intake: polished lip, dark duct, splitter and centre bullet
c = np.array([0, y(163), z(390)]); k.mouth(0, y(163), z(390), 20 * 2 * k.s['top'], 52 * k.s['side'], 1.5, n=2, lip=.055, color=AL, taper=.72, segs=48); k.fan(0, y(163), z(390) - 1.4, .44, blades=20); m.box(c + [0, 0, -.55], [.05, 1.42, .7], bev=.02, color=(.2, .2, .2), **BLK, **C); m.lathe(c + [0, .02, -1.0], c + [0, .02, .02], [(0, .26), (.35, .24), (.75, .12), (1, .015)], segs=20, color=LT, **PT, **C)
m.lathe(c + [0, .72, .0], c + [0, .72, .75], [(0, .03), (.2, .02), (1, .008)], segs=8, color=IRON, **BLK, **C)
# framed bubble canopy
gl = k.glass(.04, .1, color=(.35, .4, .45)); can = k.body([(456, 122, 128, 3, .2, 2, 2), (476, 109, 128, 16, .2, 2.1, 2), (506, 99, 127, 21.5, .2, 2.2, 2), (548, 100, 127, 20.5, .2, 2.2, 2), (572, 108, 127, 14, .2, 2.1, 2), (604, 119, 126, 3, .2, 2, 2)], mode='planar', mat=gl, views=('top', 'top', 'top'), m=36, n=16, half='up')
for p, r in ((480, .04), (498, .03), (546, .04), (566, .03)): k.bow(can, z(p), r, lift=.008, color=AL, a=(0, 1))
k.rail(can, z(458), z(600), .015, .055, color=AL); k.rail(can, z(498), z(604), .5, .026, color=AL)
# swept wings, fences, flaps, tip tanks with fins
st = [(452, 200, 384, y(168), .5), (438, 218, 372, y(169), .5), (424, 238, 366, y(171), .46), (376, 298, 402, y(178), .34), (324, 363, 438, y(186), .2), (316, 372, 440, y(187), .18)]
k.wing(st, sub=3); pt = k.flap(st, 420, 380, .72, LT, **PT); k.flap(st, 376, 330, .7, AL, **PT)
for r in (412, 384, 352): m.lathe(pt(r, .55) - [0, .16, 0], pt(r, 1.05) - [0, .06, 0], [(0, .015), (.3, .075), (.7, .07), (1, .012)], segs=12, color=LT, mirror=True, **PT, **C)
for r in (398, 352): m.plate([pt(r, .0) + [0, .04, .04], pt(r, .03) + [0, .26, 0], pt(r, .6) + [0, .26, 0], pt(r, .72) + [0, .06, 0]], .03, color=AL, mirror=True, **PT, **C)
m.tube([pt(r, 0) + [0, 0, .012] for r in np.linspace(436, 324, 10)], np.linspace(.07, .04, 10), segs=8, color=AL, mirror=True, **PT, **C)
xt = k.x(311); r = 13; k.body([(704, 196, 198, 1, .5, 2, 2), (720, 189, 205, 7, .5, 2, 2), (750, 184, 210, 12, .5, 2, 2), (790, 183, 211, 13, .5, 2, 2), (830, 187, 207, 10, .5, 2, 2), (866, 196, 199, 1.5, .5, 2, 2)], cx=xt, texx=k.x(312), texb=k.x(320, 'bot'), mode='arc', m=30, n=12, mirror=True)
for a in (45, 135): m.box([xt, y(197), z(846)], [.95, .025, .4], rot=rotm('z', a), bev=.01, color=AL, mirror=True, **PT, **C)
for q in (748, 806): m.tube([[xt + 12.6 * k.s['top'] * np.cos(t), y(197) + 14 * k.s['side'] * np.sin(t), z(q)] for t in np.linspace(0, 2 * np.pi, 29)], .014, segs=5, color=IRON, mirror=True, **BLK, **C)
# swept fin with mid-set tailplane
f = k.fin([(140, 752, 884, .32), (128, 778, 888, .27), (84, 836, 903, .18), (40, 886, 913, .08)], 0, skin=[(424, 244, 364), (376, 300, 398), (330, 358, 430)]); [m.tube([f(t, .68) + [o * (1.5 - t), 0, 0] for t in np.linspace(.2, .96, 8)], .013, segs=5, color=IRON, **C) for o in (.09, -.09)]
s2 = [(479, 484, 548, y(84), .2), (468, 490, 549, y(84), .17), (402, 547, 570, y(82), .07)]; k.wing([(a, b + 14, c + 14, *d) for a, b, c, *d in s2], sub=3, X=[0, .35, 2.4]); m.lathe([0, y(84), z(832)], [0, y(84), z(912)], [(0, .01), (.25, .15), (.7, .15), (1, .02)], segs=16, color=AL, **PT, **C)
m.cyl(f(.64, 1.0), f(.64, 1.12), .035, segs=8, color=(1, .1, .06), glow=(1.4, .1, .05), **C)
# jet pipe, airbrakes, gun fairings, aerials, vents, gear
k.nozzle(0, y(169), z(872), .47, .62, color=(.16, .15, .14), petals=20, r0=.56)
m.box([1.02, y(170), z(806)], [.05, .62, 1.3], bev=.02, rot=rotm('z', 8) @ rotm('y', -7), color=LT, mirror=True, **PT, **C)
for x, a in ((.36, 1), (.62, 1)): b = fus.bot(x, z(428)); m.lathe([x, b + .02, z(470)], [x, b + .06, z(396)], [(0, .01), (.2, .08), (.7, .07), (.72, .04), (1, .035)], segs=12, color=IRON if x > .5 else LT, mirror=True, **BLK, **C)
for p in (650, 676): m.box([.42, fus.top(.42, z(p)) + .01, z(p)], [.3, .05, .13], bev=.018, rot=rotm('z', -20), color=IRON, mirror=True, **BLK, **C)
for p in (640, 720): m.box([0, fus.top(0, z(p)) + .1, z(p)], [.03, .24, .24], bev=.01, color=IRON, **C)
m.box([0, fus.bot(0, z(560)) - .08, z(560)], [.03, .2, .3], bev=.01, color=IRON, **C); k.panel(fus.bot, z(438), z(486), .3, .3, .045, side=-1)
k.gear(0, z(425), y(192), .44, .2, color=(.6, .61, .62), door=(1.1, .5, .04), doorcol=AL); k.gear(2.15, z(661), y(180), .55, .26, lean=-.05, color=(.6, .61, .62), door=(1.0, 1.0, .04), doorcol=AL); m.box([1.3, y(188), z(661)], [1.1, .12, 1.0], bev=.05, color=LT, mirror=True, **PT, **C)
k.m.material(0, rough=.36, metal=.75, normal=.8, color=(.8, .81, .83)); k.save()
