from _vehB_kit import *
k = Kit('v050_marauderbrute', L=13.97, top=(45, 558, 500), bot=(695, 1228, 500), side=(354, 890, 284), sharp=.5)
m = k.m; z, y = k.z, k.y; Z = lambda p: k.z(p, 'top'); IRON = (.05, .048, .045); STL = (.1, .097, .09); RUST = (.09, .042, .024); BLK = dict(metal=.75, rough=.5); PT = dict(metal=.25, rough=.65); C = dict(bone='body')
# armoured hull in steps: core, belly tub, shoulders, cheeks
hull = k.body([(356, 180, 238, 20, .4, 4, 4), (372, 166, 246, 27, .4, 4, 4), (410, 142, 251, 40, .38, 3.4, 4), (450, 119, 254, 50, .36, 3.2, 4), (500, 98, 256, 60, .35, 3, 4.4), (560, 88, 259, 70, .35, 3, 4.6), (640, 82, 262, 76, .35, 3, 4.8), (740, 82, 260, 76, .35, 3, 4.8), (796, 92, 248, 66, .36, 3.2, 4.4)], mode='planar', m=44, n=20, angle=26)
k.body([(470, 246, 262, 40, .6, 6, 5), (520, 244, 272, 58, .6, 6, 5), (720, 244, 273, 60, .6, 6, 5), (780, 246, 262, 46, .6, 6, 5)], mode='planar', views=('side', 'side', 'bot'), m=18, n=14, angle=26)
for cx, r in ((2.05, [(548, 116, 158, 14, .5, 6, 6), (580, 100, 160, 24, .5, 6, 6), (636, 95, 160, 27, .5, 6, 6), (640, 99, 150, 28, .5, 6, 6), (750, 98, 150, 28, .5, 6, 6), (755, 104, 146, 25, .5, 6, 6), (792, 106, 144, 23, .5, 6, 6)]), (2.35, [(402, 204, 238, 8, .5, 5, 5), (440, 194, 246, 20, .5, 6, 6), (500, 188, 252, 28, .5, 6, 6), (560, 186, 256, 32, .5, 6, 6), (650, 188, 258, 32, .5, 6, 6), (760, 200, 254, 28, .5, 6, 6)])):
    k.body(r, cx=cx, mode='planar', m=24, n=14, angle=24, mirror=True, crisp=True)
# stub-wing pods: slab sided, vented fronts
k.wing([(392, 290, 452, y(192), 2.3), (362, 304, 440, y(192), 2.15), (338, 330, 424, y(195), 1.85), (326, 342, 416, y(197), 1.5)], prof=([0, .015, .07, .5, .9, .985, 1], [.62, .84, 1, 1, .96, .82, .6]), sub=1, angle=24, views=('top', 'bot'))
x0 = 4.0; m.box([x0, y(196), Z(318)], [1.25, 1.35, 1.0], bev=.12, color=RUST, mirror=True, **PT, **C); k.mouth(x0, y(196), Z(300) + .06 - .5 + .5, .98, 1.0, .5, n=8, lip=.05, color=STL, vanes=0)
for o in (-.3, -.1, .1, .3): m.box([x0, y(196) + o, Z(300)], [.92, .05, .16], bev=.012, rot=rotm('x', 25), color=STL, mirror=True, **BLK, **C)
m.box([4.35, y(197), Z(418)], [.9, .95, .5], bev=.1, color=IRON, mirror=True, **BLK, **C); m.box([4.72, y(196), Z(380)], [.12, .7, 1.2], bev=.05, color=STL, mirror=True, **BLK, **C)
# cockpit: slab panes in a heavy frame
gl = k.glass(.06, .1, color=(.03, .04, .045)); k.sheen(gl, 1)
k.pane(hull, z(398), z(462), .4, .6, mat=gl, frame=.07, color=STL, lift=.03); k.pane(hull, z(402), z(470), .27, .385, mat=gl, frame=.06, color=STL, lift=.03, mirror=True); k.pane(hull, z(470), z(498), .4, .6, frame=.05, color=STL, lift=.05)
for q in (.43,): S = hull.at(z(430))[0]; m.box([0, S[int(.5 * (len(S) - 1)), 1] + .04, z(430)], [.07, .06, 1.75], bev=.02, rot=rotm('x', 44 * .62), color=STL, **BLK, **C)
# dorsal block, hatches, vents, plates
m.box([0, y(79), z(668)], [2.0, .55, 3.3], bev=.14, color=RUST, **PT, **C); m.box([0, y(71.5), z(640)], [1.1, .16, 1.3], bev=.05, color=STL, **BLK, **C); m.box([0, y(71.5), z(700)], [1.2, .14, .9], bev=.05, color=RUST, **PT, **C)
for o in (-.36, -.18, 0, .18, .36): m.box([0, y(70) + .02, z(700) + o], [.9, .06, .07], bev=.01, color=IRON, **BLK, **C)
for a, b, f0, f1 in ((506, 552, .24, .4), (556, 600, .22, .4), (506, 556, .42, .58), (560, 600, .42, .58), (744, 790, .3, .44)): k.pane(hull, z(a), z(b), f0, f1, lift=.07, frame=.03, color=STL, nz=3, nf=4, mirror=abs(f0 + f1 - 1) > .01)
for a, b in ((380, 440), (446, 500), (505, 545)): k.pane(hull, z(a), z(b), .03, .2, lift=.06, frame=.03, color=STL, nz=3, nf=4, view='side', mirror=True)
for p in (590, 612, 634): m.box([2.76, y(123), z(p)], [.1, .5, .3], bev=.03, color=IRON, mirror=True, **BLK, **C)
m.box([2.06, y(99), z(700)], [1.0, .12, 1.7], bev=.04, color=STL, mirror=True, **BLK, **C); m.box([3.2, y(218), z(520)], [.12, .55, 1.6], bev=.05, color=STL, mirror=True, **BLK, **C); k.mouth(2.05, y(131), z(549), .7, .62, .4, n=7, lip=.04, color=STL, vanes=3)
# main engines: huge banded bells
o = np.array([2.12, y(196), z(792)]); R = 1.16
k.ring(o, [(.5, .95), (.1, R), (-.15, R), (-.18, R * .93), (-.45, R * .94), (-.48, R * 1.02), (-.85, R * 1.02), (-.88, R * .93), (-1.25, R * .92), (-1.28, R * .97), (-1.6, R * .95), (-1.63, R * .87), (-2.4, R * .76), (-2.4, R * .62), (-1.5, R * .56), (-.8, R * .42)], segs=36, color=STL, mirror=True, angle=20, **BLK); k.ring(o, [(-.95, R * .45), (-.95, .001)], segs=30, color=(1, .5, .2), glow=(1.3, .42, .09), mirror=True); k.ring(o, [(-1.5, R * .42), (-1.9, R * .38), (-1.9, R * .32), (-1.2, R * .34)], segs=30, color=IRON, mirror=True, **BLK)
for a in range(16): t = np.pi * a / 8; d = np.array([np.cos(t), np.sin(t), 0]); m.box(o + d * R * .97 + [0, 0, -.31], [.16, .12, .2], bev=.02, rot=rotm('z', np.degrees(t) - 90), color=IRON, mirror=True, **BLK, **C); m.box(o + d * R * .94 + [0, 0, -1.06], [.1, .12, .3], bev=.02, rot=rotm('z', np.degrees(t) - 90), color=IRON if a % 2 else RUST, mirror=True, **BLK, **C); m.box(o + d * R * .58 + [0, 0, -1.95], [.05, .1, .7], bev=.015, rot=rotm('z', np.degrees(t) - 90), color=IRON, mirror=True, **BLK, **C)
# stern spine with louvres
m.box([0, y(170), z(804)], [1.5, 3.9, .7], bev=.2, color=RUST, **PT, **C)
for q in (128, 142, 156, 170, 184, 198, 212, 226): m.box([0, y(q), z(817)], [.9, .13, .2], bev=.03, rot=rotm('x', 25), color=IRON, **BLK, **C)
# chin cannon on its cradle, belly machinery, landing pads
g = np.array([0, y(256), 0]); m.cyl(g + [0, 0, z(520)], g + [0, 0, z(400)], .24, segs=18, color=IRON, **BLK, **C); m.lathe(g + [0, 0, z(402)], g + [0, 0, z(352)], [(0, .2), (.1, .17), (.6, .16), (.62, .22), (.95, .22), (1, .2)], segs=18, color=STL, **BLK, **C); m.cyl(g + [0, 0, z(353)], g + [0, 0, z(351)], .13, segs=16, color=(.003, .003, .003), rough=.9, metal=0, **C); m.box(g + [0, .1, z(470)], [.85, .5, 1.6], bev=.1, color=STL, **BLK, **C)
for q in (412, 430, 448): m.cyl(g + [0, 0, z(q)], g + [0, 0, z(q + 5)], .29, segs=18, color=STL, **BLK, **C)
belly = lambda x, zz: y(272.5); k.greeble(belly, z(530), z(720), (0, 1.35), 26, seed=3, h=.14); k.greeble(lambda x, zz: y(256), z(450), z(740), (1.9, 3.0), 16, seed=9, h=.12)
for x in (.55, 1.1): m.tube([[x, y(273), z(q)] for q in (520, 600, 700, 770)], .07, segs=8, color=STL, mirror=True, **BLK, **C)
for x, q in ((1.5, 450), (2.0, 720)): m.cyl([x, y(250), z(q)], [x, k.g + .12, z(q)], .2, segs=14, color=STL, mirror=True, **BLK, **C); m.lathe([x, k.g + .2, z(q)], [x, k.g, z(q)], [(0, .3), (.3, .48), (1, .5)], segs=18, color=IRON, mirror=True, **BLK, **C); m.tube([[x, y(252), z(q) + .7], [x, k.g + .3, z(q) + .1]], .07, segs=8, color=IRON, mirror=True, **BLK, **C)
m.cyl([.9, y(83), z(620)], [.9, y(83) + 1.0, z(626)], .02, segs=6, color=IRON, **BLK, **C); m.lathe([-.75, y(74), z(735)], [-.75, y(74) + .3, z(735)], [(0, .3), (.5, .26), (1, .05)], segs=18, color=STL, **BLK, **C)
k.m.material(0, rough=.62, metal=.15, normal=1, color=(.56, .5, .47)); k.sheen(0, .5); k.save()
