"""Hammerhead Dreadnought: a lumpy bar becomes a gothic dreadnought: a real cross-beam hammer with a spinal gun, stepped armour belts,
gun galleries, a needle castle with buttresses, twin stern spires, six engines and belly lift blocks."""
from ships_kit import *
m = Model('v087_hammerheaddreadnought'); k = Kit(m, seed=87, tile=13, q=62, tex=dict(lights=.09, grime=.6, lo=28), lcol=(1., .13, .05), lg=1.5, rough=.6, metal=.4, ecol=(1., .3, .06))
D, D2, D3 = (.1, .096, .085), (.155, .148, .13), (.055, .053, .05); P = [(5, D), (4, D2), (2, D3)]; W = (.8, .15, .08)
S = dict(cell=(7.2, 4), h=(.12, .6), pal=P, win=.2, wincol=W, gre=.2, big=.12, bigh=(.8, 1.4), gap=.16); R = dict(S, cell=(6.2, 4.6), win=.05, gre=.25); B = dict(cell=(6.4, 4.6), h=(.2, .9), pal=[(4, (.2, .19, .17)), (2, (.28, .27, .24)), (1, (.11, .11, .1))], win=.15, wincol=W, gre=.4, big=.25, bigh=(1, 2), gcol=(.17, .165, .15))
sec = lambda w, yt, yb: [(0, yt), (w * .3, yt), (w * .6, yt - (yt - yb) * .2), (w * .9, yt - (yt - yb) * .42), (w, yt - (yt - yb) * .55), (w * .94, yb + (yt - yb) * .22), (w * .58, yb), (0, yb)]
Z = ((33, (8, 16.6, 4.6)), (28, (9, 18.4, 3.4)), (27.9, (10, 19.4, 3)), (15, (12.4, 21.4, 2.4)), (14.9, (13.6, 22.2, 2.2)), (0, (15, 23.2, 2)), (-.1, (16.4, 23.8, 2)), (-16, (16.8, 23.6, 2)), (-16.1, (18, 22.6, 2.4)), (-28, (17, 21, 3)), (-28.1, (15, 19.6, 4)), (-34, (13.4, 18, 5)))
k.loft([(z, sec(*q)) for z, q in Z], [R, S, S, S, S, B, B], cap0=S, cap1=dict(S, gre=.5))
F = k.frus
# hammer: one beam with blunt armoured ends, and the spinal gun
F((0, 33.4), 7.4, 11, (33, 9.6), (35, 10.6), (0, 0), S, R, cut=.14, under=True); F((0, 33.4), 11, 14.8, (35, 10.6), (31, 9), (0, -.3), S, R, cut=.14); F((0, 32.6), 14.8, 17.4, (17, 9), (13, 6.6), (0, -.6), S, R, cut=.2)
F((15.6, 33.6), 6.6, 15.6, (5.6, 12.6), (5, 11.4), (0, 0), dict(S, cell=(4.4, 2.8), win=.35), R, cut=.18, mirror=True, under=True)
for y in (9, 13): k.lathe((15.6, y, 38.5), (0, 0, 1), [(0, .8), (1.4, .8), (1.5, 1), (2.2, 1), (2.2, .6), (.8, .5), (.8, 0)], (.09, .088, .08), 3, 14)
k.lathe((0, 11.2, 35), (0, 0, 1), [(0, 5.4), (2, 5.4), (2.1, 4.9), (3, 4.8), (3.1, 4.2), (4.2, 4), (4.3, 3.4), (5.2, 3.3), (5.3, 2.7), (5.9, 2.5), (6, 3), (7, 3), (7, 2), (6.4, 1.7), (6, 1.5), (6, 0)], (.13, .125, .11), 3, 28, False); k.lathe((0, 11.2, 41), (0, 0, 1), [(0, 1.45), (.3, .7), (.4, 0)], (1, .3, .15), 2, 16, False)
# broadside galleries
F((16.2, -6), 9.4, 14.8, (4, 34), (3.2, 31), (-.3, 0), dict(S, win=.4), R, cut=.14, mirror=True, under=True)
for z in (-19, -13, -7, -1, 5): k.turret((17.6, 14.2, z), .85, D2, fwd=(1, 0, .5))
for z in (22, 9.5): F((11.6 if z > 15 else 13.4, z), 5, 12.6, (4, 6.4), (3, 5), (0, 0), S, R, cut=.15, mirror=True, under=True)
for z in (-19, -26): F((16.4, z), 5, 17.6, (4.4, 4.6), (3.4, 3.8), (-.4, 0), S, R, cut=.15, mirror=True, under=True)
# castle
T = dict(S, cell=(4.2, 2.3), h=(.1, .45), win=.4, gap=.12, big=.1, bigh=(.6, 1))
for w, l, y0, y1, t in ((21, 23, 23, 26, .88), (15, 16, 26, 28.6, .86), (10.6, 11, 28.6, 31.6, .82), (7, 8, 31.6, 34.6, .8), (7.4, 6.8, 34.6, 35.8, .95), (4.4, 5, 35.8, 39, .7), (2.4, 2.8, 39, 41.8, .45)): F((0, -9), y0, y1, (w, l), (w * t, l * t), (0, -.2), T, R, cut=.22, hole=(w * t * .8, l * t * .75, -9), under=y0 == 34.6)
for x, z, y, h in ((5.6, -4.6, 26.6, 8), (5.6, -13.6, 26.6, 8), (8.6, -9, 24, 8.6)): F((x, z), y, y + h * .62, (1.8, 1.8), (1.2, 1.2), (-.2, 0), dict(T, cell=(1.6, 1.8), gre=0), T, mirror=True); k.lathe((x - .2, y + h * .6, z), (0, 1, 0), [(0, .75), (h * .1, .7), (h * .5, .05)], D2, 3, 6)
k.antenna((0, 41.4, -9.4), 6.4, mirror=False); k.antenna((1.6, 38.6, -10), 5); k.antenna((3.2, 34.8, -9), 4)
# stern spires and deck guns
for y0, y1, w, t in ((20.4, 25, 5, .84), (25, 29.4, 4, .7), (29.4, 32.4, 2.6, .5)): F((8, -27), y0, y1, (w, w * 1.3), (w * t, w * 1.3 * t), (0, 0), T, T, cut=.18, mirror=True)
k.antenna((8, 32, -27), 5.4)
F((0, -28), 20, 25.4, (6, 8), (4, 5.4), (0, -.6), T, R, cut=.18)
k.mir = False
for z, y in ((25.4, 18.8), (18.4, 20.2), (11, 22.2), (4.8, 22.8)): k.turret((0, y, z), 1.35, D2, barrels=3)
k.mir = True
# engines and belly
k.box((0, 11, -35), (22, 11, 3), D3, 1, mirror=False)
for x in (3.9, 11.4): k.nozzle((x, 7.8, -36), (0, 0, -1), 2.7 if x < 5 else 2.5, 4.4, glow=(1., .5, .2), flen=5)
for x in (3.9, 10.6): k.nozzle((x, 14.4, -36), (0, 0, -1), 2.6 if x < 5 else 2.3, 4.2, glow=(1., .5, .2), flen=5)
for x, z in ((9, -7), (9, -20)): k.box((x, 1.8, z), (6.4, 2.4, 6.4), (.2, .19, .17), 0, ch=.8); k.box((x, .7, z), (4.6, .8, 4.6), D3, 1, ch=.3); k.box((x, .42, z), (2.4, .4, .5), (1, .3, .1), 2, ch=0)
F((0, -2), 2.4, 1.2, (8, 46), (6.6, 42), (0, 0), B, B, cut=.15)
for z in np.arange(-20, 20, 6): k.box((0, 1.1, z), (4, 1, 3.4), (.2, .19, .17), 1, mirror=False); k.box((3, 1.2, z + 1), (.3, .3, 2.4), (1, .3, .1), 2, ch=0)
k.done()
