from _vehB_kit import *
k = Kit('v044_aurorahypersonic', L=17.65, top=(112, 510, 545), bot=(709, 371, 962, 'v'), side=(190, 903, 268), sharp=.6, tex=1.15)
k.s['bot'] = -abs(k.s['bot']) if False else k.s['bot']; m = k.m; Z = lambda p: k.z(p, 'top'); z, y = k.z, k.y; IRON = (.035, .035, .038); TI = (.3, .2, .13); BLK = dict(metal=.7, rough=.5); C = dict(bone='body')
rows = [(545, 112, 505), (541, 124, 505), (535, 144, 505), (526, 170, 504), (521, 190, 500), (518, 202, 480), (505, 256, 471), (491, 306, 462), (486, 319, 461), (470, 342, 460), (440, 380, 457), (410, 419, 454), (398, 435, 453)]
h = k.blend(rows, top=[(190, 219), (300, 197), (390, 176), (480, 157), (560, 149), (640, 144), (720, 140), (800, 141), (860, 146), (903, 158)], bot=[(190, 222), (300, 227), (390, 229), (480, 231), (600, 232), (760, 231), (860, 226), (903, 216)], hw=[(190, .35), (300, .7), (390, 1.0), (560, 1.35), (760, 1.5), (903, 1.3)], tw=[(545, .5), (518, .5), (486, .42), (440, .28), (398, .1)], y0=[(545, y(221)), (518, y(221)), (486, y(222)), (398, y(238))], p=1.55, nc=28, sub=3)
T = lambda x, q: h(x, q, 1); B = lambda x, q: h(x, q, -1)
# dorsal spine and fin
k.body([(420, 170, 178, 2, .2, 2, 3), (500, 150, 166, 8, .2, 2.2, 3), (640, 135, 160, 11, .2, 2.4, 3), (760, 128, 160, 12, .2, 2.4, 3), (860, 130, 160, 11, .2, 2.4, 3), (893, 142, 160, 7, .3, 2, 3)], mode='arc', m=36, n=9, half='up')
f = k.fin([(140, 672, 884, .26), (128, 728, 887, .2), (114, 796, 891, .1)], 0, prof=([0, .01, .06, .2, .5, .8, 1], [0, .15, .45, .85, 1, .55, .1])); m.lathe(f(1, .1) + [0, .02, 0], f(1, 1) + [0, .02, -.3], [(0, .01), (.2, .05), (.8, .055), (1, .02)], segs=10, color=IRON, **BLK, **C)
# canted stabilators beside the engines
for sd in (1,): k.wing([(521, 442, 508, y(178), .2), (508, 458, 512, y(168), .16), (494, 478, 515, y(156), .08)], sub=3, X=[1.05, 1.75, 2.55], views=('top', 'top'))
# flush cockpit: slit panes in the brow, framed
gl = k.glass(.04, .1, color=(.2, .25, .3)); can = k.body([(372, 180, 192, 2, .2, 2, 2), (400, 168, 188, 9, .2, 2, 2), (440, 157, 180, 12, .2, 2, 2), (485, 150, 172, 10, .2, 2, 2), (515, 150, 164, 4, .2, 2, 2)], mode='planar', mat=gl, views=('side', 'side', 'side'), m=36, n=14, half='up')
for p in (396, 424, 456, 488): k.bow(can, z(p), .035, lift=.01, color=IRON, a=(0, 1))
k.rail(can, z(376), z(512), .5, .03, color=IRON); k.rail(can, z(374), z(513), .03, .045, color=TI)
# twin box intakes under the wing roots feeding a three-pipe tail
for cx, r in ((1.42, [(566, 222, 246, 16, .5, 7, 6), (600, 220, 250, 17, .5, 7, 6), (700, 214, 251, 17, .5, 7, 6), (830, 200, 246, 16, .5, 6, 5), (886, 190, 236, 14, .5, 5, 4)]),):
    k.body(r, cx=cx, mode='planar', views=('side', 'side', 'bot'), m=40, n=18, mirror=True, caps=(0, 1), angle=25)
    k.mouth(cx, (y(222) + y(246)) / 2, z(566), 1.38, .6, 1.3, n=7, rake=.35, lip=.04, color=TI, vanes=2); m.plate([[cx - .72, y(221.5), z(552)], [cx + .72, y(221.5), z(552)], [cx + .66, y(221.5), z(590)], [cx - .66, y(221.5), z(590)]], .05, color=IRON, mirror=True, **BLK, **C)
k.nozzle(1.42, y(212), z(884), .5, .75, color=(.1, .09, .08), petals=18, ell=.95, glow=(1.2, .35, .06), gs=.7); k.body([(780, 178, 236, 13, .5, 3, 3), (886, 182, 226, 12, .5, 2.4, 2.4)], mode='planar', views=('side', 'side', 'bot'), m=12, n=16); k.nozzle(0, y(203), z(884), .46, .8, color=(.1, .09, .08), petals=18, glow=(1.2, .35, .06), gs=.7)
# titanium leading edges, elevon plates with actuator fairings, spine seams
R = np.array(rows, float); le = lambda r: np.interp(-r, -R[:, 0], R[:, 1]); te = lambda r: np.interp(-r, -R[:, 0], R[:, 2]); e = lambda r: [k.x(r), (T(k.x(r) - .02, Z(le(r) + 1.5)) + B(k.x(r) - .02, Z(le(r) + 1.5))) / 2, Z(le(r)) - .01]
m.tube([e(r) for r in np.linspace(534, 400, 26)], np.linspace(.06, .035, 26), segs=8, color=TI, mirror=True, metal=.85, rough=.42, **C)
for r0, r1 in ((482, 446), (442, 406)):
    for sd, g in ((1, T), (-1, B)): P = [(te(r0) - 13, r0), (te(r1) - 10, r1), (te(r1) + 1, r1), (te(r0) + 1, r0)]; O = [[k.x(r), g(k.x(r), Z(min(p, te(r) - .6))) + sd * .01, Z(p)] for p, r in P]; m.plate(O if sd < 0 else O[::-1], .035, color=IRON if r0 > 450 else (.12, .075, .045), mirror=True, metal=.5, rough=.6, **C)
    r = (r0 + r1) / 2; x = k.x(r); m.lathe([x, B(x, Z(te(r) - 14)) - .03, Z(te(r) - 26)], [x, B(x, Z(te(r) - 4)) - .02, Z(te(r) + 3)], [(0, .01), (.3, .09), (.7, .08), (1, .015)], segs=12, color=IRON, mirror=True, **BLK, **C)
k.panel(T, Z(280), Z(332), .36, .45, .04, off=1.3); k.panel(T, Z(340), Z(425), .5, .55, .04, off=2.05)
k.panel(B, Z(210), Z(300), .55, .6, .05, side=-1); k.panel(B, Z(306), Z(400), .6, .6, .05, side=-1); k.panel(B, Z(330), Z(400), .5, .5, .04, off=3.2, side=-1)
# pitot nose, dorsal vents, thrusters, landing skids
m.lathe([0, y(220.5), z(196)], [0, y(220.5), z(190) + .5], [(0, .09), (.2, .06), (.35, .025), (1, .01)], segs=12, color=TI, metal=.9, rough=.35, **C)
for p in (560, 580, 600): m.box([1.0, T(1.0, z(p)) + .01, z(p)], [.5, .05, .14], bev=.02, rot=rotm('z', -28), color=IRON, mirror=True, **BLK, **C)
for x, p in ((.3, 260), (.42, 330)): m.cyl([x, T(x, z(p)) - .02, z(p)], [x * 1.1, T(x, z(p)) + .04, z(p)], .055, segs=12, color=IRON, mirror=True, **BLK, **C)
k.gear(0, z(430), B(0, z(430)) + .2, .36, .2, twin=.1, color=(.5, .48, .46), door=(.9, .5, .05), doorcol=IRON); k.gear(2.3, z(700), B(2.3, z(700)) + .2, .44, .24, twin=.1, color=(.5, .48, .46), door=(1.0, .6, .05), doorcol=IRON)
k.m.material(0, rough=.55, metal=.2, normal=.8, color=(1, 1, 1.04)); k.sheen(0, .6); k.save(psheen=.4)
