import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v062_harborguard', 11.98, side=dict(n=332, t=922, g=347), top=dict(n=27, t=600, c=517), bottom=dict(n=655, t=1245, c=520), front=dict(c=162, g=347, k=50.), rear=dict(c=1100, g=347, k=50.)); m = k.m; s = k.V['top']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); NAVY = (.022, .04, .085); BLK = (.022, .022, .024); GR = (.14, .145, .15); LG = (.16, .17, .18)
k.hull([(333, 244, 241, 230, 4, 20, 240), (342, 262, 254, 221, 9, 42, 234), (356, 288, 274, 219, 20, 60, 233), (375, 320, 296, 221, 36, 71, 235), (395, 340, 311, 224, 47, 79, 237), (428, 346, 321, 228, 62, 91, 241), (480, 347, 327, 233, 78, 101, 246), (530, 347, 329, 236, 88, 106, 248), (575, 347, 329, 243, 92, 107, 253), (770, 346, 329, 243, 94, 107, 253), (820, 346, 328, 239, 94, 107, 252), (880, 345, 327, 237, 92, 101, 251), (910, 344, 326, 238, 88, 94, 251), (921, 340, 324, 242, 85, 90, 252)], n=50, use=('side', 'top', 'bottom', 'rear'), end=.97); hr = k.hr
def side(u, r, o=0): a = k.at(u); yy = y(r); f = np.clip((yy - a['chine']) / (a['sheer'] - a['chine']), 0, 1); return [a['wc'] + (a['ws'] - a['wc']) * np.interp(f, [0, .3, .64, 1], [0, .45, .8, 1]) + o, yy, z(u)]
U = np.r_[np.linspace(334, 372, 8), np.linspace(390, 920, 26)]; L = np.array([[0, y(238), z(332)]] + [side(u, np.interp(u, [332, 500, 922], [240, 262, 266]), .02) for u in U]); m.tube(L, .055, 10, mirror=True, color=GR, rough=.5, metal=.4); m.tube([[0, k.at(334)['sheer'], z(333)]] + [[k.at(u)['ws'] - .04, k.at(u)['sheer'] + .02, z(u)] for u in U], .035, 8, mirror=True, color=LG, rough=.5, metal=.3)
for r in (300, 316): m.tube([side(u, r, .012) for u in np.linspace(400, 918, 24)], .025, 6, mirror=True, color=(.015, .025, .055))
# deckhouse, wheelhouse, roof with a real overhang
k.V['front'] = k.V['rear'] = dict(c=682, g=347, k=49.25)
def house(T, e, **kw): return k.loft(T, n=28, seg=56, ex=e, mid=.5, use=('side', 'top', 'front', 'rear'), end=.75, up=.75, **kw)
house([(498, 236, 256, 52), (510, 226, 256, 60), (560, 205, 256, 74), (600, 197, 256, 78), (640, 195, 256, 79), (780, 195, 256, 79), (797, 197, 256, 78), (806, 226, 256, 75)], 8)
house([(561, 176, 200, 58), (567, 150, 200, 64), (576, 143, 200, 68), (600, 142, 200, 70), (740, 142, 200, 70), (748, 144, 200, 69), (751, 160, 200, 68)], 8); house([(549, 146, 152, 64), (556, 140, 152, 72), (575, 131, 151, 74), (600, 128, 150, 73), (730, 128, 150, 73), (748, 133, 151, 73), (759, 145, 152, 71)], 7)
wy = y(170); W = 70 / s
for x, a in ((0, 0), (.92, 14), (-.92, -14)): k.window([x, wy, z(563.5) - abs(x) * .1], .74, .52, rot=rotm('y', a) @ rotm('x', -9), frame=BLK, bar=.06)
for u, w in ((594, .5), (628, .66), (672, .66), (716, .5)): k.window([W + .005, wy, z(u)], w, .54, rot=rotm('y', 90), mirror=True, frame=BLK, bar=.055)
for x in (-.8, 0, .8): k.window([x, wy, z(752)], .55, .5, rot=rotm('y', 180), frame=BLK)
xd = 79 / s; m.box([xd, y(222), z(672)], [.05, .98, .62], bev=.015, mirror=True, color=NAVY, rough=.5, metal=.2); m.tube([[xd + .05, y(230), z(660)], [xd + .08, y(222), z(660)], [xd + .05, y(214), z(660)]], .016, 6, mirror=True, color=LG)
for u in (610, 730): m.box([xd + .01, y(222), z(u)], [.05, .5, .5], bev=.02, mirror=True, color=(.03, .05, .1)); 
for i in range(5): m.box([xd + .04, y(230) + i * .09, z(730)], [.03, .04, .42], mirror=True, color=BLK)
k.rail([[xd - .06, y(195), z(642)], [xd - .06, y(195), z(790)], [0, y(195), z(790)]], .36, r=.02, col=GR, mirror=True)
# mast: tripod legs, radar platform, radome, bars, whips
mz = z(700); ry = y(128); px_ = lambda r: y(r)
for a in range(4): t = np.pi / 4 + a * np.pi / 2; m.tube([[.42 * np.cos(t), ry, mz + .42 * np.sin(t)], [.17 * np.cos(t), y(84), mz + .17 * np.sin(t)]], .05, 8, color=GR, rough=.5, metal=.5)
for r, w in ((112, .34), (98, .25)): m.box([0, y(r), mz], [w * 2, .05, w * 2], color=GR)
m.cyl([0, y(84), mz], [0, y(80), mz], .5, color=GR); m.box([0, y(79), mz + .35], [1.5, .09, .13], bev=.03, color=LG); m.cyl([0, y(84), mz + .35], [0, y(79), mz + .35], .08, color=BLK); m.cyl([0, y(80), mz], [0, y(58), mz], .2, .16, color=GR); m.lathe([0, y(60), mz], [0, y(20), mz], [(0, .22), (.05, .35), (.15, .38), (.55, .38), (.75, .33), (.9, .2), (1, .03)], 36, color=(.3, .31, .32), rough=.5, metal=.1, angle=50)
for x, h in ((.55, 40), (-.55, 24)): m.tube([[x, ry, mz - .5], [x * 1.05, y(h), mz - .5]], [.022, .006], 6, color=BLK)
for x in (-.45, .45): m.cyl([x, y(82), mz], [x, y(76), mz], .05, color=(.35, .02, .015) if x > 0 else (.02, .3, .05), rough=.2)
m.box([0, y(118), z(605)], [.5, .3, .6], bev=.05, color=NAVY); m.cyl([0, ry, z(605)], [0, y(122), z(605)], .12, color=BLK)
for sx in (1, -1): m.cyl([sx * .95, ry - .02, z(585)], [sx * .95, ry + .12, z(585)], .04, color=BLK); m.lathe([sx * .95, ry + .2, z(592)], [sx * .95, ry + .2, z(580)], [(0, .06), (.2, .12), (1, .14), (.95, .11)], 18, color=BLK, metal=.5); m.cyl([sx * .95, ry + .2, z(582)], [sx * .95, ry + .2, z(580.5)], .115, color=(.8, .8, .75), rough=.1)
m.box([0, ry + .06, z(560)], [1.1, .1, .16], bev=.03, color=(.02, .05, .35), glow=(.02, .1, .7), wear=0)
# deck gun on its ring
gz = z(478); gd = k.at(478)['deck']; m.cyl([0, gd, gz], [0, gd + .1, gz], .62, color=GR); m.cyl([0, gd + .1, gz], [0, gd + .55, gz], .28, .2, color=BLK); [m.cyl([.52 * np.cos(a), gd + .08, gz + .52 * np.sin(a)], [.52 * np.cos(a), gd + .14, gz + .52 * np.sin(a)], .035, segs=8, color=STEEL) for a in np.arange(12) * np.pi / 6]
gy = gd + .82; m.box([0, gy, gz - .05], [.3, .32, 1.0], bev=.05, color=GUN, metal=.6); m.box([.28, gy - .02, gz - .1], [.24, .34, .5], bev=.04, color=GR); m.box([-.26, gy, gz], [.2, .24, .4], bev=.03, color=GR); m.lathe([0, gy + .02, gz + .4], [0, gy + .02, gz + 1.95], [(0, .1), (.1, .1), (.12, .065), (.5, .055), (.52, .045), (.88, .045), (.89, .07), (1, .065)], 18, color=GUN, metal=.8, rough=.35)
for sx in (1, -1): m.plate([[sx * .2, gy - .35, gz + .35], [sx * .62, gy - .3, gz + .22], [sx * .6, gy + .3, gz + .22], [sx * .2, gy + .38, gz + .35]], .04, color=GR, rough=.5, metal=.4); m.box([sx * .19, gy - .28, gz], [.07, .5, .3], color=BLK)
# side fenders, bitts, rails, life raft drums, hatch
for u, r in ((452, 256), (834, 266)):
    p = np.array(side(u, r, .24)); m.lathe(p + [0, 0, -.72], p + [0, 0, .72], [(0, .16), (.04, .24), (.1, .25), (.12, .22), (.88, .22), (.9, .25), (.96, .24), (1, .16)], 24, mirror=True, color=BLK, rough=.9, metal=0)
    for q in (-.5, .5): m.tube([p + [0, .22, q], np.array(side(u - q * 49, 246, 0))], .02, 6, mirror=True, color=(.3, .28, .2)); m.cyl(p + [0, 0, q - .03], p + [0, 0, q + .03], .235, mirror=True, color=STEEL)
for u, x in ((395, 1.0), (560, 1.98), (860, 1.85)): d = k.at(u)['deck']; [m.cyl([x, d, z(u) + o], [x, d + .26, z(u) + o], .055, mirror=True, color=BLK) for o in (-.12, .12)]; m.cyl([x, d + .2, z(u) - .2], [x, d + .2, z(u) + .2], .035, mirror=True, color=BLK)
k.rail([[0, k.at(340)['sheer'], z(343)]] + [[k.at(u)['ws'] - .06, k.at(u)['sheer'], z(u)] for u in (350, 365, 385, 410, 440)], .42, r=.02, col=GR, mirror=True); k.rail([[k.at(u)['ws'] - .06, k.at(u)['sheer'], z(u)] for u in (800, 840, 880, 915)], .4, r=.02, col=GR, mirror=True)
for x in (-.75, .75): m.cyl([x, k.at(850)['deck'] + .3, z(828)], [x, k.at(850)['deck'] + .3, z(868)], .26, color=(.22, .23, .23), rough=.5, metal=.1); m.box([x, k.at(850)['deck'] + .05, z(848)], [.6, .1, .7], color=BLK); [m.cyl([x, k.at(850)['deck'] + .3, z(u)], [x, k.at(850)['deck'] + .3, z(u + 3)], .27, color=BLK) for u in (836, 857)]
m.box([0, k.at(880)['deck'] + .05, z(888)], [1.2, .1, .8], bev=.03, color=GR); m.box([0, k.at(400)['deck'] + .05, z(405)], [.75, .1, .75], bev=.03, color=GR); m.cyl([0, k.at(365)['deck'], z(368)], [0, k.at(365)['deck'] + .22, z(368)], .12, color=GR)
# waterjet bays in the transom, swim step
zt_ = z(921)
for sx in (1, -1):
    X = sx * 1.05; Y = y(311); m.box([X, Y, zt_ + .05], [1.15, 1.0, .25], bev=.04, color=GR, rough=.5, metal=.5); m.box([X, Y, zt_ - .08], [.95, .8, .06], bev=.02, color=(.008, .008, .009), rough=.9); m.lathe([X, Y, zt_], [X, Y, zt_ - .42], [(0, .3), (.3, .3), (.35, .26), (1, .22), (.97, .18), (.3, .16)], 28, color=STEEL, metal=.8, rough=.35); m.box([X, Y - .3, zt_ - .3], [.5, .06, .3], color=GUN); m.tube([[X - .2, Y + .32, zt_ - .1], [X, Y + .2, zt_ - .35]], .035, 8, color=CHROME, metal=.9)
m.box([0, y(338), zt_ - .1], [3.2, .08, .5], bev=.02, color=BLK)
k.texture(gain=.85, nk=.4, pale=165, flat=.25, erode=5); m.material(0, rough=.5, metal=.15, normal=1); k.save()
