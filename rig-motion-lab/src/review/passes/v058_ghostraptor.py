from _vehB_kit import *
k = Kit('v058_ghostraptor', L=13.94, top=(124, 518, 577), bot=(744 + 9, 744 + 403, 577), side=(408, 888, 217), sharp=.7)
CY = [.12, .8, .9]
G = k.m.newmat
rows = [(577, 124, 518), (572, 129, 518), (565, 138, 518), (555, 152, 516), (545, 166, 504), (530, 188, 490), (520, 205, 480), (500, 228, 456), (485, 247, 446), (475, 262, 440), (450, 283, 424), (420, 309, 402), (390, 306, 382), (360, 301, 363), (330, 296, 345), (306, 293, 331), (298, 293, 324)]
y0 = k.y(165)
h = k.blend(rows, top=[(408, 161), (440, 149), (500, 138), (560, 129), (640, 121), (700, 118), (760, 119), (820, 124), (860, 131), (888, 140)], bot=[(408, 164), (440, 172), (500, 182), (560, 191), (620, 198), (680, 202), (740, 201), (800, 194), (860, 183), (888, 172)], hw=[(408, .5), (470, 1.15), (560, 1.9), (680, 2.3), (800, 2.0), (888, 1.5)], tw=[(577, .5), (520, .55), (475, .5), (400, .36), (330, .22), (298, .1)], y0=[(577, y0), (475, y0 - .02), (400, y0 - .12), (298, y0 - .38)], p=1.7)
T = lambda x, z: h(x, z, 1); B = lambda x, z: h(x, z, -1); z = lambda p: k.z(p, 'top'); m = k.m; HULL = (.045, .047, .05); PAN = (.075, .078, .083); EDGE = (.02, .021, .023)
# spine: a stepped armour ridge along the back with a raked glass canopy at its front
def onz(px0, px1, w0, w1, hgt, col, n=9, inset=.82, off=0, side=1):
    """A raised panel that follows the hull: top plate and sloped rim."""
    P = np.linspace(z(px0), z(px1), n); W = np.linspace(w0, w1, n); a = []; F = []
    for q, w in zip(P, W): e = 0 if q in (P[0], P[-1]) else 1; ii = inset if e else inset * .9; X = [-w, -w * ii, 0, w * ii, w]; a += [[off + x, side * 0 + (T(off + x, q) if side > 0 else B(off + x, q)) + side * (hgt if j in (1, 2, 3) and e else -.05), q] for j, x in enumerate(X)]
    i = np.arange((n - 1) * 5).reshape(-1, 5)[:, :4].ravel(); F = np.vstack([np.stack([i, i + 6, i + 1], 1), np.stack([i, i + 5, i + 6], 1)]); V = np.array(a); C = V[F]; F = F if (np.cross(C[:, 1] - C[:, 0], C[:, 2] - C[:, 0])[:, 1].sum() > 0) == (side > 0) else F[:, ::-1]
    return V, F
def panel(px0, px1, w0, w1, hgt, off=0, side=1, col=(1, 1, 1), **kw):
    V, F = onz(px0, px1, w0, w1, hgt, None, off=off, side=side, **kw); k.soup(V, F, k.uv(V, 'top' if side > 0 else 'bot')[F], 0, 20, mirror=abs(off) > 1e-6, col=col)
panel(205, 300, .42, .62, .1); panel(306, 392, .62, .62, .13); panel(398, 470, .6, .5, .1); panel(474, 512, .48, .4, .08)
for a, b in ((214, 262), (268, 330), (338, 396), (402, 446)): panel(a, b, .34, .36, .07, off=1.35 if a > 262 else 1.0)
# canopy: faceted black glass wedge
gl = k.glass(.06, .1, color=(.1, .14, .16)); V, F = onz(158, 206, .16, .46, .24, None, n=7, inset=.6); k.soup(V, F, k.uv(V, 'top')[F], gl, 15)
for f in (1, 3): m.tube([V[i * 5 + f] + [0, .012, 0] for i in range(7)], .022, segs=6, color=EDGE)
for i in (2, 4): m.tube([V[i * 5 + j] + [0, .012, 0] for j in range(5)], .02, segs=6, color=EDGE)
# glow slots: recessed bars with real lips on the four light lines of each wing, top and bottom
def slot(p, q, w=.055, sides=(1,)):
    for sd in sides:
        a = np.array([k.x(p[1]), 0, z(p[0])]); b = np.array([k.x(q[1]), 0, z(q[0])]); f = T if sd > 0 else B; Q = [a + (b - a) * t for t in np.linspace(0, 1, 7)]
        for v in Q: v[1] = f(v[0], v[2])
        n = unit(np.cross(b - a, [0, 1, 0]))
        for o in (-1, 1): m.tube([v + n * o * w * 1.25 + [0, sd * .012, 0] for v in Q], w * .42, segs=6, color=EDGE, mirror=True)
        m.tube([v + [0, sd * .004, 0] for v in Q], w * .75, segs=8, color=(.25, .9, 1), glow=(.3, 2.2, 2.6), rough=.3, metal=0, mirror=True)
slot((206, 530), (258, 508), sides=(1, -1)); slot((278, 481), (311, 443), sides=(1, -1)); slot((344, 356), (372, 401), sides=(1, -1)); slot((402, 470), (412, 487)); slot((412, 487), (437, 497)); slot((311, 330), (316, 353), .04)
# armoured leading edge strips and elevon breaks
def edge(ps, w, col=EDGE, lift=0):
    m.tube([[k.x(r), (T(k.x(r) * .995, z(p) + (-.05 if lift == 0 else .05)) + B(k.x(r) * .995, z(p) + (-.05 if lift == 0 else .05))) / 2, z(p)] for p, r in ps], w, segs=8, color=col, mirror=True, metal=.6, rough=.5)
edge([(166, 545), (205, 520), (228, 500), (262, 475), (309, 420)], [.05, .07, .07, .07, .05]); edge([(309, 419), (301, 360), (293.5, 300)], [.05, .05, .03])
for r0, r1 in ((330, 372), (376, 418), (424, 468)):           # elevons: thick plates with a gap, sat on the trailing edge
    te = lambda r: np.interp(-r, -np.array(rows, float)[:, 0], np.array(rows, float)[:, 2]); P = [(te(r0) - 20, r0), (te(r1) - 24, r1), (te(r1) + 3, r1), (te(r0) + 3, r0)]
    for sd, f in ((1, T), (-1, B)): O = [[k.x(r), f(k.x(r), z(min(p, te(r) - 1))) + sd * .015, z(p)] for p, r in P]; m.plate(O if sd < 0 else O[::-1], .05, color=PAN, mirror=True, metal=.4, rough=.6)
# nose: chin intake mouth under a brow, sensor eye
m.box([0, B(0, z(150)) + .09, z(150)], [.5, .16, .5], color=EDGE); m.box([0, B(0, z(150)) + .06, z(150) + .26], [.36, .07, .04], color=(1, .3, .1), glow=(2, .35, .08)); m.lathe([0, y0, z(131)], [0, y0, z(124) + .12], [(0, .09), (.5, .07), (1, .012)], segs=12, color=EDGE)
# flank intakes: ramped scoops on the back, black throats, splitter lips
k.scoop(T, 1.75, z(318), z(392), .85, .24); k.scoop(B, 1.6, z(250), z(330), .95, .3, side=-1)
# stern: hexagonal main port and two flat thrust slots, lit inside
ys = (T(0, z(514)) + B(0, z(514))) / 2; m.box([0, ys, z(512)], [1.5, .62, .7], bev=.16, color=HULL); k.ring([0, ys, z(517)], [(.2, .5), (-.42, .4), (-.42, .33), (.1, .3)], segs=6, color=EDGE, metal=.8, rough=.4, ell=.72, angle=15); k.ring([0, ys, z(517)], [(-.1, .34), (-.1, .001)], segs=6, color=(.3, .9, 1), glow=(.4, 2.6, 3.2), ell=.72)
for px, off, w in ((497, 1.28, .8),):
    y = (T(off, z(px - 6)) + B(off, z(px - 6))) / 2; m.box([off, y, z(px) + .1], [w * 1.2, .42, .9], bev=.1, color=HULL, mirror=True); m.box([off, y, z(px) - .345], [w, .24, .03], bev=.004, color=(.004, .004, .005), mirror=True); m.box([off, y, z(px) - .355], [w * .86, .09, .03], bev=.01, color=(.3, .9, 1), glow=(.4, 2.6, 3.2), mirror=True)
    for sd in (-1, 1): m.plate([[off - w * .62, y + sd * .17, z(px) - .2], [off + w * .62, y + sd * .17, z(px) - .2], [off + w * .5, y + sd * .13, z(px) - .72], [off - w * .5, y + sd * .13, z(px) - .72]][::sd], .05, color=EDGE, mirror=True)
for off, px0, px1, lift, w in ((.95, 470, 520, .12, .34), (.6, 478, 530, .2, .26), (2.0, 462, 497, .08, .3)):      # tail feathers, layered as on the sheet
    a, b = z(px0), z(px1); ya = T(off, a) + .01; yb = ya - .12; m.plate([[off + w, ya, a], [off - w, ya, a], [off - w * .7, yb + lift * .3, b + .3], [off, yb + lift * .3, b], [off + w * .7, yb + lift * .3, b + .3]], .07, color=PAN, mirror=True)
# belly: keel, bay doors, two pods, skids on the ground
panel(230, 330, .5, .6, .08, side=-1); panel(336, 440, .6, .5, .08, side=-1)
for a, b, o in ((250, 300, 2.3), (330, 392, 2.5)): panel(a, b, .5, .55, .06, off=o, side=-1)
for px, o in ((292, 1.0), (392, 1.25)):
    zz = z(px); y = B(o, zz); m.cyl([o, y + .1, zz], [o, k.g + .1, zz], .11, segs=14, color=GUN, mirror=True); m.box([o, k.g + .05, zz], [.42, .1, 1.5], bev=.045, color=EDGE, mirror=True); m.tube([[o, y + .05, zz + .5], [o, k.g + .22, zz + .06]], .05, segs=8, color=STEEL, mirror=True); m.box([o, y + .02, zz], [.6, .1, 1.1], bev=.03, color=PAN, mirror=True)
for x, px in ((.5, 420), (3.2, 330), (1.9, 250)): y = T(x, z(px)); m.cyl([x, y - .03, z(px)], [x, y + .05, z(px)], .11, segs=16, color=EDGE, mirror=True)
k.m.material(0, rough=.8, metal=0, color=(.2, .22, .25), normal=.7); k.sheen(0, .25)
for i, q in enumerate(k.m.J['materials']):
    if q['name'] == 'MAT_V01_hull_paint': k.m.material(i, glow=2.5)
k.save(psheen=.4)
