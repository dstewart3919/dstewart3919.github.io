"""Patrol boat: a plain white slab under a detailed deck. The hull gets a chine, flare and a real stem, spray rails, a boot stripe and side band,
portholes and fairleads; the deck gets guard rails, a pulpit with anchor, a radar mast, lamps and wipers; the stern a platform, tabs and brackets."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('boat'); k = Kit(m); k.q = .6; HU = m.sel(parts=[12]); sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def hull(P):
    x, y, z = P.T.copy(); fore = sm(.5, 3.6, z); x = x * (1 - (.13 + .10 * fore) * (1 - sm(.14, .36, y)) * sm(0, .10, y) - .05 * fore * sm(.30, .55, y) * (1 - sm(.55, .85, y)))          # deadrise and chine, hollow bow flare
    return np.stack([x, y, z], 1)
m.warp(HU, hull); m.normals(HU, 38); S = m.sel(mat=1, fn=lambda P: np.ones(len(P), bool)); hs = m.sel(parts=[12])
NV = k.mat('Navy band', 'hull', rough=.28, wear=.12, scale=.5); RD = k.mat('Red band', 'hull', rough=.32, wear=.18, scale=.5); DK = k.mat('Dark fittings', 'mech', rough=.5, wear=.25, scale=2); ST = k.mat('Stainless', 'mech', rough=.2, wear=.1, bare=1, scale=2); GL = k.mat('Port glass', 'mech', rough=.05, wear=0, bare=1, stripes=1); WH = k.mat('White gel', 'hull', rough=.28, wear=.1, scale=.5); LG = k.mat('Green lamp', 'mech', wear=0, glow=.6); LR = k.mat('Red lamp', 'mech', wear=0, glow=.6); LW = k.mat('White lamp', 'mech', wear=0, glow=.6)
B = dict(bone='hull'); nv = dict(mat=NV, color=(.012, .030, .075), wear=.05, **B); rd = dict(mat=RD, color=(.42, .035, .018), wear=.05, **B); dk = dict(mat=DK, color=lin(40, 42, 45), wear=.1, **B); st = dict(mat=ST, color=lin(168, 171, 176), wear=.1, **B); gl = dict(mat=GL, color=(.01, .016, .024), wear=0, **B); wh = dict(mat=WH, color=lin(205, 208, 210), wear=.05, **B); lg = dict(mat=LG, color=(.05, 1, .25), wear=0, **B); lr = dict(mat=LR, color=(1, .06, .03), wear=0, **B); lw = dict(mat=LW, color=(1, .93, .8), wear=0, **B)
yb = lambda z: np.interp(z, [-4, .8, 2, 2.6, 3.2, 3.8, 4.3], [0, .01, .06, .13, .24, .41, .64]); yt = lambda z: np.interp(z, [-4, .8, 2.6, 3.8, 4.4], [.80, .82, .87, .93, .95])
def band(f0, f1, z0, z1, na, nb, out, th, **kw):                  # strip along the side between two heights (fractions of keel to deck)
    zz = np.linspace(z0, z1, nb); G = np.array([[[3, yb(z) + (yt(z) - yb(z)) * (f0 + (f1 - f0) * i / (na - 1)), z] for z in zz] for i in range(na)]); k.drape(G, [-1, 0, 0], out, th, hs, mirror=True, **kw)
band(.24, .33, -3.95, 3.95, 3, 46, .003, .010, **rd); band(.36, .385, -3.95, 4.0, 3, 46, .012, .018, **wh); band(.60, .74, -3.95, 2.3, 5, 40, .002, .007, **nv); band(.63, .71, 2.42, 2.75, 4, 6, .002, .007, **nv); band(.65, .69, 2.86, 3.1, 3, 5, .002, .007, **nv); band(.765, .785, -3.95, 3.6, 3, 46, .002, .007, **rd)
band(.50, .515, -3.6, 1.2, 3, 30, .010, .014, **wh)
for z in (-2.9, -2.35, -1.8, 1.05, 1.45, 1.85):                    # portholes with a ring and four bolts
    q = m.ray([3, yb(z) + (yt(z) - yb(z)) * .67, z], [-1, 0, 0], hs); n = np.array([1, .02, .0]); q2 = m.ray([3, q[1], z + .1], [-1, 0, 0], hs); t = unit(q2 - q); n = unit(np.cross([0, 1, 0], t)); n = n if n[0] > 0 else -n
    m.lathe(q - n * .01, q + n * .026, [(0, .085), (.7, .085), (1, .074), (1, .06), (.75, .056)], 26, mirror=True, **st); m.lathe(q - n * .01, q + n * .017, [(0, .06), (1, .057)], 22, mirror=True, **gl)
for z in (-3.5, 0.2, 2.9): q = m.ray([3, yt(z) - .05, z], [-1, 0, 0], hs); m.box(q + [.006, 0, 0], [.02, .045, .16], .006, mirror=True, **dk)
for z in (-3.2, -.6): q = m.ray([3, .60, z], [-1, 0, 0], hs); [m.box([q[0] + .004, .30 + 0 * i, z + i * .05], [.016, .05, .028], .004, mirror=True, **dk) for i in range(5)]
# stem, bow roller, anchor
K = np.array([[0, .30, 3.45], [0, .42, 3.84], [0, .56, 4.13], [0, .72, 4.36], [0, .86, 4.50], [0, .97, 4.555]]); m.tube(K, [.022, .034, .042, .048, .05, .045], 14, **wh); k.loft([(4.16, 0, .80, .115, .17, 2.4), (4.36, 0, .86, .075, .12, 2.3), (4.50, 0, .92, .044, .06, 2.2), (4.565, 0, .945, .02, .028, 2)], 26, axis='z', **wh)
yd = 1.02; m.box([0, yd + .012, 4.30], [.10, .03, .42], .008, **dk); m.cyl([-.045, yd + .035, 4.50], [.045, yd + .035, 4.50], .026, **st); m.tube([[0, yd + .05, 4.10], [0, yd + .055, 4.42], [0, yd + .03, 4.54], [0, .93, 4.62]], .014, 10, **st); m.box([0, .885, 4.625], [.17, .03, .055], .010, rot=rotm('x', -20), **st)
for sx in (-1, 1): m.plate([[sx * .02, .90, 4.63], [sx * .105, .885, 4.60], [sx * .085, .985, 4.585], [sx * .02, 1.0, 4.60]], .014, **st)
m.lathe([0, yd - .02, 3.98], [0, yd + .075, 3.98], [(0, .07), (.3, .07), (.42, .045), (.7, .045), (.85, .065), (1, .055)], 24, **st)
# guard rails
def rail(zs, h0, x_in=.055):
    top = [];
    for z in zs:
        q = m.ray([3, yt(z) - .02, z], [-1, 0, 0], hs); x = max(q[0] - x_in, .06); d = m.ray([x - .02, 3, z], [0, -1, 0]); y0 = d[1] - .02; top.append([x - .02, y0 + h0, z]); m.cyl([x, y0, z], [x - .02, y0 + h0, z], .0115, mirror=True, segs=10, **st); m.lathe([x, y0 + .01, z], [x, y0 + .034, z], [(0, .03), (1, .024)], 14, mirror=True, **st)
    P = np.array(top); f = np.linspace(0, len(P) - 1, len(P) * 5); from_ = np.arange(len(P)); T = np.stack([np.interp(f, from_, P[:, i]) for i in range(3)], 1); T = np.vstack([[P[0] - [0, h0 * .5, .07]], T]) ; m.tube(T, .0135, 10, mirror=True, **st); m.tube(T[1:] - [0, h0 * .46, 0], .0075, 8, mirror=True, **st); return P
P = rail([1.55, 2.05, 2.55, 3.05, 3.5, 3.95], .27); e = P[-1]; m.tube([e, [e[0] * .8, e[1] + .015, e[2] + .22], [e[0] * .45, e[1] + .02, e[2] + .38], [0, e[1] + .02, e[2] + .44], [-e[0] * .45, e[1] + .02, e[2] + .38], [-e[0] * .8, e[1] + .015, e[2] + .22], e * [-1, 1, 1]], .0135, 10, **st); m.cyl([0, yd, 4.33], [0, e[1] + .02, e[2] + .44], .0115, segs=10, **st)
rail([-2.45, -1.9, -1.35, -.8], .24)
# cabin top: mast, radar, dome, whip aerials, horn, lamps, wipers
c = m.ray([.018, 3, -.55], [0, -1, 0])[1]
for sx in (-1, 1): m.tube([[.018 + sx * .34, c - .01, -.60], [.018 + sx * .30, c + .20, -.68], [.018 + sx * .22, c + .30, -.72], [.018, c + .32, -.73]], .021, 12, **wh)
m.box([.018, c + .335, -.73], [.34, .03, .20], .010, **wh); m.lathe([.018, c + .35, -.73], [.018, c + .40, -.73], [(0, .06), (1, .05)], 24, **dk); m.box([.018, c + .425, -.73], [.56, .05, .075], .018, rot=rotm('y', 24), **wh)
m.lathe([-.20, c - .01, -.18], [-.20, c + .125, -.18], [(0, .085), (.35, .088), (.6, .08), (.82, .056), (1, .012)], 28, angle=50, **wh); m.cyl([.018, c + .35, -.80], [.018, c + .50, -.80], .010, segs=10, **st); m.cyl([.018, c + .50, -.80], [.018, c + .54, -.80], .019, segs=14, **lw)
for sx in (-1, 1): m.cyl([.018 + sx * .36, c - .01, -.78], [.018 + sx * .36, c + .05, -.78], .016, segs=10, **dk); m.cyl([.018 + sx * .36, c + .05, -.78], [.018 + sx * .39, c + .72, -.86], .0055, .0025, segs=8, **dk)
q = m.ray([.30, 3, .22], [0, -1, 0])[1]
for x in (-.18, .02, .22): m.cyl([x, q + .028, .24], [x, q + .028, .33], .034, segs=18, **dk); m.cyl([x, q + .028, .325], [x, q + .028, .336], .028, segs=18, **lw); m.box([x, q + .003, .27], [.03, .02, .04], .004, **dk)
for sx, l in ((1, lr), (-1, lg)): z = 1.35; h = m.ray([3, yt(z) - .02, z], [-1, 0, 0], hs); d = m.ray([sx * (h[0] - .13), 3, z], [0, -1, 0]); m.box(d + [0, .03, 0], [.05, .06, .10], .010, **dk); m.box(d + [sx * .018, .034, .03], [.03, .036, .05], .008, **l)
# stern: platform, tabs, jet brackets, eyes, ladder
m.box([0, .17, -4.16], [1.75, .045, .36], .014, **dk)
for i in range(7): m.box([0, .195, -4.03 - i * .044], [1.62, .010, .020], .003, **wh)
for sx in (-1, 1):
    m.box([sx * .62, .09, -4.13], [.04, .13, .28], .010, **st); m.box([sx * .60, .025, -4.12], [.42, .018, .26], .005, rot=rotm('x', -7), **st); m.cyl([sx * .60, .135, -4.02], [sx * .60, .04, -4.2], .014, segs=10, **st)
    x = .331 * sx - .011; m.box([x, .50, -3.98], [.30, .13, .16], .03, **dk); m.box([x, .44, -4.06], [.10, .24, .06], .014, **st); m.lathe([x + sx * .20, .74, -3.86], [x + sx * .235, .74, -3.86], [(0, .05), (1, .04)], 18, **st)
    m.lathe([sx * .90, .70, -4.02], [sx * .90, .70, -4.075], [(0, .035), (.5, .035), (1, .02)], 16, **st); m.tube([[sx * .86, .62, -4.05], [sx * .86, .62, -4.10], [sx * .94, .62, -4.10], [sx * .94, .62, -4.05]], .010, 8, **st)
    m.tube([[sx * .20 + .55, .62, -4.05], [sx * .20 + .55, .60, -4.13], [sx * .20 + .55, .22, -4.14]], .011, 8, **st) if sx < 0 else None
m.tube([[.68, .62, -4.05], [.68, .60, -4.13], [.68, .22, -4.14]], .011, 8, **st)
for i in range(4): m.cyl([.35, .27 + i * .095, -4.135], [.68, .27 + i * .095, -4.135], .010, segs=8, **st)
# bottom: keel, strakes, water intakes
m.tube([[0, .0, -4.0], [0, .0, 0], [0, .0, 1.2], [0, .05, 2.0], [0, .12, 2.6], [0, .23, 3.2]], [.03, .032, .032, .03, .028, .02], 10, **dk)
und = lambda x0, x1, z0, z1, na, nb: k.quad([[x0, -2, z0], [x1, -2, z0], [x0 * .75, -2, z1], [x1 * .75, -2, z1]], nb, na)
for x in (.28, .55): k.drape(und(x, x + .05, -3.9, 1.9, 3, 26), [0, 1, 0], .004, .022, hs, mirror=True, **wh)
k.drape(und(.12, .40, -2.9, -2.2, 6, 10), [0, 1, 0], .001, .012, hs, mirror=True, **dk)
for i in range(6): k.drape(k.quad([[.13, -2, -2.84 + i * .11], [.37, -2, -2.84 + i * .11], [.13, -2, -2.80 + i * .11], [.37, -2, -2.80 + i * .11]], 3, 6), [0, 1, 0], .012, .016, hs, mirror=True, **st)
k.finish(ao=True, grid=130); m.save()
