"""Dominion Battlecruiser: the lumpy hull is rebuilt as an armoured arrowhead with swept side blades, a turret spine,
a five-tier command tower and six stern engines (after its sheet)."""
from ships_kit import *
m = Model('v085_dominionbattlecruiser'); k = Kit(m, seed=85, tile=15, tex=dict(lights=.1), lcol=(1., .5, .16), rough=.5, metal=.45, ecol=(1., .32, .06), eg=1.4)
D = [(6, (.075, .078, .085)), (3, (.105, .108, .115)), (1, (.17, .17, .175)), (1, (.05, .05, .055))]; W = (.9, .5, .2)
top = dict(cell=(5.8, 3.2), h=(.12, .5), pal=D, win=.12, gre=.12, wincol=W, big=.05, bigh=(.6, 1.)); side = dict(cell=(4.6, 1.8), h=(.1, .45), pal=D, win=.3, wincol=W, gre=.12); B = [(5, (.16, .165, .175)), (3, (.22, .22, .23)), (1, (.1, .1, .11))]; bot = dict(cell=(5, 3), h=(.15, .7), pal=B, mat=0, win=.16, wincol=W, gre=.35, big=.12, bigh=(.8, 1.7), gcol=(.13, .13, .14))
# z, ridge half width, ridge y, shoulder x/y, edge x, edge y top/bottom, keel x/y
R = [(39.2, .15, 11.6, .25, 11.5, .5, 11.2, 10.9, .2, 10.7), (30, 1.0, 14.2, 3.0, 13.2, 6., 11.6, 10.2, 1.6, 8.2), (18, 1.6, 17.2, 5.6, 15.6, 11.5, 12., 9.8, 3.2, 5.4), (6, 2.2, 20., 8.0, 17.4, 16.8, 12.3, 9.6, 4.6, 3.2), (-6, 2.8, 22.2, 10., 18.8, 21., 12.5, 9.4, 5.6, 1.6), (-18, 3.4, 23, 11., 19.4, 21.5, 12.6, 9.2, 6.2, 1.), (-27, 3.4, 21.6, 10.6, 18.8, 17.5, 12.6, 8.8, 6., 1.6), (-33, 3.2, 20.2, 9.6, 18, 11.5, 12.8, 8., 5.4, 3.4)]
st = [(z, [(0, ry), (rw, ry), (sx, sy), (ex, et), (ex, eb), (kx, ky), (0, ky)]) for z, rw, ry, sx, sy, ex, et, eb, kx, ky in R]
k.loft(st, [top, top, top, side, bot, bot], cap1=dict(cell=(3, 2.2), h=(.2, .9), pal=D, gre=.4, win=.1, wincol=W))
# side blades: swept wings with thick roots
S = [((13, 12.2, 6), (15.5, 12.2, -28.5), 1.9), ((21, 12.6, -8), (21.5, 12.6, -29.5), 1.4), ((27.5, 13., -19), (27, 13., -30.5), .9), ((31, 13.3, -25), (30.4, 13.3, -31.5), .5)]
for (l0, t0, h0), (l1, t1, h1) in zip(S[:-1], S[1:]):
    for s, sg in ((top, 1), (bot, -1)):
        mid = lambda l, t, h: A(l) * .62 + A(t) * .38 + [0, h * sg, 0]; a0, a1 = mid(l0, t0, h0), mid(l1, t1, h1)
        for q in ([l0, a0, a1, l1], [a0, t0, t1, a1]): k.plates(q if sg > 0 else q[::-1], **{**s, 'cell': (3.4, 2.2), 'gre': .06, 'big': 0})
k.box((30.7, 13.3, -28.3), (.9, 1.5, 8.5), (.13, .13, .14), 0)
for x, z in ((24, -14.5), (19.5, -5.5)): k.turret((x, 13.5 if x > 22 else 14, z), .85)
# tower
T = dict(cell=(3, 1.5), h=(.1, .4), pal=D, win=.4, wincol=W, gre=.2)
k.frus((0, -17), 21.5, 25, (13, 23), (9.5, 17), (0, -1), T, cut=.3); k.frus((0, -18), 25, 28.2, (7.4, 12), (5.4, 8.6), (0, -.5), T, cut=.3); k.frus((0, -18.6), 28.2, 30.2, (8.2, 7.6), (7.6, 7), (0, 0), T, cut=.35, under=True); k.frus((0, -18.6), 30.2, 33.2, (4.4, 5.4), (3.2, 4), (0, 0), T, cut=.3); k.frus((0, -18.6), 33.2, 34.6, (4.6, 4), (4, 3.2), (0, 0), T, cut=.3, under=True); k.frus((0, -18.6), 34.6, 36, (2, 2), (1, 1), (0, 0), T)
k.antenna((.9, 34.8, -19), 3.6); k.box((3.1, 29.3, -15.4), (1.6, .8, 1.2), (.1, .1, .11)); k.lathe((4.6, 27, -21), (1, .5, -.3), [(0, .3), (1.2, .3), (1.3, 1.1), (1.5, 1.3), (1.4, .2)], (.16, .16, .17), 3, 14)
k.mir = False
for z, y in ((14.5, 18.35), (8.5, 19.65), (2.5, 20.8), (-3, 21.9)): k.turret((0, y, z), 1.25)
k.mir = True
for x, z, y in ((8.6, 2, 18.2), (9.8, -8, 19.3), (9.6, -20, 19.6)): k.turret((x, y, z), .9)
# engines
k.box((0, 11.5, -34), (17, 14, 3), (.06, .06, .065), 1, mirror=False)
for x in (0, 5.6):
    for y in (8.3, 14.6): k.nozzle((x, y, -35), (0, 0, -1), 2.55, 4.6, glow=(1., .5, .18), mirror=x > 0)
# belly: keel trench, lift rings, landing blocks to the floor
k.mir = True
for x, z in ((7.8, -5), (7.8, -16)): k.lathe((x, 5.3, z), (.25, -1, 0), [(0, 2.6), (1.6, 2.6), (1.8, 2.3), (1.6, 1.8), (.8, 1.7), (.8, .5), (1.5, .4), (1.5, 0)], (.13, .13, .14), 3, 20)
k.frus((0, -10), 1.6, .0, (7, 26), (5, 22), (0, 0), bot, under=False)
for z in (4, -4, -12, -20): k.box((3.6, .9, z), (1.6, 1.8, 3.), (.12, .12, .13))
k.done()
