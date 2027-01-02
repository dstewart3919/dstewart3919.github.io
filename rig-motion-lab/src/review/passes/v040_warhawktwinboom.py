from _vehB_kit import *
k = Kit('v040_warhawktwinboom', L=17.9, top=(28, 566, 478), bot=(652, 1230, 482), side=(358, 955, 270), sharp=.5)
m = k.m; Z = lambda p: k.z(p, 'top'); z, y = k.z, k.y; IRON = (.03, .03, .03); OL = (.12, .15, .07); TAN = (.3, .26, .16); BLK = dict(metal=.7, rough=.48); PT = dict(metal=.1, rough=.65); C = dict(bone='body')
fus = k.body([(359, 182, 189, 1, .5, 2, 2), (366, 175, 196, 6, .5, 2, 2), (384, 166, 202, 13, .5, 2, 2), (410, 157, 206, 20, .5, 2, 2.1), (440, 149, 208, 27, .5, 2.1, 2.2), (480, 142, 209, 32, .5, 2.2, 2.4), (520, 128, 210, 36, .48, 2, 2.5), (565, 116, 210, 38, .46, 1.9, 2.6), (620, 120, 209, 39, .46, 1.9, 2.6), (700, 130, 206, 35, .46, 2, 2.4), (780, 138, 200, 27, .48, 2, 2.2), (836, 144, 192, 20, .5, 2, 2)], mode='arc', m=60, n=18)
# tandem canopy
gl = k.glass(.05, .1, color=(.3, .35, .38)); can = k.body([(424, 148, 156, 4, .2, 2, 2), (440, 130, 153, 17, .2, 2.3, 2), (466, 113, 150, 23, .2, 2.4, 2), (500, 107, 146, 24, .2, 2.4, 2), (524, 109, 142, 22, .2, 2.3, 2), (545, 114, 134, 10, .2, 2, 2)], mode='planar', mat=gl, views=('top', 'top', 'top'), m=32, n=16, half='up')
for p, r in ((444, .045), (474, .05), (505, .045), (524, .055)): k.bow(can, z(p), r, lift=.008, color=OL, a=(0, 1))
k.rail(can, z(426), z(543), .015, .06, color=OL); k.rail(can, z(474), z(543), .5, .03, color=OL)
# straight wing with flaps, ailerons and tip caps
st = [(452, 214, 372, y(155), .6), (425, 223, 364, y(156), .56), (385, 231, 354, y(157), .48), (330, 247, 342, y(158), .36), (286, 260, 331, y(159), .24)]
k.wing(st, sub=2); pt = k.flap(st, 380, 345, .74, (.2, .21, .13), **PT); k.flap(st, 341, 292, .74, TAN, **PT); k.flap(st, 424, 406, .76, (.2, .21, .13), **PT)
for r in (372, 352, 316): m.lathe(pt(r, .6) - [0, .2, 0], pt(r, 1.06) - [0, .08, 0], [(0, .015), (.3, .09), (.7, .08), (1, .012)], segs=12, color=OL, mirror=True, **PT, **C)
m.tube([pt(r, 0) + [0, 0, .01] for r in np.linspace(422, 288, 8)], np.linspace(.09, .05, 8), segs=8, color=TAN, mirror=True, **PT, **C); p = pt(285, .5); m.lathe(p + [.02, 0, 1.15], p + [.02, 0, -1.2], [(0, .01), (.15, .1), (.8, .1), (1, .01)], segs=12, color=OL, mirror=True, **PT, **C)
m.box(p + [.1, 0, .6], [.06, .07, .22], bev=.02, color=(1, .1, .05), glow=(1.5, .1, .05), **C); m.box((p + [.1, 0, .6]) * [-1, 1, 1], [.06, .07, .22], bev=.02, color=(.1, 1, .25), glow=(.1, 1.5, .3), **C)
# shoulder intakes beside the hull
k.body([(538, 150, 176, 8, .5, 5, 5), (600, 148, 178, 10, .5, 4, 4), (700, 150, 176, 9, .5, 3, 3), (770, 156, 172, 4, .5, 2, 2)], cx=1.36, mode='arc', m=20, n=10, mirror=True, caps=(0, 1)); k.mouth(1.36, y(163), z(538), .54, .76, .8, n=5, rake=.15, lip=.035, color=OL)
# underslung engines with real fans and pipes
X = 3.3; tb = 120 * k.s['bot']; k.body([(550, 183, 211, 19, .5, 2, 2), (558, 178, 216, 22, .5, 2, 2), (590, 171, 222, 25, .5, 2.05, 2.05), (640, 168, 224, 26.5, .5, 2.1, 2.1), (710, 169, 223, 26, .5, 2.05, 2.05), (756, 176, 217, 21, .5, 2, 2), (784, 183, 210, 16, .5, 2, 2)], cx=X, texb=tb, mode='side', m=30, n=16, mirror=True, caps=(0, 0))
R = 19 * k.s['top']; k.ring([X, y(197), z(550)], [(-.03, R + .02), (.05, R), (.08, R - .05), (.04, R - .1), (-.7, R - .06)], segs=40, color=(.42, .42, .38), metal=.8, rough=.3, mirror=True, ell=.68); k.fan(X, y(197), z(550) - .55, R - .14, blades=20); k.ring([X, y(197), z(550) - .5], [(0, R), (0, R - .2)], segs=36, color=(.02, .02, .02), flip=True, mirror=True)
k.nozzle(X, y(196.5), z(780), .4, .6, color=(.13, .12, .11), petals=18, r0=.5)
for q in (588, 640, 712): r_ = np.interp(q, [588, 640, 712], [25.6, 27, 26.5]) * k.s['top']; h_ = np.interp(q, [588, 640, 712], [26.4, 28.6, 27.6]) * k.s['side']; m.tube([[X + r_ * np.cos(t), y(196.3) + h_ * np.sin(t), z(q)] for t in np.linspace(0, 2 * np.pi, 33)], .013, segs=5, color=IRON, mirror=True, **BLK, **C)
m.box([X, y(166), z(640)], [.5, .5, 2.6], bev=.12, color=OL, mirror=True, **PT, **C)
# tail booms, twin fins with rudders, joining tailplane
XB = k.x(397); k.body([(560, 158, 170, 3, .5, 2, 2), (620, 152, 180, 9, .5, 2.2, 2.2), (680, 151, 185, 12, .5, 2.1, 2.1), (780, 155, 185, 11, .5, 2, 2), (880, 160, 184, 8, .5, 2, 2), (940, 165, 180, 4.5, .5, 2, 2), (954, 169, 176, 1.5, .5, 2, 2)], cx=XB, texb=k.x(392, 'bot'), mode='arc', m=36, n=12, mirror=True)
f = k.fin([(176, 850, 944, .16), (160, 836, 948, .26), (142, 843, 948, .25), (100, 874, 946, .18), (57, 905, 943, .1)], XB); [m.tube([f(t, .66) + [o, 0, 0] for t in (.32, .6, .97)], .013, segs=5, color=IRON, mirror=True, **C) for o in (.085, -.085)]; m.lathe(f(1, .0) + [0, 0, .06], f(1, 1) - [0, 0, .06], [(0, .01), (.2, .07), (.8, .07), (1, .01)], segs=10, color=OL, mirror=True, **PT, **C); m.cyl(f(.75, .98), f(.75, 1.05), .04, segs=8, color=(1, .1, .06), glow=(1.4, .1, .05), mirror=True, **C)
s2 = [(478, 491, 546, y(127), .24), (397, 499, 548, y(127), .24), (380, 503, 549, y(127), .2)]; k.wing(s2, sub=2); k.flap(s2, 474, 402, .68, (.2, .21, .13), **PT); m.lathe([0, y(127), Z(476)], [0, y(127), Z(566)], [(0, .01), (.25, .13), (.6, .13), (1, .015)], segs=14, color=OL, **PT, **C)
# stern grille, spine gear, nose sensor and probe, underwing pylons with tanks, undercarriage
k.ring([0, y(168), z(834)], [(0, .68), (-.25, .62), (-.25, .52), (.2, .5)], segs=32, color=IRON, ell=1.05, **BLK); k.ring([0, y(168), z(834)], [(.1, .52), (.1, .001)], segs=32, color=(.01, .01, .01), ell=1.05); [m.box([0, y(168) + d, z(834) - .1], [np.sqrt(max(.27 - d * d, .01)) * 2, .045, .22], bev=.01, rot=rotm('x', 25), color=(.12, .12, .11), **BLK, **C) for d in np.linspace(-.4, .4, 6)]
for p in (570, 612, 706): m.box([0, fus.top(0, z(p)) + .1, z(p)], [.04, .24, .28], bev=.012, color=IRON, **C)
m.lathe([0, y(186), z(364)], [0, y(186), z(358) + .5], [(0, .1), (.2, .05), (1, .012)], segs=10, color=IRON, **BLK, **C); m.lathe([0, fus.bot(0, z(398)) + .1, z(398)], [0, fus.bot(0, z(398)) - .2, z(398)], [(0, .24), (.5, .22), (.85, .12), (1, .02)], segs=20, color=(.02, .025, .03), rough=.08, metal=.2, **C)
for p in (640, 662): m.box([.5, fus.top(.5, z(p)) + .01, z(p)], [.32, .05, .13], bev=.018, rot=rotm('z', -22), color=IRON, mirror=True, **BLK, **C)
for r in (322,): p = pt(r, .32); m.box(p + [0, -.38, -.1], [.09, .5, 1.2], bev=.03, color=OL, mirror=True, **PT, **C); m.lathe(p + [0, -.78, 1.7], p + [0, -.78, -1.8], [(0, .01), (.06, .1), (.2, .22), (.45, .26), (.7, .23), (.92, .1), (1, .02)], segs=20, color=TAN, mirror=True, **PT, **C); [m.box(p + [0, -.78, -1.45], [.72, .025, .4], rot=rotm('z', a), bev=.008, color=OL, mirror=True, **PT, **C) for a in (45, 135)]
for a, b in ((530, 610), (616, 720)): k.panel(fus.bot, z(a), z(b), .42, .4, .05, side=-1)
k.gear(0, z(461), y(204), .37, .2, twin=.08, color=(.6, .6, .54), door=(1.0, .5, .04), doorcol=OL); k.gear(X, z(700), y(219), .5, .28, color=(.6, .6, .54), door=(1.1, .6, .04), doorcol=OL, brace=-1)
k.m.material(0, rough=.62, metal=.05, normal=.8, color=(.66, .68, .66)); k.sheen(0, .5); k.save()
