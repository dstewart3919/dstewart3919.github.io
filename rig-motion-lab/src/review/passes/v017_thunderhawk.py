import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v017_thunderhawk', 4.404, side=dict(n=325, t=957, g=283), top=dict(n=30, t=606, c=490), bottom=dict(n=660, t=1250, c=490), front=dict(c=160, g=283, k=146.), rear=dict(c=1117, g=283, k=150.)); m = k.m; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); zt = lambda u: float(k.z(u, 'top')); BLK = (.014, .014, .015); CH = (.42, .43, .45); NAVY = (.012, .02, .062); WHT = (.55, .55, .53)
# the scanned shell was dented and cracked: a clean one is lofted through the sheet's outlines, with open wheel arches
U = np.array([325.5, 329, 336, 350, 372, 402, 440, 480, 540, 600, 660, 720, 775, 841, 880, 907, 930, 945, 953, 956.5]); top = np.array([181, 173, 167, 161, 157, 153, 149, 147, 145, 143.5, 143, 142, 141, 141, 142.5, 145, 148, 151, 157, 168]); hw = np.array([.70, .745, .785, .82, .845, .862, .878, .888, .878, .862, .86, .866, .876, .895, .89, .876, .85, .82, .79, .74]); flo = np.array([232, 243, 250, 254, 256, 257, 258, 259, 259, 259, 259, 259, 259, 257, 254, 250, 245, 240, 234, 224])
R = Pchip(U, np.c_[top, hw, flo]); us = np.unique(np.r_[np.linspace(325.5, 956.5, 120), U]); WC = [(1.483, .403), (-1.18, .403)]; RA = .462; Rg = []
for u in us:
    t, w, f = R(u); T_, B_ = y(t), y(f); H = T_ - B_; P = [[x, B_] for x in np.linspace(0, w - .07, 7)]
    for q in np.linspace(0, 1, 19): yy = B_ + .02 + (H - .05) * q; P.append([w - .05 * (1 - np.clip(q / .16, 0, 1)) ** 2 - .10 * np.clip((q - .62) / .38, 0, 1) ** 2 + .012 * np.exp(-((q - .66) / .05) ** 2), yy])
    x1 = P[-1][0]; P += [[x1 - .02, T_ - .012], [x1 - .05, T_ - .002]] + [[x, T_ + .028 * (1 - (x / x1) ** 2)] for x in np.linspace(x1 - .1, 0, 8)]
    Rg.append([[x, yy, z(u)] for x, yy in P] + [[-x, yy, z(u)] for x, yy in P[-2:0:-1]])
V, F = k.stitch(np.array(Rg))
for zc, yc in WC:
    d = np.hypot(V[:, 2] - zc, V[:, 1] - yc); near = (np.abs(V[:, 0]) > .5) & (np.abs(d - RA) < .03) & (V[:, 1] > .12); V[near, 1:] = np.array([yc, zc]) + (V[near][:, [1, 2]] - [yc, zc]) / d[near][:, None] * RA
    d = np.hypot(V[:, 2] - zc, V[:, 1] - yc); F = F[~((d[F] <= RA + 1e-4).all(1) & (np.abs(V[F][:, :, 0]) > .5).all(1))]
k.skin(V, F, up=.6, end=.7)
for zc, yc in WC:
    th = np.linspace(-.62, np.pi + .62, 34)
    for sx in (1, -1):
        ex = float(R(float(k.u(zc)))[1]) + .004; L_ = np.array([[sx * (ex - .03 * np.clip(-np.sin(a), 0, 1) - .012 * np.sin(np.clip(a, 0, np.pi)) ** 8), yc + (RA + .002) * np.sin(a), zc + (RA + .002) * np.cos(a)] for a in th]); L_ = L_[L_[:, 1] > .165]; m.tube(L_, .013, 8, color=NAVY, rough=.3, metal=.35)
        A_ = np.array([[yc + (RA - .003) * np.sin(a), zc + (RA - .003) * np.cos(a)] for a in th]); n = len(A_); Q = np.vstack([np.c_[np.full(n, sx * (ex - .01)), A_], np.c_[np.full(n, sx * .5), A_], [[sx * .5, yc, zc]]]); i = np.arange(n - 1); f_ = np.vstack([np.stack([i, i + 1, n + i + 1], 1), np.stack([i, n + i + 1, n + i], 1), np.stack([n + i, n + i + 1, 0 * i + 2 * n], 1)]); m.add(np.vstack([Q, Q]), np.vstack([f_, f_[:, ::-1] + len(Q)]), color=(.012, .012, .013), rough=.9, metal=0)
# greenhouse
C = Pchip([546, 560, 580, 598, 615, 640, 680, 720, 760, 800, 840, 875, 905, 925], np.array([[150, .73, .60], [138, .765, .60], [122, .785, .61], [109, .795, .615], [100, .80, .62], [95, .805, .63], [92.5, .81, .635], [93.5, .812, .635], [98, .815, .625], [108, .815, .615], [121, .81, .61], [133, .80, .62], [143, .785, .64], [150, .77, .66]])); Rg = []
for u in np.linspace(546, 925, 64):
    t, wb, wr = C(u); T_, B_ = y(t), y(R(u)[0]) - .05; P = [[0, B_], [wb * .5, B_], [wb, B_]] + [[wb + (wr - wb) * q ** 1.35, B_ + (T_ - .035 - B_) * q] for q in np.linspace(.12, 1, 10)] + [[wr - .02, T_ - .014], [wr - .055, T_ - .003]] + [[x, T_ + .02 * (1 - (x / wr) ** 2)] for x in np.linspace(wr - .12, 0, 7)]
    Rg.append([[x, yy, z(u)] for x, yy in P] + [[-x, yy, z(u)] for x, yy in P[-2:0:-1]])
V, F = k.stitch(np.array(Rg)); k.skin(V, F, up=.6, end=9, cols=len(Rg[0]))
hull = Snap(m, m.sel(mat=0))
# glass seated over the body, chrome round it
tx = lambda r: (r - 490) / k.V['top']['k']
WS = [(tx(398), zt(246)), (tx(394), zt(262)), (tx(408), zt(288)), (tx(490), zt(286)), (tx(572), zt(288)), (tx(586), zt(262)), (tx(582), zt(246)), (tx(556), zt(233)), (tx(490), zt(228)), (tx(424), zt(233))]
RW = [(tx(414), zt(458)), (tx(410), zt(480)), (tx(413), zt(508)), (tx(490), zt(515)), (tx(567), zt(508)), (tx(570), zt(480)), (tx(566), zt(458)), (tx(490), zt(456))]
k.pane(WS, 'y', 1, hull, off=.008, frame=CH, fr=.009, step=.04); k.pane(RW, 'y', 1, hull, off=.008, frame=CH, fr=.009, step=.04)
for sx in (1, -1):
    for P in ([(603, 145), (606, 126), (620, 106), (650, 103), (698, 104), (712, 144)], [(706, 104), (728, 107), (740, 118), (750, 133), (722, 143), (717, 142)]): k.pane([(y(r), z(u)) for u, r in P], 'x', sx, hull, off=.012, frame=CH, fr=.0065, step=.035)
# clean racing stripes come with the page; bonnet scoop, pins, cowl grille, wipers
h = hull.ray([0, 9, zt(150)], [0, -1, 0])[1]; hf = hull.ray([0, 9, zt(112)], [0, -1, 0])[1]; V = []
sc = [(zt(108), hf - .02, hf + .052), (zt(114), hf - .02, hf + .062), (zt(140), h - .02, h + .06), (zt(180), hull.ray([0, 9, zt(180)], [0, -1, 0])[1] - .02, hull.ray([0, 9, zt(180)], [0, -1, 0])[1] + .012)]
Vr = [[[.24, b_, a], [.235, t_ - .012, a], [.215, t_, a], [0, t_ + .004, a], [-.215, t_, a], [-.235, t_ - .012, a], [-.24, b_, a], [0, b_, a]] for a, b_, t_ in sc]; V, F = k.stitch(np.array(Vr)); k.skin(V, F, view='top', soft=False); m.box([0, hf + .022, zt(108) + .001], [.42, .05, .012], bev=.004, color=DARK, rough=.8); m.box([0, hf + .022, zt(108) + .004], [.44, .008, .012], color=BLK)
hull = Snap(m, m.sel(mat=0))
for sx in (1, -1): p = hull.ray([sx * .52, 9, zt(66)], [0, -1, 0]); m.cyl(p, p + [0, .022, 0], .008, color=CH, metal=.9, rough=.2); m.cyl(p + [0, .004, 0], p + [0, .01, 0], .024, color=CH, metal=.9, rough=.2)
q = [hull.ray([x, 9, zt(218)], [0, -1, 0]) for x in np.linspace(-.5, .5, 26)]; k.boxes([(p + [0, .004, 0], [.026, .012, .07], None) for p in q], color=BLK, rough=.7)
for x0 in (-.12, .34): a_, b_ = hull.ray([x0, 9, zt(226)], [0, -1, 0]), hull.ray([x0 - .32, 9, zt(243)], [0, -1, 0]); m.tube([a_ + [0, .02, 0], b_ + [0, .025, 0]], .006, 6, color=BLK); m.tube([b_ + [-.12, .012, -.012], b_ + [.16, .02, .012]], .006, 6, color=BLK)
# nose: deep grille, round lamps in chrome bezels, bumper blade, lower mouth, chin spoiler, indicators
fz = lambda x, yy: hull.ray([x, yy, 9], [0, 0, -1])[2]; yg = y(199); zg = max(fz(x, yg) for x in (0, .25, .45))
m.box([0, yg, zg - .02], [1.1, .185, .06], bev=.02, color=DARK, rough=.8); k.boxes([([0, yg - .072 + i * .024, zg + .012], [1.06, .007, .012], None) for i in range(7)] + [([x, yg, zg + .006], [.007, .165, .012], None) for x in np.linspace(-.48, .48, 13)], color=(.05, .05, .052), rough=.45, metal=.7)
for o, sz in (([0, yg + .094, zg + .008], [1.13, .014, .035]), ([0, yg - .094, zg + .008], [1.13, .014, .035]), ([.56, yg, zg + .008], [.014, .2, .035]), ([-.56, yg, zg + .008], [.014, .2, .035])): m.box(o, sz, bev=.005, color=CH, rough=.2, metal=.95)
for sx in (1, -1):
    X, Y = sx * (272 - 160) / 146., y(193); Z = max(fz(X, Y), fz(X * .92, Y)) - .01; m.lathe([X, Y, Z - .06], [X, Y, Z + .035], [(0, .11), (.5, .122), (.95, .122), (1, .112), (.9, .1), (.7, .096)], 32, color=CH, rough=.18, metal=.95); m.lathe([X, Y, Z - .02], [X, Y, Z + .03], [(0, .098), (.5, .098), (.8, .07), (.95, .035), (1, .004)], 32, color=(.62, .63, .62), rough=.05, metal=.25, wear=0, angle=60); m.cyl([X, Y, Z - .02], [X, Y, Z + .02], .03, color=(.75, .75, .7), rough=.1)
    Xi = sx * .74; Zi = fz(Xi, y(232)); m.box([Xi, y(232), Zi], [.17, .05, .04], bev=.012, color=(.6, .2, .02), rough=.15, metal=.1); m.box([sx * .86, y(200), z(338)], [.03, .055, .1], bev=.01, color=(.6, .2, .02), rough=.15, metal=.1) if 0 else None
zb = max(fz(x, y(219)) for x in (0, .3, .6)); m.tube([[sx_ * a, y(219), zb + d] for sx_, a, d in ((-1, .9, -.2), (-1, .88, -.06), (-1, .78, 0), (-1, .4, .03), (1, 0, .045), (1, .4, .03), (1, .78, 0), (1, .88, -.06), (1, .9, -.2))], .036, 14, color=CH, rough=.22, metal=.95)
zl = fz(0, y(236)); m.box([0, y(236), zl - .005], [.98, .1, .04], bev=.02, color=DARK, rough=.85); k.boxes([([x, y(236), zl + .012], [.008, .09, .02], None) for x in np.linspace(-.42, .42, 11)], color=BLK); m.box([0, y(253), zl - .06], [1.45, .05, .16], bev=.02, rot=rotm('x', 14), color=BLK, rough=.7)
# tail: lamp clusters, panel, bumper, spoiler lip, twin pipes
rz = lambda x, yy: hull.ray([x, yy, -9], [0, 0, 1])[2]; yl = y(189); zz = min(rz(x, yl) for x in (.3, .5, .7)); m.box([0, yl, zz + .012], [1.62, .15, .05], bev=.018, color=BLK, rough=.5, metal=.3)
for sx in (1, -1):
    for i in range(3): m.box([sx * (.38 + i * .17), yl, zz - .018], [.15, .098, .03], bev=.012, color=(.35, .008, .006), rough=.1, metal=.05, glow=(.22, .004, .003), wear=0); k.boxes([([sx * (.38 + i * .17), yl + o, zz - .034], [.13, .004, .006], None) for o in (-.02, .02)], color=BLK)
    for x in (.5, .61): m.lathe([sx * x, y(243), zz + .12], [sx * x, y(243), zz - .055], [(0, .03), (.05, .038), (1, .038), (.99, .031), (.5, .029), (.45, .005)], 20, color=CH, rough=.2, metal=.95)
yb = y(212); zq = min(rz(x, yb) for x in (0, .4, .7)); m.tube([[sx_ * a, yb, zq - d] for sx_, a, d in ((-1, .9, -.22), (-1, .88, -.05), (-1, .76, .012), (1, 0, .035), (1, .76, .012), (1, .88, -.05), (1, .9, -.22))], .042, 14, color=CH, rough=.22, metal=.95); m.box([0, y(234), zq + .02], [1.4, .07, .08], bev=.02, color=BLK, rough=.7)
T = [hull.ray([x, 9, zt(598)], [0, -1, 0]) for x in np.linspace(-.78, .78, 15)]; m.tube(np.array([p + [0, .028 - .02 * abs(i - 7) / 7, 0] for i, p in enumerate(T)]), .018, 8, color=NAVY, rough=.35, metal=.35); m.tube(np.array([p + [0, .008, 0] for p in T]), .02, 8, color=NAVY, rough=.35, metal=.35)
# mirrors, handles, sill pipes, badge plates left blank, aerial, fuel cap
for sx in (1, -1):
    h = hull.ray([sx * 9, y(141), z(596)], [-sx, 0, 0]); m.tube([h, h + [sx * .07, .02, 0]], .012, 8, color=CH, rough=.2, metal=.9); m.lathe(h + [sx * .1, .035, .05], h + [sx * .1, .035, -.035], [(0, .012), (.35, .045), (.9, .055), (1, .052)], 24, color=CH, rough=.18, metal=.95); m.cyl(h + [sx * .1, .035, -.034], h + [sx * .1, .035, -.038], .047, color=(.4, .42, .44), rough=.02, metal=.95)
    h = hull.ray([sx * 9, y(164), z(700)], [-sx, 0, 0]); m.box(h + [sx * .008, 0, 0], [.022, .024, .11], bev=.007, color=CH, rough=.2, metal=.95); h = hull.ray([sx * 9, y(199), z(503)], [-sx, 0, 0]); m.box(h, [.014, .08, .1], bev=.004, color=BLK); k.boxes([(h + [sx * .008, -.025 + i * .017, 0], [.008, .006, .085], None) for i in range(4)], color=GUN)
    m.tube([[sx * .8, y(258), z(490)], [sx * .82, y(262), z(620)], [sx * .82, y(262), z(750)]], .036, 14, color=CH, rough=.3, metal=.85); m.box([sx * .87, y(190), z(934)], [.03, .05, .1], bev=.01, color=(.35, .01, .008), rough=.15, metal=.1)
p = hull.ray([-.6, 9, zt(215)], [0, -1, 0]); m.tube([p, p + [0, .62, -.06]], [.006, .003], 6, color=CH)
# five-spoke wheels, brakes
for zz in (1.483, -1.18):
    for sx in (1, -1):
        X, Y, R_ = sx * .735, .403, .403; w = .25; H = w / 2; m.lathe([X - sx * H, Y, zz], [X + sx * H, Y, zz], [(0, R_ * .64), (.02, R_ * .86), (.14, R_ * .97), (.3, R_), (.36, R_ * .985), (.42, R_), (.58, R_), (.64, R_ * .985), (.7, R_), (.86, R_ * .97), (.98, R_ * .86), (1, R_ * .64), (.6, R_ * .63), (.45, .03)], 44, color=RUB, rough=.9, metal=0, wear=.15)
        o = X + sx * H; m.lathe([o - sx * .13, Y, zz], [o + sx * .004, Y, zz], [(0, .02), (0, .25), (.9, .262), (1, .268), (1, .25), (.85, .235), (.12, .225), (.08, .02)], 40, color=(.3, .31, .32), rough=.28, metal=.85); m.cyl([o - sx * .125, Y, zz], [o - sx * .11, Y, zz], .2, color=(.2, .19, .18), rough=.35, metal=.8); m.box([o - sx * .1, Y + .1, zz - .13], [.05, .15, .08], bev=.015, rot=rotm('x', 50), color=(.3, .02, .015))
        for a in np.arange(5) * 2 * np.pi / 5 + .3: d = np.array([0, np.sin(a), np.cos(a)]); e = np.array([0, np.cos(a), -np.sin(a)]); c0, c1 = np.array([o - sx * .03, Y, zz]) + d * .045, np.array([o - sx * .012, Y, zz]) + d * .238; P_ = np.array([c0 + e * .036, c1 + e * .024, c1 - e * .024, c0 - e * .036]); m.plate(P_, .034, bev=.01, color=(.13, .135, .14), rough=.35, metal=.8)
        m.lathe([o - sx * .05, Y, zz], [o + sx * .012, Y, zz], [(0, .062), (.6, .06), (.75, .045), (1, .035)], 24, color=(.3, .31, .32), rough=.25, metal=.9); [m.cyl([o - sx * .02, Y + .05 * np.sin(a), zz + .05 * np.cos(a)], [o - sx * .002, Y + .05 * np.sin(a), zz + .05 * np.cos(a)], .007, segs=6, color=CH) for a in np.arange(5) * 2 * np.pi / 5]
k.crease = 48; k.texture(gain=1.0, nk=.12, pale=None, sharp=.5, erode=4, grain=.5, keep=()); m.material(0, rough=.28, metal=.3, normal=1); k.save()
