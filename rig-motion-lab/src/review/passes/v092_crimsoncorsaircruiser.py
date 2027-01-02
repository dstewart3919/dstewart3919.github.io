"""Crimson Corsair: the soap-bar hull and paper ram become a scrap-built land ship: overlapping red and iron plates on a keeled hull, a forged
double-tusk ram, crew deck, jib masts, spiked flanks, six spoked wheels on real axles and a four-bell stern (old bones, old axes)."""
from ships_kit import *
m = Model('v092_crimsoncorsaircruiser'); k = Kit(m, seed=92, tile=11, q=76, tex=dict(lights=.03, grime=.8, rivets=.6, contrast=.2, wear=.8), lcol=(1., .6, .25), rough=.68, metal=.3, ecol=(1., .3, .06))
RE, R2, IR, I2, DK, RU = (.27, .026, .022), (.18, .02, .018), (.1, .088, .078), (.16, .145, .125), (.045, .04, .037), (.2, .085, .035); P = [(5, RE), (3, R2), (2, IR), (1.5, I2), (1, RU)]; W = (.9, .55, .25)
S = dict(cell=(4.6, 2.6), h=(.15, .95), pal=P, win=.08, wincol=W, gre=.16, big=.2, bigh=(.9, 1.5), gap=.12, gcol=(.12, .1, .085), under=(.035, .03, .028)); R = dict(S, cell=(4.2, 2.8)); B = dict(S, cell=(4.4, 3), pal=[(3, (.17, .15, .13)), (2, (.24, .21, .18)), (1, RU)], gre=.45)
sec = lambda w, yt, ys, yb: [(0, yt), (w * .3, yt - .8), (w * .7, yt - (yt - ys) * .55), (w, ys + 1), (w * 1.02, ys - 2.4), (w * .8, yb + 3), (w * .52, yb), (0, yb)]
Z = ((31, (2, 24.4, 18, 10)), (25, (6.4, 26, 18, 8.4)), (16, (10.4, 27.2, 17.6, 7.6)), (15.9, (11.2, 28, 17.6, 7.4)), (2, (13.4, 29.4, 17.2, 7.2)), (-12, (14, 29.6, 17, 7.2)), (-12.1, (13.2, 28.6, 17, 7.4)), (-26, (12, 27, 17, 7.8)), (-33, (10, 25, 17, 8.6)))
k.loft([(z, sec(*q)) for z, q in Z], [R, S, S, S, S, B, B], cap0=S, cap1=dict(B, gre=.5))
F = k.frus
# ram: two forged tusks and a keel blade on the centre line, thick and faceted
def tusk(path, w, h, pal, bone='body'):
    n = len(path); T = unit(np.gradient(A(path, float), axis=0))
    ring = []
    for p, t, a, b in zip(path, T, w, h): u = A([1., 0, 0]); v = unit(np.cross(t, u)); ring.append([A(p) + v * b, A(p) + u * a + v * b * .25, A(p) + u * a * .8 - v * b * .55, A(p) - v * b])
    for r0, r1 in zip(ring[:-1], ring[1:]):
        for j in range(3): q = [r0[j], r1[j], r1[j + 1], r0[j + 1]]; c = np.mean(q, 0); nn = np.cross(q[2] - q[0], q[3] - q[1]); k.plates(q if nn[0] > 0 or (abs(nn[0]) < 1e-6 and nn[1] > 0) else q[::-1], **dict(S, cell=(3, 1.8), pal=pal, h=(.12, .5), gre=.06, big=.1))
tusk([(0, 17, 25), (0, 21, 31), (0, 25.4, 35.4), (0, 29.4, 38), (0, 31.6, 38.8)], [4.6, 3.8, 2.6, 1.3, .15], [6, 5, 3.4, 1.7, .2], P)
tusk([(0, 14, 25), (0, 9.6, 30), (0, 5.4, 33.2), (0, 2, 34.8), (0, .7, 35.2)], [4.4, 3.4, 2.2, 1.1, .15], [6, 4.6, 3, 1.5, .2], P)
F((0, 28.5), 10, 22, (5, 7), (4, 6), (0, 0), S, S, cut=.2)
for y, z, h in ((26, 33, 3.4), (22.6, 31, 3.4), (18.8, 29.6, 3.8), (12.6, 29.6, 3.4), (8.8, 30.6, 3)): k.tube([(2 + .12 * abs(18 - y) * 0, y, z), (3.6, y + .2, z + h * .5), (4.6, y + .5, z + h)], [.55, .36, .04], I2, segs=6); k.lathe((2.4, y, z - 1.4), (1, 0, .4), [(0, .9), (.9, .9), (1, .6), (1, 0)], IR, 3, 8)
# crew deck, funnel, masts
F((0, -8), 28.6, 31.6, (13, 26), (10, 22), (0, -1), dict(S, win=.35, cell=(3.6, 1.8)), R, cut=.18); F((0, -10), 31.6, 34, (7.4, 12), (6, 9.6), (0, -.4), dict(S, win=.5, cell=(3, 1.5)), R, cut=.2); k.fin([(0, 33, -7), (0, 33, -17), (0, 42.4, -17.6), (0, 41.8, -14.8)], .8, .3, dict(S, cell=(3, 2.4), h=(.1, .3), gre=0), mirror=False)
for x, z, y, h in ((3.6, -4, 31.4, 7), (3.8, -19, 31, 8), (5, 8, 27.6, 5)): k.antenna((x, y, z), h, .13); k.tube([(x, y + h * .9, z), (x + 1.4, y + h * .45, z - 2.6), (x + 2.2, y - 1, z - 4.4)], .06, IR, segs=4)
for x, z, y in ((7.6, 11, 24.8), (8.6, -26, 23.8)): k.turret((x, y, z), 1.05, R2, fwd=(.4, 0, 1 if z > 0 else -1))
k.lathe((3, 31, 1.6), (0, 1, -.15), [(0, 1.3), (3.4, 1.2), (3.5, 1.5), (4.2, 1.5), (4.2, 1), (1, .9), (1, 0)], IR, 3, 14)
# spikes: bolted sockets, both rows
rs = np.random.RandomState(12)
for i, z in enumerate(np.arange(22, -31, -5.2)):
    w = np.interp(z, [-33, -12, 2, 16, 25, 31], [10, 13.6, 13.4, 10.8, 6.4, 2]); L = 4.6 + rs.uniform(-.6, 1.4)
    for y, q, l in ((17.6, 1.02, L), (22.8, .78, L * .8)): o = A([w * q, y, z]); d = unit(A([1, .22 if y > 20 else -.02, -.35])); k.lathe(o - d * .6, d, [(0, 1.05), (1.4, .95), (1.5, .6), (1.5 + l * .5, .34), (1.5 + l, .03)], I2 if y < 20 else RU, 3, 7)
# hull ribs, chains of pipes, side catwalk
for z in (13, 3, -7, -17, -27): w = np.interp(z, [-33, -12, 2, 16], [10, 13.8, 13.4, 10.8]); k.box((w + .5, 14.2, z), (1, 7, 1.4), I2, 0, R=rotm('z', -14)); k.box((w * .98, 10.8, z), (3, .9, 1), IR, 3)
k.tube([(12.6, 12.6, 14), (14.6, 12, 4), (15, 11.8, -10), (12.6, 12, -28)], .55, RU); k.tube([(11.6, 10.6, 14), (13.4, 10.2, 2), (13.4, 10.2, -12), (11.4, 10.4, -28)], .38, I2)
# chassis: girder frame, not a black tray
F((0, -2), 5, 8.4, (14, 46), (16, 50), (0, 0), dict(B, cell=(4, 2)), B, cut=.1, under=True); k.box((6.2, 4.6, -2), (1.5, 2, 47), I2, 0)
for z in np.arange(-22, 21, 6): k.box((0, 4.4, z), (11, 1.1, 1.6), IR, 3, mirror=False); k.box((3, 4.3, z + 3), (3, 1.4, 3), (.2, .175, .15), 1); k.box((0, 3.9, z + 3), (.4, .3, 2), (1, .65, .3), 2, mirror=False, ch=0)
for b in ('wheel.L1', 'wheel.L2', 'wheel.L3'):
    p = m.pivot(b); y, z = p[1], p[2]; k.bone = 'body'; k.lathe((5, y, z), (1, 0, 0), [(0, .9), (4, .9)], I2, 3, 12); k.box((7.2, 5.4, z), (1.6, 4.6, 2.6), IR, 0, ch=.3); k.tube([(7.4, 7.6, z + 4), (7.8, y + .6, z + .6)], .4, RU); k.bone = b; o = A([8.9, y, z]); r = y
    k.lathe(o, (1, 0, 0), [(0, r * .62), (0, r * .9), (.4, r), (2.9, r), (3.3, r * .9), (3.3, r * .7), (2.6, r * .64), (2.5, r * .2), (3.4, r * .18), (3.6, 0)], (.05, .046, .043), 3, 24); k.lathe(o, (1, 0, 0), [(3.32, r * .74), (3.42, r * .72), (3.42, r * .62), (3.2, r * .6)], RE, 3, 24)
    for a in np.arange(0, 360, 20): e = A([0, np.cos(np.radians(a)), np.sin(np.radians(a))]); k.box(o + e * (r - .1) + [1.65, 0, 0], (3.1, .34, .5), IR, 3, R=rotm('x', a), ch=0)
    for a in np.arange(0, 360, 60): e = A([0, np.cos(np.radians(a)), np.sin(np.radians(a))]); k.box(o + e * r * .42 + [2.9, 0, 0], (.5, r * .5, .55), I2, 3, R=rotm('x', a), ch=.06)
k.bone = 'body'
# stern: ribbed plate, four bells on the old axes, spare drums
k.box((0, 15, -33.6), (15, 14, 2), DK, 1, mirror=False)
for x, y in ((6.9, 6.4), (6.6, 13.2)): k.lathe((x, y, -30), (0, 0, -1), [(0, 3), (3.4, 3), (3.6, 3.3), (4.4, 3.3)], RU, 3, 20); k.nozzle((x, y, -34.2), (0, 0, -1), 2.7, 6, ring=RU, glow=(1., .5, .2), flen=6)
k.lathe((0, 20.4, -33), (0, 0, -1), [(0, 2.4), (3, 2.4), (3.2, 2), (3.2, 0)], IR, 3, 18, False); F((0, -34), 8, 18, (4, 3.6), (3.4, 2.6), (0, 0), dict(S, cell=(2, 2)), S, cut=.15)
k.done()
