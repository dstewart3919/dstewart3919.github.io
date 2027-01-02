from _vehB_kit import *
k = Kit('v033_nightglidebomber', L=17.81, top=(114, 523, 620), bot=(757, 1166, 620), side=(410, 872, 234), sharp=.7)
rows = [(620, 114, 507), (612, 119, 501), (600, 132, 491), (590, 146, 482), (582, 160, 475), (574, 172, 469), (566, 184, 474), (556, 200, 481), (548, 212, 486), (540, 222, 480), (520, 247, 462), (500, 273, 443), (480, 299, 426), (465, 317, 413), (440, 345, 431), (420, 366, 447), (400, 388, 464), (380, 410, 481), (360, 432, 497), (342, 450, 510), (330, 470, 518)]
y0 = k.y(174); z = lambda p: k.z(p, 'top'); m = k.m; EDGE = (.012, .0125, .014); PAN = (.008, .0085, .0095)
h = k.blend(rows, top=[(410, 170), (440, 156), (480, 140), (520, 127), (560, 120), (620, 118), (680, 122), (740, 134), (800, 153), (845, 170), (872, 176)], bot=[(410, 174), (440, 184), (500, 199), (560, 206), (640, 210), (740, 208), (800, 200), (845, 184), (872, 180)], hw=[(410, .6), (480, 1.7), (560, 2.7), (680, 3.1), (800, 2.7), (872, 2.2)], tw=[(620, 1.1), (560, 1.25), (500, 1.0), (460, .75), (400, .48), (330, .16)], y0=[(620, y0), (540, y0 - .12), (465, y0 - .35), (330, y0 - .75)], p=1.45, nc=34)
T = lambda x, z: h(x, z, 1); B = lambda x, z: h(x, z, -1)
# faceted cockpit glazing on the brow
gl = k.glass(.05, .1, color=(.25, .32, .38)); k.sheen(gl, 1)
V = k.panel(T, z(160), z(204), .25, .95, .16, n=6, inset=.62, mat=gl, angle=12)
for f in (1, 2, 3): m.tube([V[i * 5 + f] + [0, .012, 0] for i in range(6)], .028, segs=6, color=EDGE, bone='body')
for i in (1, 2, 4): m.tube([V[i * 5 + j] + [0, .012, 0] for j in range(5)], .026, segs=6, color=EDGE, bone='body')
# spine deck behind it, with a refuelling door and seams
k.panel(T, z(212), z(300), .85, .95, .07); k.panel(T, z(306), z(396), .95, .8, .07); k.panel(T, z(402), z(476), .8, .45, .07)
m.cyl([0, T(0, z(250)) + .02, z(250)], [0, T(0, z(250)) + .1, z(250)], .26, segs=20, color=EDGE); m.box([0, T(0, z(286)) + .07, z(286)], [.5, .05, .7], color=PAN)
# engine intakes on the shoulders and flat exhaust troughs aft
k.scoop(T, 2.15, z(222), z(340), 1.6, .5, bars=5, lip=.05, back=.9); k.scoop(T, 2.35, z(446), z(352), 1.7, .42, bars=4, lip=.045, back=.8, w1=1.5)
for x in (2.35,): m.plate([[x - .85, T(x, z(450)) + .05, z(447)], [x + .85, T(x, z(450)) + .05, z(447)], [x + .7, T(x, z(462)) + .03, z(464)], [x - .7, T(x, z(462)) + .03, z(464)]][::-1], .06, color=(.09, .075, .06), mirror=True, metal=.8, rough=.45)
# saw-tooth leading edge strip, elevons and split rudders with real gaps
R = np.array(rows, float); le = lambda r: np.interp(-r, -R[:, 0], R[:, 1]); te = lambda r: np.interp(-r, -R[:, 0], R[:, 2])
m.tube([[k.x(r), k.y(0) * 0 + (T(k.x(r) - .02, z(le(r) + 1.2)) + B(k.x(r) - .02, z(le(r) + 1.2))) / 2, z(le(r)) - .02] for r in np.linspace(612, 334, 24)], .075, segs=8, color=EDGE, mirror=True, metal=.3, rough=.7)
for r0, r1, c in ((334, 368, 17), (373, 414, 19), (419, 458, 20), (470, 503, 20), (508, 543, 20)):
    for sd, f in ((1, T), (-1, B)):
        P = [(te(r0) - c, r0), (te(r1) - c, r1), (te(r1) + 1, r1), (te(r0) + 1, r0)]; O = [[k.x(r), f(k.x(r), z(min(p, te(r) - .6))) + sd * .012, z(p)] for p, r in P]; m.plate(O if sd < 0 else O[::-1], .045, color=PAN, mirror=True, metal=.1, rough=.75)
    m.cyl([k.x(r0 + 8), B(k.x(r0 + 8), z(te(r0) - c)) - .02, z(te(r0) - c) + .25], [k.x(r0 + 8), B(k.x(r0 + 8), z(te(r0) - c)) - .02, z(te(r0) - c) - .35], .07, r2=.03, segs=10, color=EDGE, mirror=True)
for a, b in ((300, 350), (355, 405)): k.panel(T, z(a), z(b), .6, .65, .045, off=4.3)
k.line(T, [(3.4, z(250)), (5.6, z(306)), (8.6, z(388))], .022, color=EDGE, n=20); k.line(T, [(3.7, z(352)), (5.9, z(396)), (9.2, z(452))], .022, color=EDGE, n=16)
# belly: twin weapon bay doors, wheel wells, chin sensor window, auxiliary doors
for o in (.62,): k.panel(B, z(262), z(352), .55, .55, .07, off=o, side=-1); k.panel(B, z(360), z(430), .55, .5, .07, off=o, side=-1)
k.panel(B, z(180), z(232), .6, .7, .06, side=-1); k.panel(B, z(300), z(345), .6, .6, .05, off=4.3, side=-1); k.panel(B, z(370), z(440), .7, .7, .06, off=2.4, side=-1)
m.box([0, B(0, z(150)) - .02, z(150)], [.6, .12, .7], bev=.05, color=(.01, .012, .02), rough=.1, metal=.1); m.lathe([.95, B(.95, z(166)) + .05, z(166)], [.95, B(.95, z(166)) - .14, z(166)], [(0, .16), (.6, .15), (.9, .09), (1, .02)], segs=16, color=(.02, .025, .035), rough=.1, metal=.2, mirror=True)
for x, px in ((3.3, 250), (3.3, 350), (6.2, 330), (0, 470)): m.box([x, B(x, z(px)) - .03, z(px)], [.05, .28, .4], bev=.02, color=EDGE, mirror=x > 0)
k.gear(0, z(205), B(0, z(205)) + .25, .42, .26, twin=.12, color=(.6, .6, .58), door=(1.0, .5, .05), doorcol=PAN); k.gear(2.7, z(345), B(2.7, z(345)) + .3, .52, .3, twin=.14, bogie=1.15, lean=0, color=(.6, .6, .58), door=(1.7, .55, .05), doorcol=PAN)
for x, px, c in ((12.6, 484, (1, .06, .04)),): m.box([x, (T(x, z(px)) + B(x, z(px))) / 2, z(px) + .1], [.12, .07, .3], color=c, glow=(1.5, .1, .06), mirror=True)
k.m.material(0, rough=.8, metal=0, color=(.5, .53, .6), normal=.8); k.sheen(0, .25)
k.save(psheen=.25)
