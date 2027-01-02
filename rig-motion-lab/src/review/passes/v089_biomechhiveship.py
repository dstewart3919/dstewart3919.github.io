"""Biomech Hive Ship: smeared snout and belly blob are gone: a hunched bone carapace of overlapping scutes, rows of lit brood cells in thick
rims down each flank, a ribbed dark underbelly with brood sacs, curved horns, walking claws, mandibles and trailing talons (old bones)."""
from ships_kit import *
m = Model('v089_biomechhiveship'); k = Kit(m, seed=89, tile=17, mtile=9, q=80, texf=crackle, tex=dict(cells=90, grime=.55, contrast=.08, ink=.75, pits=420), texm=crackle, mech=dict(n=512, cells=60, ink=.8, pits=160, grime=.6), lcol=(.35, 1., .12), rough=.62, metal=.04, normal=.9, ecol=(.22, 1., .06), eg=.8, lg=1.2)
BN, B2, B3, FL, F2, HO = (.56, .48, .33), (.44, .36, .235), (.3, .235, .145), (.075, .062, .04), (.13, .105, .065), (.6, .53, .38); GR = (.3, .75, .1)
bio = k.newmat('Brood glow', .25, 0, (.25, 1., .06), .5)
k.path([(38.5, 8.6, .4, .5, .4), (33, 11.6, 3.2, 3.6, 3.), (24, 17, 6.8, 6.8, 6.4), (12, 22, 10.6, 9.6, 9.6), (-2, 24.2, 12.6, 11, 11), (-14, 23.4, 12, 10.4, 10.6), (-25, 20.6, 8.8, 8, 8.4), (-34, 17.6, 4.4, 4.4, 4.4), (-39.5, 16, .3, .3, .3)])
sk = lambda p, t, a: B2 if np.sin(a * .16 + t * 9) * np.sin(t * 34) > .55 else B3 if a < 3.5 else None
E = list(np.linspace(.02, .99, 15)); k.shells(E, 0, 74, BN, colfn=sk, flare=.05, lip=.03, na=18, nt=4, scal=.1, over=.16)
k.shells(E[::2] + [.995], 112, 180, FL, 1, colfn=lambda p, t, a: F2 if int(a / 9) % 2 else FL, flare=.02, lip=.02, na=14, nt=4)
k.shells([.04, .3, .56, .8, .985], 70, 116, FL, 1, colfn=lambda p, t, a: F2 if int(t * 40) % 2 else FL, flare=.0, lip=.01, na=8, nt=9)
# flank frame and brood cells
for a, w in ((75, 1.05), (113, .95)): k.strake([(.05, a, .15), (.2, a, w * .8), (.5, a, w * 1.2), (.8, a, w * .8), (.97, a, .12)], BN, 1.1, n=48)
T = (.16, .27, .385, .505, .625, .735, .835)
for i, t in enumerate(T):
    r = (1.5, 2.3, 3., 3.3, 3., 2.3, 1.5)[i]; k.pod(t, 93.5, r * .92, r * 1.12, bio, GR, B2, bulge=.62, out=.35, tilt=(-1) ** i * 9)
    if i: q = (T[i - 1] + t) / 2; k.strake([(q - .02, 74, .5), (q + .01, 94, .62), (q - .01, 114, .5)], BN, 1.3, n=12)
for t, a, r in ((.24, 55, 1.0), (.36, 58, 1.25), (.36, 40, .75), (.5, 57, 1.3), (.5, 38, .85), (.64, 56, 1.1), (.64, 38, .7), (.77, 54, .8)): k.pod(t, a, r, r * 1.2, bio, GR, B3, bulge=.5, out=.75)
for t, a, r in ((.3, 140, 1.5), (.42, 134, 1.7), (.54, 142, 1.7), (.66, 136, 1.5), (.36, 164, 1.2), (.48, 166, 1.4), (.6, 164, 1.2)): k.pod(t, a, r, r * 1.1, bio, GR, F2, bulge=1., out=.25, seg=16)
for t in (.2, .3, .42, .54, .66, .78): k.strake([(t, 114, .5), (t + .01, 146, .55), (t, 179, .35)], B2, 1., n=14)
# horns: spine row, shoulder row, crown pair
for i, t in enumerate(np.linspace(.1, .9, 13)):
    s = 2.4 + 6.4 * np.sin(np.pi * (i + 1.6) / 15) ** 1.3; p, n = k.surf(t, 0); b = A([0, 0, -1.]); k.seg([(*(p - n * .8 + b * -.3 * s), s * .3), (*(p + n * s * .4), s * .22), (*(p + n * s * .78 + b * s * .35), s * .12), (*(p + n * s * .98 + b * s * .85), .03)], 4, B2, tip=HO, flare=.14, segs=9, sec=(.62, 1.15), up=(1, 0, 0), mirror=False)
for i, t in enumerate((.26, .4, .54, .68, .81)):
    s = (3.6, 5, 5.6, 5, 3.6)[i]; p, n = k.surf(t, 66); b = A([.15, .1, -1.]); k.seg([(*(p - n * .7), s * .26), (*(p + n * s * .45 + b * s * .12), s * .19), (*(p + n * s * .8 + b * s * .5), s * .1), (*(p + n * s * .92 + b * s * .95), .03)], 4, B2, tip=HO, flare=.14, segs=9)
p, n = k.surf(.6, 44); k.seg([(*(p - n * 1.4), 2.3), (*(p + n * 3.4 + [1.2, .6, -2]), 1.9), (*(p + n * 7 + [2.8, 4, -6.5]), 1.2), (*(p + n * 8 + [2.2, 9.6, -11]), .05)], 7, BN, tip=HO, flare=.12, segs=13); k.lathe(p + n * .1, n, [(-.4, 3.1), (.4, 3), (1, 2.4), (1.1, 2)], B3, 0, 18)
# walking claws, front and rear, to the floor
for P, r in (([(7.4, 15, 14), (12.4, 14.4, 17), (14.6, 9, 18), (12.6, 3.6, 14.6), (9.6, .1, 9)], 2.3), ([(8, 14.4, -3), (13.4, 12.6, -3.6), (15.2, 7.4, -5), (13.2, 2.6, -9), (10.4, .1, -14)], 2.2)):
    k.seg([(*q, r * f) for q, f in zip(P, (1.15, 1.2, .9, .55, .02))], 9, BN, tip=HO, flare=.13, segs=13); k.lathe(P[1], unit(A([.4, 1, .1])), [(-r * 1.1, r * .5), (-r * .9, r * 1.1), (r * .9, r * 1.1), (r * 1.2, r * .4)], B3, 0, 16); q = A(P[1]) * .4 + A(P[2]) * .6; k.cell(q + [r * .95, .3, 0], A([1, .25, 0]) / 1.03, A([0, 0, 1.]), A([-.25, 1, 0]) / 1.03, r * .42, r * .62, bio, GR, B3, seg=14)
    s = A(P[3]); k.tube([s, s + [-1.6, -.5, 2.2], s + [-2.8, -1.6, 3.6]], [r * .3, r * .2, .03], HO, 0, 8)
# mandibles
k.bone = 'mandible.L'; k.seg([(2.4, 11.2, 30, 1.5), (4.8, 9.6, 33.4, 1.5), (5.2, 6.6, 36.8, 1.1), (3.6, 3.8, 38.8, .6), (1.7, 2.6, 39.4, .03)], 7, BN, tip=HO, flare=.13, segs=11); k.lathe((3.2, 9.9, 31), (1, -.2, .5), [(-.8, 1.2), (0, 1.9), (1, 1.9), (1.7, 1.2)], B3, 0, 14); k.seg([(1.6, 9.8, 32, .8), (2.6, 7.8, 34.6, .7), (2.2, 5.8, 36.2, .4), (1.1, 4.9, 36.8, .02)], 5, B2, tip=HO, segs=9)
# trailing talons
k.bone = 'claw.L'; k.seg([(6.8, 16, -10, 2.4), (10.6, 15, -17, 2.3), (12, 12.2, -25, 1.8), (11, 8.6, -33, 1.1), (8.6, 5.8, -39, .04)], 9, BN, tip=HO, flare=.12, segs=13); k.seg([(5.4, 13, -8, 1.8), (8, 10.6, -14, 1.7), (8.4, 7.2, -21, 1.2), (6.6, 4, -28, .04)], 7, B2, tip=HO, flare=.12, segs=11); k.lathe((7, 14.7, -9.4), (1, 0, -.6), [(-1, 2.2), (.4, 2.9), (1.4, 2.7), (2, 2)], B3, 0, 18)
for z, x, y in ((-20, 12.7, 13.8), (-27, 12.2, 11)): k.cell(A([x + 1., y, z]), A([.98, .2, 0]), A([0, 0, 1.]), A([-.2, .98, 0]), 1.5, .75, bio, GR, B3, seg=14)
k.bone = 'body'
# drive vents at the tail: grown throats
for a in (52, 118): p, n = k.surf(.84, a, .5); p = p - A([0, 0, 1.5]); k.lathe(p, (.12, 0, -1), [(-3, 1.2), (0, 2.1), (3, 2.2), (3.6, 1.9), (3.4, 1.5), (1, 1.2)], B2, 0, 18); k.lathe(p + [0, 0, -1.1], (.12, 0, -1), [(0, 1.25), (.5, .7), (.7, 0)], GR, bio, 14); k.nozfx(p + A([.4, 0, -3.5]), (0, 0, -1), 1.3, (.45, 1., .25), 5)
k.done()
