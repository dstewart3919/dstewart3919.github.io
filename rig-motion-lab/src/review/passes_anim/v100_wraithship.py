"""Wraith Ship: a white sea creature that flies. Eight crescent blades bend from root to tip and row in a wave, the long head sways, spines of light pulse."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim"); sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from _ships_anim import *
from _ships_anim import _c1
s = Ship('v100_wraithship'); sg = (('.L', 1), ('.R', -1)); both = lambda a, b: [x & y for x, y in zip(a, b)]
BLD = dict(crest=([(8.4, 16.5, 10), (13.4, 17.4, 5), (17, 21.6, -3), (18, 27.6, -11), (15.6, 34, -17)], [(8.8, 17.5, -5), (12.4, 19, -7), (15, 22.4, -10.4), (16.2, 27.8, -14), (15.6, 34, -17)]), sail=([(6.6, 18.4, -12), (9.8, 20.6, -19), (11.6, 25.6, -27), (10.8, 32, -34), (8.2, 38, -39)], [(4.6, 17.8, -25), (7, 20.4, -28), (9, 25.4, -32), (9.6, 31.6, -36), (8.2, 38, -39)]),
    fin=([(8.6, 13.6, 10), (13, 11.4, 6.4), (15.6, 7.4, 0), (15.4, 3.4, -6.4), (12.6, .3, -11)], [(8.4, 13, -4), (11.4, 11, -5.6), (13.4, 7.4, -7.4), (13.8, 3.6, -9.4), (12.6, .3, -11)]), keel=([(6.4, 13, -13), (9, 10.6, -17), (10.4, 6.6, -23), (9.4, 2.8, -29), (7, .3, -33)], [(5, 12, -23), (7, 10, -25), (8.6, 6.4, -28), (8.4, 2.8, -31), (7, .3, -33)]))
dy = 0.                                     # the hull was set on the floor after its pass: find the shift
lo = s.lohi[0][1]; AXB = {}
fine = lambda P: np.vstack([A(a) + (A(b) - A(a)) * u for a, b in zip(P, P[1:]) for u in np.linspace(0, 1, 9)])
for n, (Oe, In) in BLD.items():
    G = np.vstack([fine(Oe) * (1 - f) + fine(In) * f for f in np.linspace(0, 1, 9)]); C = (A(Oe) + A(In)) / 2
    for sf, q in sg:
        M = A([q, 1, 1]); tree = cKDTree(G * M); far = 1 if n in ('crest', 'sail') else -1; k = both(s.comp(lambda P: tree.query(P)[0] < 1.75, lambda c, up=n in ('crest', 'sail'): (np.abs(c[:, 0]) > 5.2) & ((c[:, 1] > 20.5) if up else (c[:, 1] < 11.4))), s.sel(bone='body')); print(n + sf, s.nt(k), end=' '); s.chain([n + sf, n + '.mid' + sf, n + '.tip' + sf], [C[0] * M, C[2] * M, C[3] * M, C[4] * M], k, w=3.2)
        AXB[n + sf] = unit((A(In[0]) - A(Oe[0])) * M), unit((A(In[2]) - A(Oe[2])) * M)
s.soft('head', s.sel(bone='body', fn=lambda P: P[:, 2] > 5), 'body', [0, 15.6, 6], [0, -.2, 1], 28)
def blades(f, stiff=1.):
    """f(name, t, lag): opening in degrees, positive: away from the middle line. The middle and the tip follow late and further."""
    tr = {}
    for n in BLD:
        up = n in ('crest', 'sail')
        for sf, q in sg:
            a0, a1 = AXB[n + sf]; sn = (1 if up else -1) * q                                      # turning about the root chord, outwards
            for m_, a, g, d in (('', a0, 1, 0), ('.mid', a1, .7 * stiff, .16), ('.tip', a1, .9 * stiff, .32)): tr[n + m_ + sf] = dict(rot=lambda t, n=n, a=a, g=g, d=d, sn=sn, q=q: aa(a, sn * g * np.asarray(f(n, t - d, q)).ravel()))
    return tr
ORD = dict(crest=0, fin=.12, sail=.25, keel=.37)
hd = lambda f: {'head': dict(rot=f)}
C = A([0, 14, 0]); pose = lambda r, m: {'body': dict(rot=r, move=about(C, r, m))}
# perched on the claws of its lower blades: only the upper ones stir, light runs through it
r = lambda t: wave(t, 9, .35, .1) * X
s.play('Idle', 9, {**blades(lambda n, t, q: (3.2 * np.sin(2 * np.pi * (t / 4.5 - ORD[n] + (.06 if q < 0 else 0))) + 2 * np.sin(2 * np.pi * (t / 9 + .2 + ORD[n]))) * (n in ('crest', 'sail'))), **hd(lambda t: wave(t, 9, 3.2) * Y + wave(t, 4.5, 1.3, .2) * X + wave(t, 9, 1.6, .3) * Z)}, fps=8, power=[(0, .3), (4.5, .5), (9, .3)], glow=[(0, 1), (2.2, 1.35), (4.5, .9), (6.7, 1.35), (9, 1)])
r = lambda t: wave(t, 6, 1.4, .1) * X + X + wave(t, 6, 2.2, .3) * Z
s.play('Glide', 6, {**pose(r, lambda t: (9 + wave(t, 6, 1.1)) * Y), **blades(lambda n, t, q: 7 + 5 * np.sin(2 * np.pi * (t / 3 - ORD[n])) + 1.5 * np.sin(2 * np.pi * t / 6 + (0 if q > 0 else 2))), **hd(lambda t: wave(t, 6, 2.6, .35) * Y - wave(t, 6, 2, .2) * X)}, fps=9, power=[(0, 1.4), (3, 1.6), (6, 1.4)], glow=[(0, 1.1), (1.5, 1.35), (3, 1.1), (4.5, 1.35), (6, 1.1)])
# rowing in place: slow open, hard close; the body rises on every stroke
beat = lambda u: np.interp(np.mod(u, 1), np.linspace(0, 1, 41), (lambda x: np.where(x < .62, _sm(x / .62), 1 - _sm((x - .62) / .38)))(np.linspace(0, 1, 41)))
_sm = lambda u: u * u * (3 - 2 * u)
lift = lambda t: wave(t, 2.4, 1., .30)
r = lambda t: -4 * X + wave(t, 2.4, 2., .1) * X
s.play('Wing Beat', 4.8, {**pose(r, lambda t: (12 + 1.3 * lift(t)) * Y + wave(t, 4.8, .6) * X), **blades(lambda n, t, q: -8 + 38 * beat(t / 2.4 - ORD[n] * .55), .8), **hd(lambda t: wave(t, 2.4, -3, .2) * X + wave(t, 4.8, 3) * Y)}, fps=14, power=[(0, 1), (1.6, 1.7), (2.4, 1), (4, 1.7), (4.8, 1)], glow=[(0, 1), (1.7, 1.7), (2.4, 1), (4.1, 1.7), (4.8, 1)])
# blades clap to the hull, it hangs dark for a breath, then everything bursts open with a scream of light
op = [(.3, 0), (1.5, -20), (2.7, -22), (2.95, 46, 'out'), (3.5, 38), (4.4, 40), (6, 0)]
r = lambda t: keys([(0, O), (1.5, (5, 0, 0)), (2.7, (6, 0, 0)), (3, (-9, 0, 0), 'out'), (4.4, (-6, 0, 0)), (6.2, O)], t) + pulse(t, 2.9, 4.4, .1, .4) * noise(t, 7, 1., 5, 26) * A([1, 1, 1])
s.play('Phantom Shriek', 7, {**pose(r, lambda t: keys([(0, O), (1.5, (0, 9, 0)), (2.7, (0, 8, -2)), (3, (0, 11, 3), 'out'), (4.4, (0, 10, 2)), (6.6, O)], t)), **blades(lambda n, t, q: val(op, t - ORD[n] * .4)[:, 0] * (.62 if n in ('fin', 'keel') else 1) + pulse(t, 2.95, 4.3, .1, .4)[:, 0] * 3 * np.sin(2 * np.pi * t * 6 + ORD[n] * 9)), **hd(lambda t: keys([(0, O), (1.6, (9, 0, 0)), (2.7, (11, 0, 0)), (3, (-13, 0, 0), 'out'), (4.3, (-10, 0, 0)), (5.6, (3, 0, 0)), (6.8, O)], t) + pulse(t, 2.95, 4.3, .1, .4) * wave(t, .7, 3) * Y)}, fps=13, loop=False, sound='roar', soundAt=2.85, power=[(0, .5), (1.4, .1), (2.8, .05), (3, 2), (4.4, 1.4), (7, .4)], glow=[(0, 1), (1.4, .25), (2.75, .15), (2.95, 3), (3.4, 1.6), (3.8, 2.6), (4.6, 1.2), (7, 1)])
# a dive on folded blades and a long pull-out
r = lambda t: keys([(0, O), (1.2, (-9, 0, 0)), (2.6, (13, 0, 10)), (3.6, (9, 0, -8)), (4.6, (-13, 0, 0)), (6, (-3, 0, 0)), (7.4, O)], t)
s.play('Dive', 8, {**pose(r, lambda t: keys([(0, O), (1.7, (0, 19, -5)), (2.4, (0, 18, -2)), (4, (0, 6.5, 11), 'io'), (5.4, (0, 12, 7)), (7.7, O)], t)), **blades(lambda n, t, q: val([(0, 0), (1, 24), (1.9, -16), (3.4, -18), (4.2, 34, 'back'), (5.6, 14), (7.4, 0)], t - ORD[n] * .7)[:, 0]), **hd(lambda t: keys([(0, O), (1.2, (6, 0, 0)), (2.2, (9, 4, 0)), (3.6, (-10, -4, 0)), (5, (-4, 0, 0)), (7, O)], t))}, fps=9, loop=False, sound='whoosh', soundAt=2.1, power=[(0, .4), (1, 1.7), (2, .5), (3.6, .7), (4.2, 2), (5.6, 1.2), (8, .4)], glow=[(0, 1), (1.2, 1.6), (2.4, .7), (4.2, 2), (6, 1.1), (8, 1)])
hg = [(0, 0), (1.3, 0), (2.8, 5, 'in'), (6, 18, 'out'), (8, 18.4), (11.8, 1.8), (12.8, .1, 'out'), (13.3, .5), (14, 0)]; w = lambda t: pulse(t, 1.4, 13, 1.6, 2)
r = lambda t: keys([(0, O), (1.5, O), (3, (-7, 0, 0)), (6, (-3, 0, 0)), (8.4, (3, 0, 0)), (11, (-5, 0, 0)), (13, O)], t) + w(t) * noise(t, 14.5, 1.4, 4, 5) * Z
s.play('Take Off And Landing', 14.5, {**pose(r, lambda t: val(hg, t) * Y), **blades(lambda n, t, q: w(t)[:, 0] * (12 + 13 * np.sin(2 * np.pi * (t / 2.4 - ORD[n]))) + (n in ('crest', 'sail')) * 10 * pulse(t, .1, 2, .7, .6)[:, 0]), **hd(lambda t: keys([(0, O), (1.2, (-3, 0, 0)), (3, (-6, 0, 0)), (8, (4, 0, 0)), (11.4, (5, 0, 0)), (13.6, O)], t) + w(t) * wave(t, 2.9, 2.4) * Y)}, fps=9, loop=False, sound="whoosh", soundAt=1.5, power=[(0, .3), (1.2, 1), (2.4, 1.9), (6, 1.7), (8.4, 1), (10.6, .8), (12, 1.4), (13.4, .5), (14.5, .3)], glow=[(0, 1), (1.4, 1.9), (4, 1.3), (8, 1.1), (11.8, 1.6), (14.5, 1)])
s.order('Display', 'Idle', 'Glide', 'Wing Beat', 'Dive', 'Phantom Shriek', 'Take Off And Landing'); s.done(runs=True)
