from _vehB_kit import *
k = Kit('v046_starling', L=13.97, top=(38, 562, 489), bot=(662, 1222, 492), side=(348, 882, 270), sharp=.5)
m = k.m; Z = lambda p: k.z(p, 'top'); z, y = k.z, k.y; IRON = (.035, .036, .04); WHT = (.5, .5, .48); BLU = (.03, .12, .4); BLK = dict(metal=.75, rough=.42); PT = dict(metal=.15, rough=.45); C = dict(bone='body'); GL = (.12, .5, 1.5)
rows = [(489, 40, 492), (484, 50, 492), (475, 70, 490), (460, 106, 488), (440, 166, 484), (425, 214, 480), (410, 250, 446), (400, 270, 434), (392, 281, 433), (375, 308, 436), (350, 350, 444), (315, 407, 455)]
h = k.blend(rows, top=[(348, 217), (380, 205), (415, 190), (460, 178), (510, 163), (560, 145), (600, 129), (650, 122), (710, 127), (770, 138), (830, 150), (882, 162)], bot=[(348, 221), (400, 232), (480, 241), (560, 246), (640, 251), (720, 247), (800, 230), (882, 205)], hw=[(348, .3), (420, .85), (560, 1.25), (700, 1.5), (882, 1.4)], tw=[(489, .4), (440, .5), (400, .4), (350, .22), (315, .09)], y0=[(489, y(216)), (460, y(208)), (425, y(203)), (315, y(206))], p=2.0, nc=34)
T = lambda x, q: h(x, q, 1); B = lambda x, q: h(x, q, -1)
# tail boom between the engines, dorsal spine
sp = k.body([(590, 124, 160, 8, .3, 2.6, 3), (640, 116, 160, 17, .3, 3, 3), (720, 121, 170, 18, .3, 3, 3), (800, 140, 200, 16, .5, 2.6, 3), (850, 160, 206, 11, .5, 2.4, 2.6), (878, 176, 198, 5, .5, 2, 2)], mode='arc', m=36, n=12); m.lathe([0, y(187), z(872)], [0, y(187), z(882) - .3], [(0, .15), (.4, .1), (1, .015)], segs=14, color=IRON, **BLK, **C)
# bubble canopy: blue-lit glass, painted frame, two bows
gl = k.glass(.04, .1, color=(.55, .62, .7)); cr = [(410, 181, 187, 3, .2, 2, 2), (434, 161, 182, 17, .2, 2.1, 2), (478, 134, 176, 25.5, .2, 2.2, 2), (530, 119, 166, 26, .2, 2.2, 2), (566, 118, 152, 20, .2, 2.1, 2), (590, 124, 142, 7, .2, 2, 2)]
can = k.body(cr, mode='planar', mat=gl, views=('top', 'top', 'top'), m=36, n=16, half='up')
for p, r in ((436, .035), (560, .05)): k.bow(can, z(p), r, lift=.01, color=BLU, a=(0, 1))
k.rail(can, z(412), z(588), .015, .07, color=BLU); k.rail(can, z(412), z(588), .07, .025, color=IRON)
# engines: smooth cowls, banded dark casings, blue thrust rings
c = np.array([1.39, y(200), 0]); k.body([(612, 182, 214, 10, .5, 3, 3), (640, 174, 226, 19, .5, 2.6, 2.6), (700, 170, 231, 23, .5, 2.2, 2.2), (790, 172, 229, 22.5, .5, 2, 2), (806, 176, 225, 20, .5, 2, 2)], cx=1.39, mode='arc', m=24, n=16, mirror=True)
k.ring(c + [0, 0, z(800)], [(0, .56), (-.03, .62), (-.22, .64), (-.25, .59), (-.5, .59), (-.53, .63), (-.68, .63), (-.71, .57), (-1.0, .54), (-1.02, .57), (-1.1, .56), (-1.12, .5)], segs=36, color=IRON, mirror=True, angle=22, **BLK)
for t in np.arange(14) * np.pi / 7: d = np.array([np.cos(t), np.sin(t), 0]); m.box(c + d * .6 + [0, 0, z(800) - .38], [.1, .07, .2], bev=.015, rot=rotm('z', np.degrees(t) - 90), color=(.1, .1, .11), mirror=True, **BLK, **C)
k.ring(c + [0, 0, z(800) - 1.1], [(0, .5), (-.36, .45), (-.36, .4), (.3, .36)], segs=36, color=(.25, .6, 1), glow=GL, mirror=True, rough=.35, metal=0); k.ring(c + [0, 0, z(800) - 1.02], [(0, .42), (0, .001)], segs=30, color=(.5, .8, 1), glow=(.25, .8, 1.8), mirror=True); m.lathe(c + [0, 0, z(800) - 1.0], c + [0, 0, z(800) - 1.4], [(0, .16), (.5, .13), (1, .02)], segs=16, color=IRON, mirror=True, **BLK, **C)
for t in (30, 90, 150, 210, 270, 330): d = np.array([np.cos(np.radians(t)), np.sin(np.radians(t)), 0]); m.box(c + d * .47 + [0, 0, z(800) - 1.3], [.05, .06, .3], bev=.012, rot=rotm('z', t - 90), color=IRON, mirror=True, **BLK, **C)
# canted fins and blue leading edges
f = k.fin([(176, 684, 802, .26), (142, 702, 806, .22), (74, 792, 836, .08)], 1.75, cant=28); m.tube([f(t, 0) + [0, 0, .01] for t in np.linspace(.02, .99, 8)], np.linspace(.06, .035, 8), segs=8, color=BLU, mirror=True, **PT, **C); [m.tube([f(t, .7) + [o, 0, 0] for t in (.12, .5, .95)], .011, segs=5, color=IRON, mirror=True, **C) for o in (.07, -.07)]
R = np.array(rows, float); le = lambda r: np.interp(-r, -R[:, 0], R[:, 1]); te = lambda r: np.interp(-r, -R[:, 0], R[:, 2]); e = lambda r: [k.x(r), (T(k.x(r) - .02, Z(le(r) + 1.2)) + B(k.x(r) - .02, Z(le(r) + 1.2))) / 2, Z(le(r))]
m.tube([e(r) for r in np.linspace(394, 318, 12)], np.linspace(.075, .045, 12), segs=8, color=BLU, mirror=True, **PT, **C); m.tube([e(r) for r in np.linspace(482, 398, 16)], .05, segs=8, color=WHT, mirror=True, **PT, **C)
for r0, r1, cc in ((388, 356, WHT), (352, 322, BLU)):
    for sd, q in ((1, T), (-1, B)): P = [(te(r0) - 15, r0), (te(r1) - 12, r1), (te(r1) + 1, r1), (te(r0) + 1, r0)]; O = [[k.x(r), q(k.x(r), Z(min(p, te(r) - .6))) + sd * .01, Z(p)] for p, r in P]; m.plate(O if sd < 0 else O[::-1], .032, color=cc, mirror=True, **PT, **C)
x = k.x(313); m.lathe([x, y(206), Z(462)], [x, y(206), Z(400)], [(0, .02), (.15, .07), (.8, .06), (1, .01)], segs=12, color=IRON, mirror=True, **BLK, **C); m.lathe([x, y(206), Z(400) - .01], [x, y(206), Z(372)], [(0, .02), (1, .012)], segs=8, color=IRON, mirror=True, **BLK, **C)
# raised armour, chin intakes, belly machinery, landing skids
k.panel(T, Z(262), Z(330), .3, .4, .06, off=1.4); k.panel(T, Z(300), Z(372), .34, .4, .045, off=2.05)
k.panel(sp.top, Z(300), Z(350), .17, .2, .045); k.panel(sp.top, Z(356), Z(398), .2, .2, .045); k.panel(sp.top, Z(404), Z(446), .2, .16, .045)
k.mouth(1.2, y(222), z(534), .8, .44, .9, n=6, rake=.12, lip=.035, color=IRON, vanes=2); k.body([(536, 212, 232, 14, .5, 6, 6), (600, 210, 240, 16, .5, 5, 5), (680, 208, 244, 15, .5, 4, 4), (730, 212, 236, 8, .5, 3, 3)], cx=1.2, mode='planar', views=('side', 'side', 'bot'), m=20, n=12, mirror=True, caps=(0, 1))
for p, w, l in ((440, .5, .9), (500, .7, 1.0), (580, .8, 1.2), (670, .9, 1.4), (740, .8, .9)): m.box([0, B(0, z(p)) + .01, z(p)], [w, .16, l], bev=.05, color=IRON, **BLK, **C); m.box([0, B(0, z(p)) - .08, z(p)], [w * .5, .06, l * .6], bev=.02, color=(.12, .12, .125), **BLK, **C)
m.tube([[.5, B(.5, z(p)) - .02, z(p)] for p in (470, 540, 620, 700, 760)], .04, segs=8, color=(.12, .12, .125), mirror=True, **BLK, **C); m.tube([[.62, B(.62, z(p)) - .01, z(p)] for p in (520, 600, 690, 750)], .028, segs=8, color=BLU, mirror=True, **PT, **C)
m.lathe([0, y(219), z(352)], [0, y(219), z(348) + .22], [(0, .1), (.4, .07), (1, .01)], segs=12, color=BLU, **PT, **C); m.cyl([.42, y(222), z(420)], [.42, y(222), z(384)], .035, segs=10, color=IRON, mirror=True, **BLK, **C)
for x0, p in ((.0, 440), (1.0, 686)): b = B(x0, z(p)); m.cyl([x0, b + .1, z(p)], [x0 * 1.1, k.g + .1, z(p)], .09, segs=14, color=IRON, mirror=x0 > 0, **BLK, **C); m.tube([[x0, b + .05, z(p) + .5], [x0 * 1.1, k.g + .3, z(p) + .06]], .045, segs=8, color=(.4, .4, .42), mirror=x0 > 0, **BLK, **C); m.box([x0 * 1.1, k.g + .06, z(p)], [.36, .12, 1.0], bev=.05, color=IRON, mirror=x0 > 0, **BLK, **C)
k.m.material(0, rough=.5, metal=.1, normal=.8, color=(.72, .73, .75)); k.sheen(0, .7); k.save()
