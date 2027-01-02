"""Crystal Cathedral: the flat-topped lump becomes a flying cathedral: a white ribbed nave hull with pointed arches, clustered faceted crystals
that really stand proud, a great crystal window between spires, flying buttresses, a glowing keel stone and four shuttered bells."""
from ships_kit import *
m = Model('v096_crystalcathedral'); k = Kit(m, seed=96, tile=12, q=72, tex=dict(lights=.03, grime=.32, contrast=.1), lcol=(.35, .95, 1.), rough=.45, metal=.1, ecol=(.2, .85, 1.), lg=1.6)
WH, W2, W3, DK = (.64, .63, .6), (.52, .51, .49), (.3, .31, .32), (.065, .07, .078); WC = (.5, .95, 1.)
cr = k.newmat('Crystal', .1, .1, (.02, .5, .75), .09); core = k.newmat('Crystal heart', .15, 0, (.06, .7, .95), .22); CC = (.025, .4, .54)
S = dict(cell=(5, 3), h=(.1, .35), pal=[(6, WH), (3, W2)], win=.08, wincol=WC, gre=.05, gcol=(.2, .21, .22), under=(.09, .1, .105), gap=.12); X = dict(cell=(3, 1.8), h=(.1, .7), pal=[(2, (.13, .135, .145)), (2, (.2, .205, .215)), (1, DK)], win=.15, wincol=WC, gre=.5, big=.25, bigh=(.8, 1.4)); B = dict(X, cell=(4, 3))
# nave hull: long boat-shaped body, pinched bow, dark engine keel
sec = lambda w, yt, ym, yb: [(0, yt), (w * .5, yt - .6), (w * .92, ym + 2), (w, ym - 1), (w * .8, ym - 3.4), (w * .62, yb + 1.4), (w * .3, yb), (0, yb)]
Z = ((36, (1.6, 17, 14.4, 11.4)), (28, (5.4, 18.6, 14.6, 8.6)), (15, (9.4, 20.4, 14.6, 5.8)), (14.9, (10, 21, 14.6, 5.4)), (0, (12.6, 22.4, 14.4, 3.6)), (-14, (12.8, 22.4, 14.4, 3.4)), (-14.1, (11.4, 21.4, 14.4, 3.8)), (-28, (8.4, 19.6, 14.4, 5.8)), (-34, (6, 17.6, 14.2, 8)))
k.loft([(z, sec(*q)) for z, q in Z], [S, S, S, S, X, B, B], cap0=S, cap1=X)
F = k.frus
# bow: two horned prow blades either side of a crystal beak
k.fin([(4.4, 18, 30), (6.6, 16.4, 14), (4.6, 20, 34), (3.2, 20.4, 39.6)][:2] + [(5.4, 22.4, 25), (3, 22.8, 38)], .9, .35, dict(S, cell=(7, 4), under=(.4, .4, .39), gap=.07, h=(.05, .15), gre=0))
def clus(c, d, n, L, r, sp, mir=True, lo=.45):
    d = unit(A(d, float)); u = unit(np.cross(d, [.3, 1, .2])); v = np.cross(d, u)
    for i in range(n): a = i * 2.4; q = sp * np.sqrt(i / max(n - 1, 1)); o = A(c, float) + (u * np.cos(a) + v * np.sin(a)) * q; dd = unit(d + (u * np.cos(a) + v * np.sin(a)) * .42 * np.sqrt(i / max(n - 1, 1))); s = 1 - (1 - lo) * i / max(n - 1, 1) * k.rs.uniform(.7, 1.1); k.crystal(o - dd * L * .12, dd, L * s * 1.12, r * (.55 + .45 * s), core if i == 0 else cr, A(CC) * k.rs.uniform(.7, 1.3), mirror=mir, tw=k.rs.rand())
clus((0, 14.4, 33), (0, -.06, 1), 9, 8.4, 1.5, 1.7, False); clus((3, 11, 29), (.6, -.5, .8), 6, 7, 1.1, 1.2); clus((5.6, 20, 25), (.55, .8, .35), 6, 8, 1., 1.3); clus((10.4, 17, 9), (1, .5, .15), 6, 7, 1., 1.3); clus((11.6, 15, -20), (1, .25, -.4), 7, 7.6, 1.1, 1.4); clus((5, 20.4, -25), (.35, .9, -.5), 8, 10, 1.2, 1.8); clus((0, 20.6, -29), (0, .75, -.7), 8, 10, 1.3, 1.6, False); clus((7, 6.4, 4), (.7, -.7, .2), 5, 5.4, .9, 1.1); clus((0, 20.4, 23), (0, .9, .45), 6, 7.6, 1.1, 1.3, False)
# the great window: heart crystals inside pointed arches
for x, h, z in ((0, 30, -5), (2.4, 24, -5), (4.2, 18, -5), (0, 24, .6), (0, 25, -10.6), (2.8, 18, .4), (2.8, 19, -10.4)): k.crystal((x, 18, z), (x * .012, 1, 0), h, 2.3, core if x < 3 else cr, CC, mirror=x > 0, tw=.3)
def arch(x0, z0, z1, y0, y1, w=1.1, t=1.5, lean=0.):
    """Pointed arch in a plane of constant z (when z0 == z1) or along z; ribs with square section."""
    for s in (1, -1):
        P = [];
        for u in np.linspace(0, 1, 9): a = np.sin(u * np.pi / 2); P.append((u, a))
        pts = [A([x0 - lean * np.sin(u * 1.1) / np.sin(1.1), y0 + (y1 - y0) * np.sin(u * 1.1) / np.sin(1.1), (z0 + z1) / 2 + s * (z1 - z0) / 2 * (1 - (1 - np.cos(u * 1.1)) / (1 - np.cos(1.1)))]) for u, a in P]
        for p, q in zip(pts[:-1], pts[1:]):
            d = q - p; L = np.linalg.norm(d); d = d / L; u = unit(np.cross(d, [1, 0, 0])); k.box((p + q) / 2, (w, t, L * 1.06), WH, 0, R=np.stack([np.cross(u, d), u, d], 1), ch=.14)
arch(6.6, -15.5, 5.5, 19, 45, 1.5, 2.2, 5.6); arch(7.6, -13, 3, 20, 37, .8, 1, 4.6); arch(9.2, 7.5, 20, 17, 26, 1., 1.3, 2.4); arch(9, -26.5, -16.5, 17, 27, 1, 1.3, 2.4)
for s in (1, -1): # transept arches, front and rear
    zc = -5 + s * 9.4
    for sd in (0,):
        P = [A([7 * (1 - (1 - np.cos(u * 1.1)) / (1 - np.cos(1.1))), 19 + 25 * np.sin(u * 1.1) / np.sin(1.1), zc - s * 7 * u]) for u in np.linspace(0, 1, 9)]
        for p, q in zip(P[:-1], P[1:]): d = q - p; L = np.linalg.norm(d); d = d / L; u = unit(np.cross(d, [0, 0, 1])); k.box((p + q) / 2, (1.3, 1.6, L * 1.06), WH, 0, R=np.stack([np.cross(u, d), u, d], 1), ch=.14)
# spires at the four corners and the needle
def spire(x, z, y, h, r, mir=True):
    k.lathe((x, y, z), (0, 1, 0), [(0, r * 1.5), (h * .1, r * 1.4), (h * .11, r * 1.7), (h * .14, r * 1.7), (h * .15, r * 1.15), (h * .42, r), (h * .43, r * 1.35), (h * .46, r * 1.35), (h * .47, r * .8), (h * .72, r * .4), (h, .04)], WH, 0, 8, mir, crease=20)
    for a in (45, 135): e = A([np.sin(np.radians(a)), 0, np.cos(np.radians(a))]); k.box(A([x, y + h * .28, z]) + e * r * 1.1, (.5, h * .24, .5), (.45, .9, 1.), 2, mirror=mir, ch=0)
spire(7.6, 5.4, 18, 30, 1.25); spire(7.6, -15.4, 18, 32, 1.25); spire(5.2, 15, 19.4, 15, .8); spire(5, -23, 19, 17, .8); spire(0, -5, 44, 11, .8, False)
F((0, -5), 21, 24, (17, 25), (14, 21.6), (0, 0), dict(S, cell=(3.4, 1.6), win=.3), S, cut=.2, hole=(11, 17, -5))
# flying buttresses
for z in (3.8, -13.8): k.tube([(12.2, 15, z), (13.4, 20, z), (11.4, 26.4, z), (3.9, 31.2, z)], [.9, .8, .7, .6], WH, 0, 8, sec=(1.3, .8)); k.lathe((13, 14, z), (0, 1, 0), [(-2, 1.3), (6, 1), (6.2, 1.3), (6.8, 1.3), (9.6, .05)], W2, 0, 8, crease=20)
# engines: four shuttered bells round the stern, keel stone, lift rings, landing keels
for x, y in ((4.6, 9.6), (5.6, 15)): k.lathe((x, y, -26), (0, 0, -1), [(0, 2.6), (5, 2.6), (5.2, 2.2)], W2, 0, 16); k.nozzle((x, y, -30.6), (0, 0, -1), 2.1, 5., ring=W3, glow=(.35, .9, 1.), flen=5)
for z in (6, -2.4, -10.8): k.crystal((0, 5, z), (0, -1, 0), 3.4 if z != -2.4 else 4.8, 1.6, core, CC, mirror=False)
for z in (12, -19): k.lathe((6.4, 6, z), (.3, -1, 0), [(0, 2.6), (1.6, 2.6), (1.8, 2.2), (1.2, 1.7), (.4, 1.6), (.4, .5), (1, .4), (1, 0)], (.19, .195, .205), 3, 18)
for z in (6, -14): k.fin([(6.6, 6.6, z + 5), (6.6, 6.6, z - 5), (7.6, .25, z - 2.4), (7.6, .25, z + 1.4)], 1, .55, dict(S, cell=(3, 2.4), gre=0)); k.box((7.6, .2, z - .5), (2.4, .4, 5.6), W3, 3, ch=.1)
k.done()
