import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v053_bomberhammer', 13.92, side=dict(n=405, t=948, g=296), top=dict(n=50, t=578, c=507), bottom=dict(n=680, t=1228, c=510), front=dict(c=200, g=296, k=39.)); m = k.m; s = k.V['top']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); zt = lambda u: float(k.z(u, 'top')); ks = k.V['side']['k']; YEL = (.5, .27, .012); GR = (.12, .12, .115)
k.loft([(405.5, 192, 208, 8), (412, 172, 226, 24), (425, 156, 240, 38), (450, 142, 252, 53), (485, 128, 260, 65), (530, 116, 266, 73), (590, 105, 270, 76), (660, 99, 273, 77), (730, 98, 274, 76), (800, 103, 272, 72), (860, 111, 267, 65), (905, 122, 260, 57)], n=64, seg=64, ex=2.35, mid=.42, up=.62, use=('side', 'top', 'bottom')); body = k.last; k.tail(col=(.06, .06, .058), th=.25)
# raised cockpit house
k.loft([(500, 124, 140, 14), (520, 110, 140, 25), (550, 95, 136, 30), (585, 85, 134, 31), (630, 82, 130, 30), (660, 84, 126, 27), (690, 96, 122, 22), (740, 100, 116, 14)], n=34, seg=48, ex=3.0, mid=.25, use=('top', 'side'), up=.7)
k.loft([(508, 117.5, 138, 21), (525, 105.5, 136, 27.5), (550, 93, 134, 31.5), (578, 84.5, 132, 32.5)], n=18, seg=48, ex=3.0, mid=.3, mat=1, view='top'); g = k.last
for u in (510, 534, 576): k.frame(z(u), g, .06, (0, 180), GR)
for x in (0, 9): m.tube([[x / s, y(np.interp(u, g[::-1, 0] * 0 + 0, [0]) if 0 else np.interp(z(u), g[::-1, 0], (g[::-1, 2] * ks))) if 0 else float(np.interp(z(u), g[::-1, 0], g[::-1, 2])) + .01, z(u)] for u in range(512, 577, 8)], .045, 8, color=GR, mirror=x > 0)
# thick stub wings
yw = y(200); k.wing([(56, 130), (72, 142), (100, 198), (130, 262), (146, 288), (154, 312)], [(56, 470), (72, 468), (100, 466), (130, 458), (146, 428), (154, 398)], [(56, yw), (154, yw)], (2.0, .75), nseg=10, nc=15)
for u in (300, 400): m.box([112 / s, yw + .62, zt(u)], [.9, .12, 1.0], bev=.03, mirror=True, color=GR, rough=.6, metal=.4); k.vent([112 / s, yw + .7, zt(u)], .66, .76, 5, mirror=True)
# nose jaw plate and gun ports
m.box([0, y(247), z(447)], [1.5, .5, 1.1], bev=.15, rot=rotm('x', 24), color=GR, rough=.6, metal=.4)
for i in (-1, 0, 1): m.cyl([i * .3, y(246), z(430)], [i * .3, y(246), z(406)], .075, color=GUN, metal=.8, rough=.35)
k.intake(1.32, y(207), z(452), .42, .42, e=5, depth=.7, lip=.07, col=GR, mirror=True); 
for r in (196, 203, 210, 217): m.box([1.32, y(r), z(452) - .1], [.72, .05, .2], mirror=True, color=GUN)
# four engines in armoured pods at the stern
xe = 1.2
for r0 in (152, 216):
    R = [(z(u), w, y(r0) + w, y(r0) - w, 2.6, .5, xe) for u, w in ((780, .3), (815, .62), (850, .76), (905, .76), (920, .7))]; k.loft(R, px=False, seg=40, mirror=True, use=('side', 'top') if r0 < 200 else ('side',), up=.75); k.tail(mirror=True, col=(.05, .05, .048))
    k.nozzle(xe, y(r0), z(918), z(950), .64, .54, 22, mirror=True, col=(.13, .115, .1), glow=(2.2, 1.1, .3)); m.lathe([xe, y(r0), z(930)], [xe, y(r0), z(921)], [(0, .66), (.2, .71), (.8, .71), (1, .66)], 40, mirror=True, color=GUN, metal=.7)
m.box([0, y(184), z(908)], [.75, 3.6, .3], bev=.08, color=GR, rough=.55, metal=.5)
for i in range(9): m.box([0, y(184) - 1.45 + i * .36, z(914)], [.56, .1, .14], rot=rotm('x', 25), color=GUN)
# bomb racks along the flanks and in the open belly bay
def bomb(x, yy, zz, L, r):
    for sx in (1, -1): m.lathe([sx * x, yy, zz - L / 2], [sx * x, yy, zz + L / 2], [(0, r * .5), (.04, r * .8), (.1, r), (.72, r), (.86, r * .8), (.96, r * .4), (1, r * .05)], 20, color=(.1, .1, .1), rough=.45, metal=.6); [m.cyl([sx * x, yy, zz + L * q], [sx * x, yy, zz + L * (q + .045)], r * 1.03, bev=0, segs=20, color=YEL, rough=.5, metal=.2) for q in (.12, -.28)]
for i, r in enumerate((238, 250, 262)): bomb(1.98 - .12 * i, y(r) - .02, z(665), 3.5, .165)
m.box([1.72, y(250), z(665)], [.36, 1.25, 3.3], bev=.05, mirror=True, color=(.035, .035, .035), rough=.7, metal=.4)
for u in (612, 640, 690, 718): m.box([1.98, y(250), z(u)], [.42, 1.2, .14], bev=.03, mirror=True, color=GR, rough=.5, metal=.5)
m.box([0, y(275), z(660)], [1.9, .25, 3.9], bev=.05, color=(.035, .035, .035), rough=.7, metal=.4)
for x in (.28, .66): bomb(x, y(280), z(665), 3.2, .15)
for u in (560, 760, 810): m.box([0, y(274), z(u)], [1.7, .2, 1.3], bev=.05, color=GR, rough=.6, metal=.4)
# landing legs
for u in (545, 800):
    for sx in (1, -1): X = sx * 1.55; m.cyl([X, .1, z(u)], [X, y(262), z(u)], .17, color=STEEL, metal=.7); m.cyl([X, .1, z(u)], [X, .5, z(u)], .24, .2, color=GUN); m.box([X, .1, z(u)], [.95, .2, 1.3], bev=.06, color=YEL, rough=.6, metal=.2); m.box([X, .24, z(u)], [.6, .14, .85], bev=.04, color=GUN); m.tube([[X, .3, z(u) + .3], [X, y(266), z(u) + .85]], .07, 8, color=STEEL); m.box([X, y(264), z(u)], [.7, .3, 1.5], bev=.08, color=GR)
for u, x in ((610, .55), (700, .62), (760, .5)): q = m.ray([x, 50, z(u)], [0, -1, 0]); m.box([q[0], q[1], q[2]], [.4, .1, .5], bev=.03, mirror=True, color=GR, rough=.6)
q = m.ray([0, 50, z(645)], [0, -1, 0]); k.vent([0, q[1] + .03, z(645)], .55, 1.0, 6); m.tube([[.3, q[1], z(665)], [.3, q[1] + .8, z(675)]], [.03, .01], 6, color=STEEL)
k.texture(gain=.95, nk=.45, flat=.5, fs=18, pale=170); m.material(0, rough=.5, metal=.2, normal=1); m.material(1, rough=.05, metal=.1, color=[.3, .32, .35]); k.save()
