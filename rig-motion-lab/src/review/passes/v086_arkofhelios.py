"""Ark of Helios: the dented bottle becomes a true lathe-built ark: ribbed white hull between raised gold rings, long bow collector,
gold spines, a belly town of cargo modules on landing blocks, and the nine-bell stern cluster."""
from ships_kit import *
m = Model('v086_arkofhelios'); k = Kit(m, seed=86, tile=13, q=72, tex=dict(lights=.05, grime=.4, contrast=.12), lcol=(1., .75, .35), rough=.45, metal=.15, ecol=(1., .5, .15))
WH, W2, GO, DK = (.62, .6, .54), (.5, .48, .43), (.42, .25, .06), (.07, .066, .06); P = [(7, WH), (3, W2), (.6, (.26, .25, .23))]; WC = (.9, .7, .35)
H = dict(cell=(5.4, 4.6), h=(.1, .4), pal=P, win=.1, wincol=WC, gre=.06, gcol=(.2, .19, .17), under=(.09, .085, .075)); GR = dict(cell=(9, 3.6), h=(.45, .8), pal=[(4, GO), (1, (.3, .18, .05))], gre=.25, gcol=(.2, .13, .05), gap=.18, under=(.08, .06, .03)); M = dict(cell=(4, 3), h=(.2, .8), pal=[(3, (.16, .15, .14)), (2, (.3, .28, .25)), (1, GO)], win=.2, wincol=WC, gre=.4, big=.2, bigh=(.9, 1.6))
C = 17.2; N = 8
prof = [(38.5, 3.1), (31, 3.), (28.5, 3.3), (27.6, 4.2), (25.6, 5.4), (24.8, 5.5), (18.6, 8.7), (17.4, 9.2), (11, 11.4), (9.6, 11.8), (6.2, 12.6), (4.8, 12.9), (1.4, 13.4), (0, 13.5), (-10, 13.6), (-11.6, 13.4), (-20, 12.2), (-21.2, 11.9), (-30, 10.2)]; gold = {(28.5, 27.6), (25.6, 24.8), (18.6, 17.4), (11, 9.6), (6.2, 4.8), (1.4, 0), (-10, -11.6), (-20, -21.2)}
for (z0, r0), (z1, r1) in zip(prof[:-1], prof[1:]):
    g = (z0, z1) in gold; n = 6 if z0 > 28 else N; f = .5 if g else 0; k.loft([(z0, ell(r0 + f * .4, (r0 + f * .4) * 1.08, C, n)), (z1, ell(r1 + f * .4, (r1 + f * .4) * 1.08, C, n))], GR if g else dict(H, cell=(4, 2.6)) if z0 > 27 else H)
# bow collector
k.lathe((0, C, 34), (0, 0, 1), [(0, 3.2), (.2, 3.7), (1.4, 3.7), (1.6, 3.4), (3.6, 3.4), (3.8, 3.9), (5.6, 3.9), (6, 3.5), (6, 2.6), (3.2, 2.2), (2.6, 1.2), (2.7, 0)], GO, 3, 28, False); k.lathe((0, C, 37), (0, 0, 1), [(0, 1.4), (.6, .8), (.7, 0)], (1, .8, .4), 5, 16, False)
for a in range(0, 360, 60): e = A([np.sin(np.radians(a)), np.cos(np.radians(a)), 0]); k.box(A([0, C, 32.4]) + e * 3.3, (.5, .5, 5.4), GO, 0, R=rotm('z', -a), mirror=False, ch=.08)
# gold spines: roof and shoulders, following the hull
def r_at(z): zs = [p[0] for p in prof][::-1]; return np.interp(z, zs, [p[1] for p in prof][::-1])
for a, w in ((0, 1.5), (52, .8), (90, 1.1)):
    e = A([np.sin(np.radians(a)), np.cos(np.radians(a)) * 1.08, 0]); z = np.linspace(26, -20, 13)
    for z0, z1 in zip(z[:-1], z[1:]):
        p0, p1 = [A([0, C, q]) + e * (r_at(q) + .55) for q in (z0, z1)]; d = p1 - p0; n = unit(np.cross(np.cross(d, e), d)); s = unit(np.cross(d, n)); L = np.linalg.norm(d); k.box((p0 + p1) / 2, (w * 1.6, .7, L * .94), GO, 0, R=np.stack([s, n, unit(np.cross(s, n))], 1), mirror=a > 0, ch=.12)
F = k.frus
F((0, -10), C + 13.8, C + 16.4, (6.4, 17), (5, 14), (0, 0), dict(H, cell=(3, 1.6), win=.45), dict(H, gre=.4), cut=.2); F((0, -13), C + 16.4, C + 18, (3.6, 6), (3, 5), (0, 0), dict(H, cell=(2, 1.2), win=.6), H, cut=.2); k.antenna((0, C + 17.8, -13), 5, mirror=False, col=GO); k.antenna((1.2, C + 16.2, -7), 3, col=GO)
for z in (6, -16): k.lathe((9.6, C + 9.9, z), unit(A([.72, .7, 0])), [(0, 1.6), (1, 1.4), (1.4, 1.4), (1.5, .4), (2.4, .4), (2.6, 1.5), (3, 1.9), (2.8, .2)], (.4, .38, .34), 3, 16)
# belly town: cargo modules either side of a machinery trench, on landing blocks
F((0, -4), 2.6, 8, (15, 40), (20, 44), (0, 1), M, M, cut=.15, under=True)
rs = np.random.RandomState(8)
for i, z in enumerate((14, 6.4, -1.4, -9.4, -17.4)):
    w, h = 6 + rs.uniform(-.6, .8), 6.6 + rs.uniform(-1, 1); F((9.6, z), 2.6, 2.6 + h, (w, 6.8), (w * .94, 6.4), (.2, 0), dict(M, cell=(3.8, 3.4), pal=[(4, WH), (1, GO), (2, (.24, .23, .21))], big=.05), M, cut=.12, mirror=True, under=True); k.box((9.8 + w * .53, 2.8 + h * .5, z), (.5, h * .5, 3.4), (.07, .07, .07), 1); k.box((9.6, 2.6 + h + .4, z), (w * 1.04, .5, 1), GO, 0)
k.lathe((7.5, 6, 17), (0, 0, 1), [(0, 1.6), (3, 1.6), (3.2, 1.2), (5.4, 1.1), (5.6, 1.5), (6.6, 1.5), (6.6, .9), (5, .8), (5, 0)], (.3, .19, .07), 3, 16)
for z in (11, -1.4, -14.6): k.box((7.8, 1.7, z), (4, 2.6, 4), (.13, .12, .11), 1); k.box((7.8, .35, z), (5.6, .7, 5.6), GO, 0, ch=.15)
for z in np.arange(-19, 14, 5.4): k.box((0, 2.3, z), (5.6, 1.1, 3.4), (.24, .22, .2), 1, mirror=False); k.box((4.2, 2.3, z), (.35, .3, 2.2), (1, .8, .4), 2, ch=0)
# stern: dark thrust plate, nine bells
k.lathe((0, C, -29), (0, 0, -1), [(0, 10.6), (2.4, 9.8), (2.6, 10.3), (3.8, 10.3), (4, 9.4), (4.6, 9), (4.6, 0)], (.13, .11, .085), 1, 32, False)
k.nozzle((0, C, -33.1), (0, 0, -1), 3.7, 5.4, col=(.09, .075, .055), ring=GO, glow=(1., .7, .35), mirror=False, segs=28, flen=4)
for a in (22.5, 67.5, 112.5, 157.5): k.nozzle((6.9 * np.sin(np.radians(a)), C + 7.1 * np.cos(np.radians(a)), -33.1), (0, 0, -1), 2.05, 4., col=(.09, .075, .055), ring=GO, glow=(1., .7, .35), segs=20, flen=4)
k.done()
