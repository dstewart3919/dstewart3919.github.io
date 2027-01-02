from _vehB_kit import *
k = Kit('v034_titanheavybomber', L=17.97, top=(30, 603, 468), bot=(664, 1244, 468), side=(364, 926, 226), sharp=.7)
m = k.m; Z = lambda p: k.z(p, 'top'); z, y = k.z, k.y; IRON = (.03, .03, .032); GRY = (.4, .41, .42); LT = (.5, .5, .5); BLK = dict(metal=.7, rough=.45); PT = dict(metal=.2, rough=.5); C = dict(bone='body')
fus = k.body([(364, 164, 173, 2, .5, 2, 2), (372, 156, 179, 9, .5, 2, 2), (385, 148, 185, 16, .5, 2, 2), (405, 141, 190, 22, .5, 2, 2), (435, 137, 195, 27, .5, 2.05, 2.1), (490, 136, 199, 30, .5, 2.1, 2.3), (600, 136, 201, 31, .5, 2.1, 2.3), (700, 137, 197, 30, .5, 2.1, 2.2), (760, 139, 188, 26, .5, 2, 2.1), (820, 142, 180, 20, .5, 2, 2), (880, 147, 172, 13, .5, 2, 2), (926, 156, 166, 5, .5, 2, 2)], mode='arc', m=70, n=18)
# flight deck: raised glasshouse with frames, chin glazing
gl = k.glass(.05, .1, color=(.05, .065, .08)); can = k.body([(388, 150, 156, 5, .2, 2, 2), (400, 139, 153, 17, .2, 2.6, 2), (414, 131, 150, 20, .2, 2.8, 2), (432, 130, 148, 20, .2, 2.8, 2), (440, 133, 147, 17, .2, 2.4, 2)], mode='planar', mat=gl, views=('top', 'top', 'top'), m=20, n=14, half='up'); hood = k.body([(430, 129, 148, 20.6, .2, 2.8, 2), (450, 130, 147, 20, .2, 2.6, 2), (490, 133, 143, 13, .2, 2.2, 2), (520, 136, 140, 3, .2, 2, 2)], mode='arc', m=20, n=12, half='up')
for p in (400, 414, 430): k.bow(can, z(p), .035, lift=.006, color=GRY, a=(0, 1))
for f in (.18, .34, .5): k.rail(can, z(392), z(431), f, .026, color=GRY)
m.lathe([0, y(168.5), z(366)], [0, y(168.5), z(364) + .1], [(0, .12), (.6, .1), (1, .03)], segs=16, color=IRON, **BLK, **C)
# high swept wing with flaps, tracks, fences and tip lights
st = [(456, 176, 356, y(151), .62), (437, 199, 353, y(152), .6), (405, 240, 350, y(156), .5), (372, 279, 373, y(161), .4), (339, 316, 391, y(165), .3), (300, 362, 410, y(171), .2), (274, 393, 429, y(175), .12)]
k.wing(st, sub=3); pt = None
for r0, r1, u, c in ((430, 407, .76, GRY), (402, 374, .74, LT), (370, 342, .72, GRY), (338, 304, .7, LT), (300, 280, .68, GRY)): pt = k.flap(st, r0, r1, u, c)
for r in (418, 388, 356, 321): m.lathe(pt(r, .6) - [0, .2, 0], pt(r, 1.06) - [0, .1, 0], [(0, .02), (.3, .1), (.7, .09), (1, .015)], segs=12, color=LT, mirror=True, **PT, **C)
for r in (386, 326): p = pt(r, .02); q = pt(r, .55); m.plate([p + [0, .05, .05], p + [0, .34, -.15], q + [0, .36, 0], q + [0, .12, 0]], .035, color=GRY, mirror=True, **PT, **C)
m.tube([pt(r, 0) + [0, 0, .015] for r in np.linspace(434, 276, 14)], np.linspace(.085, .035, 14), segs=8, color=LT, mirror=True, metal=.7, rough=.35, **C)
p = pt(276, .5); m.box(p + [.03, 0, 0], [.08, .1, .9], bev=.03, color=GRY, mirror=True, **PT, **C); m.box(p + [.06, 0, .25], [.05, .06, .2], bev=.02, color=(1, .1, .05), glow=(1.5, .1, .05), **C); m.box((p + [.06, 0, .25]) * [-1, 1, 1], [.05, .06, .2], bev=.02, color=(.1, 1, .25), glow=(.1, 1.5, .3), **C)
# four podded engines on raked pylons: open intakes with fans, banded cowls, plug nozzles
for x, p0, row, tr in ((2.07, 511, 187, 66 * k.s['bot']), (3.64, 566, 192, 116 * k.s['bot'])):
    r = 14.6; e = k.body([(p0, row - r + 2.2, row + r - 2.2, 12.8, .5, 2, 2), (p0 + 5, row - r, row + r, 14.6, .5, 2, 2), (p0 + 28, row - r - .6, row + r + .6, 15.2, .5, 2, 2), (p0 + 52, row - r + 1, row + r - 1, 14, .5, 2, 2), (p0 + 70, row - r + 4, row + r - 4, 11, .5, 2, 2)], cx=x, texx=x, texb=tr, mode='arc', m=16, n=14, mirror=True, caps=(0, 1)); c = np.array([x, y(row), 0])
    R = 12.8 * k.s['top']; k.ring(c + [0, 0, z(p0)], [(-.02, R + .012), (.05, R - .005), (.07, R - .04), (.03, R - .07), (-.5, R - .1)], segs=36, color=(.6, .6, .6), metal=.9, rough=.25, mirror=True); k.fan(x, y(row), z(p0) - .48, R - .08, blades=18)
    for q in (p0 + 26, p0 + 50): m.tube([c + [(R + .075 - (.04 if q > p0 + 40 else 0)) * np.cos(t), (R + .075 - (.04 if q > p0 + 40 else 0)) * np.sin(t), z(q)] for t in np.linspace(0, 2 * np.pi, 33)], .014, segs=5, color=IRON, mirror=True, **BLK, **C)
    k.nozzle(x, y(row), z(p0 + 69), .27, .3, color=(.13, .12, .115), petals=14, r0=.36); m.lathe(c + [0, 0, z(p0 + 74)], c + [0, 0, z(p0 + 98)], [(0, .2), (.4, .14), (1, .01)], segs=16, color=(.18, .16, .14), mirror=True, **BLK, **C)
    rr = 468 - x / k.s['top']; a, b = pt(rr, .12), pt(rr, .62); m.plate([[x, y(row - r + 2), z(p0 + 14)], a - [0, .12, -.25], b - [0, .1, 0], [x, y(row - r + 5), z(p0 + 72)]], .16, bev=.05, color=LT, mirror=True, **PT, **C)
    m.box(c + [R + .05, .1, z(p0 + 38)], [.05, .22, .4], bev=.02, color=GRY, mirror=True, **PT, **C)
# tail: fin with dorsal root and rudder, stabilisers, tail cone
f = k.fin([(142, 742, 902, .34), (126, 790, 900, .3), (96, 826, 899, .22), (38, 877, 908, .1)], 0, skin=[(425, 218, 350), (372, 281, 370), (285, 382, 420)]); [m.tube([f(t, .7) + [o * (1.6 - 1.1 * t), 0, 0] for t in np.linspace(.2, .96, 8)], .014, segs=5, color=IRON, **C) for o in (.1, -.1)]
m.lathe(f(1, 0) + [0, 0, .12], f(1, 1) - [0, 0, .06], [(0, .01), (.2, .07), (.8, .07), (1, .01)], segs=10, color=GRY, **PT, **C); m.box(f(1, .3) + [0, .1, 0], [.04, .16, .25], bev=.015, color=IRON, **C)
s2 = [(462, 468, 560, y(140), .3), (445, 485, 562, y(139), .26), (378, 547, 577, y(136), .1)]; k.wing(s2, sub=3); k.flap(s2, 442, 384, .7, LT)
m.lathe([0, y(161), z(922)], [0, y(161), z(926) - .3], [(0, .14), (.4, .17), (.8, .13), (1, .04)], segs=16, color=IRON, **BLK, **C); [m.cyl([.08 * s, y(161), z(926) - .1], [.08 * s, y(161), z(926) - .6], .025, segs=8, color=IRON, **BLK, **C) for s in (-1, 1)]
# spine aerials, blisters, belly bay, vents, gear with doors
for p in (452, 520, 548, 652, 676): t = fus.top(0, z(p)); m.box([0, t + .09, z(p)], [.035, .22, .26], bev=.012, color=GRY if p % 3 else IRON, **C)
m.lathe([0, fus.top(0, z(600)) - .05, z(600)], [0, fus.top(0, z(600)) + .16, z(600)], [(0, .32), (.5, .27), (.85, .15), (1, .03)], segs=22, color=LT, **PT, **C); m.lathe([0, fus.bot(0, z(470)) + .05, z(470)], [0, fus.bot(0, z(470)) - .2, z(470)], [(0, .3), (.5, .26), (.85, .14), (1, .03)], segs=22, color=IRON, **BLK, **C)
for a, b in ((500, 590), (596, 690)): k.panel(fus.bot, z(a), z(b), .4, .4, .05, side=-1)
for p in (745, 765): m.box([.5, fus.bot(.5, z(p)) + .02, z(p)], [.26, .08, .34], bev=.03, color=IRON, mirror=True, **BLK, **C)
k.gear(0, z(433), fus.bot(0, z(433)) + .2, .32, .18, twin=.1, color=(.62, .63, .63), door=(.9, .5, .04), doorcol=LT); k.gear(1.15, z(637), y(192), .33, .2, twin=.12, bogie=.86, lean=.35, color=(.62, .63, .63), door=(1.5, .6, .05), doorcol=LT)
m.box([.98, y(193), z(637)], [.62, .5, 2.3], bev=.2, color=LT, mirror=True, **PT, **C)
k.m.material(0, rough=.55, metal=.15, normal=.8, color=(.62, .635, .66)); k.sheen(0, .6); k.save()
