"""Solar Lance Cruiser: torn white shell and paper wings become a faceted white and gold cruiser: lance emitter in the nose, glazed bridge,
open machinery waist, shoulder pods, two thick framed solar wings (panels on both faces), four stern bells and landing skids."""
from ships_kit import *
m = Model('v098_solarlancecruiser'); k = Kit(m, seed=98, tile=12, q=72, tex=dict(lights=.05, grime=.4, contrast=.12), lcol=(1., .8, .45), rough=.42, metal=.25, ecol=(1., .55, .18))
WH, W2, GO, G2, DK = (.62, .61, .57), (.5, .49, .46), (.45, .26, .05), (.33, .19, .045), (.06, .06, .062); P = [(7, WH), (3, W2), (.15, GO)]; WC = (.95, .75, .4)
def gold(p): z, y = p[2], p[1]; return GO if (abs(z - 13 + abs(p[0]) * .9) < 3.2 and abs(p[0]) > 3) or abs(z + 17) < 1.6 or z > 32 else None
S = dict(cell=(4.4, 2.8), h=(.1, .42), pal=P, colfn=gold, win=.1, wincol=WC, gre=.08, gcol=(.17, .17, .17), under=(.07, .07, .07)); R = dict(S, cell=(4.4, 2.6), colfn=lambda p: GO if abs(p[0]) > 4.4 and abs(p[2] - 13 + abs(p[0]) * .9) < 3.2 else None); X = dict(cell=(3, 1.6), h=(.1, .7), pal=[(2, (.13, .132, .135)), (2, (.19, .19, .195)), (1, DK)], win=.12, wincol=WC, gre=.5, big=.3, bigh=(.8, 1.4), gcol=(.16, .16, .165)); B = dict(X, cell=(4, 3))
# half section: ridge, roof, brow, shoulder, waist top, waist bottom, belly, keel
def sec(w, yt, ys, yb, i=.8): return [(0, yt), (w * .34, yt - .2), (w * .74, yt - (yt - ys) * .45), (w, ys), (w * .94, ys - 1.6), (w * i, ys - 2.2), (w * i * .96, yb + 1.8), (w * .5, yb), (0, yb)]
Z = ((35, (3.4, 14.2, 11, 8.2, .86)), (29, (5.2, 16.6, 11.6, 6.8, .84)), (18, (8.2, 20.2, 12.4, 5.4, .8)), (17.9, (8.8, 20.8, 12.6, 5.2, .8)), (4, (12, 22.8, 13, 4.6, .74)), (-8, (13.4, 23, 13.2, 4.4, .72)), (-20, (11.6, 22.2, 13, 4.8, .76)), (-20.1, (9.6, 21, 12.8, 5.2, .84)), (-29, (8, 19.4, 12.6, 6, .86)))
k.loft([(z, sec(*q)) for z, q in Z], [R, S, S, S, X, X, B, B], cap0=S, cap1=dict(X))
F = k.frus
# lance emitter
k.lathe((0, 11.2, 33.6), (0, 0, 1), [(0, 3.8), (1.6, 3.7), (1.8, 3.3), (2.6, 3.2), (2.8, 3.5), (4.4, 3.3), (5, 2.9), (5, 2.2), (3.4, 1.9), (3, 1.2), (3.1, 0)], (.15, .15, .155), 3, 28, False); k.lathe((0, 11.2, 36.7), (0, 0, 1), [(0, 1.3), (.8, .7), (1, 0)], (1, .8, .4), 5, 18, False); k.lathe((0, 11.2, 36.2), (0, 0, 1), [(.1, 3.4), (.1, 3.62), (.7, 3.55), (.7, 3.3)], GO, 3, 28, False)
for a in (45, 135): e = A([np.sin(np.radians(a)), np.cos(np.radians(a)), 0]); k.box(A([0, 11.2, 37.4]) + e * 3.3, (1, .8, 4.2), W2, 0, R=rotm('z', -a), ch=.15)
# bridge glazing sunk in the brow, roof hatches, spine
F((0, 15), 19.6, 22.4, (6.6, 12), (4.6, 8), (0, -1), dict(S, cell=(3, 1.4), colfn=None, gre=0), R, cut=.25); gl = k.newmat('Bridge glass', .08, .3)
for x, w in ((0, 2.1), (2.35, 1.6)): k.box((x, 21.35 - x * .12, 19.6), (w, .25, 3), (.02, .025, .03), gl, R=rotm('x', 47) @ rotm('y', x * 6), ch=.05, mirror=x > 0)
F((0, -3), 22.6, 24.4, (6.4, 17), (5, 14), (0, 0), dict(S, cell=(3, 1.2), win=.3), R, cut=.2); F((0, -6), 24.4, 25.8, (3.4, 7), (2.8, 5.6), (0, 0), dict(S, cell=(2.4, 1), win=.4), R, cut=.2); k.antenna((.8, 25.6, -7.4), 4); k.antenna((0, 25.6, -4.6), 2.6, mirror=False)
for z in (2, -2.4): k.box((0, 24.5, z), (3, .35, 2.8), DK, 1, mirror=False)
# shoulder pods
F((13.4, 0), 9.6, 14.6, (5, 21), (4, 18), (-.4, 0), S, R, cut=.24, mirror=True, under=True); k.lathe((13.2, 12, 9.4), (0, 0, 1), [(0, 1.7), (1.8, 1.7), (2, 1.4), (2.8, 1.4), (2.8, 1), (1, .8), (1, 0)], (.14, .14, .145), 3, 18); k.box((15.9, 12, 0), (.5, 1.6, 12), DK, 1)
for z in (-5, 0, 5): k.box((16.2, 12, z), (.3, .4, 2.4), (1, .8, .45), 2, ch=0)
# solar wings: dark spar frame, gold panels on both faces, seated in root fairings
fr = dict(cell=(5, 2), h=(.1, .3), pal=[(2, (.09, .09, .092)), (1, (.14, .14, .145))], gre=.05); pn = dict(cell=(5.4, 4.4), h=(.1, .24), pal=[(4, GO), (2, G2)], gre=0, win=0, gap=.5, under=(.06, .06, .062))
Q = [A([8.6, 19.4, 2]), A([8.6, 19.8, -17]), A([18.4, 35, -40]), A([18.6, 35.6, -33])]; k.fin(Q, 1.05, .42, pn, fr, (.13, .87))
F((8.2, -7.6), 17.4, 21.4, (4.6, 24), (2.4, 19), (.6, 0), dict(S, cell=(3.4, 2), colfn=None), R, cut=.25, mirror=True)
for f, s in ((.13, 1), (.87, 1), (.13, -1), (.87, -1)):
    n = unit(np.cross(Q[1] - Q[0], Q[3] - Q[0])); a, b = Q[0] * (1 - f) + Q[1] * f + n * s * 1.15, Q[3] * (1 - f) + Q[2] * f + n * s * .5; k.tube([a, b], [.34, .2], (.15, .15, .155), segs=6)
for u in (.02, .27, .52, .77, .985):
    for s in (1, -1): a, b = [(Q[0] * (1 - f) + Q[1] * f) * (1 - u) + (Q[3] * (1 - f) + Q[2] * f) * u + n * s * (1.2 - .66 * u) for f in (.13, .87)]; k.tube([a, b], .26, (.15, .15, .155), segs=6)
k.lathe(Q[3] * .5 + Q[2] * .5 + [0, .1, 0], unit(Q[3] - Q[0]), [(-.4, .7), (.6, .6), (.9, .2)], (1, .8, .4), 2, 10)
# stern bells: two stacked on the centre line, one each side
k.lathe((0, 13, -28), (0, 0, -1), [(0, 7.6), (1.6, 7.2), (1.8, 6.6), (1.8, 0)], (.1, .1, .105), 1, 24, False)
for y in (9.8, 16.2): k.nozzle((0, y, -29.4), (0, 0, -1), 2.7, 7, ring=(.35, .3, .2), glow=(1., .62, .25), mirror=False, flen=5)
k.nozzle((6.6, 12.4, -27), (0, 0, -1), 2.9, 8.2, ring=(.35, .3, .2), glow=(1., .62, .25), flen=5); k.tube([(6.6, 15.4, -20), (6.6, 15.8, -26), (6.6, 15, -30)], .5, (.15, .15, .155))
# belly machinery and skids
for z in np.arange(-18, 24, 5.8): k.box((0, 4.3, z), (4.6, 1.2, 3.4), (.18, .18, .185), 1, mirror=False); k.box((3.6, 4.6, z), (.3, .3, 2.2), (1, .8, .45), 2, ch=0)
for x, z in ((4.8, 14), (7.4, -12)): k.lathe((x, 6, z), (0, -1, 0), [(0, 1.3), (2.4, 1.3), (2.5, .8), (5.4, .75)], (.18, .18, .185), 3, 14); k.tube([(x, 5.6, z - 3.4), (x, 1.2, z)], .4, (.14, .14, .145)); F((x, z), .3, 1.5, (4, 7.4), (2.2, 4.2), (0, 0), dict(X, cell=(3, 2), big=0, gre=.1), X, cut=.25, mirror=True); k.box((x, .2, z), (4.4, .4, 8), DK, 3, ch=.1)
k.done()
