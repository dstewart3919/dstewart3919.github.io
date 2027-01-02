"""Aegis Command Ship: the dented bowl becomes a true disc: ringed radial armour with teal bands, sixteen rim guns in armoured mounts,
a banded command dome, a machined underside with core, bays and landing legs, and twin stern engines (the bow flame is gone)."""
from ships_kit import *
m = Model('v093_aegiscommandship'); k = Kit(m, seed=93, tile=13, q=72, tex=dict(lights=.05, grime=.4, contrast=.1), lcol=(1., .85, .55), rough=.42, metal=.15, ecol=(1., .6, .25))
WH, W2, TE, T2, DK = (.62, .61, .57), (.52, .51, .47), (.03, .19, .19), (.05, .26, .25), (.055, .06, .062); WC = (.95, .8, .5); SX = 35 / 39.6
k.mir = False; N = 32; th = np.arange(N) * 2 * np.pi / N
def pt(r, y, t): return A([r * np.sin(t) * SX, y, r * np.cos(t)])
H = dict(cell=(5.2, 4), h=(.1, .4), pal=[(6, WH), (3, W2)], gre=.07, win=.14, wincol=WC, gcol=(.2, .2, .2), under=(.07, .075, .075), gap=.14)
def ring(r0, y0, r1, y1, st, fn=None, n=N):
    for i in range(n):
        a, b = i * 2 * np.pi / n, (i + 1) * 2 * np.pi / n; s = dict(st); c = fn(i) if fn else None; s.update(pal=c) if c else None; k.plates([pt(r0, y0, a), pt(r0, y0, b), pt(r1, y1, b), pt(r1, y1, a)], **s)
teal = [(3, TE), (2, T2)]; dark = [(2, (.12, .125, .125)), (1, (.2, .2, .2)), (1, DK)]
# top: rim to neck (outer edge first, so plates face out)
ring(39.4, 15.4, 38, 18.4, H, lambda i: teal if i % 8 in (3, 4) else None); ring(38, 18.4, 32, 22.6, H, lambda i: teal if i % 4 == 1 else None); ring(32.3, 22.8, 30.6, 24, dict(H, cell=(4, 3), win=.5), lambda i: dark); ring(30.4, 23.8, 23.4, 26.8, dict(H, h=(.35, .55)), lambda i: teal if i % 8 != 0 else None); ring(23, 26.6, 15.6, 28.9, H, lambda i: teal if i % 8 == 4 else None); ring(15.8, 29.2, 14, 30, dict(H, win=.5), lambda i: dark, 24); ring(13.8, 29.8, 10.4, 31, H, None, 24)
# rim belt
ring(38.2, 12.8, 39.4, 15.4, dict(H, h=(.3, .6), win=.35), lambda i: teal)
# underside
B = dict(H, h=(.15, .7), gre=.3, big=.15, bigh=(.8, 1.4), pal=[(4, WH), (3, W2)], gcol=(.26, .27, .27)); ring(33, 9.4, 38.2, 12.8, B, lambda i: teal if i % 4 == 2 else dark if i % 4 == 0 else None); ring(24, 6., 33, 9.4, B, lambda i: dark if i % 4 == 0 else None); ring(14.5, 3.8, 24, 6., B, lambda i: teal if i % 4 == 2 else dark if i % 4 == 0 else None); ring(9, 3.2, 14.5, 3.8, dict(B, cell=(3, 2)), lambda i: dark, 24)
k.lathe((0, 3.4, 0), (0, -1, 0), [(0, 9.4), (.6, 9.4), (.8, 8.8), (.2, 8.4), (.2, 6.4), (1.2, 6.2), (1.4, 5.6), (.6, 5.2), (.6, 3.4), (1.5, 3.2), (1.7, 2.6), (1.7, 0)], (.2, .205, .205), 1, 32); k.lathe((0, 3, 0), (0, -1, 0), [(0, 5), (.05, 3.6)], (1, .8, .5), 2, 32); k.lathe((0, 1.8, 0), (0, -1, 0), [(0, 2.2), (.1, 0)], (1, .8, .5), 2, 20)
for i in range(8):
    t = (i + .5) * np.pi / 4; e = A([np.sin(t), 0, np.cos(t)]); f = A([e[2], 0, -e[0]]); Rm = np.stack([f, A([0, 1, 0]), e], 1); k.box(pt(20, 4.2, t), (2.6, 1.6, 12), (.15, .155, .155), 1, R=Rm @ rotm('x', -14)); k.box(pt(20, 3.3, t), (.5, .3, 7), (1, .8, .5), 2, R=Rm @ rotm('x', -14), ch=0)
for t in (np.pi / 4, 3 * np.pi / 4, 5 * np.pi / 4, 7 * np.pi / 4):
    p = pt(24, 0, t); e = unit(p); k.lathe(p + [0, 7.4, 0], (0, -1, 0), [(0, 2.2), (2.6, 2.2), (2.8, 1.4), (6.2, 1.3), (6.3, 2.6), (6.7, 3), (7.35, 3), (7.4, 2.6)], (.17, .175, .18), 3, 18); k.tube([p + e * 5 + [0, 8, 0], p + e * 1.2 + [0, 2.6, 0]], .5, TE); k.lathe(p + [0, 4.4, 0], (0, -1, 0), [(0, 1.42), (0, 1.75), (.8, 1.75), (.8, 1.42)], T2, 3, 18)
# rim guns: armoured mounts in pairs all round
for i in range(12):
    t = (i + .5) * 2 * np.pi / 12
    if abs(t - np.pi) < .4: continue
    p = pt(37.2, 15.4, t); e = unit(A([p[0] / SX ** 2, 0, p[2]])); f = A([e[2], 0, -e[0]]); Rm = np.stack([f, A([0, 1, 0]), e], 1); k.box(p + e * .8, (5.4, 4.4, 4.2), WH, 0, R=Rm, ch=.8); k.box(p + e * 2.7, (3.6, 2.6, .9), DK, 3, R=Rm, ch=.3); k.box(p + e * .4 + [0, 2.3, 0], (3, .7, 2.6), TE, 0, R=Rm, ch=.2)
    for s in (-.85, .85): k.lathe(p + e * 2.6 + f * s, e, [(0, .62), (1.4, .62), (1.5, .4), (3, .38), (3.1, .52), (3.7, .52), (3.7, .26), (2.8, .22), (2.8, 0)], (.12, .125, .13), 3, 12)
# dome: striped cap over a window gallery
k.lathe((0, 30.4, 0), (0, 1, 0), [(-.6, 11), (.2, 11), (.5, 10.5), (.8, 9.8)], (.13, .135, .135), 3, 40)
for i in range(24): t = i * np.pi / 12; e = A([np.sin(t), 0, np.cos(t)]); f = A([e[2], 0, -e[0]]); k.box(A([0, 31.8, 0]) + e * 9.5, (1.6, 1.1, .5), (1, .82, .5) if i % 4 else DK, 2 if i % 4 else 3, R=np.stack([f, A([0, 1, 0]), e], 1), ch=0)
k.lathe((0, 31.2, 0), (0, 1, 0), [(0, 9.4), (1.3, 9.4), (1.4, 10), (2, 10), (2.2, 9.2)], W2, 0, 40)
D = [(9.2, 33.4), (8.2, 36.2), (6.4, 38.9), (4, 40.8)]
for (r0, y0), (r1, y1) in zip(D[:-1], D[1:]):
    for i in range(16): a, b = i * np.pi / 8, (i + 1) * np.pi / 8; q = [A([r * np.sin(t), y, r * np.cos(t)]) for r, y, t in ((r0, y0, a), (r0, y0, b), (r1, y1, b), (r1, y1, a))]; k.plates(q, **dict(H, cell=(5, 4), h=(.08, .2), pal=teal if i % 4 == 1 else [(1, WH)], gre=0, win=.2))
k.lathe((0, 40.6, 0), (0, 1, 0), [(0, 4.3), (.5, 4.3), (.7, 3.6), (1.6, 2.6), (2, 1.2), (2, 0)], WH, 0, 28); k.antenna((0, 42.4, 0), 4.4); k.antenna((1.4, 42, 0), 2.6)
for t in (.9, 2.2, 4.1, 5.4): p = pt(19, 28, t); k.lathe(p, unit(A([p[0], 30, p[2]])), [(-.4, .5), (1.4, .4), (1.6, 1.4), (2.2, 2.1), (2, .15)], W2, 3, 16)
# stern: engine block with two bells
k.mir = True; k.box((0, 11.4, -35), (24, 6.6, 7), WH, 0, mirror=False, ch=1.2); k.box((0, 11.4, -38.2), (21, 4.8, 1.4), DK, 1, mirror=False); k.nozzle((6.6, 11.2, -37), (0, 0, -1), 2.8, 4., col=(.08, .085, .09), ring=(.35, .35, .34), glow=(1., .65, .3), flen=5)
k.box((0, 11.4, -39.2), (4, 4, 1), W2, 0, mirror=False); k.box((0, 11.4, -39.8), (2.2, 2.6, .3), DK, 1, mirror=False)
k.done()
