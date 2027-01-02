import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
# plan: nose 25, tail 573 (centre row 504); side: nose 365, tail 893
k = Kit('v059_saberwing', 13.97, side=dict(n=365, t=893, g=278), top=dict(n=26, t=573, c=505), bottom=dict(n=642, t=1200, c=505)); m = k.m; s = k.V['top']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); zt = lambda u: float(k.z(u, 'top'))
# spear hull: flat red chine body widening to the engine block
k.loft([(366, 194, 196, .4), (400, 180, 198, 11), (440, 166, 200, 22), (480, 152, 203, 33), (520, 140, 206, 45), (560, 128, 209, 56), (590, 118, 212, 64), (620, 112, 215, 68), (660, 104, 219, 70), (700, 98, 222, 70), (750, 96, 224, 69), (790, 98, 222, 66), (812, 106, 214, 60)], n=60, seg=56, ex=1.75, mid=.34, up=.45, use=('top', 'side', 'bottom')); k.tail()
# raised centre spine with the cockpit
k.loft([(462, 160, 170, 4), (490, 148, 168, 11), (520, 131, 160, 15), (560, 110, 150, 19), (600, 92, 140, 22), (650, 78, 130, 25), (700, 70, 125, 27), (750, 68, 125, 27), (800, 74, 125, 26), (830, 90, 130, 23)], n=44, seg=48, ex=2.0, mid=.2, up=.5, use=('top',)); sp = k.last; k.tail()
k.loft([(494, 146.5, 160, 6), (510, 134, 156, 9.5), (535, 119, 150, 12.5), (560, 106.5, 146, 13.5), (585, 96, 140, 13), (597, 94, 138, 11)], n=26, seg=40, ex=2.0, mid=.25, mat=1, view='top'); g = k.last
for u in (512, 540, 566, 592): k.frame(z(u), g, .035, (0, 180), GUN)
# shoulder engine covers
for x0 in (46,):
    k.loft([(575, 128, 160, 3, 2.4, .5, 40), (610, 116, 168, 13, 2.4, .5, 42), (660, 106, 172, 17, 2.4, .5, 45), (720, 100, 172, 18, 2.4, .5, 46), (780, 104, 170, 18, 2.4, .5, 46), (812, 112, 166, 16, 2.4, .5, 46)], n=30, seg=36, mirror=True, use=('top', 'side'), up=.5); k.tail(mirror=True)
# three engines, the middle one larger
k.nozzle(0, y(150), z(805), z(893), 25 / s, 21 / s, 24, glow=(1.6, .5, .12)); k.nozzle(46.5 / s, y(150), z(800), z(872), 19 / s, 16.5 / s, 20, mirror=True, glow=(1.6, .5, .12))
for x, r, a, b in ((0, 27, 806, 832), (46.5, 20.5, 800, 822)):
    for sx in ((1, -1) if x else (1,)): m.lathe([sx * x / s, y(150), z(b)], [sx * x / s, y(150), z(a)], [(0, r / s * .97), (.15, r / s), (.42, r / s), (.45, r / s * .95), (.55, r / s * .95), (.58, r / s * 1.02), (1, r / s * 1.02)], 36, color=GUN, metal=.7, rough=.45)
# swept sabre wings, dropping from the shoulders
k.wing([(56, 300), (76, 277), (90, 300), (110, 345), (130, 400), (150, 455), (168, 505), (182, 552)], [(56, 420), (76, 440), (90, 462), (110, 487), (130, 508), (150, 530), (168, 550), (182, 562)], [(58, y(150)), (80, y(160)), (182, y(160) - 2.75)], (.62, .09), use=('top', 'bottom'), nseg=14)
# wing root fairings and guns
m.tube([[70 / s, y(154), zt(262)], [71 / s, y(154), zt(275)], [71 / s, y(156), zt(330)], [69 / s, y(156), zt(350)]], [.09, .17, .17, .08], 14, mirror=True, color=(.03, .03, .033), metal=.3, rough=.6)
m.cyl([72 / s, y(154), zt(262)], [72 / s, y(154), zt(226)], .06, mirror=True, color=GUN, metal=.85, rough=.3); m.cyl([72 / s, y(154), zt(232)], [72 / s, y(154), zt(224)], .09, mirror=True, color=STEEL, metal=.8, rough=.3)
# canted tail fins on the shoulder pods
k.foil([([58 / s, y(112), z(770)], [58 / s, y(112), z(858)], .22), ([66 / s, y(80), z(800)], [66 / s, y(80), z(882)], .16), ([72 / s, y(56), z(838)], [72 / s, y(56), z(893)], .07)], nd=unit([1, .25, 0]), view='side', mirror=True, warp=lambda q: np.c_[345 + (q[:, 0] - 770) / 123 * 125, 436 + (q[:, 1] - 56) / 60 * 24])
# landing skids
for sx, zz, q in ((26, 745, 1), (0, 520, 0)):
    b = y(222) if q else y(200)
    for f in ((1, -1) if q else (1,)):
        X = f * sx / s; m.cyl([X, .12, z(zz)], [X, b + .3, z(zz)], .14, color=STEEL, metal=.7); m.cyl([X, .12, z(zz)], [X, .6, z(zz)], .09, color=CHROME, metal=.95, rough=.2); m.tube([[X, .35, z(zz) + .1], [X, b, z(zz) + .75]], .06, 8, color=STEEL); m.tube([[X, .35, z(zz) - .1], [X, b, z(zz) - .75]], .06, 8, color=STEEL)
        m.box([X, .07, z(zz)], [.5, .14, 1.55], bev=.05, color=GUN); m.box([X, .2, z(zz)], [.3, .16, .8], bev=.04, color=STEEL); m.box([X, b, z(zz)], [.8, .3, 1.5], bev=.08, color=GUN)
# belly plating, vents
for u, w in ((560, 1.1), (610, 1.4), (660, 1.5), (780, 1.4)): m.box([0, y(k.y(u) * 0 + np.interp(u, [560, 700, 780], [208, 221, 221])) - .02, z(u)], [w, .1, .95], bev=.03, color=(.05, .05, .055), rough=.6, metal=.5)
k.vent([1.15, y(218) + .06, z(700)], .5, 1.3, 7, rotm('z', 12) @ rotm('x', 180), mirror=True)
for u in (655, 700, 745): m.box([0, y(np.interp(u, sorted([462, 700, 750, 800]), [160, 70, 68, 74])) + .015, z(u)], [.5, .05, .7], bev=.02, color=(.05, .05, .055))
k.texture(gain=.95, nk=.4, pale=165); m.material(0, rough=.5, metal=.3, normal=1); m.material(1, rough=.05, metal=.1, color=[.35, .38, .42]); k.save()
