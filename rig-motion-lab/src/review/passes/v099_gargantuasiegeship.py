"""Gargantua Siege Ship: the crushed ball becomes a siege hulk: a huge layered bow maw with a red furnace eye, terraced armour shells,
shoulder casemates, drum thruster pods along the lower flanks, a stern spine and six bells (the bow is a weapon, not an engine)."""
from ships_kit import *
m = Model('v099_gargantuasiegeship'); k = Kit(m, seed=99, tile=13, q=72, tex=dict(lights=.08, grime=.5), lcol=(1., .1, .05), rough=.55, metal=.45, ecol=(1., .07, .02), eg=1.15, lg=1.4)
D, D2, D3 = (.105, .107, .112), (.16, .162, .168), (.055, .056, .06); P = [(5, D), (4, D2), (2, D3)]; W = (.9, .15, .08); C = 19
S = dict(cell=(6.4, 4), h=(.15, .8), pal=P, win=.16, wincol=W, gre=.16, big=.15, bigh=(.9, 1.7), gap=.18); R = dict(S); B = dict(S, cell=(6.4, 5), pal=[(4, (.2, .2, .21)), (2, (.28, .28, .29)), (1, (.11, .11, .115))], gre=.35, big=.25, bigh=(1.2, 2.2), gcol=(.17, .17, .18))
def sec(rx, rt, rb, c=C, n=9):
    t = np.linspace(0, np.pi, n); return [(rx * abs(np.sin(q)) ** .85 * (1 if q > 1e-6 and q < np.pi - 1e-6 else 0), c + (rt if q < np.pi / 2 else rb) * np.cos(q)) for q in t]
Z = ((31, (12.6, 13.4, 13)), (26, (15, 15.4, 14.6)), (25.9, (16.6, 16.8, 15.6)), (12, (20, 19.4, 16.8)), (11.9, (21.4, 20.6, 17.2)), (-6, (22.6, 21.4, 17.4)), (-6.1, (21.2, 20, 17)), (-20, (18.8, 17.6, 16)), (-20.1, (17.4, 16, 15.2)), (-31, (13.4, 12.4, 12.6)))
k.loft([(z, sec(*q)) for z, q in Z], [R, S, S, S, S, S, B, B], cap1=dict(S, gre=.5))
F = k.frus
# maw: stacked collars, funnel of blades, furnace eye
k.lathe((0, C, 29.6), (0, 0, 1), [(0, 13.2), (1, 14), (3, 14), (3.2, 13.2), (4.6, 13.2), (4.8, 13.8), (7, 13.4), (8.4, 12.2), (8.8, 11.2), (7.6, 10.4), (6.4, 10.2)], D2, 0, 36, False)
k.lathe((0, C, 29.6), (0, 0, 1), [(6.4, 10.2), (6.2, 9.6), (4.2, 9), (4, 8.4), (2, 7.4), (1.8, 6.6), (.2, 5.4), (0, 4.4)], (.12, .05, .045), 1, 36, False); k.lathe((0, C, 29.4), (0, 0, 1), [(4.5, 9.05), (4.4, 8.7)], (1, .1, .05), 2, 36, False); k.lathe((0, C, 29.4), (0, 0, 1), [(2.2, 7.35), (2.1, 6.9)], (1, .1, .05), 2, 36, False); k.lathe((0, C, 29.2), (0, 0, 1), [(0, 5), (1.6, 4.4), (2.8, 2.8), (3.2, 0)], (1, .2, .08), 5, 28, False)
for i in range(16):
    a = np.radians(i * 22.5 + 11.25); e = A([np.sin(a), np.cos(a), 0]); f = np.cross(e, [0, 0, 1.]); k.box(A([0, C, 33]) + e * 8.7, (.5, 3.9, 4.), (.16, .07, .06), 3, R=np.stack([f, e, A([0, 0, 1.])], 1) @ rotm('x', 28), mirror=False, ch=.1); k.box(A([0, C, 33.6]) + e * 13.9, (2.6, 1.3, 4.6), D if i % 2 else D2, 0, R=np.stack([f, e, A([0, 0, 1.])], 1), mirror=False, ch=.3)
# jaw and cheek armour
F((9.6, 27), 2.6, 12, (8, 13), (7, 11), (.8, -.6), dict(S, cell=(4, 3)), R, cut=.2, mirror=True, under=True); F((17, 20), 12, 25, (6, 14), (4.6, 11), (-.6, -1), dict(S, cell=(4, 3)), R, cut=.2, mirror=True, under=True)
F((22.6, 0), 12.6, 23.4, (6.4, 21), (4.8, 18), (-.6, 0), dict(S, cell=(4, 3), win=.35), R, cut=.18, mirror=True, under=True); F((19.4, -17), 13, 24.6, (6, 10), (4.6, 8.4), (-.8, .6), S, R, cut=.18, mirror=True, under=True)
for z in (5, -5): k.turret((24.6, 23, z), 1.15, D2, fwd=(1, 0, 1.2), el=14)
# drum thruster pods on the lower flanks
for z, y, r in ((12, 6.4, 4.4), (1.6, 5.8, 4.6), (-9.4, 6, 4.4), (-19.6, 7, 3.8)):
    k.lathe((15, y, z), unit(A([1, -.18, 0])), [(0, r * 1.04), (3.4, r * 1.04), (3.6, r * .94), (5, r * .94), (5.2, r), (6.6, r), (6.9, r * .86), (6.6, r * .74), (5.8, r * .7), (5.8, r * .3), (6.6, r * .26), (6.8, 0)], D2, 0, 24); k.lathe((15, y, z), unit(A([1, -.18, 0])), [(5.9, r * .68), (5.95, r * .52)], (1, .12, .06), 2, 24)
    for a in range(0, 360, 45): e = rotm(A([1, -.18, 0]), a) @ A([0, 0, 1.]); k.box(A([15, y, z]) + unit(A([1, -.18, 0])) * 6.1 + e * r * .5, (.5, .35, r * .4), D3, 3, R=np.stack([unit(A([1, -.18, 0])), np.cross(e, unit(A([1, -.18, 0]))), e], 1), ch=0)
# citadel terraces
T = dict(S, cell=(4, 2), h=(.1, .5), win=.4, gap=.14)
for w, l, y0, y1, z, t in ((26, 36, 37.4, 40, 0, .86), (17, 24, 40, 42.6, -1, .84), (11, 14, 42.6, 45, -2.4, .82), (6.4, 8, 45, 47, -3, .75)): F((0, z), y0, y1, (w, l), (w * t, l * t), (0, -.4), T, R, cut=.22, hole=(w * t * .62, l * t * .64, z))
F((0, 19), 34.2, 38.2, (12, 12), (8.6, 8), (0, -1.4), S, R, cut=.2)
k.antenna((0, 46.6, -4), 6, mirror=False); k.antenna((1.8, 46.6, -2), 4); k.antenna((4, 44.8, -3), 3.4); k.lathe((5.4, 42.4, 6), unit(A([.3, 1, .3])), [(-.4, .6), (1.4, .5), (1.6, 1.8), (2.4, 2.6), (2.1, .2)], D2, 3, 18)
for x, y, z in ((9, 39.6, 12), (10, 39.8, -12), (0, 38, 17)): k.turret((x, y, z), 1.4, D2, mirror=x > 0, barrels=2 + (x == 0), fwd=(0, 0, 1 if z > 0 else -1))
# stern: spine and six bells
F((0, -33), 5, 34, (6.4, 8), (5, 5), (0, 1.6), dict(S, cell=(3, 2.6)), R, cut=.2, under=True); k.lathe((0, C, -30.4), (0, 0, -1), [(0, 13), (2, 12.6), (2.2, 11.8), (2.2, 0)], D3, 1, 28, False)
for x, y, r in ((7.2, C + 7.6, 2.9), (8.6, C, 3.1), (7.2, C - 7.6, 2.9)): k.nozzle((x, y, -32.4), (0, 0, -1), r, 5, glow=(1., .4, .15), flen=5)
k.nozzle((14, 9, -27), (0, 0, -1), 2.2, 4, glow=(1., .4, .15), flen=5)
# belly
F((0, -2), 2.4, .8, (15, 42), (12, 37), (0, 0), B, B, cut=.16)
for z in np.arange(-17, 16, 6.2): k.box((0, .7, z), (6, 1, 3.8), (.21, .21, .22), 1, mirror=False); k.box((4.6, .75, z + 1), (.4, .3, 2.6), (1, .12, .06), 2, ch=0)
for x, z in ((9.6, 10), (9.6, -14)): k.box((x, 1.4, z), (5, 2.6, 6), (.2, .2, .21), 0, ch=.7)
k.done()
