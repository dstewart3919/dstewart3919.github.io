"""Crab Skirmisher: melted limbs and pale tips are regrown as a plated crab: overlapping carapace bands, thick crescent wings with ridges,
ringed pincers with teeth and a hinged thumb, tusks, a lit visor and ribbed engine drums (old bones and engine axes)."""
from ships_kit import *
m = Model('v048_crabskirmisher'); k = Kit(m, seed=48, tile=3.2, mtile=1.6, q=80, texf=crackle, tex=dict(cells=46, fine=700, ink=.4, pits=420, grime=.6, contrast=.1), lcol=(.25, 1., .8), rough=.4, metal=.6, normal=.8, ecol=(.15, 1., .75), eg=1.3, lg=1.5)
BZ, B2, TE, DK, HO = (.24, .155, .075), (.33, .22, .1), (.06, .17, .14), (.05, .042, .034), (.44, .33, .17)
def skin(p, t, a): f = np.sin(p[0] * 2.1 + p[2] * 1.7) + np.sin(p[2] * 3.1 - a * .05) + .7 * np.sin(p[0] * 5.3 + p[1] * 4); return TE if f > 1.15 else B2 if f > .1 else BZ
k.path([(5.3, 4.5, .12, .1, .1), (4.7, 4.65, .55, .42, .4), (3.4, 4.95, 1.05, .8, .75), (1.6, 5.2, 1.6, 1.15, 1.05), (-.4, 5.4, 2.0, 1.4, 1.25), (-2.4, 5.55, 1.9, 1.4, 1.2), (-4.2, 5.6, 1.15, 1.15, .95), (-5.8, 5.6, .5, .7, .55), (-7.3, 5.55, .05, .06, .05)])
k.shells([.02, .1, .19, .28, .37, .46, .55, .64, .73, .82, .91, .99], 0, 104, BZ, colfn=skin, flare=.075, lip=.03, na=13, nt=4, scal=.06)
k.shells([.03, .16, .3, .44, .58, .72, .86, .99], 100, 180, DK, colfn=lambda p, t, a: (.13, .1, .07) if int(a / 14) % 2 else (.085, .07, .052), flare=.02, lip=.02, na=9, nt=3)
# dorsal keel knobs, side vents, visor, mandibles
for i, t in enumerate(np.linspace(.12, .86, 12)): p, n = k.surf(t, 0, .06); s = .3 * np.sin(np.pi * (i + 1.5) / 14) + .12; k.tube([p - n * .1 + [0, 0, s * .8], p + n * s * .55, p + n * s * .8 - [0, 0, s * 1.2]], [s * .5, s * .42, .01], HO, 0, 7, False, sec=(.7, 1))
for t in (.34, .4, .46, .52): p, n = k.surf(t, 74, .1); k.box(p, (.1, .3, .16), DK, 3, R=rotm('z', -12), ch=.02); k.box(p + n * .05, (.05, .2, .06), (.3, 1, .8), 2, ch=0)
for a in (38, 58): k.pod(.115, a, .2, .11, 5, (.25, 1., .8), HO, bulge=.9, out=.05)
k.seg([(.3, 4.5, 4.7, .16), (.55, 4.3, 5.4, .13), (.5, 4.05, 6, .08), (.22, 3.95, 6.35, .01)], 5, B2, tip=HO, segs=8); k.seg([(.12, 4.3, 4.6, .12), (.2, 4.0, 5.1, .1), (.12, 3.8, 5.6, .01)], 4, HO, segs=7)
# crescent wings
W = [(1.2, 5.8, -.6, 1.25), (2.6, 6.35, -.7, 1.32), (4.2, 6.6, -1., 1.28), (5.9, 6.25, -1.5, 1.12), (7.4, 5.2, -2.1, .86), (8.5, 3.7, -2.7, .5), (9.15, 2.2, -3.2, .04)]
k.seg(W, 11, BZ, up=(0, 1, 0), sec=(1, .24), flare=.05, segs=18, tip=B2); R = spl(W, 24)
k.tube(R[:, :3] + np.c_[np.zeros(24), R[:, 3] * .16, R[:, 3] * .5], R[:, 3] * .17 + .01, B2, 0, 8); k.tube(R[2:, :3] + np.c_[np.zeros(22), R[2:, 3] * .2, -R[2:, 3] * .15], R[2:, 3] * .1 + .008, HO, 0, 7)
for i in range(3, 21, 2): p, r = R[i, :3], R[i, 3]; k.tube([p + [0, 0, -r * .85], p + [.12, -.05, -r * 1.12], p + [.3, -.2, -r * 1.3 - .12]], [.13 * r + .04, .09 * r + .02, .006], HO, 0, 6)
for i in (6, 10, 14): p, r = R[i, :3], R[i, 3]; k.box(p + [0, -r * .24, 0], (.35, .12, r * .9), DK, 3, R=rotm('z', -20), ch=.03); k.box(p + [0, -r * .24 - .07, 0], (.08, .04, r * .7), (.3, 1, .8), 2, R=rotm('z', -20), ch=0)
k.seg([(1.0, 5.5, -.6, 1.), (1.9, 5.9, -.6, 1.05), (2.7, 6.2, -.7, .98)], 3, B2, sec=(1.1, .5), up=(0, 1, 0), segs=16)
# pincers: shoulder joint, ringed arm, hooked claw with teeth, thumb
k.bone = 'pincer.L'
k.lathe((1.5, 4.6, -.3), (1, -.1, .2), [(-.3, .5), (.2, .52), (.25, .6), (.5, .6), (.55, .45), (.7, 0)], DK, 3, 16); C = [(1.6, 4.55, -.4, .52), (2.5, 4.6, .9, .6), (3.15, 4.25, 2.5, .62), (3.2, 3.6, 4.1, .52), (2.75, 2.95, 5.6, .32), (1.75, 2.4, 6.85, .015)]
k.seg(C, 12, BZ, sec=(.72, 1), up=(0, 1, 0), flare=.1, segs=14, tip=HO); R = spl(C, 30)
for i in range(13, 28, 2): p, r = R[i, :3], R[i, 3]; d = unit(R[i + 1, :3] - p); q = unit(np.cross([0, 1, 0], d)); q = q if q[0] < 0 else -q; k.tube([p + q * r * .6, p + q * (r * .9 + .08), p + q * (r + .16) + d * .1], [.09, .06, .005], HO, 0, 6)
k.seg([(2.75, 3.7, 3.3, .3), (2.25, 3.35, 4.3, .27), (1.9, 2.95, 5.3, .16), (1.55, 2.7, 6., .01)], 6, B2, segs=9, tip=HO); k.tube(R[2:20, :3] + np.c_[R[2:20, 3] * .3, R[2:20, 3] * .95, np.zeros(18)], .07, HO, 0, 6)
k.bone = 'tusk.L'; T = [(.8, 3.95, .5, .36), (1.25, 3.3, 1.9, .36), (1.42, 2.3, 3.3, .3), (1.25, 1.2, 4.5, .19), (.8, .15, 5.45, .01)]; k.seg(T, 9, B2, flare=.12, segs=11, tip=HO); k.lathe((.75, 4.1, .4), (.3, -.5, .8), [(-.2, .46), (.3, .46), (.35, .4), (.5, .3)], DK, 3, 14); k.bone = 'body'
# engine drums on the old axes
k.lathe((1.05, 5.278, -3.3), (0, 0, -1), [(0, .2), (.3, .62), (.7, .82), (.75, .9), (1.05, .9), (1.1, .8), (1.7, .8), (1.75, .89), (2.05, .89), (2.1, .78), (2.9, .74)], BZ, 0, 28)
for a in range(0, 360, 40): e = A([np.sin(np.radians(a)), np.cos(np.radians(a)), 0]); k.box(A([1.05, 5.278, -4.7]) + e * .83, (.2, .1, .9), HO, 0, R=rotm('z', -a), ch=.02)
k.nozzle((1.05, 5.278, -6.), (0, 0, -1), .68, 1.3, col=(.06, .05, .04), ring=HO, glow=(.3, 1., .82), segs=24)
# belly: machinery bay and lamps
for z in (1.6, .6, -.4, -1.4, -2.4): y = k.surf(np.interp(z, [-7.3, 5.3], [1, 0]), 180)[0][1]; k.box((0, y - .02, z), (.7, .16, .6), (.12, .1, .08), 1, mirror=False, ch=.03); k.box((.55, y + .06, z), (.07, .08, .4), (.3, 1, .8), 2, ch=0)
k.done()
