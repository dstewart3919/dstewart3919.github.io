import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v003_steelhound', 9.48, side=dict(n=320, t=915, g=296), top=dict(n=23, t=612, c=492), bottom=dict(n=639, t=1227, c=500), front=dict(c=172, g=290, k=65.5), rear=dict(c=1100, g=292, k=65.5)); m = k.m; s = k.V['top']['k']; ks = k.V['side']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); OL = (.085, .08, .05); OD = (.05, .046, .032); RST = (.09, .055, .032)
# narrow superstructure over wide track guards
def sec(u, top, belly, g, xo=2.14, xs=1.72, xt=1.5, xi=1.14): belly = max(belly, g + 9); return (u, [(0, belly), (xi, belly), (xi, g + 7), (xo, g + 7), (xo, g), (xs, g - 1), (xt, min(top, g - 2)), (0, min(top, g - 2) - .8)])
k.sect([sec(393, 186, 214, 187, 2.1, 1.3, 1.2), sec(400, 178, 226, 181, 2.12, 1.45, 1.3), sec(420, 170, 246, 174), sec(470, 151, 255, 172), sec(520, 131, 255, 172), sec(560, 127, 255, 172), sec(700, 125, 255, 173), sec(790, 122, 255, 175), sec(866, 122, 253, 182), sec(894, 127, 246, 190), sec(900, 134, 236, 194), sec(908, 172, 214, 196, 2.1, 1.6, 1.5)], use=('side', 'top', 'bottom', 'front', 'rear'), end=.5)
for a, b, t0, t1, b0, b1 in ((402, 470, 174, 172, 196, 226), (473, 545, 172, 172, 226, 226), (548, 620, 172, 173, 226, 226), (623, 694, 173, 174, 226, 226), (697, 757, 174, 175, 226, 226)): k.slab([(a, t0), (b, t1), (b, b1), (a, b0)], 2.12, 2.2, bev=.018)
W = [(488, 260), (543, 260), (597, 260), (652, 260), (706, 260), (761, 260), (815, 260)]
for u, r in W: k.road(u, r, 24.5, 1.5, 1.98)
k.road(425, 222, 23, 1.5, 1.94); k.road(872, 229, 24, 1.5, 1.94, teeth=14); k.road(790, 212, 11, 1.55, 1.85); k.track(1.74, .64, [(z(u), y(r), 25.5 / ks) for u, r in W] + [(z(425), y(222), 25 / ks), (z(872), y(229), 25.5 / ks)], t=.1, pitch=.155, col=(.06, .045, .032))
for u, r in W: m.box([1.36, y(r) + .16, z(u) + .16], [.13, .11, .5], rot=rotm('x', 35), mirror=True, color=OD)
# six-sided riveted turret
def tur(u, top, bot, wb, wt): return (u, [(0, bot), (wb * .9, bot), (wb, bot - 1.5), (wb + (wt - wb) * .5, (top + bot) / 2), (wt, top), (wt * .5, top - .5), (0, top - .8)])
k.sect([tur(548, 88, 122, .98, .78), tur(560, 77, 124, 1.12, .82), tur(612, 68, 125, 1.62, .98), tur(640, 66, 125, 1.68, 1.02), tur(706, 66, 125, 1.66, 1.02), tur(757, 71, 124, 1.18, .84), tur(764, 77, 124, 1.08, .8), tur(778, 114, 123, .98, .82)], use=('side', 'top', 'front', 'rear', 'bottom'), end=.72, up=.55)
m.cyl([0, y(132), z(655)], [0, y(120), z(655)], 1.36, color=OD, rough=.7, metal=.3)
# mantlet and long gun with a two-chamber brake
yg = y(102); m.box([0, y(98), z(545)], [1.75, .68, .34], bev=.07, color=OL, rough=.7, metal=.2); m.lathe([0, yg, z(538)], [0, yg, z(512)], [(0, .36), (.35, .35), (.5, .27), (1, .2)], 30, color=OL, rough=.65, metal=.25); k.barrel(yg, z(518), z(320), .115, col=OL, rings=2, brake=1.5)
for x in (-.55, .55): m.cyl([x, y(94), z(540)], [x, y(94), z(537)], .07, color=OD); m.cyl([x, y(94), z(537.6)], [x, y(94), z(536)], .04, color=DARK)
# cupola, loader's hatch, roof gun, vents, lifting eyes, rivets
ty = y(65.5); k.hatch([-.52, ty + .02, z(670)], .42, OL, th=.2, scopes=8); k.hatch([.6, ty, z(668)], .38, OL, th=.07, scopes=3); m.cyl([-.52, ty + .3, z(658)], [-.52, ty + .52, z(658)], .035, color=OD); k.mgun([-.52, ty + .62, z(654)], 1.15); m.lathe([.1, ty - .03, z(622)], [.1, ty + .14, z(622)], [(0, .2), (.5, .2), (1, .1)], 20, color=OD); m.tube([[1.0, ty, z(740)], [1.04, ty + 1.3, z(752)]], [.02, .006], 6, color=GUN); m.cyl([1.0, ty - .1, z(740)], [1.0, ty + .1, z(740)], .05, color=OD)
for x, u in ((.9, 620), (.92, 735), (.8, 575)): m.tube([[x, ty - .06, z(u) - .08], [x + .02, ty + .07, z(u)], [x, ty - .06, z(u) + .08]], .022, 6, mirror=True, color=OD)
B = []
for u in np.linspace(560, 750, 12): 
    for r in (118, 72):
        h = m.ray([10, y(r), z(u)], [-1, 0, 0]); h is not None and B.append((h, [.05, .05, .05], rotm('z', 30)))
for u in np.linspace(410, 750, 22): B += [([2.2, y(176) + 0, z(u)], [.045, .045, .045], None), ([2.2, y(222) if u > 470 else y(198 + (u - 410) * .4), z(u)], [.045, .045, .045], None)]
k.boxes(B, True, color=OD, rough=.6, metal=.4)
# spare track shoes, muffler tube, tools, cable on the sides
L = []
for u in np.linspace(582, 788, 21): h = m.ray([10, y(151), z(u)], [-1, 0, 0]); L += [(h + [.03, 0, 0], [.08, .5, .11], rotm('z', 20)), (h + [.07, 0, 0], [.06, .1, .15], rotm('z', 20)), (h + [.06, .16, 0], [.05, .07, .13], rotm('z', 20))]
k.boxes(L, True, color=(.06, .05, .04), rough=.75, metal=.4); h = m.ray([10, y(153), z(842)], [-1, 0, 0]); m.cyl(h + [.12, 0, .5], h + [.12, 0, -.5], .13, mirror=True, color=OL, rough=.6, metal=.3); [m.cyl(h + [.12, 0, o], h + [.12, 0, o + .04], .142, mirror=True, color=OD) for o in (-.35, .3)]
m.tube([[1.95, y(170), z(u)] for u in (430, 480, 530, 570)], .02, 6, mirror=True, color=(.2, .13, .07)); m.box([1.95, y(170), z(428)], [.16, .05, .24], mirror=True, color=STEEL)
for x, u in ((1.9, 440), (1.9, 850)): m.box([x, y(168) + .08 if u < 800 else y(180) + .12, z(u)], [.36, .22, .7], bev=.04, mirror=True, color=OL, rough=.7, metal=.2)
# bow: lamps, visor, tow lugs, spare links; stern: twin upright exhausts, hooks, doors; deck grilles
k.lamp([1.25, y(158) + .05, z(420)], .11, OD); k.lamp([.78, y(166) + .05, z(408)], .1, OD); h = m.ray([.55, y(145), 30], [0, 0, -1]); m.box(h, [.62, .24, .1], bev=.03, rot=rotm('x', -28), color=OD); m.box(h + [0, 0, .05], [.42, .06, .04], rot=rotm('x', -28), color=DARK); m.cyl(np.array([-.62, h[1], h[2] - .02]), np.array([-.62, h[1] + .06, h[2] + .12]), .14, color=OD); m.cyl(np.array([-.62, h[1] + .04, h[2] + .1]), np.array([-.62, h[1] + .1, h[2] + .5]), .03, color=GUN, metal=.7)
k.hook([.85, y(214), z(398) + .05]); k.hook([.85, y(216), z(905) - .08], back=True); m.box([0, y(190), z(391)], [1.9, .1, .08], bev=.02, color=RST)
for sx in (1, -1): m.lathe([sx * 1.42, y(178), z(905) - .1], [sx * 1.5, y(108), z(905) - .12], [(0, .12), (.02, .16), (.5, .16), (.52, .13), (.98, .13), (1, .12), (.99, .1), (.7, .09)], 22, color=RST, rough=.75, metal=.4); [m.cyl([sx * (1.42 + .08 * f), y(178) + (y(108) - y(178)) * f, z(905) - .11], [sx * (1.42 + .08 * f), y(178) + (y(108) - y(178)) * f + .05, z(905) - .11], .175, color=OD) for f in (.12, .42)]
m.box([-.62, y(160), z(902)], [.6, .62, .1], bev=.03, rot=rotm('x', 10), color=OD); m.box([.62, y(160), z(902)], [.6, .62, .1], bev=.03, rot=rotm('x', 10), color=OD); m.cyl([.62, y(168), z(904)], [.62, y(168), z(904) - .12], .12, color=GUN)
for x in (1.0,):
    for u in (815, 868): q = m.ray([x, 50, z(u)], [0, -1, 0]); k.vent(q + [0, .02, 0], .72, .72, 7, col=OD, mirror=True)
q = m.ray([0, 50, z(840)], [0, -1, 0]); m.box(q, [.95, .1, 1.45], bev=.03, color=OL, rough=.7, metal=.2); [m.cyl(q + [sx * .36, .04, o], q + [sx * .36, .09, o], .05, color=OD) for sx in (1, -1) for o in (-.55, .55)]
k.crease = 28; k.texture(gain=.88, nk=.4, pale=165, erode=6); m.material(0, rough=.78, metal=.1, normal=1); k.save()
