"""Hive Drone Fighter: six legs with real knees that keep their feet planted, wing cases that open, two pairs of buzzing wings under them, mandibles, a pupil."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim"); sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from _ships_anim import *
s = Ship('v060_hivedronefighter'); al = lambda P: np.ones(len(P), bool)
KN = {'1': ((4.85, 2.95, 6.41), (5.6, .02, 6.8)), '2': ((5.55, 2.95, 1.354), (6.3, .02, 1.354)), '3': ((4.75, 2.95, -4.417), (5.5, .02, -4.82))}; LEG = {}
for i, (kn, ft) in KN.items():
    for sf, q in (('L', 1), ('R', -1)):
        b = f'leg.{sf}{i}'; H = s.pivot(b); K, F = A(kn) * [q, 1, 1], A(ft) * [q, 1, 1]; s.bone(f'shin.{sf}{i}', b, K); d = unit((K - H) * [1, 0, 1]); k = s.comp(al, lambda c: ((c - K) @ d > .12) | ((np.linalg.norm(c - K, axis=1) < .3) & (np.abs((c - K) @ d) < .2)) | (c[:, 1] < 2.2)); own = s.sel(bone=b); s.rig([a & o for a, o in zip(k, own)], f'shin.{sf}{i}'); LEG[sf + i] = (b, f'shin.{sf}{i}', H, K, F)
hull = s.sel(bone='body')
# wing cases: everything on the back behind the shoulder, split on the centre line
cs = [a & b for a, b in zip(s.comp(al, lambda c: (c[:, 1] > 3.3) & (c[:, 2] < 1.45)), hull)]
for sf, q in (('.L', 1), ('.R', -1)): s.bone('case' + sf, 'body', [q * .5, 5.5, 1.5]); s.split('case' + sf, cs, lambda c, q=q: (c[:, 0] * q >= 0))
for n, lo in (('jaw', lambda c: (np.abs(c[:, 0]) > .6) & (np.abs(c[:, 0]) < 1.15) & (c[:, 1] < 2.6) & (c[:, 2] > 5.5)), ('palp', lambda c: (np.abs(c[:, 0]) > .2) & (np.abs(c[:, 0]) < .55) & (c[:, 1] < 2.25) & (c[:, 2] > 5.6))):
    for sf, q in (('.L', 1), ('.R', -1)): s.bone(n + sf, 'body', A([.8 * q, 2.65, 5.6]) if n == 'jaw' else A([.36 * q, 2.25, 5.65])); s.rig([a & b for a, b in zip(s.comp(al, lambda c, q=q, lo=lo: lo(c) & (c[:, 0] * q > 0)), s.sel(bone='body'))], n + sf)
s.bone('pupil', 'body', [0, 3, 6.42]); s.rig([a & b for a, b in zip(s.comp(al, lambda c: (np.abs(c[:, 0]) < .1) & (np.abs(c[:, 1] - 3) < .1) & (c[:, 2] > 6.3)), s.sel(mat='Sculpt r0.08*'))], 'pupil')
# what the cases hide: a dark ribbed abdomen and four folded wings
cy = lambda z: np.interp(z, [-5.9, -4.6, -2.4, 0, 2.2], [3.25, 3.42, 3.75, 3.9, 3.9]); rz = lambda z: np.interp(z, [-5.9, -4.8, -2.4, 0, 1.6, 2.2], [.2, 1.25, 2.4, 2.85, 2.5, .3]); zs = np.linspace(2.2, -5.9, 19); th = np.linspace(0, 2 * np.pi, 18, endpoint=False); V, F = [], []
for i, z in enumerate(zs): r = rz(z) * (1 if i % 2 else .94); V.append(np.c_[np.sin(th) * r, cy(z) + np.cos(th) * r * .42, z + 0 * th])
for i in range(len(zs) - 1): a = np.arange(18); b = (a + 1) % 18; F += [np.c_[i * 18 + a, i * 18 + b, (i + 1) * 18 + b], np.c_[i * 18 + a, (i + 1) * 18 + b, (i + 1) * 18 + a]]
s.add(np.vstack(V), np.vstack(F)[:, ::-1], bone='body', color=(.03, .022, .045), rough=.35, metal=.3)
for z in (.6, -.6, -1.8, -3): s.box([0, cy(z) + rz(z) * .415, z], [1.1, .08, .3], bev=.03, bone='body', color=(.4, .2, .9), glow=(.4, .12, 1.), rough=.4, metal=0, wear=0)
film = s.newmat('Wing film', .2, 0, (.1, .035, .25), .5)
for w, (dy, L, W_) in enumerate(((.16, 6.1, 1.35), (.07, 4.8, 1.2))):
    o = A([.42, 0, 1. - w * .5]); s.bone(f'fan{w}.L', 'body', o + [0, 5.05 + dy, 0]); s.bone(f'fan{w}.R', 'body', (o + [0, 5.05 + dy, 0]) * [-1, 1, 1]); u = A([(0, 0), (.35, .12), (.8, .45), (1, .8), (.93, .98), (.72, 1), (.4, .72), (.12, .28)]); P = []
    for a, b in u: z = o[2] - a * L; P.append([o[0] - .3 + (b * W_), max(cy(z) + rz(z) * .43, 0) + dy, z])
    P = A(P); c = P.mean(0); n = len(P); VV = np.vstack([P, c]); FF = np.array([[n, i, (i + 1) % n] for i in range(n)]); FF = np.vstack([FF, FF[:, ::-1] + n + 1]); s.add(np.vstack([VV, VV - [0, .012, 0]]), FF, bone=f'fan{w}.L', mat=film, color=(.35, .22, .6), wear=0); s.add(np.vstack([VV, VV - [0, .012, 0]]) * [-1, 1, 1], FF[:, ::-1], bone=f'fan{w}.R', mat=film, color=(.35, .22, .6), wear=0)
    s.tube(P[:4], [.05, .04, .03, .015], segs=6, bone=f'fan{w}.L', mirror=True, color=(.12, .1, .14), rough=.4, metal=.5)
s.beam((0, 3.45, -.5), 5.2, .15, (.4, .08, 1.), 2.8)
sg = (('.L', 1), ('.R', -1))
def cases(f):
    """f(t): 0 shut .. 1 open: they lift, then swing out."""
    return {'case' + sf: dict(rot=lambda t, q=q: np.c_[30 * f(t)[:, 0], -40 * q * f(t)[:, 0], -24 * q * f(t)[:, 0]]) for sf, q in sg}
def fans(f, hz=7.):
    """f(t): 0 folded .. 1 out and beating."""
    return {f'fan{w}{sf}': dict(rot=lambda t, q=q, w=w: eul(tw(Z, q * f(t)[:, 0] * (-3 + 25 * np.sin(2 * np.pi * (hz * t + .12 * w)))) * tw(Y, -q * (92 - 22 * w) * f(t)[:, 0]) * tw(X, f(t)[:, 0] * (-10 + 14 * np.cos(2 * np.pi * hz * t))))) for w in (0, 1) for sf, q in sg}
def mouth(f, g=None): g = g or f; return {**{'jaw' + sf: dict(rot=lambda t, q=q: q * f(t) * Y) for sf, q in sg}, **{'palp' + sf: dict(rot=lambda t, q=q: q * g(t) * Y * .8 - np.abs(g(t)) * X * .4) for sf, q in sg}}
pup = lambda f: {'pupil': dict(scale=lambda t: np.c_[1 + f(t)[:, 0], 1 - .15 * f(t)[:, 0], np.ones(len(t))])}
CH = A([0, 3.4, 0]); plant = lambda n, F, body: (lambda t: np.tile(F, (len(t), 1)))
def pose(rot, mv, foot=plant, C=CH): m = about(C, rot, mv); return {'body': dict(rot=rot, move=m), **stand(LEG, rot, m, foot)}
ORD = {'L1': 0, 'R2': .02, 'L3': .04, 'R1': .5, 'L2': .52, 'R3': .54}
# rest: breathing, looking about, one foreleg taps the ground
r = lambda t: wave(t, 8, .9, .1) * X + wave(t, 8, 1.6, .3) * Y + wave(t, 4, .5) * Z; tap = lambda t: pulse(t, 2.6, 3.4, .35, .3) + .8 * pulse(t, 3.5, 4.1, .25, .25)
s.play('Idle', 8, fps=14, tracks={**pose(r, lambda t: (wave(t, 4, .07) - .05) * Y + wave(t, 8, .06) * X, lambda n, F, b: (lambda t: F + (tap(t) * A([-.3, .75, .5]) if n == 'L1' else 0 * t[:, None]))), **mouth(lambda t: wave(t, 2, 5) + wave(t, 8, 4, .2), lambda t: wave(t, 1, 8)), **cases(lambda t: .015 + .015 * wave(t, 4, 1, .2)), **pup(lambda t: .25 * wave(t, 8, 1) + .3 * pulse(t, 2.4, 4.4, .3, .5))}, power=0, glow=[(0, 1), (2, 1.2), (4, 1), (6, 1.2), (8, 1)])
# tripod walk; the body leads over the feet that stand
T, S, DU = 1.4, 2.3, .56; r = lambda t: np.c_[wave(t, T / 2, .9, .1)[:, 0], wave(t, T, 1.6, .05)[:, 0], wave(t, T, 1.8, .2)[:, 0]]
s.play('Walk', T, fps=24, tracks={**pose(r, lambda t: (wave(t, T / 2, .09) - .02) * Y + wave(t, T, .12, .25) * X, lambda n, F, b: (lambda t: F + step(t, T, S, ORD[n], DU, .85))), **mouth(lambda t: wave(t, T, 5)), **cases(lambda t: .02 + .015 * wave(t, T / 2, 1))}, speed=S / (DU * T), power=0, glow=[(0, 1), (.7, 1.15), (1.4, 1)])
r = lambda t: keys([(0, O), (1, (4, 16, 0)), (1.8, (5, 18, 0)), (2.3, (2, 9, 0)), (3.4, (-7, -13, 0)), (4.6, (4, -18, 0)), (5.2, (4, -16, 0)), (6.6, O)], t) + pulse(t, .5, 6, .6, .6) * noise(t, 7, .5, 3, 7) * A([1, .6, .3])
s.play('Scan', 7, fps=16, tracks={**pose(r, lambda t: keys([(0, O), (1, (0, -.3, .3)), (3.4, (0, .25, 0)), (4.8, (0, -.35, .2)), (6.6, O)], t)), **mouth(lambda t: 10 * pulse(t, 1, 5.4, .4, .6) + pulse(t, 1, 5.4, .4, .6) * wave(t, .5, 4)), **pup(lambda t: keys([(0, O), (.8, (2.2, 0, 0)), (1.6, (-.5, 0, 0)), (2.6, (1.4, 0, 0)), (4.4, (-.6, 0, 0)), (5, (1.8, 0, 0)), (6.6, O)], t))}, loop=False, sound='servo', soundAt=.4, power=0, glow=[(0, 1), (1, 1.7), (2, 1.2), (3.4, 1.8), (5, 1.3), (7, 1)])
# rears up on the hind legs, forelegs high, cases half open and rattling, then drops hard
up = lambda t: val([(.2, -.12), (.5, -.14), (1.2, 1, 'back'), (3.7, 1), (4.05, -.25, 'in'), (4.5, .06), (5, 0)], t) * ramp(t, 0, .3)
def fore(n, F, b):
    q = 1 if n[0] == 'L' else -1; k = {'1': 1., '2': .0, '3': 0}[n[1]]; w = lambda t: k * val([(.7, 0), (1.3, 1), (3.65, 1), (4.02, 0, 'in')], t); hi = b(A([q * 6.2, 5.2, 9.]))
    return lambda t: F * (1 - w(t)) + (hi(t) + (A([q * .5, 1, .2]) * wave(t, .62, .5, .0 if q > 0 else .4))) * w(t)
r = lambda t: -13 * up(t) * X + pulse(t, 1.2, 3.8, .3, .2) * noise(t, 5.4, 1.4, 5, 14) * Y
s.play('Threat Display', 5.4, fps=15, tracks={**pose(r, lambda t: up(t) * A([0, .75, -.7]), fore, A([0, 3, -3.4])), **cases(lambda t: .62 * val([(.6, 0), (1.3, 1, 'back'), (3.7, 1), (4.2, 0)], t) + pulse(t, 1.2, 3.8, .2, .3) * wave(t, .11, .05)), **mouth(lambda t: 26 * val([(.5, 0), (1.1, 1, 'back'), (3.8, 1), (4, -.2, 'in'), (4.5, 0)], t) + pulse(t, 1.2, 3.7, .2, .2) * wave(t, .22, 7)), **pup(lambda t: -.55 * pulse(t, .8, 4.2, .3, .5))}, loop=False, sound='roar', soundAt=1.05, power=0, glow=[(0, 1), (.8, .7), (1.2, 2.2), (3.6, 1.8), (4.1, .8), (5.4, 1)])
F0 = 2.; r = lambda t: keys([(0, O), (1.4, (3, 0, 0)), (F0, (4, 0, 0)), (F0 + .08, (-6, 0, 0), 'out'), (F0 + .8, (-1, 0, 0)), (F0 + 1.4, O)], t) + pulse(t, .8, F0, .8, .05) * noise(t, 4.4, .6, 2, 20) * A([1, 1, 1])
bm = s.beamed(F0, 6.5, .45); s.play('Eye Beam', 4.4, fps=17, tracks={**pose(r, lambda t: keys([(0, O), (1.4, (0, -.35, .3)), (F0, (0, -.4, .35)), (F0 + .08, (0, -.1, -.45), 'out'), (F0 + .9, (0, .05, 0)), (F0 + 1.6, O)], t)), **bm, **mouth(lambda t: 24 * val([(.5, 0), (1.4, 1), (F0 + .6, 1), (F0 + 1.3, 0)], t)), **pup(lambda t: keys([(.2, O), (1.6, (-.75, 0, 0)), (F0, (-.8, 0, 0)), (F0 + .05, (3, 0, 0), 'out'), (F0 + .7, (2, 0, 0)), (F0 + 1.8, O)], t))}, loop=False, sound='zap', soundAt=F0, power=0, glow=[(0, 1), (.7, .6), (1.9, 2.6), (2.05, 3), (2.6, .5), (3.6, .8), (4.4, 1)])
TK = {'1': (3.6, 1.2, 4.2), '2': (4., .9, -.8), '3': (3.3, 1.1, -7.)}
def fold(w): return lambda n, F, b: (lambda t: F * (1 - w(t)) + b(A(TK[n[1]]) * [1 if n[0] == 'L' else -1, 1, 1])(t) * w(t))
r = lambda t: (4 + wave(t, 3, .7)) * X + wave(t, 3, 1.6, .2) * Z; one = lambda t: 1 + 0 * t[:, None]
s.play('Fly', 3, {**pose(r, lambda t: (3.4 + wave(t, 3, .18) + wave(t, 1, .05)) * Y, lambda n, F, b: (lambda t: b(A(TK[n[1]]) * [1 if n[0] == 'L' else -1, 1, 1])(t) + wave(t, 3, .14, int(n[1]) * .2) * Y - wave(t, 1.5, .08, int(n[1]) * .3) * Z)), **cases(lambda t: .95 + wave(t, 1, .03)), **fans(one), **mouth(lambda t: wave(t, 1.5, 4))}, fps=30, power=0, glow=1.25)
hg = [(0, 0), (.9, -.7), (1.25, -.75), (1.6, .5, 'in'), (3.2, 3.2, 'out'), (4.6, 3.4), (6.2, .5), (6.6, -.55, 'out'), (7.1, .12), (7.6, 0)]; w = lambda t: val([(1.75, 0), (2.8, 1), (4.4, 1), (5.7, 0)], t); r = lambda t: keys([(0, O), (1, (3, 0, 0)), (1.6, (-10, 0, 0)), (2.8, (2, 0, 0)), (4.6, (-3, 0, 2)), (5.8, (-7, 0, 0)), (6.6, (3, 0, 0)), (7.4, O)], t) + w(t) * noise(t, 8, 1., 4, 7) * Z
s.play('Take Off And Landing', 8, {**pose(r, lambda t: val(hg, t) * Y, fold(w)), **cases(lambda t: val([(.2, 0), (.9, 1, 'back'), (6.5, 1), (7.4, 0)], t)), **fans(lambda t: val([(.7, 0), (1.2, 1), (6.3, 1), (6.9, 0)], t)), **mouth(lambda t: 8 * pulse(t, .4, 7, .4, .6))}, loop=False, fps=28, sound='whoosh', soundAt=1.2, power=0, glow=[(0, 1), (.8, 1.6), (4, 1.3), (6.4, 1.5), (8, 1)])
s.drop('Take Off'); s.order('Display', 'Idle', 'Walk', 'Scan', 'Threat Display', 'Eye Beam', 'Fly', 'Take Off And Landing'); s.done(runs=True)
