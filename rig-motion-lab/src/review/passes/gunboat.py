"""Armoured patrol boat: the stern was two flat boards with a painted picture and bare jets, the belly black and the deck bare of fittings.
Transom frame with a hatch, jet shrouds and steering buckets, platform, rub rail, hull strakes and keel cooler, guard rails, hatches, wipers, whip aerials."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('gunboat'); k = Kit(m); k.q = .7; H = m.sel(parts=[0])
DK = k.mat('Dark armour', 'mech', rough=.5, wear=.4, scale=1.6); ST = k.mat('Gunmetal', 'mech', rough=.35, wear=.35, bare=1, scale=1.6); LT = k.mat('Light armour', 'mech', rough=.45, wear=.45, scale=1.6); GL = k.mat('Cyan light', 'mech', wear=0, glow=.5); RD = k.mat('Red lamp', 'mech', wear=0, glow=.55)
B = dict(bone='hull'); d = dict(mat=DK, color=lin(46, 49, 53), wear=.1, **B); s = dict(mat=ST, color=lin(118, 122, 128), wear=.1, **B); w = dict(mat=LT, color=lin(150, 155, 160), wear=.1, **B); g = dict(mat=GL, color=(.12, .85, 1), wear=0, **B); r = dict(mat=RD, color=(1, .06, .03), wear=0, **B)
V = m.pts(H); zs = V[:, 2].min(); print('stern', zs, m.bounds())
hit = lambda x, y: m.ray([x, y, -9], [0, 0, 1])
z0 = hit(0, 1.2)[2]; zp = hit(1.2, 1.2)[2]; print('centre', z0, 'boards', zp)
# transom: frame, engine hatch with hinges, louvres, lamps
m.box([0, 1.32, z0 - .02], [1.25, .62, .06], .02, **d); m.box([0, 1.32, z0 - .055], [1.12, .50, .04], .015, **w)
for i in range(5): m.box([0, 1.16 + i * .075, z0 - .085], [.78, .026, .03], .006, rot=rotm('x', 25), **d)
for sx in (-1, 1):
    m.cyl([sx * .50, 1.12, z0 - .08], [sx * .50, 1.24, z0 - .08], .022, segs=12, **s); m.cyl([sx * .50, 1.40, z0 - .08], [sx * .50, 1.52, z0 - .08], .022, segs=12, **s); m.box([sx * .30, 1.70, z0 - .05], [.30, .05, .05], .012, **s); m.box([sx * .30, 1.70, z0 - .076], [.26, .022, .012], .003, **r)
    m.box([sx * 1.32, 1.32, zp - .03], [.52, .66, .07], .025, **d); m.box([sx * 1.32, 1.36, zp - .07], [.40, .42, .04], .015, **w); m.box([sx * 1.32, 1.08, zp - .075], [.36, .05, .02], .006, **g)
    for x in (-.17, .17):
        for y in (-.17, .17): m.cyl([sx * 1.32 + x, 1.36 + y, zp - .09], [sx * 1.32 + x, 1.36 + y, zp - .105], .02, segs=6, **s)
    # jet shroud, stays and bucket
    c = np.array([sx * .653, .80, 0]); m.lathe(c + [0, 0, -4.70], c + [0, 0, -5.06], [(0, .37), (.12, .385), (.55, .385), (.7, .365), (.95, .36), (1, .345), (1, .315), (.5, .31)], 44, **d)
    for a in np.arange(8) * np.pi / 4 + .39: q = c + [np.cos(a) * .385, np.sin(a) * .385, -4.88]; m.box(q, [.05, .035, .20], .01, rot=rotm('z', np.degrees(a) + 90), **s)
    jb = 'jet.L' if sx > 0 else 'jet.R'; J = dict(s, bone=jb); K = dict(d, bone=jb)
    m.box(c + [0, .33, -5.36], [.44, .035, .42], .012, **K)
    for y in (-1, 1): m.box(c + [y * .235, .20, -5.38], [.03, .26, .38], .010, **K); m.cyl(c + [y * .25, .10, -5.24], c + [y * .285, .10, -5.24], .04, segs=16, **J)
    m.tube([c + [0, .36, -5.2], c + [0, .42, -5.05], c + [0, .40, -4.86]], .02, 10, **J)
    # rub rail, spray strakes, guard rails
sd = lambda y, zz, dy=0: [m.ray([4, y(z) if callable(y) else y, z], [-1, 0, 0], H) for z in zz]
def strip(y0, y1, za, zb, n, out, th, **kw): G = np.array([[[4, y(z), z] for z in np.linspace(za, zb, n)] for y in (y0, lambda z: (y0(z) + y1(z)) / 2, y1)]); k.drape(G, [-1, 0, 0], out, th, H, mirror=True, **kw)
sheer = lambda z: np.interp(z, [-4.6, 0, 3, 5.0], [1.30, 1.32, 1.40, 1.50]); strip(lambda z: sheer(z) - .045, lambda z: sheer(z) + .045, -4.5, 4.7, 60, .010, .050, **d)
low = lambda z: np.interp(z, [-4.6, 0, 2.5, 4.2], [.34, .36, .55, .85]); strip(lambda z: low(z) - .02, lambda z: low(z) + .03, -4.4, 4.0, 44, .008, .045, **w)
for z in (-2.2, -.9, .4): q = m.ray([4, .80, z], [-1, 0, 0], H); m.lathe(q - [.02, 0, 0], q + [.035, 0, 0], [(0, .10), (.6, .10), (1, .08), (1, .055), (.5, .05)], 24, mirror=True, **s)
yt = lambda x, z: m.ray([x, 6, z], [0, -1, 0])
P = []
for z in (-1.2, -.2, .8, 1.8, 2.7, 3.5):
    e = m.ray([4, sheer(z) + .10, z], [-1, 0, 0], H); x = e[0] - .10; b = yt(x, z); t = b + [-.04, .30, 0]; P.append(t); m.cyl(b - [0, .02, 0], t, .016, segs=10, mirror=True, **s); m.lathe(b - [0, .01, 0], b + [0, .025, 0], [(0, .045), (1, .035)], 14, mirror=True, **s)
P = np.array(P); f = np.linspace(0, 5, 26); T = np.stack([np.interp(f, range(6), P[:, a]) for a in range(3)], 1); m.tube(np.vstack([[P[0] - [0, .17, .14]], T]), .018, 10, mirror=True, **s); m.tube(T - [0, .14, 0], .010, 8, mirror=True, **s); e = P[-1]; m.tube([e, [e[0] * .82, e[1] + .02, e[2] + .35], [e[0] * .4, e[1] + .03, e[2] + .62], [0, e[1] + .03, e[2] + .70], [-e[0] * .4, e[1] + .03, e[2] + .62], [-e[0] * .82, e[1] + .02, e[2] + .35], e * [-1, 1, 1]], .018, 10, **s); b = yt(0, e[2] + .66); m.cyl(b - [0, .02, 0], [0, e[1] + .03, e[2] + .69], .016, segs=10, **s)
# foredeck: hatch, winch, bitts, breakwater
q = yt(0, 2.3); m.box(q + [0, .02, 0], [.60, .06, .60], .02, rot=rotm('x', 6), **d); m.box(q + [0, .055, 0], [.50, .03, .50], .012, rot=rotm('x', 6), **w); m.box(q + [0, .085, -.17], [.16, .03, .03], .008, **s)
q = yt(0, 3.55); m.box(q + [0, .015, 0], [.34, .05, .42], .015, **d); m.cyl(q + [-.13, .10, 0], q + [.13, .10, 0], .075, segs=22, **s); [m.cyl(q + [x - .012, .10, 0], q + [x + .012, .10, 0], .10, segs=22, **d) for x in (-.13, .13)]
for z in (3.0, -3.9): q = yt(.42 if z > 0 else 1.1, z); m.box(q + [0, .01, 0], [.09, .03, .24], .01, mirror=True, **d); [m.cyl(q + [0, 0, a], q + [0, .11, a], .028, segs=14, mirror=True, **s) for a in (-.07, .07)]
q = yt(.0, 1.55); k.drape(k.quad([[-.75, 6, 1.42], [.75, 6, 1.42], [-.62, 6, 1.50], [.62, 6, 1.50]], 3, 16), [0, -1, 0], .01, .09, None, **d)
# house: aerials, lamps, wipers, side vents
for sx in (-1, 1): q = yt(sx * .55, -1.0); m.cyl(q - [0, .02, 0], q + [0, .09, 0], .028, segs=12, **d); m.cyl(q + [0, .09, 0], q + [sx * .05, 1.25, -.16], .008, .003, segs=8, **d)
q = yt(0, -.25); m.box(q + [0, .04, 0], [.80, .07, .09], .018, **d); [m.cyl(q + [x, .045, .035], q + [x, .045, .062], .030, segs=16, **g) for x in (-.3, -.1, .1, .3)]
for sx, l in ((1, r), (-1, g)): e = m.ray([sx * 4, 1.72, .2], [-sx, 0, 0]); m.box(e + [sx * .01, 0, 0], [.05, .08, .16], .015, **d); m.box(e + [sx * .035, 0, .02], [.02, .045, .09], .008, **l)
# belly: keel cooler pipes, strakes, sea chests
u = lambda x0, x1, za, zb, a, b_: k.quad([[x0, -3, za], [x1, -3, za], [x0 * .8, -3, zb], [x1 * .8, -3, zb]], b_, a)
for x in (.45, .90): k.drape(u(x, x + .07, -4.3, 2.4, 3, 26), [0, 1, 0], .004, .035, H, mirror=True, **w)
k.drape(u(.18, .40, -3.2, -2.3, 5, 8), [0, 1, 0], .002, .02, H, mirror=True, **s); [k.drape(k.quad([[.20, -3, z], [.38, -3, z], [.20, -3, z + .05], [.38, -3, z + .05]], 3, 5), [0, 1, 0], .02, .02, H, mirror=True, **d) for z in np.linspace(-3.1, -2.45, 6)]
for x in (.60, .68, .76):
    Q = [m.ray([x, -3, z], [0, 1, 0], H) for z in np.linspace(-1.6, .9, 12)]; m.tube(np.array(Q) - [0, .025, 0], .022, 10, mirror=True, **s)
# platform
m.box([0, .42, -5.02], [.62, .05, .52], .015, **d); [m.box([0, .447, -4.84 - i * .06], [.52, .012, .028], .004, **w) for i in range(7)]
k.finish(ao=True, grid=130); m.save()
