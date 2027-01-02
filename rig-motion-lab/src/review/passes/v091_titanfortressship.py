"""Titan Fortress: the pillow-shaped hull becomes a stepped, block-built fortress: six stacked decks, buttressed sides, a bow gate,
gun decks, a ziggurat citadel, belly trench machinery and seated lift engines (same places as before)."""
from ships_kit import *
m = Model('v091_titanfortressship'); k = Kit(m, seed=91, tile=13, tex=dict(lights=.1, grime=.55), lcol=(1., .62, .22), rough=.62, metal=.3, ecol=(1., .36, .07), n=1024, q=82)
Y, G, DK = (.36, .2, .045), (.12, .115, .1), (.05, .048, .045); P = [(4, Y), (2, (.27, .155, .045)), (4, G), (2, (.17, .16, .14)), (1, DK)]; GP = [(1.2, Y), (5, G), (3, (.17, .165, .15)), (1, DK)]; W = (.9, .55, .22)
def zone(p):
    """Paint in big fields, as on the sheet: mustard belts and corners, grey bays between them."""
    f = np.sin(abs(p[0]) * .16 + 1.3) + np.sin(p[2] * .23 + p[1] * .35) + .9 * np.sin(p[2] * .09 - p[1] * .8 + 2) + k.rs.uniform(-.45, .45)
    return Y if f > .35 else (.25, .145, .04) if f > .1 else G if f > -1.3 else (.17, .16, .14)
def dzone(p): return Y if (abs(p[0]) > 15.5 or abs(p[2]) > 32) and k.rs.rand() < .75 else ((.17, .165, .15), G, G, (.09, .088, .08))[k.rs.randint(4)]
wall = dict(cell=(7.2, 3.6), h=(.15, .8), pal=P, colfn=zone, win=.22, wincol=W, gre=.16, big=.2, bigh=(1., 1.9), gap=.2); deck = dict(cell=(6.5, 5.5), h=(.12, .5), pal=GP, colfn=dzone, win=.04, wincol=W, gre=.3, big=.08, bigh=(.8, 1.4)); bel = dict(cell=(6.5, 5), h=(.2, .9), pal=[(4, (.2, .19, .17)), (2, (.32, .19, .06)), (1, (.1, .1, .1))], win=.12, wincol=W, gre=.4, big=.25, bigh=(1., 2.2), gcol=(.16, .15, .14))
F = k.frus
def deckk(w, l, y0, y1, z, tp=.96, cut=.16, st=wall, sh=0, **kw): F((0, z), y0, y1, (w, l), (w * tp, l * (1 - (1 - tp) * .6)), (0, sh), st, deck, cut=cut, **kw)
# hull: skirt, waist trench, main belt, upper belt (each a real step)
deckk(33, 70, 2.2, 4.6, 0, 1.12, hole=(39, 76, 0), under=False, st=bel); k.plates([(-16.5, 2.2, -35), (16.5, 2.2, -35), (16.5, 2.2, 35), (-16.5, 2.2, 35)], **bel, mir=False)
deckk(40, 77, 4.6, 8.2, 0, 1.03, .18, hole=(36, 73, 0)); deckk(36, 73, 8.2, 9.6, 0, 1., .18, st=dict(wall, pal=[(1, DK), (1, G)], win=.5, big=0), hole=(42, 78, 0)); deckk(42.5, 78.5, 9.6, 14.8, 0, .985, .2, hole=(38, 74, 0)); deckk(38, 74, 14.8, 16, 0, 1, .2, st=dict(wall, pal=[(1, DK), (1, G)], win=.6, big=0), hole=(40, 74, 0)); deckk(40, 74, 16, 19.6, -.6, .93, .22, hole=(33.5, 66, -1.5)); deckk(33.5, 66, 19.6, 21.6, -1.5, .93, .24, hole=(26, 50, -4))
# buttress towers on the flanks
for z in (-24, -9.5, 7, 21.5):
    for (w, l, y0, y1) in ((6, 7.4, 3.4, 9.4), (5, 5.6, 9.4, 17.4), (4, 4.4, 17.4, 20.6)): F((19.4 if y0 < 9 else 19.6 if y0 < 17 else 18.4, z), y0, y1, (w, l), (w * .94, l * .9), (-.3, 0), dict(wall, base=False, cell=(4.8, 3.4), big=.1, gap=.16), deck, cut=.12, mirror=True, under=True)
for z in (-31, -16.8, -1.2, 14.2, 28): k.tube([(20.3, 6, z - 2.6), (21.4, 7.6, z - 2.6), (21.4, 12.8, z - 1.6), (20, 15.2, z - 1.6)], .42, (.09, .085, .08), segs=8)
# bow gate and stern
for x in (6.6,): F((x, 38.4), 2.6, 18.2, (3.8, 5.4), (3.2, 4.2), (0, -.4), dict(wall, cell=(2.4, 3)), deck, cut=.15, mirror=True, under=True)
F((0, 38.4), 15, 19.6, (17, 5), (14, 3.6), (0, -.6), wall, deck, cut=.15, under=True)
k.box((0, 9, 38.2), (9.6, 12.4, 1.), (.03, .03, .032), 1, mirror=False)
for i in range(5): k.box((0, 4.4 + i * 2.35, 38.9), (8.6, 1.5, .7), G, 0, mirror=False, ch=.18)
for x in (4.55,): k.box((x, 9, 39.4), (.3, 11, .25), (1, .7, .3), 2, ch=0)
for x, y in ((14.4, 7.2), (14.4, 12.4)): k.box((x, y, 38), (6, 2.4, 3.2), Y, 0, ch=.5); k.box((x, y, 39.7), (4.6, 1.1, .6), (.03, .03, .03), 1, ch=.1)
F((0, -38), 5, 19, (4.6, 4), (4, 3), (0, .4), dict(wall, cell=(2.2, 2.4)), deck, cut=.15, under=True)
F((14.6, -37.6), 9, 17.6, (6, 3.4), (5, 2.6), (0, .3), wall, deck, cut=.15, mirror=True, under=True)
k.lathe((7.4, 7.905, -34), (0, 0, -1), [(0, 5.2), (3.4, 5.2), (3.8, 4.8), (5.2, 4.8), (5.2, 3)], (.1, .09, .08), 3, 28)
k.nozzle((7.4, 7.905, -38.2), (0, 0, -1), 3.7, 4.2, glow=(1., .55, .18), flen=6)
for z in (27.042, -28.151):
    F((11.5, z), 1.9, 5.4, (10.6, 10.6), (12, 12), (0, 0), dict(bel, cell=(3, 1.5)), deck, cut=.3, mirror=True); k.lathe((11.5, 3, z), (0, -1, 0), [(0, 4.7), (1.5, 4.7), (1.6, 5), (2.1, 5), (2.2, 4.4)], (.24, .14, .04), 3, 28); k.nozzle((11.5, 2.4, z), (0, -1, 0), 3.8, 2.4, glow=(1., .55, .18), flen=5.5)
# belly trench
for z in np.arange(-22, 24, 5.6): k.box((0, 1.7, z), (7.5, 1.5, 3.4), (.2, .19, .17), 1, mirror=False); k.box((5.6, 1.9, z + 1), (1.6, 1.1, 4), (.3, .18, .05), 0)
for x in (2.6, 7.6): k.tube([(x, 1.5, -24), (x, 1.2, -10), (x + .5, 1.2, 8), (x, 1.5, 24)], .5, (.16, .15, .14))
for z in (-14, 0, 14): k.box((12.6, 1.6, z), (6, 1.5, 6.4), (.22, .2, .18), 0); k.box((12.6, .75, z), (3.6, .4, .35), (1, .7, .3), 2, ch=0)
# citadel
C = dict(wall, cell=(4.8, 2.3), h=(.12, .55), big=.15, bigh=(.7, 1.3), win=.35, gap=.14)
for w, l, y0, y1, z, t in ((26, 50, 21.6, 24.2, -4, .94), (20, 38, 24.2, 27, -5, .92), (15.5, 27, 27, 29.4, -5.6, .9), (12, 19, 29.4, 32, -6, .88), (8.6, 12.5, 32, 34.8, -6.3, .85), (9.4, 9.4, 34.8, 36.2, -6.5, .96), (5.6, 6.4, 36.2, 38.8, -6.6, .8), (6.6, 5.6, 38.8, 40, -6.7, .95), (3, 3, 40, 42, -6.7, .55)): F((0, z), y0, y1, (w, l), (w * t, l * t), (0, -.1), C, deck, cut=.2, hole=(w * t * .8, l * t * .75, z), under=y0 in (34.8, 38.8))
for z, w in ((16.5, 5), (-27.5, 5)): F((0, z), 21.4, 26.4, (w, 7), (w * .8, 4.6), (0, -np.sign(z) * 1.), C, deck, cut=.15)
F((8.6, -5), 24, 31, (3.4, 6), (2.4, 4), (-.6, 0), C, deck, cut=.15, mirror=True)
for x, y, z, s in ((13.6, 21.5, 24, 1.35), (13.6, 21.5, 15.5, 1.35), (13.8, 21.5, -24, 1.35), (13.8, 21.5, -31.5, 1.35), (10, 24.3, 14, 1.1), (10, 24.3, -21.5, 1.1), (8.6, 27.1, 6, .9), (8.6, 27.1, -17, .9)): k.turret((x, y, z), s, (.3, .17, .045), fwd=(0, 0, 1 if z > 0 else -1))
k.mir = False
for y, z, d in ((21.6, 26, 1), (24.4, 11, 1), (21.6, -32, -1)): k.turret((0, y, z), 1.6, (.14, .13, .12), fwd=(0, 0, d), barrels=3)
k.antenna((0, 41.8, -6.7), 6); k.mir = True; k.antenna((1.1, 41.6, -7), 4); k.antenna((2.8, 39.9, -6), 3.4); k.antenna((8.8, 30.8, -6), 4)
k.done()
