import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v068_riverraider', 9.98, side=dict(n=328, t=937, g=300), top=dict(n=30, t=627, c=497), bottom=dict(n=670, t=1243, c=497), front=dict(c=163, g=300, k=68.), rear=dict(c=1105, g=300, k=68.)); m = k.m; s = k.V['top']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); OL = (.062, .075, .032); BLK = (.022, .022, .022); GR = (.1, .1, .095)
k.hull([(328.5, 207, 204, 190, 18, 36, 196), (343, 222, 213, 186, 34, 54, 193), (369, 252, 230, 182, 50, 70, 190), (395, 279, 244, 179, 62, 79, 187), (420, 288, 252, 177, 68, 88, 185), (481, 293, 260, 173, 82, 103, 182), (543, 296, 263, 171, 91, 112, 180), (640, 297, 264, 170, 95, 113, 179), (800, 297, 264, 169, 95, 113, 179), (860, 296, 263, 170, 94, 112, 180), (890, 293, 260, 176, 90, 106, 184), (904, 286, 254, 190, 84, 98, 196)], n=50, use=('side', 'top', 'bottom', 'rear'), end=.97)
def side(u, r, o=0): a = k.at(u); yy = y(r); f = np.clip((yy - a['chine']) / (a['sheer'] - a['chine']), 0, 1); return [a['wc'] + (a['ws'] - a['wc']) * np.interp(f, [0, .3, .64, 1], [0, .45, .8, 1]) + o, yy, z(u)]
U = np.r_[np.linspace(329, 370, 8), np.linspace(385, 903, 24)]; m.tube([[0, y(200), z(327)]] + [side(u, np.interp(u, [328, 600, 905], [201, 212, 219]), .02) for u in U], .06, 10, mirror=True, color=BLK, rough=.85, metal=0)
for r in (236, 250): m.tube([side(u, r, .012) for u in np.linspace(430, 900, 20)], .022, 6, mirror=True, color=OL, rough=.6, metal=.1)
m.box([0, .07, z(620)], [.2, .16, 5.6], bev=.05, color=OL, rough=.7, metal=.1); [m.box([.85, .2, z(660)], [.09, .1, 4.4], bev=.03, mirror=True, color=OL, rough=.7, metal=.1)]
# coach roof, cabin lower walls, glass band, roof with overhang
k.V['front'] = k.V['rear'] = dict(c=706, g=300, k=61.)
def house(T, e, **kw): return k.loft(T, n=26, seg=56, ex=e, mid=.5, use=('side', 'top', 'front', 'rear'), end=.75, up=.75, **kw)
house([(470, 172, 188, 52), (500, 165, 188, 66), (560, 157, 188, 74), (606, 149, 188, 78), (630, 138, 188, 78), (780, 138, 188, 78), (800, 142, 188, 77), (812, 158, 188, 76)], 7)
R = [(z(u), w / s, y(t), y(140), 7, .5, 0) for u, w, t in ((634, 60, 136), (656, 67, 101), (670, 68, 99), (780, 68, 99), (786, 68, 103))]; V, F = k.stitch(k.rings(np.array(R), 56)); m.add(V, F, color=(.03, .042, .036), rough=.05, metal=.3, wear=0)
house([(622, 97, 102, 62), (630, 91, 103, 71), (650, 86, 103, 75), (700, 83, 103, 76), (780, 84, 103, 76), (797, 88, 103, 75), (804, 95, 102, 72)], 7)
for x in (0, .72, 1.12): m.tube([[x * .93, y(137), z(633)], [x, y(102), z(655)]], .045, 8, mirror=x > 0, color=OL, rough=.6, metal=.1)
for u in (690, 738, 785): m.box([68.4 / s, y(119), z(u)], [.07, .66, .12], bev=.02, mirror=True, color=OL, rough=.6, metal=.1)
for x in (0, 1.05): m.box([x, y(119), z(787)], [.12, .66, .07], bev=.02, mirror=x > 0, color=OL, rough=.6, metal=.1)
m.tube([[.2, y(135), z(634)], [.45, y(112), z(648)]], .012, 6, mirror=True, color=BLK)
m.box([78.4 / s, y(158), z(700)], [.05, .5, .7], bev=.015, mirror=True, color=OL, rough=.6, metal=.1); [m.box([78.8 / s, y(158) - .16 + i * .08, z(752)], [.05, .035, .5], mirror=True, color=BLK) for i in range(5)]
# machine gun on a ring mount with two shields
gz = z(492); gd = max(k.at(492)['deck'], y(168)); m.cyl([0, gd - .1, gz], [0, gd + .1, gz], .58, color=GR, rough=.6, metal=.4); m.cyl([0, gd + .08, gz], [0, gd + .13, gz], .48, color=BLK); m.cyl([0, gd + .1, gz], [0, gd + .55, gz], .13, .1, color=GR, metal=.5); [m.cyl([.52 * np.cos(a), gd + .09, gz + .52 * np.sin(a)], [.52 * np.cos(a), gd + .13, gz + .52 * np.sin(a)], .03, segs=8, color=STEEL) for a in np.arange(12) * np.pi / 6]
gy = gd + .72; m.box([0, gy, gz - .15], [.16, .2, .95], bev=.03, color=GUN, metal=.7, rough=.4); m.box([0, gy + .13, gz - .15], [.1, .07, .4], color=BLK); m.lathe([0, gy + .02, gz + .3], [0, gy + .02, gz + 1.5], [(0, .06), (.35, .06), (.36, .035), (.9, .033), (.91, .05), (1, .048)], 16, color=GUN, metal=.8, rough=.35); m.box([.24, gy - .06, gz - .05], [.28, .28, .36], bev=.03, color=OL, rough=.6, metal=.1); m.tube([[.1, gy, gz - .02], [.17, gy + .08, gz - .02], [.24, gy + .06, gz - .02]], .035, 8, color=(.3, .2, .05)); [m.tube([[sx * .05, gy, gz - .62], [sx * .11, gy - .02, gz - .75], [sx * .11, gy - .16, gz - .75]], .018, 6, color=BLK) for sx in (1, -1)]
for sx in (1, -1): m.box([sx * .44, gy + .05, gz + .22], [.5, .72, .045], bev=.015, rot=rotm('y', sx * 12), color=OL, rough=.6, metal=.15); m.box([sx * .16, gy - .2, gz], [.05, .35, .16], color=GR)
# rails, lights, cleats, hatches, aft bench, aerials
rl = lambda u0, u1, n: [[k.at(u)['ws'] - .08, k.at(u)['sheer'] - .01, z(u)] for u in np.linspace(u0, u1, n)]
k.rail(rl(380, 470, 6), .34, r=.022, col=OL, mirror=True); k.rail(rl(800, 885, 5) + [[.45, k.at(885)['sheer'], z(893)]], .42, r=.022, col=OL, mirror=True)
for sx in (1, -1): m.box([sx * .62, k.at(350)['deck'] + .14, z(352)], [.34, .24, .3], bev=.04, color=GR); m.box([sx * .62, k.at(350)['deck'] + .15, z(352) + .155], [.27, .16, .02], color=(.75, .75, .68), rough=.1, metal=.3); m.lathe([sx * .7, y(84), z(640)], [sx * .7, y(84) + .001, z(632)], [(0, .05), (.2, .1), (1, .12), (.95, .1)], 16, color=BLK)
for u, x in ((400, .9), (560, 1.72), (850, 1.7)): d = k.at(u)['deck']; m.cyl([x, d + .1, z(u) - .16], [x, d + .1, z(u) + .16], .03, mirror=True, color=BLK); [m.cyl([x, d, z(u) + o], [x, d + .1, z(u) + o], .03, mirror=True, color=BLK, segs=8) for o in (-.07, .07)]
for u, x, w in ((440, 0, .8), (590, .95, .45)): h = m.ray([x, 50, z(u)], [0, -1, 0]); m.box(h, [w, .08, w * .8], bev=.02, mirror=x > 0, color=OL, rough=.6, metal=.1); m.cyl(h + [0, .03, w * .2], h + [0, .07, w * .2], .05, mirror=x > 0, color=BLK)
rt = y(83); m.box([0, rt + .03, z(715)], [.9, .06, 1.1], bev=.02, color=OL, rough=.6, metal=.1); m.cyl([.5, rt, z(770)], [.5, rt + .15, z(770)], .06, color=BLK); m.lathe([.5, rt + .12, z(770)], [.5, rt + .3, z(770)], [(0, .1), (.2, .2), (.7, .2), (1, .1)], 20, color=(.5, .5, .48)); [m.tube([[x, rt, z(785)], [x * 1.05, rt + 1.2, z(792)]], [.02, .006], 6, color=BLK) for x in (-.8, .8)]
m.box([0, k.at(850)['deck'] + .16, z(848)], [1.5, .32, .5], bev=.05, color=OL, rough=.7, metal=.05); m.box([0, k.at(850)['deck'] + .34, z(848)], [1.4, .08, .44], bev=.03, color=BLK, rough=.9, metal=0)
# twin drive pods on the quarters, transom ladder
xp, yp = 1.66, y(250)
R = [(z(u), r, yp + r, yp - r, 2.2, .5, xp) for u, r in ((826, .2), (834, .34), (850, .4), (890, .41), (916, .39), (922, .36))]; k.loft(R, px=False, seg=36, view='side', mirror=True); k.nozzle(xp, yp, z(919), z(938), .33, .27, 16, mirror=True, col=(.07, .07, .068)); k.fan(xp, yp, z(934), .22, 5, 'z', STEEL); k.fan(-xp, yp, z(934), .22, 5, 'z', STEEL)
for u in (842, 880, 912): m.cyl([xp, yp, z(u)], [xp, yp, z(u + 3)], .425, mirror=True, color=GR, rough=.5, metal=.5)
m.box([1.42, yp + .1, z(868)], [.5, .3, .8], bev=.05, mirror=True, color=OL, rough=.6, metal=.1); zt_ = z(905)
m.box([0, y(236), zt_ - .02], [1.5, 1.4, .12], bev=.03, color=OL, rough=.65, metal=.1)
for x in (-.35, .35): m.tube([[x, y(272), zt_ - .12], [x, y(190), zt_ - .1]], .025, 8, color=GR)
for i in range(5): m.tube([[-.35, y(270) + i * .26, zt_ - .12], [.35, y(270) + i * .26, zt_ - .12]], .02, 6, color=GR)
for sx in (1, -1): m.box([sx * 1.1, y(205), zt_ - .01], [.34, .14, .08], bev=.02, color=(.4, .015, .01), rough=.2, glow=(.35, .01, .005))
k.texture(gain=.95, nk=.4, pale=165, flat=.25, erode=5); m.material(0, rough=.68, metal=.06, normal=1); k.save()
