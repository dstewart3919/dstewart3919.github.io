import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v070_tugmaster', 9.98, side=dict(n=346, t=944, g=370), top=dict(n=45, t=618, c=533), bottom=dict(n=668, t=1236, c=535), front=dict(c=172, g=370, k=65.), rear=dict(c=1105, g=370, k=65.)); m = k.m; s = k.V['top']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); YEL = (.45, .28, .02); BLK = (.03, .03, .032); RED = (.33, .02, .015); DK = (.05, .05, .054)
k.hull([(347, 262, 256, 234, 3, 16, 250), (356, 288, 276, 221, 10, 38, 240), (370, 318, 300, 214, 28, 60, 236), (390, 350, 322, 212, 48, 80, 236), (414, 364, 336, 214, 64, 91, 238), (455, 369, 345, 221, 82, 104, 245), (508, 370, 348, 229, 94, 112, 252), (560, 370, 349, 238, 99, 115, 260), (605, 370, 349, 252, 100, 115, 270), (716, 370, 348, 255, 100, 114, 274), (800, 367, 344, 254, 95, 110, 273), (863, 358, 335, 252, 82, 98, 270), (904, 344, 322, 251, 60, 78, 268), (930, 322, 306, 256, 34, 48, 272), (943, 304, 294, 262, 14, 22, 276)], n=52, use=('side', 'top', 'bottom', 'rear'), end=.97)
# rubber fender belt with clamps, yellow rubbing strake, heavy bow pudding
fu = np.r_[np.linspace(347, 380, 8), np.linspace(395, 900, 26), np.linspace(910, 943, 6)]; fr = np.interp(fu, [347, 455, 560, 640, 944], [250, 262, 284, 291, 290])
def side(u, r, o=0): a = k.at(u); yy = y(r); f = np.clip((yy - a['chine']) / (a['sheer'] - a['chine']), 0, 1); return [a['wc'] + (a['ws'] - a['wc']) * np.interp(f, [0, .3, .64, 1], [0, .45, .8, 1]) + o, yy, z(u)]
B = [side(u, r, .04) for u, r in zip(fu, fr)]; loop = np.array([[0, B[0][1], z(345)]] + B + [[0, B[-1][1], z(945)]]); m.tube(loop, .13, 12, mirror=True, color=BLK, rough=.9, metal=0); m.tube(loop + [0, .15, 0], .035, 8, mirror=True, color=YEL, rough=.6, metal=.1)
bp = np.array([[0, y(236), z(343)]] + [side(u, r, .06) for u, r in ((348, 236), (354, 237), (364, 239), (380, 242), (400, 244), (425, 247), (450, 250))]); m.tube(bp, .16, 14, mirror=True, color=BLK, rough=.92, metal=0)
for i in (1, 3, 5, 7): d = unit(bp[min(i + 1, 7)] - bp[i - 1]); m.cyl(bp[i] - d * .05, bp[i] + d * .05, .178, mirror=True, color=YEL, rough=.6, metal=.1)
for u in (500, 560, 715, 760, 850): p = np.array(side(u, np.interp(u, fu, fr), .06)); m.box(p, [.2, .34, .5], bev=.05, mirror=True, color=BLK, rough=.92, metal=0)
# deckhouse, wheelhouse with real windows, roof
k.V['front'] = k.V['rear'] = dict(c=600, g=370, k=59.9); k.good['front'] *= 0
def house(T, e, **kw): return k.loft(T, n=26, seg=56, ex=e, mid=.5, use=('side', 'top', 'front', 'rear'), up=.8, end=.75, **kw)
house([(459, 232, 270, 58), (464, 208, 270, 66), (474, 201, 270, 71), (560, 200, 274, 73), (690, 200, 276, 73), (704, 204, 276, 72), (714, 236, 276, 70)], 9)
yh = y(201)
house([(512, 128, 203, 46), (515, 125, 203, 50), (530, 123, 203, 55), (640, 123, 203, 55), (650, 124, 203, 53), (653, 128, 203, 50)], 7); m.box([0, y(122), z(582)], [2.14, .09, 2.62], bev=.035, color=DK, rough=.6, metal=.3); m.box([0, y(118.5), z(582)], [1.9, .06, 2.3], bev=.02, color=(.03, .03, .032))
m.box([0, y(200.5), z(585)], [2.5, .05, 3.86], bev=.02, color=DK, rough=.75, metal=.1)
for o, sz in (([0, y(128), z(512)], [1.9, .2, .1]), ([0, y(128), z(652.5)], [1.9, .2, .1])): m.box(o, sz, bev=.02, color=DK, rough=.6)
m.box([.955, y(128), z(582)], [.06, .2, 2.2], bev=.02, mirror=True, color=DK, rough=.6)
zw = z(511.5); wy = y(155)
for x in (-.56, 0, .56): k.window([x, wy, zw + .01], .46, .5, frame=YEL, bar=.04)
for u in (535, 562, 592, 622): k.window([55.6 / s, wy, z(u)], .36, .5, rot=rotm('y', 90), mirror=True, frame=YEL if u < 570 else BLK, bar=.04)
for x in (-.45, .45): k.window([x, wy, z(653.5)], .4, .44, rot=rotm('y', 180), frame=BLK)
for u in (524, 565, 605, 640): m.cyl([73.4 / s, y(218), z(u)], [73.4 / s + .05, y(218), z(u)], .1, mirror=True, color=YEL, rough=.5, metal=.3); m.cyl([73.4 / s + .02, y(218), z(u)], [73.4 / s + .06, y(218), z(u)], .075, mirror=True, color=(.03, .045, .05), rough=.05, metal=.3)
m.box([73.6 / s, y(230), z(672)], [.05, .85, .42], bev=.015, mirror=True, color=DK, rough=.6); m.cyl([73.6 / s + .03, y(232), z(664)], [73.6 / s + .08, y(232), z(664)], .035, mirror=True, color=STEEL)
# railings, ladders
hx = 70 / s; k.rail([[0, yh, z(468)], [.75, yh, z(468)], [hx, yh, z(486)], [hx, yh, z(698)], [0, yh, z(698)]], .42, mirror=True, col=YEL)
k.rail([[0, y(118), z(520)], [.85, y(118), z(520)], [.95, y(118), z(530)], [.95, y(118), z(645)], [0, y(118), z(645)]], .3, r=.017, mirror=True, col=YEL)
for sx in (1, -1):
    for x in (.9, 1.16): m.tube([[sx * x, y(268), z(722)], [sx * x, yh + .3, z(706)]], .02, 6, color=YEL)
    for i in range(6): f = i / 6; m.tube([[sx * .9, y(268) + (yh - y(268)) * f, z(722 - 14 * f)], [sx * 1.16, y(268) + (yh - y(268)) * f, z(722 - 14 * f)]], .015, 6, color=YEL)
# mast: lattice foot, yards, radar, lights, whip aerials; funnels and search lights
mz = z(594); m.lathe([0, y(118), mz], [0, y(14), mz], [(0, .2), (.12, .19), (.15, .13), (.5, .11), (.52, .15), (.6, .15), (.62, .08), (.9, .06), (.92, .1), (.97, .09), (1, .03)], 18, color=BLK, rough=.6, metal=.4)
for r, w in ((75, .62), (38, .42), (52, .3)): m.cyl([-w, y(r), mz], [w, y(r), mz], .025, color=BLK); [m.cyl([q * w, y(r) - .02, mz], [q * w, y(r) + .15, mz], .035, color=(.5, .5, .46) if r != 75 else (.3, .02, .01)) for q in (-1, 1)]
m.box([0, y(66), mz + .3], [.95, .1, .12], bev=.03, color=(.5, .5, .48)); m.cyl([0, y(70), mz + .3], [0, y(66), mz + .3], .1, color=DK); m.box([0, y(72), mz + .15], [.12, .06, .4], color=DK)
for a in (-1, 1): m.tube([[a * .32, y(118), mz - .1], [a * .05, y(78), mz]], .03, 8, color=BLK); m.tube([[a * .8, y(118), z(640)], [a * .8, y(62), z(642)]], [.02, .006], 6, color=BLK)
for sx in (1, -1): m.lathe([sx * .6, yh - .05, z(664)], [sx * .6, y(92), z(660)], [(0, .24), (.6, .22), (.62, .25), (.68, .25), (.7, .19), (1, .19), (.99, .14), (.85, .13)], 22, color=BLK, rough=.6, metal=.4); m.cyl([sx * .6, y(150), z(662)], [sx * .6, y(143), z(662)], .235, color=YEL)
for sx in (1, -1): m.cyl([sx * .62, y(118), z(532)], [sx * .62, y(106), z(532)], .05, color=DK); m.lathe([sx * .62, y(100), z(538)], [sx * .62, y(100), z(526)], [(0, .06), (.2, .13), (.9, .15), (1, .15), (.95, .12)], 18, color=DK, metal=.5); m.cyl([sx * .62, y(100), z(527.5)], [sx * .62, y(100), z(526)], .12, color=(.8, .8, .75), rough=.1, metal=.2)
# towing winch aft, bow windlass, bitts, hatches, vents, tyres
wy0 = k.at(780)['deck']; wz = z(775)
m.box([0, wy0 + .08, wz], [1.5, .16, 1.3], bev=.03, color=DK)
for x, r in ((-.38, .3), (.38, .3)): m.lathe([x - .3, wy0 + .5, wz], [x + .3, wy0 + .5, wz], [(0, r * 1.35), (.08, r * 1.35), (.1, r), (.9, r), (.92, r * 1.35), (1, r * 1.35)], 30, color=BLK, metal=.5)
for x in (-.38, .38):
    for j in range(7): m.cyl([x - .24 + j * .07, wy0 + .5, wz], [x - .18 + j * .07, wy0 + .5, wz], .33, bev=.02, color=(.2, .17, .12), rough=.9, metal=0, segs=24)
m.box([0, wy0 + .45, wz], [.12, .95, .9], bev=.03, color=YEL); m.cyl([.72, wy0 + .5, wz], [1.02, wy0 + .5, wz], .2, color=STEEL, metal=.6); m.box([.86, wy0 + .2, wz], [.3, .4, .45], color=DK); m.box([-.86, wy0 + .3, wz], [.25, .6, .5], bev=.03, color=DK)
hk = z(838); m.box([0, wy0 + .3, hk], [.4, .6, .3], bev=.04, color=DK); m.tube([[0, wy0 + .55, hk - .1], [0, wy0 + .62, hk - .35], [0, wy0 + .45, hk - .5], [0, wy0 + .3, hk - .4]], .06, 10, color=YEL)
bd = k.at(405)['deck']; m.box([0, bd + .1, z(400)], [.7, .2, .5], bev=.03, color=DK); m.lathe([-.42, bd + .36, z(400)], [.42, bd + .36, z(400)], [(0, .2), (.12, .2), (.14, .13), (.4, .13), (.42, .2), (.58, .2), (.6, .13), (.86, .13), (.88, .2), (1, .2)], 24, color=(.25, .2, .05), metal=.5)
for u, x in ((430, .95), (430, .75), (880, 1.0), (880, .8)): d = k.at(u)['deck']; m.cyl([x, d, z(u)], [x, d + .32, z(u)], .07, mirror=True, color=BLK); m.cyl([x, d + .28, z(u)], [x, d + .34, z(u)], .1, mirror=True, color=BLK)
m.box([0, bd + .06, z(438)], [.7, .14, .6], bev=.03, color=DK); m.cyl([1.45, k.at(740)['deck'], z(740)], [1.45, k.at(740)['deck'] + .5, z(740)], .1, mirror=True, color=RED); m.lathe([1.45, k.at(740)['deck'] + .45, z(740)], [1.45, k.at(740)['deck'] + .6, z(740)], [(0, .1), (.3, .18), (1, .12)], 16, mirror=True, color=RED)
def tyre(p, d): m.tube([p + .24 * (np.cos(a) * np.array([0, 1., 0]) + np.sin(a) * d) for a in np.linspace(0, 2 * np.pi, 19)], .09, 10, mirror=True, color=RUB, rough=.95, metal=0)
for u in (630, 675, 805): p = np.array(side(u, np.interp(u, fu, fr) + 13, .14)); tyre(p, np.array([0, 0, 1.])); m.tube([p + [0, .24, 0], np.array(side(u, 262, .02))], .02, 6, mirror=True, color=(.3, .28, .2))
# running gear under the stern
for x in (1.08,): zz = z(820); m.cyl([x, .55, zz], [x, 1.1, zz], .16, mirror=True, color=DK); m.lathe([x, .36, zz - .25], [x, .36, zz + .25], [(0, .33), (.1, .36), (.8, .4), (1, .38), (.9, .33), (.1, .3)], 32, mirror=True, color=(.25, .16, .06), metal=.6, rough=.4); m.cyl([x, .36, zz - .2], [x, .36, zz + .35], .09, mirror=True, color=STEEL)
for x in (1.08, -1.08): k.fan(x, .36, z(820), .29, 5, 'z', (.35, .22, .08))
for i in range(2): m.box([0, .04 + i * .03, z(610)], [.16 - i * .05, .12, 4.2], bev=.03, color=(.12, .02, .015))
k.texture(gain=.95, nk=.4, pale=165, flat=.25, erode=5); m.material(0, rough=.5, metal=.08, normal=1); k.save()
