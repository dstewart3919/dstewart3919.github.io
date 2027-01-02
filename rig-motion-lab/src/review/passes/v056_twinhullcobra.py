from _vehB_kit import *
k = Kit('v056_twinhullcobra', L=13.95, top=(46, 598, 500), bot=(667, 1228, 502), side=(371, 921, 290), sharp=.5)
m = k.m; z, y = k.z, k.y; IRON = (.05, .05, .052); STL = (.3, .3, .29); BLU = (.03, .055, .12); BLK = dict(metal=.8, rough=.42); PT = dict(metal=.3, rough=.55); C = dict(bone='body'); XB = 2.42
# side hulls: tall slab-sided pontoons with pointed bows
boom = k.body([(373, 214, 234, 9, .5, 3, 3), (396, 200, 247, 18, .5, 3, 3), (440, 180, 259, 26, .5, 3.2, 3.2), (500, 162, 268, 33, .5, 3.4, 3.4), (580, 145, 276, 38, .5, 3.4, 3.4), (680, 136, 280, 41, .5, 3.4, 3.4), (780, 139, 277, 40, .5, 3.4, 3.4), (850, 148, 268, 35, .5, 3.2, 3.2), (884, 160, 256, 28, .5, 3, 3)], cx=XB, texx=97 * k.s['top'], texb=97 * k.s['bot'], mode='planar', m=44, n=18, mirror=True, angle=26, bias=(1.1, 1, 1))
# centre hull
hull = k.body([(386, 180, 206, 15, .5, 3, 3), (420, 165, 217, 26, .5, 3, 3), (470, 145, 226, 35, .48, 2.8, 3), (520, 118, 232, 43, .44, 2.6, 3), (566, 93, 236, 50, .42, 2.5, 3), (630, 81, 239, 54, .42, 2.5, 3), (690, 80, 240, 55, .42, 2.5, 3), (750, 94, 238, 53, .44, 2.5, 3), (820, 113, 233, 46, .46, 2.6, 3), (884, 130, 226, 38, .48, 2.8, 3)], mode='planar', views=('top', 'side', 'bot'), bias=(2.2, 1, 1), m=44, n=20, angle=26)
# faceted canopy in a pale frame
gl = k.glass(.05, .1, color=(.05, .065, .075)); k.sheen(gl, 1)
k.pane(hull, z(518), z(566), .4, .6, mat=gl, frame=.06, color=STL, lift=.03); k.pane(hull, z(570), z(618), .4, .6, mat=gl, frame=.06, color=STL, lift=.03); k.pane(hull, z(524), z(570), .24, .385, mat=gl, frame=.05, color=STL, lift=.03, mirror=True, f0b=.2); k.pane(hull, z(574), z(612), .2, .385, mat=gl, frame=.05, color=STL, lift=.03, mirror=True, f0b=.28); k.pane(hull, z(622), z(642), .22, .78, frame=.05, color=STL, lift=.05, nf=12)
# bridges between the hulls: armoured spars, machinery and struts
k.body([(556, 186, 212, 22, .5, 6, 6), (590, 170, 220, 30, .5, 6, 6), (700, 166, 222, 30, .5, 6, 6), (806, 176, 218, 24, .5, 6, 6)], cx=1.32, texx=60 * k.s['top'], texb=70 * k.s['bot'], mode='arc', m=16, n=12, mirror=True, angle=24, uvw=.6)
for q, h in ((548, .5), (582, .62), (742, .6), (800, .5)): m.box([1.42, y(188), z(q)], [1.1, h, .34], bev=.07, color=STL if q in (548, 742) else IRON, mirror=True, **BLK, **C)
for q in (520, 530, 830, 840): m.cyl([.9, y(192), z(q)], [1.9, y(192), z(q)], .07, segs=10, color=IRON, mirror=True, **BLK, **C)
k.mouth(1.32, y(200), z(553), .9, .62, .9, n=6, lip=.045, color=STL, vanes=2)
# hull plates, hatches and light strips
for a, b, f0, f1 in ((400, 452, .4, .6), (458, 506, .4, .6), (654, 700, .4, .6), (706, 756, .4, .6), (764, 812, .4, .6), (818, 872, .4, .6), (650, 712, .2, .37), (718, 790, .2, .37), (430, 500, .14, .36)): k.pane(hull, z(a), z(b), f0, f1, lift=.05, frame=.025, color=STL, nz=3, nf=4, mirror=abs(f0 + f1 - 1) > .01)
for a, b in ((398, 452), (460, 540), (548, 628), (636, 716), (724, 800), (808, 872)): k.pane(boom, z(a), z(b), .36, .64, lift=.06, frame=.028, color=STL, nz=3, nf=5, mirror=True)
for a, b in ((470, 560), (570, 668), (678, 770), (780, 866)):
    k.pane(boom, z(a), z(b), .02, .2, lift=.05, frame=.028, color=STL, nz=3, nf=5, view='side', mirror=True) if False else k.pane(boom, z(a), z(b), .8, .98, lift=.05, frame=.028, color=STL, nz=3, nf=5, view='side', mirror=True)
for q in (590, 700, 800): m.box([XB + 1.06, y(208 if q != 800 else 206), z(q)], [.12, .34, .8], bev=.04, color=IRON, mirror=True, **BLK, **C); [m.box([XB + 1.1, y(208 if q != 800 else 206) + o, z(q)], [.08, .04, .7], bev=.01, color=STL, mirror=True, **BLK, **C) for o in (-.1, 0, .1)]
# bow grilles, chin sensor and guns
k.mouth(XB, y(225), z(373) + .02, .42, .46, .3, n=6, lip=.04, color=STL, vanes=0); [m.box([XB, y(225) + o, z(373) + .02], [.4, .035, .1], bev=.01, color=STL, mirror=True, **BLK, **C) for o in (-.13, 0, .13)]
m.box([0, y(194), z(386) + .02], [.62, .34, .14], bev=.05, color=STL, **BLK, **C); m.box([0, y(194), z(386) + .1], [.44, .16, .05], bev=.02, color=(.35, .8, 1), glow=(.4, 1.5, 2.2), **C)
m.box([0, y(226), z(430)], [.5, .34, 1.3], bev=.09, color=IRON, **BLK, **C); [m.cyl([.13 * s, y(228), z(420)], [.13 * s, y(228), z(376)], .05, segs=10, color=STL, **BLK, **C) for s in (-1, 1)]
# engines: four in the centre hull, one on each bridge, two stacked in each side hull
def bell(x, yy, zz, r, ln): k.ring([x, yy, zz], [(.35, r * .9), (0, r * 1.12), (-ln * .2, r * 1.12), (-ln * .23, r), (-ln * .5, r), (-ln * .53, r * 1.08), (-ln * .7, r * 1.08), (-ln * .73, r * .98), (-ln, r * .94), (-ln, r * .8), (-ln * .4, r * .68)], segs=28, color=STL, mirror=x > 0, angle=20, **BLK); k.ring([x, yy, zz], [(-ln * .45, r * .74), (-ln * .45, .001)], segs=24, color=(.4, .7, 1), glow=(.12, .5, 1.3), mirror=x > 0); [m.box([x + r * .86 * np.cos(t), yy + r * .86 * np.sin(t), zz - ln * .82], [r * .1, r * .16, ln * .26], bev=.008, rot=rotm('z', np.degrees(t) - 90), color=IRON, mirror=x > 0, **BLK, **C) for t in np.arange(8) * np.pi / 4]
m.box([0, y(190), z(884)], [1.75, 1.95, .5], bev=.2, color=IRON, **BLK, **C)
for q in (173, 204): bell(.38, y(q), z(890), .33, .75)
bell(1.32, y(197), z(806), .36, .95); m.cyl([1.32, y(197), z(790)], [1.32, y(197), z(812)], .42, segs=20, color=IRON, mirror=True, **BLK, **C)
for q in (186, 226): bell(XB, y(q), z(884), .44, .9)
m.box([XB, y(208), z(884)], [1.15, 2.1, .36], bev=.14, color=IRON, mirror=True, **BLK, **C)
# undersides: open bays full of machinery, keel pipes, skids
k.greeble(boom.bot, z(440), z(850), (XB - .5, XB + .5), 34, seed=11, h=.16, cols=(IRON, STL, (.12, .12, .12))); k.greeble(hull.bot, z(430), z(860), (0, .85), 30, seed=5, h=.15, cols=(IRON, STL, (.12, .12, .12)))
for x, ev in ((.62, hull), (XB - .62, boom)): m.tube([[x, ev.bot(x, z(q)) - .03, z(q)] for q in (470, 560, 660, 760, 840)], .06, segs=8, color=IRON, mirror=True, **BLK, **C)
for q in (470, 780): m.box([XB, k.g + .06, z(q)], [.7, .12, 1.5], bev=.05, color=IRON, mirror=True, **BLK, **C); [m.box([XB + o, (k.g + boom.bot(XB, z(q))) / 2 + .06, z(q)], [.14, boom.bot(XB, z(q)) - k.g + .2, .3], bev=.03, color=STL, mirror=True, **BLK, **C) for o in (-.24, .24)]
for x, q in ((.5, 700), (XB, 640), (XB, 760)): ev = hull if x < 1 else boom; t = ev.top(x, z(q)); m.lathe([x, t - .02, z(q)], [x, t + .14, z(q)], [(0, .17), (.6, .15), (1, .05)], segs=14, color=STL, mirror=True, **BLK, **C)
m.cyl([0, y(80), z(712)], [0, y(80) + .9, z(720)], .022, segs=6, color=IRON, **BLK, **C); m.box([0, y(79) + .1, z(735)], [.06, .4, .6], bev=.02, color=BLU, **PT, **C)
k.m.material(0, rough=.5, metal=.3, normal=1, color=(.72, .76, .86)); k.sheen(0, .6); k.save()
