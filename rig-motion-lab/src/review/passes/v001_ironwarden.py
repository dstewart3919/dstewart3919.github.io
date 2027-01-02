import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v001_ironwarden', 9.47, side=dict(n=318, t=937, g=318), top=dict(n=15, t=615, c=502), bottom=dict(n=630, t=1230, c=503), front=dict(c=170, g=315, k=70.), rear=dict(c=1107, g=315, k=70.)); m = k.m; s = k.V['top']['k']; ks = k.V['side']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); SAND = (.24, .175, .1); SD = (.16, .115, .065); BR = (.1, .07, .05)
# plated hull: glacis, sponsons over the tracks, engine deck, sloped tail
def sec(u, top, belly, spon, xo=2.0, xt=1.72, ch=13, xi=1.16): spon = max(spon, top + ch + 2); belly = max(belly, spon + 1); return (u, [(0, belly), (xi, belly), (xi, spon), (xo, spon), (xo + .03, top + ch), (xt, top), (.9, top - .5), (0, top - .8)])
k.sect([sec(392, 224, 250, 243, 1.96, 1.8, 6), sec(402, 214, 264, 246, 1.98, 1.78, 8), sec(440, 199, 277, 243), sec(480, 187, 279, 240), sec(545, 175, 279, 238), sec(640, 173, 279, 236), sec(740, 168, 279, 234), sec(828, 159, 279, 230), sec(908, 158, 277, 228), sec(926, 163, 262, 226), sec(936, 178, 240, 224, 1.98, 1.7)], use=('side', 'top', 'bottom', 'front', 'rear'), end=.5)
# side skirts in separate panels, stowage lip
for a, b, t0, t1, b0, b1 in ((396, 473, 208, 188, 236, 258), (476, 546, 187, 176, 259, 259), (549, 612, 176, 175, 262, 262), (615, 678, 175, 174, 262, 262), (681, 744, 174, 170, 260, 259), (747, 852, 170, 162, 251, 251), (855, 922, 163, 163, 226, 226)): k.slab([(a, t0 + 14), (b, t1 + 14), (b, b1), (a + (9 if a < 400 else 0), b0)], 2.0, 2.09, bev=.018)
# running gear
W = [(485, 283), (541, 283), (599, 283), (652, 283), (708, 283), (764, 283), (819, 283)]
for u, r in W: k.road(u, r, 23, 1.44, 1.9)
k.road(422, 252, 21, 1.44, 1.88); k.road(877, 248, 24, 1.44, 1.88, teeth=13); k.track(1.66, .56, [(z(u), y(r), 24 / ks) for u, r in W] + [(z(422), y(252), 23 / ks), (z(877), y(248), 25 / ks)])
for u, r in W: m.box([1.3, y(r) + .16, z(u) + .16], [.12, .1, .5], rot=rotm('x', 35), mirror=True, color=GUN)
# turret: faceted wedge, bustle rack
def tur(u, top, bot, wb, wt, mid=.45): return (u, [(0, bot), (wb * .82, bot), (wb, bot - (bot - top) * mid * .55), (wb * .97, bot - (bot - top) * mid), (wt, top), (wt * .5, top - .6), (0, top - 1)])
k.sect([tur(538, 143, 158, .78, .62), tur(552, 130, 166, 1.02, .72), tur(600, 113, 171, 1.5, .98), tur(655, 104, 172, 1.68, 1.18), tur(720, 101, 172, 1.7, 1.22), tur(790, 104, 164, 1.62, 1.22), tur(812, 107, 156, 1.52, 1.18), tur(818, 118, 150, 1.4, 1.1)], use=('side', 'top', 'front', 'rear', 'bottom'), end=.72, up=.55)
m.cyl([0, y(180), z(690)], [0, y(166), z(690)], 1.3, color=SD, rough=.7, metal=.3); m.box([0, y(133), z(828)], [2.5, .42, .5], bev=.05, color=SD, rough=.75, metal=.15); k.rail([[1.38, y(146), z(818)], [1.38, y(146), z(842)], [0, y(146), z(842)]], .5, r=.025, col=SD, mirror=True, bars=3)
# gun
yg = y(145); m.lathe([0, yg, z(552)], [0, yg, z(520)], [(0, .44), (.4, .42), (.7, .34), (1, .26)], 28, color=SAND, rough=.6, metal=.2); m.box([0, yg, z(548)], [.95, .62, .5], bev=.12, color=SAND, rough=.6, metal=.2); k.barrel(yg, z(530), z(318), .125, col=SAND, evac=.52)
for a, b in ((.17, .3), (.62, .78)): m.cyl([0, yg, z(530 - 212 * a)], [0, yg, z(530 - 212 * b)], .134, bev=.004, color=BR, rough=.6, metal=.2)
# roof: commander's station with gun, sight box, hatches, vents, launchers, aerials
ty = y(101); k.hatch([-.62, ty, z(690)], .34, SAND); k.hatch([.66, ty, z(694)], .3, SAND); m.box([.62, ty + .2, z(650)], [.42, .38, .4], bev=.05, color=SAND, rough=.6, metal=.2); m.box([.62, ty + .22, z(650) + .2], [.3, .2, .03], color=(.02, .035, .04), rough=.05, metal=.4)
m.cyl([-.62, ty, z(668)], [-.62, ty + .26, z(668)], .13, color=GUN); m.box([-.62, ty + .4, z(672)], [.52, .3, .55], bev=.05, color=SAND, rough=.6, metal=.2); k.mgun([-.62, ty + .48, z(648)], 1.25); m.box([-.95, ty + .42, z(668)], [.14, .24, .34], bev=.03, color=SD); m.cyl([-.95, ty + .42, z(664) + .1], [-.95, ty + .42, z(664) + .14], .08, color=(.02, .04, .05), rough=.05)
k.smoke([1.42, y(122), z(640)], col=SD); [m.box([0, ty + .02, z(u)], [.6, .08, .4], bev=.02, color=SD) for u in (740, 775)]; k.vent([0, ty + .06, z(740)], .5, .34, 4, col=SD)
for x in (-1.05, 1.0): m.cyl([x, ty - .05, z(800)], [x, ty + .12, z(800)], .05, color=GUN); m.tube([[x, ty + .1, z(800)], [x * 1.03, ty + 1.45, z(812)]], [.02, .006], 6, color=GUN)
for x in (1.62,): m.box([x, y(128), z(690)], [.12, .3, .46], bev=.03, mirror=True, color=SD); m.box([x + .05, y(128), z(690)], [.06, .2, .3], mirror=True, color=(.02, .03, .035), rough=.08, metal=.3)
# hull hardware: lamps, hooks, driver's hatch, engine grilles, tools, cable, tail
k.lamp([1.05, y(204) + .1, z(424)], .1, SD); k.hook([.62, y(256), z(396) + .05]); k.hook([.62, y(250), z(935) - .06], back=True); h = m.ray([0, 50, z(500)], [0, -1, 0]); k.hatch(h - [0, .02, 0], .3, SAND, th=.05, scopes=3)
for x, w in ((0, 1.0), (.95, .55)): q = m.ray([x, 50, z(870)], [0, -1, 0]); k.vent(q + [0, .02, 0], w, .85, 8, rotm('x', 1), col=SD, mirror=x > 0)
for sx in (1, -1): m.box([sx * 1.32, y(204), z(935) - .02], [.95, .5, .1], bev=.03, color=SD); k.boxes([([sx * 1.32, y(204) - .19 + i * .078, z(935) - .08], [.82, .035, .08], rotm('x', 25)) for i in range(6)], color=GUN)
q = m.ray([1.55, 50, z(600)], [0, -1, 0]); [m.tube([[1.86, y(172) + .06, z(u)] for u in (470, 540, 600, 660, 720)], .022, 8, mirror=True, color=(.12, .11, .1), metal=.6)]
for x in (-.38, .38): m.lathe([x, y(232), z(925)], [x, y(232), z(944)], [(0, .17), (.6, .18), (1, .17), (.98, .13), (.2, .12)], 24, color=BURNT, metal=.6, rough=.5)
for sx in (1, -1): m.plate([[sx * 1.45, y(244), z(392)], [sx * 2.0, y(244), z(392)], [sx * 2.0, y(262), z(386)], [sx * 1.45, y(262), z(386)]], .04, color=RUB, rough=.9, metal=0); m.plate([[sx * 1.45, y(224), z(936)], [sx * 2.0, y(224), z(936)], [sx * 2.0, y(248), z(940)], [sx * 1.45, y(248), z(940)]], .04, color=RUB, rough=.9, metal=0)
k.crease = 28; k.texture(gain=.9, nk=.4, pale=165, erode=6); m.material(0, rough=.7, metal=.12, normal=1); k.save()
