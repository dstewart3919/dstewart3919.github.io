"""Spear of Orion: the crumpled lance becomes a clean white spear: knife bow, machinery slots down each flank, a glazed bridge, a deep
tapering keel fin, and seven blue bells in a hexagon at the stern (the stray bow flame is gone)."""
from ships_kit import *
m = Model('v090_spearoforion'); k = Kit(m, seed=90, tile=12, q=70, tex=dict(lights=.05, grime=.35, contrast=.12), lcol=(.25, .55, 1.), rough=.45, metal=.2, ecol=(.2, .5, 1.))
WH, W2, W3, DK = (.6, .595, .57), (.48, .475, .46), (.3, .3, .3), (.06, .063, .07); P = [(7, WH), (3, W2), (1, W3)]; WC = (.4, .65, 1.)
S = dict(cell=(4.6, 2.), h=(.08, .32), pal=P, win=.12, wincol=WC, gre=.08, gcol=(.2, .21, .22), under=(.08, .085, .09), gap=.11); R = dict(S, cell=(5, 2.4)); B = dict(S, cell=(4.6, 2.4), h=(.12, .5), gre=.2); X = dict(cell=(2.6, .8), h=(.05, .4), pal=[(1, (.11, .115, .12)), (1, (.17, .175, .18)), (.6, DK)], mat=1, win=.3, wincol=WC, gre=.5, gap=.08, big=.2, bigh=(.4, .7))
# half section: ridge, roof edge, shoulder, slot lip, slot, slot lip, lower chine, keel
def sec(w, yt, ym, yb): h = yt - ym; g = ym - yb; return [(0, yt), (w * .22, yt - h * .06), (w * .72, ym + h * .46), (w, ym + h * .12 + .2), (w * .9, ym), (w * .9, ym - g * .05 - .4), (w * .98, ym - g * .08 - .7), (w * .6, ym - g * .5), (w * .12 + .1, yb), (0, yb)]
Z = ((40, (.12, 14.1, 14, 13.9)), (32, (1.7, 15.2, 14, 12.4)), (22, (3.8, 16.6, 13.9, 10.4)), (12, (5.6, 17.5, 13.7, 8.6)), (0, (7.4, 18.2, 13.4, 6.6)), (-12, (9, 18.8, 13, 4.4)), (-20, (9.8, 19.2, 12.8, 2.4)), (-25, (9.6, 19.2, 12.8, 1.2)), (-29, (8.6, 18.6, 12.8, 2.6)), (-32.5, (7.6, 17.6, 12.6, 4.6)))
k.loft([(z, sec(*q)) for z, q in Z], [R, R, S, S, X, S, B, B, B], cap0=S, cap1=dict(X, cell=(2, 1.6)))
F = k.frus
# bridge: faceted canopy on a raised pedestal
F((0, 19), 16, 18.4, (5, 13), (3.8, 8.6), (0, -.8), dict(S, cell=(3, 1.6), gre=.02), R, cut=.25)
gl = k.newmat('Bridge glass', .08, .3); c = [(0, 21.6, 17.2), (1.5, 21.2, 17), (1.9, 18.3, 17.6), (0, 18.2, 23.2), (1.9, 18.3, 21.4)]
k.face([(0, 21.4, 18.4), (1.3, 21, 18), (1.75, 18.2, 21.6), (0, 18.2, 23.4)], gl, (.03, .07, .13), out=(0, 17, 17)); k.face([(1.3, 21, 18), (1.7, 20.6, 14.6), (2.2, 18.2, 14.6), (1.75, 18.2, 21.6)], gl, (.03, .07, .13), out=(0, 18, 17)); k.face([(0, 21.4, 18.4), (0, 21.2, 14.6), (1.7, 20.6, 14.6), (1.3, 21, 18)], 0, WH, out=(0, 15, 16))
for a, b in (((1.3, 21.05, 18), (1.78, 18.25, 21.65)), ((0, 21.45, 18.4), (0, 18.25, 23.45)), ((1.3, 21.05, 18), (0, 21.45, 18.4)), ((.7, 21.2, 18.2), (.95, 18.3, 22.5)), ((1.3, 21.05, 18), (1.75, 20.65, 14.6)), ((1.78, 18.25, 21.65), (2.25, 18.25, 14.6)), ((1.5, 20.85, 16.3), (2.05, 18.3, 18))): k.tube([a, b], .12, W2, segs=6)
F((0, 12.4), 17.6, 21.6, (4.2, 5), (3.2, 4), (0, .3), dict(S, cell=(2, 1.2), win=.4), R, cut=.2); k.antenna((.8, 21.4, 12), 3.4); k.antenna((0, 21.4, 11), 5, mirror=False)
# spine conduits and stern castle
k.tube([(1.5, 17.7, 11), (1.6, 18.5, 0), (1.7, 19, -10)], .3, (.16, .165, .17)); k.tube([(.7, 17.9, 9), (.7, 18.7, 0), (.7, 19.2, -10)], .22, (.3, .3, .31))
for w, l, y0, y1, z, t in ((10.5, 20, 18, 20, -19, .88), (7, 14, 20, 21.6, -19.5, .86), (4, 7, 21.6, 23, -20, .8)): F((0, z), y0, y1, (w, l), (w * t, l * t), (0, 0), dict(S, cell=(3, 1.2), win=.25), R, cut=.26, hole=(w * t * .62, l * t * .66, z))
k.antenna((.9, 22.8, -21), 3.6)
for z in (-14, -20, -26): F((9.2, z), 11.6, 16, (2, 4.4), (1.2, 3.6), (-.5, 0), dict(S, cell=(2.4, 1.6)), S, cut=.2, mirror=True, under=True); k.box((10.15, 13.6, z), (.2, .3, 2.2), (.4, .7, 1.), 2, ch=0)
for x, z, y in ((4.4, 4, 17.1), (5.4, -7, 17.6)): k.turret((x, y, z), .7, W2)
# keel fin detail: slots and lamps, landing skid
for z, y in ((-6, 7.4), (-14, 6), (-21, 4.8)): k.box((3.6, y, z), (.8, 1.6, 4.4), (.1, .105, .11), 1, R=rotm('z', -38)); k.box((4., y + .1, z), (.25, .25, 3), (.4, .7, 1.), 2, ch=0, R=rotm('z', -38))
k.box((0, .75, -23.5), (2.6, 1.5, 7), (.2, .2, .21), 3, mirror=False, ch=.3); k.box((0, .2, -23.5), (4.4, .4, 9), DK, 3, mirror=False, ch=.12)
# seven bells
Cc = (0, 11.6, -32); k.lathe(Cc, (0, 0, -1), [(-1, 7.4), (1.4, 7.4), (1.6, 7), (2.4, 6.8), (2.4, 0)], (.13, .135, .14), 1, 24, False)
k.nozzle((0, 11.6, -34), (0, 0, -1), 2., 4.4, ring=(.4, .4, .4), glow=(.35, .6, 1.), mirror=False, segs=20, flen=6)
for a in (0, 180): k.nozzle((0, 11.6 + 4.75 * np.cos(np.radians(a)), -33.8), (0, 0, -1), 1.95, 4., ring=(.4, .4, .4), glow=(.35, .6, 1.), mirror=False, segs=18, flen=6)
for a in (60, 120): k.nozzle((4.75 * np.sin(np.radians(a)), 11.6 + 4.75 * np.cos(np.radians(a)), -33.8), (0, 0, -1), 1.95, 4., ring=(.4, .4, .4), glow=(.35, .6, 1.), segs=18, flen=6)
k.done()
