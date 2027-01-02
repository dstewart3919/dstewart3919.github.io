"""Shard Carrier: a wedge carrier with a white armoured back, blue flanks, two lit open hangar pods with craft inside, a recessed stern
launch trench and engine banks (it had none, and a stray flame on its bow)."""
from ships_kit import *
m = Model('v088_shardcarrier'); k = Kit(m, seed=88, tile=13, q=73, tex=dict(lights=.05, grime=.45, contrast=.13), lcol=(1., .75, .4), rough=.48, metal=.25, ecol=(.25, .5, 1.))
WH, W2, BL, B2, DK = (.55, .54, .5), (.42, .415, .4), (.045, .085, .22), (.03, .055, .14), (.05, .052, .06); WC = (.9, .75, .45)
def top(p): x, z = abs(p[0]), p[2]; return BL if (x < 1.8 and -4 < z < 30) or (7 < x < 9.4 and -16 < z < -6) or (x > 13 and -28 < z < -18) else None
def flank(p): return (WH if k.rs.rand() < .5 else W2) if p[1] > 14.5 or (np.sin(p[2] * .35 + p[1] * .6) > .55) else None
R = dict(cell=(5.2, 3.5), h=(.1, .45), pal=[(6, WH), (3, W2), (.5, (.2, .2, .2))], colfn=top, gre=.14, win=.05, wincol=WC, gcol=(.16, .16, .17), under=(.08, .08, .085), big=.05, bigh=(.6, 1)); S = dict(cell=(4.4, 2.3), h=(.1, .5), pal=[(5, BL), (2, B2), (1, W2)], colfn=flank, gre=.1, win=.2, wincol=WC); B = dict(cell=(6, 4), h=(.2, .8), pal=[(5, (.07, .125, .3)), (3, (.05, .09, .2)), (1, (.16, .17, .19))], gre=.45, win=.14, wincol=WC, big=.2, bigh=(.9, 1.7), gcol=(.17, .175, .19))
sec = lambda w, yt, ym, yb: [(0, yt), (w * .4, yt), (w * .82, yt - (yt - ym) * .5), (w, ym + .8), (w, ym - 1.4), (w * .8, yb + (ym - yb) * .35), (w * .45, yb), (0, yb)]
Z = ((40, (1.2, 14, 12.6, 11.4)), (37, (3.4, 15.2, 12.6, 9.6)), (26, (7.8, 18, 12.4, 6.4)), (12, (12.4, 20.6, 12.2, 3.8)), (11.9, (13, 21.4, 12.2, 3.5)), (-6, (17, 23.2, 12, 2.2)), (-24, (18, 23.6, 12, 2.2)), (-32, (16.4, 22.4, 12, 3.6)), (-37, (14.4, 21, 12, 5.4)))
k.loft([(z, sec(*q)) for z, q in Z], [R, R, S, S, S, B, B], cap0=dict(S, cell=(1.5, 1)), cap1=dict(S, gre=.4))
F = k.frus
# white armour slabs stepped over the back
for w, l, y0, y1, z, t in ((25, 38, 21.8, 23.6, -13, .92), (17, 30, 23.6, 25.2, -13, .9), (10, 18, 25.2, 27, -14, .86), (6, 9, 27, 28.8, -16, .84)): F((0, z), y0, y1, (w, l), (w * t, l * t), (0, -.5), dict(R, cell=(3.6, 1.6), win=.3, colfn=None), R, cut=.24, hole=(w * t * .62, l * t * .7, z))
F((0, 14), 20.6, 22.4, (8, 16), (6, 13), (0, -1), dict(R, colfn=None), R, cut=.2); k.box((0, 22.6, 13), (3, .7, 8), (.02, .03, .05), 4, mirror=False, ch=.2)
k.antenna((0, 28.6, -17), 4.6, mirror=False); k.antenna((1.8, 28.6, -15), 3); k.lathe((3.2, 25, -4), (0, 1, 0), [(0, 1.3), (.7, 1.2), (.9, .4), (1.6, .4), (1.8, 1.5), (2.2, 1.9), (2, .1)], WH, 3, 16)
for x, z, y in ((9.4, -1, 21.2), (10.2, -30, 21.6), (5.4, 21, 18.6)): k.turret((x, y, z), .95, W2, fwd=(0, 0, 1 if z > -20 else -1))
# hangar pods: open-fronted box with lit bay, deck, ribs and two small craft
X0, X1, Y0, Y1, Z0, Z1 = 17., 24.4, 6., 16.4, -25., -6.; b = dict(S, cell=(3.4, 2.4), colfn=None, pal=[(4, WH), (2, W2), (3, BL)])
def q(a, s, hole=None): k.plates(a, **s)
def pod_ring(x, i=0): return [(x, Y1 - i, Z1 - i), (x, Y1 - i, Z0 + i), (x, Y0 + i, Z0 + i), (x, Y0 + i, Z1 - i)]
q([(X0 - 4, Y1 + 1.4, Z1 + 1), (X1, Y1, Z1), (X1, Y1, Z0), (X0 - 4, Y1 + 1.4, Z0 - 1)], b); q([(X0 - 5, Y0 - 1, Z0), (X1, Y0, Z0), (X1, Y0, Z1), (X0 - 5, Y0 - 1, Z1)], dict(B)); q([(X0 - 4, Y0 - 1, Z1 + 3), (X1, Y0, Z1), (X1, Y1, Z1), (X0 - 4, Y1 + 1, Z1 + 3)], b); q([(X1, Y0, Z0), (X0 - 4, Y0 - 1, Z0 - 3), (X0 - 4, Y1 + 1, Z0 - 3), (X1, Y1, Z0)], b)
a, c = pod_ring(X1), pod_ring(X1, 1.7); d = pod_ring(X0 + .5, 1.9)
for i in range(4): j = (i + 1) % 4; q([a[j], a[i], c[i], c[j]][::1], dict(b, cell=(4, 3), h=(.15, .4), gre=0, win=0)); k.face([c[i], c[j], d[j], d[i]], 1, (.13, .12, .11), out=(X0 + 3, Y1 + 9 * (i == 0) - 40 * (i == 2), -15) if i in (0, 2) else None)
k.face(d, 1, (.16, .15, .13), out=(0, 11, -15)); 
for z in np.arange(Z0 + 3.4, Z1 - 2, 3.1): k.box((X0 + 3.2, Y1 - 2., z), (4.6, .35, .5), (.1, .1, .1), 3, ch=0); k.box((X0 + 3.4, Y1 - 2.3, z), (3.4, .16, .28), (1, .8, .45), 2, ch=0); k.box((X0 + .8, 11, z), (.5, 7, .5), (.12, .12, .12), 3, ch=0)
for z in (-19.4, -11.6): k.crystal((X0 + 2.6, Y0 + 3.4, z), (1, .0, 0), 4., .9, 0, WH, 4); k.box((X0 + 3.4, Y0 + 3.2, z), (2, .25, 4.2), BL, 0, ch=.08); k.box((X0 + 3.2, Y0 + 2.4, z), (2.2, .9, .5), DK, 3, ch=0)
k.box((X1 - .4, Y0 + 1.5, -15.5), (.5, .2, 14), (1, .75, .35), 2, ch=0)
# stern: recessed launch trench between blue towers, engine banks
k.box((0, 13, -37.4), (6, 13.4, 1.4), (.03, .03, .032), 1, mirror=False)
for y in np.arange(7.6, 19, 2.3): k.box((0, y, -38.2), (5.4, .5, .6), (.14, .14, .15), 3, mirror=False, ch=.1); k.box((1.6, y + .7, -38.3), (.8, .16, .2), (1, .75, .35), 2, ch=0)
F((5.2, -37.6), 5.6, 20.6, (3.6, 4.6), (3.2, 3.6), (0, .4), dict(b, cell=(2.2, 2.4)), R, cut=.18, mirror=True, under=True)
k.box((10.6, 12.6, -37.2), (7.6, 9.6, 2), DK, 1)
for y in (9.8, 15): k.nozzle((9.6, y, -37.6), (0, 0, -1), 2.1, 3.4, col=(.07, .075, .09), ring=(.3, .3, .32), glow=(.4, .65, 1.), flen=5)
k.nozzle((13.4, 12.4, -37), (0, 0, -1), 1.35, 2.6, col=(.07, .075, .09), ring=(.3, .3, .32), glow=(.4, .65, 1.), flen=5)
# belly: bays, lift fans, skids
for x, z in ((12.4, -10), (12.4, -20)): k.lathe((x, 3.6, z), (.12, -1, 0), [(0, 2.8), (1.4, 2.8), (1.6, 2.4), (1.3, 1.9), (.5, 1.8), (.5, .7), (1.2, .5), (1.2, 0)], (.15, .16, .2), 3, 20)
for z in np.arange(-26, 14, 6.6): k.box((0, 2, z), (6.4, 1.2, 4), (.17, .18, .2), 1, mirror=False); k.box((4.4, 2.1, z), (.35, .3, 2.8), (1, .8, .45), 2, ch=0)
for z in (4, -24): k.box((6.6, 1.5, z), (1.4, 2.6, 2), (.16, .17, .2), 3); k.box((6.6, .3, z), (3, .6, 7), DK, 3, ch=.15)
k.done()
