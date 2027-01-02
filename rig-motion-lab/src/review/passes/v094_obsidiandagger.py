"""Obsidian Dagger: the paper-thin wing gets a real body: a deep faceted dagger hull with a raised spine and keel, thick stepped wings with
hooked tips, violet energy seams, armoured engine barrels on the old axes and solid rudders (old bones)."""
from ships_kit import *
m = Model('v094_obsidiandagger'); k = Kit(m, seed=94, tile=11, tex=dict(lights=.05, grime=.35, contrast=.2, lo=26), lcol=(.55, .2, 1.), rough=.3, metal=.55, ecol=(.42, .12, 1.), eg=1.5, lg=2.)
O, O2, O3 = (.03, .029, .034), (.055, .052, .062), (.014, .013, .017); P = [(5, O), (4, O2), (2, O3)]; W = (.5, .25, .9)
S = dict(cell=(5.6, 2.3), h=(.1, .5), pal=P, win=.16, wincol=W, gre=.1, big=.08, bigh=(.6, 1.1), gap=.14, under=(.012, .01, .016), gcol=(.05, .048, .056)); B = dict(S, cell=(5.6, 3), pal=[(4, (.06, .058, .07)), (3, (.095, .09, .11)), (1, (.03, .028, .035))], gre=.3, h=(.15, .7), gcol=(.09, .086, .1))
sec = lambda w, yt, ye, yb: [(0, yt), (w * .16, yt - .25), (w * .42, ye + (yt - ye) * .52), (w, ye + .5), (w, ye - .5), (w * .5, yb + (ye - yb) * .36), (w * .16, yb), (0, yb)]
Z = ((39, (.2, .9, .6, .3)), (28, (3.6, 3.6, .8, -1.2)), (14, (8, 6, 1, -2.5)), (13.9, (8.4, 6.5, 1, -2.7)), (0, (13, 8, 1.1, -3.3)), (-12, (16, 8.6, 1.2, -3.5)), (-12.1, (15, 7.9, 1.2, -3.3)), (-24, (15.4, 7.2, 1.2, -3.1)), (-30, (12.6, 6, 1.2, -2.6)))
k.loft([(z, sec(*q)) for z, q in Z], [S, S, S, S, B, B, B], cap0=S, cap1=dict(B, gre=.5))
wg = dict(S, cell=(4.6, 2.6)); wb = dict(B, cell=(4.6, 3))
for Q, a, b in (([(11, 1.3, 6), (13.4, 1.3, -27), (23, 1.5, -26), (21, 1.5, -9)], 1.5, 1.1), ([(21, 1.5, -9), (23, 1.5, -26), (31, 1.9, -29), (30, 1.9, -17)], 1.1, .7), ([(30, 1.9, -17), (31, 1.9, -29), (36.6, 2.6, -37.5), (34.6, 2.4, -26)], .7, .18)): k.fin(Q, a, b, wg, back=wb)
k.fin([(20.6, 1.5, -8), (21.8, 1.5, -13), (25.4, 1.6, -9.6), (24.6, 1.6, -7.4)], .8, .2, wg)
k.fin([(33.8, 2.3, -23.5), (34.8, 2.4, -31), (35.8, 5.6, -33), (35.4, 5.2, -30)], .4, .12, dict(wg, gre=0, win=0)); k.fin([(33.8, 2.2, -23.5), (34.8, 2.2, -31), (35.2, .2, -31), (34.8, .4, -29)], .35, .12, dict(wg, gre=0, win=0))
# violet seams: along the ridges and in channels across the wings
def seam(a, b, w=.22): a, b = A(a, float), A(b, float); d = b - a; L = np.linalg.norm(d); d = d / L; x = unit(np.cross([0, 1, 0], d)); k.box((a + b) / 2, (w, .22, L), (.5, .2, 1), 2, R=np.stack([x, np.cross(d, x), d], 1), ch=0)
def top(x, z): p = Z; zs = [q[0] for q in p][::-1]; w, yt, ye = [np.interp(z, zs, [q[1][i] for q in p][::-1]) for i in range(3)]; u = x / w; return np.interp(u, [0, .16, .42, 1], [yt, yt - .25, ye + (yt - ye) * .52, ye + .5])
for u, z0, z1, n in ((.2, 30, -10, 9), (.44, 24, -20, 10), (.7, 12, -22, 7)):
    z = np.linspace(z0, z1, n + 1); f = lambda q: A([np.interp(q, [-30, -12, 0, 14, 28, 39], [12.6, 16, 13, 8, 3.6, .2]) * u, 0, q])
    for i in range(n):
        if (i + int(u * 10)) % 3 == 2: continue
        a, b = f(z[i]), f(z[i] * .25 + z[i + 1] * .75); a[1], b[1] = top(a[0], a[2]) + .42, top(b[0], b[2]) + .42; seam(a, b)
for x in (17.5, 21.8, 26, 30): y = np.interp(x, [11, 21, 30, 36], [2.75, 2.65, 2.55, 2.9]); zc = np.interp(x, [11, 21, 30], [-11, -17.5, -23]); seam((x, y + .15, zc + 3.4), (x + .5, y + .15, zc - 3.6))
# spine: stepped dorsal citadel, sensor blade
F = k.frus
for w, l, y0, y1, z, t in ((9, 34, 7.2, 9.0, -7, .86), (5.4, 22, 9.0, 10.2, -9, .84)): F((0, z), y0, y1, (w, l), (w * t, l * t), (0, -.6), dict(S, cell=(3.6, 1.4), win=.35), S, cut=.3, hole=(w * t * .62, l * t * .66, z))
for z in (4, -3, -10, -17): k.box((0, 10.35 if z < 2 else 9.2, z), (1.4, .5, 3), O3, 1, mirror=False); k.box((0, 10.65 if z < 2 else 9.5, z), (.35, .2, 2.2), (.5, .2, 1), 2, mirror=False, ch=0)
for z in (22, 9): k.turret((0, np.interp(z, [9, 22], [6.9, 4.9]), z), .9, O2, mirror=False)
for x, z in ((8.6, -1), (9.6, -14)): k.turret((x, top(x, z) + .3, z), 1., O2)
# engine barrels on the old axes, faired into the deck
for x, y, r in ((9, -.2, 3.3), (0, 1.6, 2.7)):
    mi = x > 0; pr = [(0, r * .2), (1.6, r * .72), (5, r * .98), (5.2, r * 1.06), (6.4, r * 1.06), (6.6, r), (12.8, r), (13, r * 1.08), (14.4, r * 1.08), (14.6, r * .98), (17.4, r * .95)]; k.lathe((x, y, -16.6), (0, 0, -1), pr, O2, 0, 24, mi)
    for a in range(0, 360, 60): e = A([np.sin(np.radians(a)), np.cos(np.radians(a)), 0]); k.box(A([x, y, -26.6]) + e * r * 1.02, (1.1, .5, 6.2), O3, 0, R=rotm('z', -a), mirror=mi, ch=.12); k.box(A([x, y, -26.6]) + e * (r * 1.02 + .27), (.3, .1, 4.4), (.5, .2, 1), 2, R=rotm('z', -a), mirror=mi, ch=0)
    k.nozzle((x, y, -33.4), (0, 0, -1), r * .9, 5.8, col=(.035, .033, .04), ring=(.09, .08, .11), glow=(.6, .3, 1.), mirror=mi, flen=8)
F((4.7, -27), -1.6, 5.6, (4, 13), (3, 11), (0, 0), S, S, cut=.2, mirror=True)
# rudders, solid, on their bones
k.bone = 'rudder.L'; k.fin([(6.2, 4.8, -20), (6.4, 4.8, -34), (8, 11.6, -37), (7.6, 11.2, -31.5)], .7, .2, dict(S, cell=(3.6, 2.2), gre=0, win=0, big=0)); k.tube([(6.35, 5, -22), (7.6, 11, -32)], .14, (.5, .2, 1), 2, 6); k.bone = 'body'
# belly: keel blade, bays, lift slots
F((0, -4), -3.1, -4.2, (5, 34), (3.4, 28), (0, 0), B, B, cut=.25)
for z in (6, -2, -10, -18): k.box((4.6, -2.75, z), (3, .9, 4.6), (.09, .086, .1), 1); k.box((4.6, -3.25, z), (.4, .2, 3), (.5, .2, 1), 2, ch=0)
for x, z in ((18, -16), (24.5, -21)): k.lathe((x, .5, z), (0, -1, 0), [(0, 1.8), (.7, 1.8), (.8, 1.5), (.4, 1.2), (.4, .3), (.7, 0)], (.08, .076, .09), 3, 16)
k.done()
