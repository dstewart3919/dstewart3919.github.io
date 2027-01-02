"""Leviathan Freighter: the smooth loaf becomes a plated bulk hauler: stepped bow, ribbed cargo cradle with real containers stacked on both
sides, terraced bridge tower, deck guns, belly keel and ribbed lift nacelles on their pylons (old bones and engine axes)."""
from ships_kit import *
m = Model('v095_leviathanfreighter'); k = Kit(m, seed=95, tile=13, tex=dict(lights=.08, grime=.6), lcol=(1., .55, .2), rough=.62, metal=.35, ecol=(1., .36, .07), q=82)
D, D2, D3, OR = (.09, .088, .085), (.13, .128, .122), (.05, .05, .052), (.4, .105, .03); P = [(6, D), (3, D2), (2, D3)]; W = (.9, .55, .25)
S = dict(cell=(4.8, 2.5), h=(.12, .6), pal=P, win=.16, wincol=W, gre=.2, big=.1, bigh=(.7, 1.4)); R = dict(S, cell=(5, 3.6), gre=.28, win=.06); B = dict(cell=(5, 3.6), h=(.2, .9), pal=[(4, (.19, .185, .18)), (2, (.27, .26, .25)), (1, (.11, .11, .11)), (.4, (.38, .14, .05))], win=.12, wincol=W, gre=.45, big=.25, bigh=(1, 2.2), gcol=(.17, .16, .15))
sec = lambda w, yt, ym, yb: [(0, yt), (w * .42, yt), (w * .74, yt - 2.4), (w, ym + 2.2), (w, ym - 2.2), (w * .82, yb + 2.8), (w * .5, yb), (0, yb)]
Z = ((40, (5, 16, 12.5, 9.4)), (36.5, (9, 18.6, 13, 6.4)), (30, (12.4, 20.4, 13, 4.4)), (29.9, (13.4, 21.4, 13, 4)), (20, (15.6, 22.6, 13, 3)), (19.9, (13.6, 23.4, 13, 2.6)), (-20, (13.6, 24.2, 13, 2.6)), (-20.1, (16.6, 23.4, 13, 3.2)), (-30, (15.4, 22, 13, 4.4)), (-30.1, (14, 20.8, 13, 5.6)), (-36, (12.4, 19, 13, 7)))
k.loft([(z, sec(*q)) for z, q in Z], [R, R, S, S, S, B, B], cap0=S, cap1=dict(S, gre=.45))
F = k.frus
# cargo cradles: 4 x 3 stacks, two deep at the top, held by frames
rs = np.random.RandomState(4); C = [(.42, .11, .032), (.36, .085, .025), (.47, .15, .045), (.3, .08, .03)]
for i in range(4):
    for j in range(4):
        z = 14.6 - i * 9.8; y = 7.6 + j * 4.3; c = A(C[rs.randint(4)]) * rs.uniform(.85, 1.15); x = 16.2 if j < 3 else 13.6; k.box((x, y + 2, z), (5.2, 4., 9.1), c, 0, ch=.12)
        for q in np.arange(-3.9, 4, .98): k.box((x + 2.62, y + 2, z + q), (.16, 3.3, .42), c * .72, 0, ch=0)
        for q in (-4.3, 4.3): k.box((x + 2.55, y + 2, z + q), (.35, 4.1, .4), c * .5, 0, ch=0)
        if j == 3:
            for q in np.arange(-3.9, 4, 1.3): k.box((x, y + 4.02, z + q), (4.6, .14, .5), c * .75, 0, ch=0)
for i in range(5): z = 19.4 - i * 9.8; k.box((16.6, 12.8, z), (5.6, 18, .7), D2, 0); k.box((17, 3.8, z), (6.4, 1, 1.6), D3, 0)
k.box((17.4, 5.9, -.3), (4.6, 1.1, 40), D2, 0); k.box((14.4, 25.4, -.3), (1, .8, 40), D3, 0)
# bridge tower
T = dict(S, cell=(3, 1.6), h=(.1, .45), win=.42, gap=.12)
for w, l, y0, y1, z, t in ((18, 22, 23.4, 26, 10.4, .93), (14, 17, 26, 28.6, 10, .9), (11.4, 11.5, 28.6, 29.8, 10, 1.), (8.4, 9.4, 29.8, 32, 9.6, .9), (10, 9, 32, 33.2, 9.6, .97), (6, 6.4, 33.2, 35.4, 9.2, .84), (7, 5.6, 35.4, 36.4, 9.2, .95), (2.8, 2.8, 36.4, 38, 9, .6)): F((0, z), y0, y1, (w, l), (w * t, l * t), (0, -.1), T, R, cut=.18, under=y0 in (28.6, 32, 35.4))
F((6.2, 5), 26, 31.6, (3, 4), (2.2, 3), (-.4, 0), T, R, cut=.15, mirror=True)
k.antenna((0, 37.8, 9), 6, mirror=False); k.antenna((1.6, 36.2, 8.4), 4); k.antenna((3.6, 33, 11), 3)
F((0, -12), 24, 26, (14, 26), (12, 23), (0, 0), S, R, cut=.15); F((0, -22), 26, 28, (9, 8), (7, 6), (0, 0), T, R, cut=.15)
for x, y, z, d in ((5.2, 26, -5, 1), (5.2, 26, -15.5, -1), (7.4, 22, 24.5, 1)): k.turret((x, y, z), 1.3, D2, fwd=(0, 0, d))
k.turret((0, 21.2, 32), 1.4, D2, mirror=False)
# stern engines on the old axes
k.lathe((6.4, 13.955, -30), (0, 0, -1), [(0, 6), (5, 6), (5.2, 6.4), (6.6, 6.4), (6.8, 5.6), (8, 5.4)], D2, 0, 32); k.nozzle((6.4, 13.955, -36.4), (0, 0, -1), 5., 5.6, glow=(1., .55, .18), segs=32)
k.box((0, 14, -36.6), (3.4, 16, 3), D2, 0, mirror=False)
# belly keel
F((0, -1), 3.2, 1.2, (18, 48), (15, 43), (0, 0), B, B, cut=.12)
for z in np.arange(-19, 20, 6.4): k.box((0, 1, z), (7, 1.3, 4), (.2, .19, .18), 1, mirror=False); k.box((5.6, .9, z + 1), (.35, .3, 2.6), (1, .7, .35), 2, ch=0)
for x in (8.6, 10.2): k.tube([(x, 3, -22), (x, 2, -9), (x, 2, 9), (x, 3, 22)], .45, (.17, .16, .15))
# lift nacelles
for b in ('nacelle.LF', 'nacelle.LR'):
    p = m.pivot(b); k.bone = b; o = A([22, 6.835, 31.6 if 'F' in b else -19.4])
    k.lathe(o, (0, 0, -1), [(0, 0), (0, 2.2), (.5, 3.4), (1.6, 4.6), (1.7, 5), (3.2, 5.4), (3.3, 5), (4.2, 5), (4.3, 5.5), (7.6, 5.5), (7.7, 5.1), (8.6, 5.1), (8.7, 5.5), (12, 5.4), (12.1, 4.9), (13, 4.8), (13.1, 5.1), (14.4, 4.7)], D2, 0, 28)
    for q in (3.75, 8.15): k.lathe(o - [0, 0, q - .25], (0, 0, -1), [(0, 5.02), (0, 5.3), (.5, 5.3), (.5, 5.02)], OR, 3, 28)
    for a in np.arange(0, 360, 45): e = A([np.sin(np.radians(a)), np.cos(np.radians(a)), 0]); k.box(o + e * 5.5 - [0, 0, 8], (1.5, .6, 9), D, 0, R=rotm('z', -a), ch=.12)
    k.nozzle(o - [0, 0, 13.6], (0, 0, -1), 3.9, 3., glow=(1., .55, .18), fx=False)
    k.box((16.9, 7.4, p[2]), (7.4, 3.2, 5), D3, 0); k.box((17, 9.2, p[2]), (6, .8, 2.4), OR, 0)
for b in ('LF', 'LR', 'RF', 'RR'): k.note.append(dict(type='thruster', node='nacelle.' + b, at=[0, 0, -8.8], dir=[0, 0, -1], r=1.9, len=8., color=[1., .55, .18]))
k.done()
