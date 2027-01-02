import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v036_skylancevtol', 17.75, side=dict(n=376, t=898, g=278), top=dict(n=32, t=537, c=482), bottom=dict(n=640, t=1210, c=488)); m = k.m; s = k.V['top']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); zt = lambda u: float(k.z(u, 'top'))
# blended hull: broad shoulders, flat belly, waist at the tail
k.loft([(377, 192, 196, .5), (390, 178, 204, 10), (420, 166, 213, 24), (460, 154, 222, 36), (500, 142, 230, 47), (540, 132, 236, 56), (590, 122, 240, 64), (650, 118, 244, 69), (710, 122, 242, 70), (760, 128, 236, 66), (810, 138, 228, 56), (845, 146, 218, 42), (862, 152, 214, 33)], n=64, seg=60, ex=1.95, mid=.42, up=.33); k.tail(col=(.07, .07, .075))
k.loft([(470, 152, 170, 4), (485, 143, 168, 14), (510, 122, 165, 24), (540, 108, 160, 29), (580, 106, 158, 29), (620, 110, 154, 25), (680, 116, 150, 18), (740, 121, 146, 10)], n=34, seg=44, ex=2.1, mid=.2, use=('top', 'side'), up=.6)
k.loft([(480, 147, 164, 8), (495, 132.5, 162, 20), (515, 117, 160, 27), (540, 106, 158, 31.5), (565, 103, 156, 32.5), (585, 104, 154, 30)], n=26, seg=48, ex=2.05, mid=.2, mat=1, view='top'); g = k.last
for u in (484, 530, 583): k.frame(z(u), g, .05, (0, 180), (.12, .12, .125))
# chin intakes under the shoulders
k.loft([(500, 196, 236, 9, 4, .5, 52), (520, 194, 240, 11, 4, .5, 56), (600, 192, 244, 13, 3.4, .5, 58), (700, 194, 242, 13, 3, .5, 58), (800, 200, 232, 10, 2.6, .5, 50)], n=20, seg=36, mirror=True, caps=(False, True), use=('side', 'bottom'), up=.6)
k.intake(52 / s, y(216), z(499), 9 / s, .69, e=4, depth=1.6, lip=.06, col=(.1, .1, .105), mirror=True, fan=False, rake=.35)
# round exhaust and the two square vents beside it
k.fxcol = [.45, .75, 1.0]; k.nozzle(0, y(184), z(856), z(898), 29 / s, 21 / s, 24, glow=(.5, .9, 1.6))
for r0, u0, u1 in ((31, 852, 862), (29.5, 864, 872)): m.lathe([0, y(184), z(u1)], [0, y(184), z(u0)], [(0, r0 / s * .96), (.2, r0 / s), (.8, r0 / s), (1, r0 / s * .96)], 40, color=GUN, metal=.7, rough=.4)
for sx in (1, -1):
    m.box([sx * 47 / s, y(196), z(846)], [.85, .85, 1.5], bev=.16, color=(.07, .07, .075), rough=.5, metal=.4)
    for i in range(5): m.box([sx * 47 / s, y(196) - .36 + i * .18, z(846) - .72], [.7, .07, .14], rot=rotm('x', 25), color=GUN)
# wings, belly fins, V tail
yw = y(196); k.wing([(48, 175), (60, 215), (100, 262), (155, 325), (172, 346)], [(48, 440), (60, 415), (74, 402), (155, 402), (172, 401)], [(48, yw + .1), (172, yw - .35)], (.62, .2), nseg=9)
k.foil([([62 / s, y(214), z(790)], [62 / s, y(214), z(862)], .22), ([104 / s, y(240), z(842)], [104 / s, y(240), z(876)], .1)], view='bottom', mirror=True, warp=lambda q: np.c_[q[:, 0], q[:, 1]])
k.foil([([36 / s, y(142), z(748)], [36 / s, y(142), z(838)], .3), ([88 / s, y(62), z(808)], [88 / s, y(62), z(856)], .12)], nd=unit([.8, -.55, 0]), view='top', mirror=True, warp=lambda q: np.c_[250 + (q[:, 0] - q[:, 0].min()) * .95, 482 + (np.abs(q[:, 1] - 482) - 36) * 1.45 + 70])
# lift fan in its ring behind the cockpit
fz, fy = zt(367), y(125); R0 = 36 / s
m.lathe([0, fy - .5, fz], [0, fy + .62, fz], [(0, R0 * .98), (.5, R0 * 1.0), (.62, R0 * 1.04), (.9, R0 * 1.03), (1, R0 * .97), (.95, R0 * .88), (.5, R0 * .85), (.45, R0 * .8)], 56, color=(.14, .14, .145), rough=.42, metal=.6)
m.cyl([0, fy + .02, fz], [0, fy + .06, fz], R0 * .86, bev=0, segs=48, color=DARK, rough=.8, metal=.2); k.fan(0, fy + .28, fz, R0 * .85, 18, 'y', (.2, .2, .205))
for a in range(16): t = a * np.pi / 8; m.box([R0 * 1.035 * np.cos(t), fy + .26, fz + R0 * 1.035 * np.sin(t)], [.12, .3, .16], rot=rotm('y', -np.degrees(t)), color=GUN)
# lift jets under the belly, bay doors, skids, pods
for u, sx in ((905, 57), (1105, 57)):
    zz = float(k.z(u, 'bottom')); X = sx * .9 / k.V['bottom']['k']; yb = y(243) + (.12 if u < 1000 else .42)
    m.lathe([X, yb + .3, zz], [X, yb - .28, zz], [(0, .55), (.3, .62), (.9, .58), (1, .52), (.9, .45), (.3, .4)], 28, mirror=True, color=STEEL, metal=.75, rough=.4); m.box([X, yb + .12, zz], [1.5, .3, 2.3], bev=.08, mirror=True, color=(.1, .1, .105), rough=.5, metal=.5)
    for i in range(4): m.box([X, yb - .06, zz - .9 + i * .6], [1.2, .08, .12], mirror=True, color=GUN)
for u in (560, 640, 720): m.box([0, y(np.interp(u, [540, 650, 760], [236, 244, 236])) - .01, z(u)], [1.3, .08, 1.7], bev=.03, color=(.1, .1, .105), rough=.5, metal=.5)
xm = 118 / s; ym = yw - .85; k.store(xm, ym, zt(350), 3.2, .17, 'missile', col=(.2, .2, .205), band=(.35, .3, .05)); k.pylon(xm, ym + .12, yw - .15, zt(335), zt(378), .1, (.14, .14, .145))
k.gear(0, y(230), z(465), .36, .26); k.gear(46 / s, y(240), z(730), .44, .34, mirror=True)
k.texture(gain=.78, nk=.4, flat=.9, fs=12); m.material(0, rough=.6, metal=.25, normal=1); m.material(1, rough=.05, metal=.1, color=[.4, .43, .47]); k.save()
