"""Hive Drone Fighter: the potato body becomes a drone: overlapping ivory carapace plates over a dark machine belly, a socketed lens eye with
brow plates and mandibles, lit gill slots, six jointed legs with pistons and hooked feet (old bones), four belly lift cores."""
from ships_kit import *
m = Model('v060_hivedronefighter'); k = Kit(m, seed=60, tile=3.4, mtile=1.5, q=80, texf=crackle, tex=dict(cells=40, fine=500, ink=.5, pits=200, grime=.45, contrast=.05), lcol=(.6, .3, 1.), rough=.45, metal=.08, normal=.8, ecol=(.45, .14, 1.), eg=1.5, lg=1.6)
IV, I2, DK, D2, BO = (.62, .585, .5), (.5, .465, .39), (.045, .042, .05), (.1, .095, .11), (.4, .36, .29); GL = (.55, .3, 1.)
k.path([(6.35, 3.05, .75, .72, .7), (5.6, 3.3, 1.6, 1.15, 1.), (4.2, 3.65, 2.6, 1.6, 1.3), (2.2, 3.9, 3.5, 1.95, 1.5), (0, 3.95, 3.85, 2.05, 1.55), (-2.4, 3.8, 3.2, 1.8, 1.4), (-4.6, 3.45, 1.9, 1.2, 1.05), (-6., 3.2, .75, .6, .55), (-6.75, 3.1, .05, .06, .05)])
sk = lambda p, t, a: (.09, .085, .09) if abs(a - 34 - 14 * np.sin(t * 3.1)) < 3.4 or a > 93 else I2 if np.sin(t * 40) * np.sin(a * .13) > .5 else None
k.shells([.03, .13, .24, .35, .46, .57, .68, .79, .9, .995], 0, 98, IV, colfn=sk, flare=.055, lip=.026, na=26, nt=4, scal=.07, over=.1)
# side skirts: a second, larger plate row standing off the flank
for i, (e0, e1) in enumerate(((.12, .3), (.27, .45), (.42, .6), (.57, .75), (.72, .9))): k.shells([e0, e1], 62, 112, I2, flare=.05, lip=.02, lift=.035, na=9, nt=5, scal=.1)
k.shells([.03, .2, .36, .52, .68, .84, .99], 96, 180, D2, 1, colfn=lambda p, t, a: D2 if int(a / 13) % 2 else DK, flare=.015, lip=.02, na=12, nt=3)
for i, t in enumerate(np.linspace(.2, .9, 9)): p, n = k.surf(t, 0, .1); s = .2 + .26 * np.sin(np.pi * (i + 1) / 10); k.tube([p - n * .12 + [0, 0, s * .7], p + n * s * .5, p + n * s * .95 - [0, 0, s]], [s * .42, s * .32, .008], BO, 0, 8, False, sec=(.55, 1.1))
# eye
o = A([0, 3.0, 5.95]); k.lathe(o, (0, 0, 1), [(-.5, .95), (.05, .95), (.1, .86), (.3, .86), (.36, .78), (.5, .78), (.52, .66), (.34, .6), (.3, .5)], D2, 3, 32, False); k.lathe(o, (0, 0, 1), [(.3, .52), (.42, .44), (.5, .26), (.53, 0)], GL, 5, 28, False); k.lathe(o, (0, 0, 1), [(.505, .74), (.53, .72), (.53, .69), (.5, .68)], GL, 2, 32, False)
for a in range(0, 360, 45): e = A([np.sin(np.radians(a)), np.cos(np.radians(a)), 0]); k.box(o + e * .89 + [0, 0, .2], (.18, .12, .36), DK, 3, R=rotm('z', -a), mirror=False, ch=.02)
for a, b in ((-62, 62),): 
    G = A([[o + A([np.sin(np.radians(q)) * r, np.cos(np.radians(q)) * r, z]) for q in np.linspace(a, b, 17)] for r, z in ((1.05, -.7), (1.12, .1), (1.06, .5), (.92, .56), (.9, .3))]); k.grid(G, 0, IV, mirror=False, flip=(np.cross(G[1, 8] - G[0, 8], G[0, 9] - G[0, 8])[1] < 0))
k.seg([(.75, 2.6, 5.6, .26), (1.05, 2.1, 6.2, .24), (.95, 1.65, 6.75, .16), (.5, 1.45, 7.05, .015)], 6, IV, segs=10, tip=BO); k.seg([(.35, 2.2, 5.7, .15), (.45, 1.75, 6.15, .13), (.25, 1.5, 6.5, .01)], 4, BO, segs=8)
# gills: dark slot with lit slats, both sides; dorsal lamp
for t in (.17, .205, .24, .275): k.pod(t, 56, .08, .34, 2, GL, (.12, .11, .13), bulge=.7, out=.2, seg=14)
k.pod(.2, 0, .42, .36, 5, GL, BO, bulge=.7, out=.1, mirror=False); k.pod(.88, 60, .3, .2, 5, GL, BO, bulge=.8, out=.12)
# belly cores
def under(z): return k.surf(np.interp(z, [-6.75, 6.35], [1, 0]), 180)[0][1]
for x, z, r in ((0, .8, .85), (1.5, 2.9, .48), (1.5, -1.5, .48), (0, -3, .4)):
    y = under(z) + (.35 if x else .05); k.lathe((x, y, z), (0, -1, 0), [(-.3, r * 1.5), (.08, r * 1.5), (.12, r * 1.3), (.26, r * 1.25), (.28, r), (.1, r * .85), (.06, r * .7)], D2, 3, 24, x > 0); k.lathe((x, y, z), (0, -1, 0), [(.05, r * .78), (.12, r * .4), (.14, 0)], GL, 5, 20, x > 0)
for z in (4.4, 2.2, -.9, -2, -4.2): k.box((0, under(z) + .02, z), (1.1, .2, .5), D2, 1, mirror=False, ch=.04)
for x in (.75, 1.1): k.tube([(x, under(4) + .1, 4), (x * 1.25, under(1) + .12, 1), (x * 1.2, under(-2) + .12, -2), (x * .6, under(-4.5) + .1, -4.5)], .07, D2, 3, 7)
# legs
for b, kn, ft in (('leg.L1', (4.85, 2.95, 6.41), (5.6, 0, 6.8)), ('leg.L2', (5.55, 2.95, 1.354), (6.3, 0, 1.354)), ('leg.L3', (4.75, 2.95, -4.417), (5.5, 0, -4.82))):
    h = m.pivot(b); kn, ft = A(kn), A(ft); k.bone = b; mid = h * .5 + kn * .5 + [0, .75, 0]; d = unit((kn - h) * [1, 0, 1]); side = unit(np.cross(d, [0, 1, 0]))
    k.lathe(h - side * .42, side, [(0, .3), (.08, .42), (.76, .42), (.84, .3)], D2, 3, 16); k.seg([(*(h + d * .1), .36), (*(h * .75 + kn * .25 + [0, .55, 0]), .42), (*mid, .4), (*(kn - d * .15 + [0, .05, 0]), .27)], 4, IV, flare=.12, segs=12, sec=(.85, 1), up=(0, 1, 0)); k.tube([h + [0, -.12, 0] + d * .3, mid + [0, -.62, 0], kn + [0, -.22, 0] - d * .2], .09, (.2, .19, .22), 3, 8)
    k.lathe(kn - side * .34, side, [(0, .2), (.06, .34), (.12, .34), (.14, .29), (.54, .29), (.56, .34), (.62, .34), (.68, .2)], D2, 3, 16); k.lathe(kn - side * .35, side, [(0, .14), (-.02, 0)], GL, 2, 10); k.lathe(kn + side * .35, side, [(0, .14), (.02, 0)], GL, 2, 10)
    s = kn * .55 + ft * .45 + d * .42; k.seg([(*(kn + d * .06 - [0, .1, 0]), .27), (*(kn * .8 + ft * .2 + d * .28), .36), (*s, .26), (*(kn * .15 + ft * .85 + d * .14), .11), (*(ft + [0, .02, 0]), .012)], 6, IV, flare=.1, segs=12, tip=BO, sec=(.8, 1)); k.tube([kn - d * .1 - [0, .3, 0], s - d * .34, kn * .3 + ft * .7 - d * .02], [.07, .09, .03], (.2, .19, .22), 3, 7)
    q = kn * .45 + ft * .55 + d * .2; k.tube([q - d * .05, q - d * .35 - [0, .15, 0], q - d * .5 - [0, .5, 0]], [.1, .07, .006], BO, 0, 7)
k.bone = 'body'; k.done()
