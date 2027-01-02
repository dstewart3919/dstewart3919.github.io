import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit.__new__(Kit); k.m = m = Model('v026_mammothvan'); k.id = m.id; k.door = (.1, .1, .1); BLK = (.02, .02, .021); GR = (.09, .1, .1); CH = (.3, .31, .32); TEAL = (.075, .15, .135)
# calmer sheet metal: the scan's dents smoothed, soft normals with real creases, less bump
body = m.sel(parts=[0]); m.smooth(body, it=5, k=.4, normals=None); m.delete(m.sel(parts=[28, 29, 38, 39])); m.P = [p for p in m.P if len(p['F'])]; m._lab(); m.normals(m.sel(), 42)
hull = Snap(m, m.sel()); m.material(0, rough=.42, metal=.2, normal=.45); m.material(1, rough=.3, metal=.2, normal=.3)
# real glass: windscreen, cab doors, rear doors
W = k.pane([(-.86, 1.6), (.86, 1.6), (.89, 1.66), (.8, 2.04), (.72, 2.08), (0, 2.1), (-.72, 2.08), (-.8, 2.04), (-.89, 1.66)], 'z', 1, hull, fr=.018, sag=.01)
S1 = [(.5, 1.47), (1.0, 1.45), (1.0, 2.02), (.58, 2.03), (.5, 1.97)]; S2 = [(1.03, 1.45), (1.38, 1.45), (1.38, 1.54), (1.12, 1.97), (1.03, 2.02)]
def sidepane(poly, sx):
    k.pane([(b, a) for a, b in poly], 'x', sx, hull, fr=.013, flat=.01)
for sx in (1, -1): sidepane(S1, sx); k.pane([(b, a) for a, b in S2], 'x', sx, hull, off=.02, fr=.011)
for sx in (1, -1): k.pane([(sx * a, b) for a, b in ((.1, 1.6), (.68, 1.6), (.72, 1.66), (.68, 2.06), (.62, 2.1), (.1, 2.1))], 'z', -1, hull, off=.012, fr=.015)
for sx in (1, -1):
    b = np.array([sx * .4, 1.585, hull.ray([sx * .4, 1.585, 9], [0, 0, -1])[2] + .025]); m.cyl(b - [0, 0, .04], b + [0, .02, .01], .018, color=BLK); e = np.array([sx * .4 - .52, 1.68, 0]); e[2] = hull.ray([e[0], e[1], 9], [0, 0, -1])[2] + .03; m.tube([b, e], .009, 6, color=BLK); m.tube([e + [-.16, -.045, .012], e + [.24, .07, -.005]], .008, 6, color=BLK)
# headlights, grille with bars, bumper, fog lamps; the blank inserts replace the number plates
for sx in (1, -1):
    k.pane([(sx * a, b) for a, b in ((.6, .92), (.82, .9), (.83, 1.1), (.62, 1.06))], 'z', 1, hull, off=.02, col=(.6, .6, .56), fr=.01, rough=.06); k.pane([(sx * a, b) for a, b in ((.85, .91), (.95, .92), (.95, 1.1), (.85, 1.1))], 'z', 1, hull, off=.018, col=(.6, .2, .02), fr=.008, rough=.15, metal=.1)
    h = hull.ray([sx * .8, .58, 9], [0, 0, -1]); m.lathe(h + [0, 0, -.03], h + [0, 0, .03], [(0, .075), (.7, .075), (1, .068), (.9, .06)], 20, color=BLK); m.cyl(h + [0, 0, .015], h + [0, 0, .026], .058, color=(.65, .65, .58), rough=.08, metal=.3)
zg = hull.ray([0, .98, 9], [0, 0, -1])[2]; m.box([0, .985, zg - .01], [1.02, .2, .07], bev=.025, color=BLK, rough=.6); k.boxes([([0, .915 + i * .045, zg + .03], [.96, .014, .03], None) for i in range(4)] + [([x, .985, zg + .02], [.014, .17, .03], None) for x in np.linspace(-.42, .42, 8)], color=CH, rough=.3, metal=.8); m.box([0, 1.09, zg + .015], [1.06, .025, .05], bev=.008, color=CH, rough=.3, metal=.8)
zb = hull.ray([0, .58, 9], [0, 0, -1])[2]; m.box([0, .58, zb - .005], [.86, .17, .05], bev=.02, color=BLK, rough=.7); k.boxes([([0, .52 + i * .04, zb + .022], [.8, .012, .02], None) for i in range(4)], color=GR, rough=.5, metal=.5)
m.tube([[-.62, .42, zb + .02], [-.62, .5, zb + .11], [-.6, .74, zb + .13], [0, .77, zb + .15], [.6, .74, zb + .13], [.62, .5, zb + .11], [.62, .42, zb + .02]], .028, 12, color=BLK, rough=.4, metal=.6); m.tube([[-.61, .6, zb + .12], [0, .62, zb + .145], [.61, .6, zb + .12]], .02, 10, color=BLK, rough=.4, metal=.6); [m.box([x, .5, zb + .06], [.05, .06, .14], mirror=True, color=BLK) for x in (.45,)]
zr = hull.ray([.33, 1.06, -9], [0, 0, 1])[2]; m.box([.33, 1.06, zr], [.56, .32, .05], bev=.02, color=TEAL, rough=.5, metal=.2); m.box([.33, 1.06, zr - .02], [.46, .22, .03], bev=.01, color=np.array(TEAL) * .75, rough=.55); [m.cyl([.33 + x, 1.06 + yy, zr - .02], [.33 + x, 1.06 + yy, zr - .035], .012, color=CH) for x in (-.25, .25) for yy in (-.13, .13)]
h = hull.ray([-.12, 1.22, -9], [0, 0, 1]); m.box(h + [0, 0, -.015], [.09, .2, .04], bev=.012, color=BLK); m.tube([h + [0, .07, -.03], h + [0, .06, -.06], h + [0, -.06, -.06], h + [0, -.07, -.03]], .012, 8, color=CH, metal=.7)
for sx in (1, -1):
    h = hull.ray([sx * .95, 1.24, -9], [0, 0, 1]); 
    for i, c in enumerate(((.45, .012, .01), (.45, .16, .01), (.5, .5, .46))): m.box([sx * .945, 1.32 - i * .115, h[2] - .01], [.085, .1, .05], bev=.015, color=c, rough=.12, metal=.1)
m.box([0, .47, hull.ray([0, .47, -9], [0, 0, 1])[2] - .02], [1.75, .16, .14], bev=.035, color=BLK, rough=.7); k.boxes([([x, .56, hull.ray([0, .47, -9], [0, 0, 1])[2] - .02], [.5, .012, .1], None) for x in (-.55, 0, .55)], color=GR)
# ladder on the right-hand rear door, up to the rack
lz = zr - .09
for x in (-.42, -.68): m.tube([[x, .72, lz], [x, 2.1, lz + .06], [x, 2.36, lz + .12], [x, 2.42, lz + .26]], .014, 8, color=GR, metal=.6, rough=.4)
for i in range(6): m.tube([[-.42, .85 + i * .25, lz + .005 * i], [-.68, .85 + i * .25, lz + .005 * i]], .011, 6, color=GR, metal=.6)
for yy in (.8, 2.0): m.box([-.55, yy, lz + .05], [.32, .03, .12], color=GR)
# wheels: steel rims with holes, caps, tyres
for zz in (1.49, -1.49):
    for sx in (1, -1):
        k.wheel(sx * .835, .345, zz, .345, .225, rim=(.32, .33, .34)); X = sx * .945; k.boxes([([X, .345 + .155 * np.sin(a), zz + .155 * np.cos(a)], [.012, .05, .04], rotm('x', -np.degrees(a))) for a in np.arange(8) * np.pi / 4], color=DARK); m.lathe([X - sx * .02, .345, zz], [X + sx * .03, .345, zz], [(0, .085), (.7, .08), (1, .05)], 20, color=CH, rough=.3, metal=.8)
    m.cyl([-.75, .345, zz], [.75, .345, zz], .05, color=GUN); [m.cyl([sx * .62, .4, zz + .1], [sx * .66, .72, zz + .1], .045, color=(.25, .17, .02)) for sx in (1, -1)]
# underbody: ladder frame, gearbox, shaft, exhaust, tank
m.box([.42, .4, -.05], [.1, .12, 3.7], bev=.02, mirror=True, color=BLK, rough=.7); [m.box([0, .4, zz], [.9, .08, .1], color=BLK) for zz in (1.1, .3, -.6, -1.9)]; m.box([0, .36, .95], [.5, .26, .7], bev=.07, color=GUN); m.cyl([0, .35, .62], [0, .345, -1.4], .04, color=STEEL); m.lathe([0, .345, -1.35], [0, .345, -1.62], [(0, .06), (.3, .15), (.7, .15), (1, .05)], 20, color=GUN)
m.tube([[.25, .33, .8], [.28, .3, .3], [.28, .3, -.3]], .03, 10, color=BURNT, metal=.6); m.lathe([.28, .3, -.25], [.28, .3, -.95], [(0, .05), (.1, .1), (.9, .1), (1, .05)], 20, color=BURNT, metal=.6); m.tube([[.28, .3, -.9], [.4, .3, -1.6], [.62, .3, -2.1], [.64, .3, -2.42]], .028, 10, color=BURNT, metal=.6); m.box([-.3, .36, -.5], [.4, .2, .9], bev=.05, color=BLK, rough=.8)
# side: handles, trim strip, step, mud flaps, mirror glass
for sx in (1, -1):
    for zz, yy in ((.46, 1.29), (.1, 1.24)): h = hull.ray([sx * 9, yy, zz], [-sx, 0, 0]); m.box(h + [sx * .012, 0, 0], [.035, .05, .17] if zz > .3 else [.035, .15, .06], bev=.012, color=BLK, rough=.5)
    P = []
    for zz in np.linspace(-.85, 1.05, 14): h = hull.ray([sx * 9, .74, zz], [-sx, 0, 0]); P.append(h + [sx * .006, 0, 0])
    m.tube(P, .022, 8, color=BLK, rough=.7); m.tube([[sx * 1.0, .33, zz] for zz in (-1.0, 1.0)], .035, 12, color=BLK, rough=.5, metal=.5); [m.tube([[sx * .8, .38, zz], [sx * 1.0, .33, zz]], .02, 8, color=BLK) for zz in (-.8, 0, .8)]
    for zz in (1.05, -1.93): m.plate([[sx * .74, .5, zz], [sx * .95, .5, zz], [sx * .95, .16, zz - .02], [sx * .74, .16, zz - .02]], .015, color=RUB, rough=.95, metal=0)
    m.box([sx * 1.09, 1.58, 1.115], [.15, .24, .012], bev=.004, color=(.35, .37, .38), rough=.03, metal=.9, wear=0)
# roof rack load: light bar, jerry cans, box, spare wheel
def rack(x, zz): h = hull.ray([x, 9, zz], [0, -1, 0]); return h[1]
yr = 2.36
m.cyl([-.62, 2.47, .43], [.62, 2.47, .43], .018, color=BLK); [(m.lathe([x, 2.55, .37], [x, 2.55, .46], [(0, .05), (.25, .078), (1, .085), (.92, .072)], 20, color=BLK), m.cyl([x, 2.55, .445], [x, 2.55, .452], .07, color=(.7, .7, .62), rough=.06, metal=.3)) for x in (-.51, -.17, .17, .51)]
m.box([-.3, yr + .16, -.35], [.62, .26, .8], bev=.03, color=(.1, .085, .05), rough=.75, metal=.1); k.boxes([([-.3, yr + .16, -.35 + o], [.64, .28, .04], None) for o in (-.25, .25)], color=BLK)
for x in (.18, .4): m.box([x, yr + .2, -.35], [.17, .36, .3], bev=.03, color=(.08, .1, .05), rough=.6, metal=.2); m.tube([[x, yr + .37, -.45], [x, yr + .43, -.42], [x, yr + .43, -.28], [x, yr + .37, -.25]], .012, 6, color=BLK)
c = np.array([0, yr + .1, -1.45]); m.tube([c + .26 * np.array([np.cos(a), 0, np.sin(a)]) for a in np.linspace(0, 2 * np.pi, 29)], .095, 12, color=RUB, rough=.95, metal=0); m.cyl(c - [0, .06, 0], c + [0, .06, 0], .19, color=(.3, .31, .32), metal=.6, rough=.4)
m.save()
