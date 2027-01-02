"""Pylon Wasp: the smeared fish body and paper wings become a plated strike craft: wedge nose with chin sensors, framed canopy, shoulder intakes,
staggered thick pylon wings with gun pods, canted tail fins, four ribbed engines and strutted gear (old bones and engine axes)."""
from ships_kit import *
m = Model('v049_pylonwasp'); U = 6.; k = Kit(m, seed=49, scale=U, tile=9, mtile=5, q=78, tex=dict(lights=.0, grime=.5, contrast=.12, rivets=.5), lcol=(1., .6, .2), rough=.5, metal=.2, ecol=(1., .32, .06), eg=1.4)
WH, W2, OR, DK, D2 = (.56, .53, .46), (.44, .415, .36), (.5, .125, .02), (.06, .058, .055), (.14, .137, .13)
def paint(p): x, y, z = abs(p[0]) / U, p[1] / U, p[2] / U; return OR if (abs(z - 3.3 + x * .5) < .42 and y > 2.2) or (abs(z + 2.9) < .35) else None
S = dict(cell=(4.4, 2.8), h=(.07, .22), pal=[(6, WH), (3, W2), (.5, D2)], colfn=paint, gre=.07, gap=.12, under=(.06, .057, .05), gcol=(.15, .145, .135), cham=.4); X = dict(cell=(2.6, 1.8), h=(.1, .6), pal=[(2, D2), (2, (.2, .195, .185)), (1, DK)], gre=.5, gap=.1, big=.2, bigh=(.6, 1.), gcol=(.17, .165, .155))
sec = lambda w, yt, yb: [(0, yt * U), (w * .42 * U, yt * U - .3), (w * .86 * U, (yt - (yt - yb) * .27) * U), (w * U, (yt - (yt - yb) * .48) * U), (w * .92 * U, (yb + (yt - yb) * .24) * U), (w * .5 * U, yb * U), (0, yb * U)]
Z = ((6.95, (.12, 2.62, 2.4)), (6.2, (.36, 2.9, 2.16)), (5, (.62, 3.25, 1.9)), (3.6, (.86, 3.62, 1.66)), (2., (1.04, 3.82, 1.5)), (1.98, (1.1, 3.88, 1.46)), (0, (1.2, 3.95, 1.4)), (-2, (1.18, 3.95, 1.42)), (-2.02, (1.08, 3.85, 1.5)), (-4.1, (.98, 3.7, 1.62)))
k.loft([(z * U, sec(*q)) for z, q in Z], [S, S, S, S, X, X], cap0=S, cap1=X)
F = k.frus; V = lambda *p: A(p, float) * U
# nose sensors
k.lathe(V(0, 2.51, 6.9), (0, 0, 1), [(-.4, .9), (.3, .8), (.8, .45), (1, 0)], D2, 3, 14, False)
for x, y in ((.3, 2.2), (.16, 2.02)): k.lathe(V(x, y, 5.7), (0, 0, 1), [(0, .5), (2.4, .5), (2.5, .36), (5, .32), (5, .2), (3, .18)], DK, 3, 10)
k.antenna(V(.5, 2.9, 5.2), 2.4, .05, tip=False)
# canopy: faceted glass in a frame, dark tub and seat below
g = [[(0, 3.42, 4.45), (.34, 3.4, 4.3), (.62, 3.42, 3.9)], [(0, 4.02, 3.75), (.36, 3.94, 3.7), (.68, 3.56, 3.4)], [(0, 4.42, 2.9), (.4, 4.3, 2.85), (.74, 3.72, 2.8)], [(0, 4.44, 2.0), (.4, 4.32, 2.0), (.76, 3.78, 2.0)], [(0, 4.02, 1.25), (.36, 3.98, 1.3), (.6, 3.86, 1.4)]]
for a, b in zip(g[:-1], g[1:]):
    for j in range(2): k.face([V(*a[j]), V(*a[j + 1]), V(*b[j + 1]), V(*b[j])], 4, (.03, .05, .065), out=V(0, 3.2, 2.6))
for j in range(3): k.tube([V(*r[j]) for r in g], .28 if j < 2 else .42, W2 if j < 2 else D2, 3, 6)
for r in g: k.tube([V(*q) for q in r], .3, W2, 3, 6)
k.box(V(0, 3.62, 2.3), (4.4, 1.6, 2.2), DK, 1, mirror=False); k.box(V(0, 3.95, 2.0), (2.6, 2.6, .8), (.2, .1, .05), 3, mirror=False, ch=.2); k.lathe(V(0, 4.05, 2.25), (0, 1, 0), [(0, .8), (.6, .95), (1.2, .7), (1.5, 0)], (.35, .34, .3), 3, 12, False)
F(V(0, 0, .2)[[0, 2]], 3.9 * U, 4.2 * U, (5, 12), (3.4, 10), (0, -.4), S, S, cut=.2)
# shoulder intakes and side machinery
F(V(1.12, 0, .1)[[0, 2]], 2.55 * U, 3.5 * U, (4, 15), (3, 13), (-.4, 0), S, S, cut=.2, mirror=True, under=True); k.box(V(1.16, 3.0, 1.42), (2.6, 3.8, .6), DK, 1); k.box(V(1.16, 3.0, 1.5), (3.2, .4, .5), W2, 0, ch=.08)
for y in (2.62, 3.4): k.box(V(1.16, y, 1.5), (3.2, .5, .8), OR, 0, ch=.1)
# wings: box-section pylons on their hinge bones, orange chevrons, gun pods
def wing(b, r0, r1, t0, t1, th, pod):
    k.bone = b; Q = [V(*r0), V(*r1), V(*t1), V(*t0)]; st = dict(S, cell=(3.6, 3.2), colfn=lambda p: OR if .42 < (abs(p[0]) / U - abs(r0[0])) / (abs(t0[0]) - abs(r0[0])) < .68 else None); k.fin(Q, th, th * .62, st, dict(st, cell=(4, 2)), (.14, .86)); h = m.pivot(b) * U
    k.lathe(V(r0[0] + .02, r0[1], r0[2] + .1), (0, 0, -1), [(0, .9), (.2, 1.25), ((r0[2] - r1[2] + .2) * U, 1.25), ((r0[2] - r1[2] + .24) * U, .9)], D2, 3, 14)
    a, c = (Q[0] * .72 + Q[1] * .28), (Q[3] * .72 + Q[2] * .28); n = unit(np.cross(Q[1] - Q[0], Q[3] - Q[0])); k.tube([a + n * th * 1.15, c + n * th * .8], .24, D2, 3, 6); k.tube([a - n * th * 1.15, c - n * th * .8], .24, D2, 3, 6)
    p = V(*pod); k.lathe(p + [0, 0, -5.4], (0, 0, 1), [(0, .5), (.6, 1.), (3, 1.12), (3.2, 1.3), (4.4, 1.3), (4.6, 1.1), (8.4, 1.05), (8.6, .8), (9.4, .7), (9.5, .36), (16, .3), (16.1, .5), (17.6, .5), (17.6, .28), (16.4, .22)], D2, 3, 16); k.lathe(p + [0, 0, -1.9], (0, 0, 1), [(0, 1.2), (0, 1.42), (.7, 1.42), (.7, 1.2)], OR, 3, 16); k.box(p + [0, 1.1, -.6], (.9, .6, 4), W2, 0); k.lathe(p + [0, 0, -5.5], (0, 0, -1), [(0, .4), (.2, 0)], (1, .5, .2), 2, 10)
wing('wing.UL', (1.02, 3.05, -.75), (1.02, 3.05, -2.65), (4.95, 5.03, -1.15), (4.95, 5.03, -2.05), .95, (5., 5.035, -1.5))
wing('wing.LL', (1.02, 2.25, 1.15), (1.02, 2.25, -.7), (4.75, .53, 3.75), (4.75, .53, 2.8), .95, (4.8, .525, 3.45))
# canted tail fins
k.bone = 'body'; k.fin([V(.62, 3.7, -2.3), V(.66, 3.7, -4.1), V(1.3, 5.0, -4.7), V(1.24, 4.9, -3.7)], .55, .25, dict(S, cell=(4, 3), colfn=lambda p: OR if p[1] > 4.4 * U else None))
for z in (-.9, -1.9, -2.9): k.box(V(0, 3.99, z), (3, .5, 3.4), D2, 1, mirror=False)
# engines on their old axes
k.box(V(0, 2.65, -4.15), (12.4, 12, 1.6), D2, 1, mirror=False, ch=.5)
for y in (2.147, 3.147):
    k.lathe(V(.58, y, -3.6), (0, 0, -1), [(0, 2.9), (3, 2.9), (3.1, 3.1), (4.4, 3.1), (4.5, 2.8), (8, 2.8), (8.1, 3.05), (9, 3.05), (9.1, 2.6)], (.17, .16, .145), 3, 22); k.lathe(V(.58, y, -4.55), (0, 0, -1), [(0, 2.8), (0, 2.96), (1.3, 2.96), (1.3, 2.8)], OR, 3, 22); k.nozzle(V(.58, y, -5.05), (0, 0, -1), 2.35, 9.2, col=(.1, .095, .09), ring=(.3, .2, .12), glow=(1., .5, .16), flen=6)
# belly bay
for z in (3.2, 2.2, 1.2, .2, -.8, -1.8, -2.8): k.box(V(0, 1.42 if z < 2.4 else 1.62, z), (4.6, 1.2, 3.6), (.16, .155, .145), 1, mirror=False, ch=.2)
k.tube([V(.5, 1.5, 3), V(.56, 1.38, 1), V(.56, 1.38, -2), V(.5, 1.55, -3.6)], .34, (.2, .195, .185)); k.box(V(0, 1.3, .7), (.4, .3, 5), (1, .7, .3), 2, mirror=False, ch=0)
# gear
k.bone = 'gear'; lo = 0.
for x, z, mi in ((0, 3.6, False), (.86, -1.5, True)):
    k.lathe(V(x, 1.8, z), (0, -1, 0), [(0, .75), (4.6, .75), (4.7, .5), (9.4, .45)], D2, 3, 12, mi); k.tube([V(x, 1.7, z - .7), V(x, .75, z - .06)], .32, (.2, .195, .185), 3, 7, mi); k.box(V(x, .33, z), (1.5, 1., 1.8), W2, 0, mirror=mi, ch=.15); k.box(V(x, .1, z), (3.2, 1.1, 5), D2, 3, mirror=mi, ch=.35); k.box(V(x + (.2 if mi else .22), 1.25, z), (.3, 3.6, 3.4), WH, 0, mirror=mi, ch=.06)
k.bone = 'body'; k.done()
