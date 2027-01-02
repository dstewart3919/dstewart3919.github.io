"""Ironclad Harbinger: the soap-bar hull is rebuilt as a riveted, stepped ironclad: undercut ram bow, slab casemates with a side gun
rack, armoured roof decks, banded engine drums and block landing feet (on their old bones)."""
from ships_kit import *
m = Model('v097_ironcladharbinger'); k = Kit(m, seed=97, tile=12, tex=dict(lights=.03, rivets=.6, grime=.6), lcol=(1., .6, .25), rough=.6, metal=.4, ecol=(1., .36, .07), q=82)
O, O2, O3, BR = (.115, .13, .095), (.16, .175, .13), (.07, .078, .062), (.27, .17, .06); P = [(6, O), (4, O2), (2, O3), (.5, BR)]; W = (.9, .6, .3)
S = dict(cell=(6, 3), h=(.12, .5), pal=P, win=.05, wincol=W, gre=.16, big=.08, bigh=(.7, 1.2)); R = dict(S, cell=(6, 4), gre=.25); B = dict(cell=(5, 3.4), h=(.2, .9), pal=[(4, (.2, .22, .17)), (2, (.27, .29, .23)), (1, (.12, .13, .1)), (.7, (.33, .21, .08))], win=.08, wincol=W, gre=.45, big=.25, bigh=(1, 1.9), gcol=(.17, .16, .13))
sec = lambda w, yt, yb, n=0: [(0, yt), (w * .55, yt), (w * .8, yt - 2.2), (w, yt - 6.4), (w, yb + 3.6), (w * .86, yb + 1), (w * .7, yb), (0, yb)]
st = [(z, sec(*q)) for z, q in ((40, (9.5, 20.2, 9.6)), (36.5, (10.6, 20.9, 6.6)), (32, (11.2, 21.4, 4.8)), (31.9, (12, 22, 4.6)), (18, (13.6, 23.4, 4.2)), (17.9, (14.4, 24, 4.)), (0, (15.4, 25, 3.8)), (-.1, (16.2, 25.8, 3.6)), (-22, (16.4, 26.2, 3.6)), (-22.1, (15.4, 25.2, 4)), (-31, (14.4, 24, 5)))]
k.loft(st, [R, S, S, S, S, B, B], cap0=dict(S, cell=(3, 2.6)), cap1=dict(S, gre=.4))
# bow: undercut prow with a brass rim, vertical spine, gun ports
k.box((0, 14.5, 40.4), (3.4, 10.6, 1.6), O2, 0, mirror=False); k.box((0, 20.4, 40.2), (17.6, .7, 1.4), BR, 0, mirror=False); k.box((8.9, 14.8, 40.2), (.8, 11, 1.4), BR, 0)
for y in (17.4, 12.6): k.box((5.2, y, 40.4), (4.4, 2.8, 1.2), O3, 0, ch=.4); k.box((5.2, y, 41), (3.2, 1.4, .3), (.03, .03, .03), 1, ch=0)
F = k.frus
F((11.4, 34.6), 4.4, 9.6, (7, 9), (6.4, 8), (0, 0), S, R, cut=.12, mirror=True, under=True)
for x in (9.8, 13): k.lathe((x, 7, 38.6), (0, 0, 1), [(0, 1.3), (2, 1.3), (2.1, 1.5), (2.6, 1.5), (2.6, 1.05), (.8, .9), (.8, 0)], (.1, .1, .09), 3, 16)
# casemate slab and gun rack
F((16.4, -2), 7.2, 18.6, (4.4, 44), (3, 40), (-.4, 0), S, R, cut=.18, mirror=True, under=True)
for y, r in ((15.4, 1.05), (11.6, .85)):
    n = 4; k.lathe((18.7, y, -19), (0, 0, 1), sum([[(i * 9.6, r), (i * 9.6 + .01, r * 1.4), (i * 9.6 + 2, r * 1.4), (i * 9.6 + 2.01, r)] for i in range(n)], []) + [(37, r * .8), (43, r * .72), (43.1, r * 1.05), (45, r * 1.05), (45, r * .5), (41, r * .4)], (.085, .085, .08), 3, 16)
    for i in range(4): k.lathe((18.7, y, -19 + i * 9.6 + .2), (0, 0, 1), [(0, r * 1.2), (0, r * 1.52), (.5, r * 1.52), (.5, r * 1.2)], BR, 3, 16); k.box((17.7, y, -18 + i * 9.6), (1.8, r * 2, 2.6), O3, 0)
for z in (-26, -13, 1.6, 15): F((15.8 if z < 10 else 14.4, z), 17.4, 22.4, (3, 5.4), (1.6, 4.4), (-1, 0), S, R, cut=.12, mirror=True)
# roof decks
F((0, -10), 25.4, 28, (19, 42), (16, 38), (0, -.8), S, R, cut=.14); F((0, -14), 28, 30.4, (12, 25), (9.6, 21), (0, -.8), dict(S, win=.35, cell=(4, 2)), R, cut=.16); F((0, -16), 30.4, 32.2, (7, 12), (6, 10), (0, 0), dict(S, win=.5, cell=(3, 1.8)), R, cut=.2); F((0, 21), 22.8, 25, (11, 18), (8.6, 14), (0, -1.4), S, R, cut=.18)
for z in (24, 14): k.turret((0, 24.9, z), 1.5, O2, mirror=False, barrels=2)
for x, y, z in ((7, 28, 6), (6.6, 28, -29), (4.2, 30.4, -23)): k.turret((x, y, z), 1.05, O2, fwd=(0, 0, 1 if z > 0 else -1))
for x, y, z, h in ((2, 32, -17, 5), (2.4, 32, -13, 3.4), (5.4, 28, -1, 4)): k.antenna((x, y, z), h)
# engines on their old axes, tied into the stern by drums
k.box((0, 14.5, -31.5), (6, 17, 4), O3, 0, mirror=False)
k.lathe((7.2, 12.555, -24), (0, 0, -1), [(0, 5.8), (2, 6.4), (8, 6.4), (8.2, 6.8), (9.4, 6.8), (9.6, 6.3), (11.2, 6.3), (11.3, 6.7), (12, 6.7), (12.2, 5.4)], O2, 0, 32); k.lathe((7.2, 12.555, -32.3), (0, 0, -1), [(0, 6.4), (0, 6.95), (.9, 6.95), (.9, 6.4)], BR, 3, 32)
k.nozzle((7.2, 12.555, -34.6), (0, 0, -1), 5.4, 4.9, ring=BR, glow=(1., .55, .18), segs=32)
# belly: raised machinery bay, pipes, lamps
F((0, -1), 4, 1.9, (15, 44), (13, 40), (0, 0), B, B, cut=.12)
for z in np.arange(-17, 18, 5.8): k.box((0, 1.9, z), (6, 1.2, 3.6), (.2, .2, .17), 1, mirror=False); k.box((4.8, 1.75, z + 1.4), (.35, .3, 2.2), (1, .7, .35), 2, ch=0)
k.tube([(8.2, 3.6, -20), (8.4, 2.8, -8), (8.4, 2.8, 8), (8.2, 3.6, 20)], .5, (.16, .15, .13))
# landing feet
for b in ('gear.LF', 'gear.LR'):
    p = m.pivot(b); x, z = p[0], p[2]; k.bone = b
    k.box((x, 3.9, z), (3.4, 2.6, 4), O2, 0); k.lathe((x, 4, z), (0, -1, 0), [(0, 1.15), (2.6, 1.15), (2.6, .8), (3.4, .8)], (.2, .2, .2), 3, 14); k.box((x + 1.5, 2.2, z), (.6, 2.6, 1.2), BR, 0, R=rotm('z', -14)); F((x, z), .55, 1.6, (6, 6.8), (3.6, 4.2), (0, 0), dict(S, cell=(3, 2), gre=0, win=0), dict(R, cell=(3, 3), h=(.05, .15)), cut=.2, mirror=True); k.box((x, .3, z), (6.6, .6, 7.4), O3, 0, ch=.15)
k.done()
