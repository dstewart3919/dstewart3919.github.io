"""Biomech Hive Ship: a walking animal. Four claw legs bend and stay planted, the head sways on a soft neck, mandibles bite, talons curl, brood cells
throb with something turning inside, the spine horns bristle."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim"); sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from _ships_anim import *
from _ships_anim import _c1
from ships_kit import Kit
s = Ship('v089_biomechhiveship'); al = lambda P: np.ones(len(P), bool); sg = (('.L', 1), ('.R', -1)); both = lambda a, b: [x & y for x, y in zip(a, b)]
k = Kit.__new__(Kit); k.path([(38.5, 8.6, .4, .5, .4), (33, 11.6, 3.2, 3.6, 3.), (24, 17, 6.8, 6.8, 6.4), (12, 22, 10.6, 9.6, 9.6), (-2, 24.2, 12.6, 11, 11), (-14, 23.4, 12, 10.4, 10.6), (-25, 20.6, 8.8, 8, 8.4), (-34, 17.6, 4.4, 4.4, 4.4), (-39.5, 16, .3, .3, .3)])
# legs: bent plates, a bone at the hip, one at the knee, one at the claw's hook
LEG = {}
for n, P in (('F', [(7.4, 15, 14), (12.4, 14.4, 17), (14.6, 9, 18), (12.6, 3.6, 14.6), (9.6, .1, 9)]), ('B', [(8, 14.4, -3), (13.4, 12.6, -3.6), (15.2, 7.4, -5), (13.2, 2.6, -9), (10.4, .1, -14)])):
    for sf, q in sg:
        M = A([q, 1, 1]); Q = A(P) * M; c = both(s.near(Q, [2.2, 3.3, 3.2, 3.6, 3.6], lo=lambda c, q=q: (c[:, 0] * q > 9.2) & (c[:, 1] < 16.8)), s.sel(bone='body')); s.chain([f'hip{n}{sf}', f'shank{n}{sf}'], [Q[0], Q[2], Q[4]], c, w=2.6); LEG[n + sf] = (f'hip{n}{sf}', f'shank{n}{sf}', Q[0], Q[2], Q[4])
# brood cells: skin and light swell, the thing inside turns
CELL = []
for i, t in enumerate((.27, .385, .505, .625, .735)):
    r = (2.3, 3., 3.3, 3., 2.3)[i]; p, nn = k.surf(t, 93.5, .35)
    for sf, q in sg:
        M = A([q, 1, 1]); c = s.comp(lambda P: np.linalg.norm(P - p * M, axis=1) < r * 1.25); s.bone(f'cell{i}{sf}', 'body', p * M); s.bone(f'young{i}{sf}', f'cell{i}{sf}', (p + nn * r * .2) * M); s.rig(both(c, [a | b for a, b in zip(s.sel(mat='Wet membrane'), s.sel(mat='Light*breathe*'))]), f'cell{i}{sf}'); s.rig(both(c, s.sel(mat='Sculpt r0.35*')), f'young{i}{sf}'); CELL.append((i, sf, q, nn * M))
# spine horns
HN = []
for i, t in enumerate(np.linspace(.1, .9, 13)):
    h = 2.4 + 6.4 * np.sin(np.pi * (i + 1.6) / 15) ** 1.3; p, nn = k.surf(t, 0); C = p + nn * h * .5 - Z * h * .15; HN.append((f'spine{i}', p, C, h))
HC = A([c for _, _, c, _ in HN]); hs = both(s.comp(al, lambda c: (np.abs(c[:, 0]) < .8) & (np.linalg.norm(c[:, None] - HC[None], axis=2).min(1) < 3.4) & (c[:, 1] > np.interp(c[:, 2], HC[::-1, 2], HC[::-1, 1] - 1.6))), s.sel(bone='body', mat='Hull*'))
for j, (n, p, C, h) in enumerate(HN): s.bone(n, 'body', p); m = both(hs, s.comp(al, lambda c, j=j: np.argmin(np.linalg.norm(c[:, None] - HC[None], axis=2), 1) == j)); s.rig(m, n); print('  ', n, s.nt(m), end='')
print()
for n, a, L in (('mandible', (-.25, -.85, .45), 7), ('claw', (-.2, -.45, -.87), 15)):
    for sf, q in sg: P0 = A({'mandible': (5.2, 6.8, 36.4), 'claw': (11.6, 11.8, -23)}[n]) * [q, 1, 1]; s.soft(n + '.tip' + sf, s.sel(bone=n + sf), n + sf, P0, A(a) * [q, 1, 1], L, start=-2)
# neck: everything of the front bends; the mandibles hang on it
s.soft('head', s.sel(bone='body', fn=lambda P: P[:, 2] > 12), 'body', [0, 21, 12], [0, -.25, .97], 17)
for sf, q in sg: s.reparent('mandible' + sf, 'head')
CH = A([0, 17, 0]); plant = lambda n, F, body: (lambda t: np.tile(F, (len(t), 1)))
def pose(rot, mv, foot=plant, C=CH): m = about(C, rot, mv); return {'body': dict(rot=rot, move=m), **stand(LEG, rot, m, foot)}
def jaws(f):
    return {n + sf: dict(rot=lambda t, q=q, g=g, d=d: np.c_[-.5 * np.abs(f(t - d)[:, 0]), q * f(t - d)[:, 0], 0 * t] * g) for n, g, d in (('mandible', 1, 0), ('mandible.tip', .7, .08)) for sf, q in sg}
def talons(f): return {n + sf: dict(rot=lambda t, q=q, g=g, d=d, h=h: np.c_[f(t - d, h)[:, 0] * .6, -q * f(t - d, h)[:, 0], 0 * t] * g) for n, g, d in (('claw', 1, 0), ('claw.tip', 1.5, .35)) for sf, q, h in (('.L', 1, 0), ('.R', -1, .5))}
def cells(D, a=.06, per=3): return {**{f'cell{i}{sf}': dict(scale=lambda t, i=i, q=q: 1 + (wave(t, D / per, a, .13 * i + (.3 if q < 0 else 0)) + wave(t, D / per / 2, a * .45, .13 * i + .1)) * [.7, 1, 1]) for i, sf, q, nn in CELL}, **{f'young{i}{sf}': dict(rot=lambda t, i=i, nn=nn: aa(nn, (wave(t, D, 38, .21 * i) + wave(t, D / 2, 16, .4 * i))[:, 0])) for i, sf, q, nn in CELL}}
bris = lambda f: {n: dict(rot=lambda t, j=j: f(t, j) * X) for j, (n, *_) in enumerate(HN)}
gl = lambda D, a=.25: [(0, 1), (D * .2, 1 + a), (D * .5, 1 - a * .4), (D * .7, 1 + a), (D, 1)]
r = lambda t: wave(t, 9, .7, .1) * X + wave(t, 9, .9, .35) * Z + wave(t, 9, .8, .6) * Y
s.play('Idle', 9, {**pose(r, lambda t: (wave(t, 4.5, .28) - .2) * Y + wave(t, 9, .3) * X), 'head': dict(rot=lambda t: wave(t, 9, 3, .15) * Y + wave(t, 4.5, 1.4, .3) * X + wave(t, 9, 1.4, .5) * Z), **jaws(lambda t: wave(t, 4.5, 5) + wave(t, 1.5, 1.6)), **talons(lambda t, h: wave(t, 9, 4, h * .5)), **cells(9), **bris(lambda t, j: 1.6 * wave(t, 4.5, 1, -j * .05))}, fps=12, power=[(0, .3), (4, .45), (9, .3)], glow=gl(9))
# heavy four-beat walk: one foot in the air at a time, the hull rolls over the standing side, the head counters
T, S, DU = 4.8, 9.5, .74; PH = {'F.L': 0, 'B.R': .26, 'F.R': .5, 'B.L': .76}
r = lambda t: wave(t, T / 2, 1., .1) * X + wave(t, T, 2.2, .15) * Z + wave(t, T, 2., .05) * Y
s.play('Walk', T, {**pose(r, lambda t: (wave(t, T / 2, .5, .1) - .5) * Y + wave(t, T, .9, .4) * X, lambda n, F, b: (lambda t: F + step(t, T, S, PH[n], DU, 3.4))), 'head': dict(rot=lambda t: wave(t, T, -3.4, .1) * Y + wave(t, T / 2, 1.8, .3) * X), **jaws(lambda t: wave(t, T / 2, 3.5)), **talons(lambda t, h: 3 + wave(t, T, 5, h)), **cells(T, .05, 2), **bris(lambda t, j: 2 * wave(t, T / 2, 1, -j * .06))}, fps=16, speed=S / (DU * T), power=.35, glow=gl(T, .15))
bt = [(1.3, 0), (1.75, 1, 'back'), (1.95, 1), (2.07, -.35, 'in'), (2.4, .7), (2.52, -.35, 'in'), (2.9, .9), (3.03, -.4, 'in'), (3.5, .3), (4.4, .25), (4.9, 0)]
r = lambda t: keys([(0, O), (1.4, (.4, 0, 0)), (3.2, (.6, 0, 0)), (4, (-3, 0, 0)), (4.7, (-2, 0, 0)), (6, O)], t)
s.play('Feed', 6.4, {**pose(r, lambda t: keys([(0, O), (1.4, (0, 1., 1.6)), (3.2, (0, .9, 1.8)), (4, (0, .6, -.6)), (6, O)], t)), 'head': dict(rot=lambda t: keys([(0, O), (1.5, (5, 0, 0)), (2.1, (6.5, 3, 2)), (2.5, (4.5, -4, -2)), (3.05, (7, 3, 3), 'in'), (3.3, (4, -6, -4)), (4.1, (-12, 0, 0), 'back'), (4.8, (-10, 0, 0)), (6.1, O)], t)), **jaws(lambda t: 24 * val(bt, t)), **talons(lambda t, h: 10 * pulse(t, 1, 5, .6, 1)), **cells(6.4, .08, 4), **bris(lambda t, j: 7 * np.exp(-((_c1(t) - 4.2 - j * .09) / .22) ** 2))}, fps=20, loop=False, sound='hiss', soundAt=1.8, power=.3, glow=[(0, 1), (1.6, .8), (4.2, 1.5), (5, 1.9), (6.4, 1)])
# threat: the back arches, horns rise like hackles from head to tail, it roars, shakes and settles
r = lambda t: keys([(0, O), (.8, (.6, 0, 0)), (1.6, (-8, 0, 0), 'back'), (4, (-7, 0, 0)), (4.7, (.5, 0, 0)), (5.6, O)], t) + pulse(t, 1.6, 4, .3, .4) * noise(t, 6, .7, 3, 18) * Z
s.play('Bristle And Roar', 6, {**pose(r, lambda t: keys([(0, O), (.8, (0, -.4, .5)), (1.6, (0, 1.4, -1.2), 'back'), (4, (0, 1.2, -1.2)), (4.7, (0, -.2, 0)), (5.6, O)], t)), 'head': dict(rot=lambda t: keys([(0, O), (.8, (2.4, 0, 0)), (1.6, (-14, 0, 0), 'back'), (4, (-12, 0, 0)), (4.8, (1.5, 0, 0)), (5.7, O)], t) + pulse(t, 1.6, 4, .2, .4) * (noise(t, 6, 1.6, 5, 22) * Y + wave(t, 1.2, 4) * Y)), **jaws(lambda t: 30 * val([(1, 0), (1.55, 1, 'back'), (3.9, .95), (4.5, -.1), (5.2, 0)], t) + pulse(t, 1.6, 3.9, .1, .2) * wave(t, .16, 2.4)), **talons(lambda t, h: 16 * pulse(t, 1.1, 4.8, .5, .9) + 0 * h), **cells(6, .12, 5), **bris(lambda t, j: 30 * val([(.8 + j * .06, 0), (1.3 + j * .06, 1, 'back'), (4 + j * .05, 1), (5 + j * .05, 0)], t) + pulse(t, 1.6, 4, .2, .2) * noise(t, 6, 1.4, j, 24))}, fps=20, loop=False, sound='roar', soundAt=1.45, power=[(0, .3), (1.6, 1.3), (4, 1.2), (6, .3)], glow=[(0, 1), (.8, .5), (1.6, 2.2), (3.8, 2), (4.8, .7), (6, 1)])
TK = {'F': (8.4, 6.2, 3), 'B': (9., 5., -17)}
tuck = lambda n, b: b(A(TK[n[0]]) * [1 if n.endswith('L') else -1, 1, 1])
fold = lambda w: (lambda n, F, b: (lambda t: F * (1 - w(t)) + tuck(n, b)(t) * w(t)))
r = lambda t: 2 * X + wave(t, 6, 1., .1) * X + wave(t, 6, 1.6) * Z
s.play('Cruise', 6, {**pose(r, lambda t: (10 + wave(t, 6, .9)) * Y, lambda n, F, b: (lambda t: tuck(n, b)(t) + wave(t, 3, .5, .3 * (n[0] == 'B')) * Y - wave(t, 6, .8, .1) * Z)), 'head': dict(rot=lambda t: wave(t, 6, 2.6, .2) * Y + wave(t, 3, 1.4) * X), **jaws(lambda t: -3 + wave(t, 3, 2)), **talons(lambda t, h: -4 + wave(t, 3, 5, h * .3)), **cells(6, .06, 2), **bris(lambda t, j: -5 + 2.4 * wave(t, 3, 1, -j * .08))}, fps=14, power=[(0, 1.4), (3, 1.7), (6, 1.4)], glow=gl(6, .2))
B = lambda t, d=0: np.sin(2 * np.pi * (_c1(t) - d) / 10); r = lambda t: B(t, .3) * 14 * Y - B(t) * 19 * Z + 2 * X - np.abs(B(t)) ** 2 * 2.5 * X
s.play('Bank Turn', 10, {**pose(r, lambda t: (13 + 1.4 * np.abs(B(t)) ** 2) * Y + B(t) * 3 * X, lambda n, F, b: (lambda t: tuck(n, b)(t) + B(t, .5) * A([1.4, 0, 0]))), 'head': dict(rot=lambda t: B(t, -.5) * 13 * Y - B(t, -.3) * 4 * Z), **jaws(lambda t: 2 + wave(t, 5, 3)), **talons(lambda t, h: B(t, .7) * (9 if h == 0 else -9)), **cells(10, .06, 3), **bris(lambda t, j: 3 * wave(t, 5, 1, -j * .05))}, fps=12, power=[(0, 1.4), (2.5, 1.8), (5, 1.4), (7.5, 1.8), (10, 1.4)], glow=gl(10, .15))
hg = [(0, 0), (1.6, -1.5), (2.1, -1.7), (3.6, 4, 'in'), (6.8, 18, 'out'), (8.4, 18.4), (12.2, 2.2), (13, -1.2, 'out'), (14, .5), (15, 0)]; w = lambda t: val([(2.9, 0), (5, 1), (8.8, 1), (11.4, 0)], t); r = lambda t: keys([(0, O), (1.8, (-2.4, 0, 0)), (3.4, (-7, 0, 0)), (6.6, (-2, 0, 0)), (8.6, (3, 0, 0)), (11.8, (-5, 0, 0)), (13, (-1.4, 0, 0)), (14.6, O)], t) + w(t) * noise(t, 15.5, 1.3, 4, 6) * Z
s.play('Take Off And Landing', 15.5, {**pose(r, lambda t: val(hg, t) * Y, fold(w)), 'head': dict(rot=lambda t: keys([(0, O), (1.8, (-5, 0, 0)), (3.6, (-9, 0, 0)), (7, (3, 0, 0)), (11.8, (0, 0, 0)), (13.1, (-6, 0, 0)), (14.8, O)], t) + w(t) * wave(t, 3.1, 2.6) * Y), **jaws(lambda t: 9 * pulse(t, 1, 4, .6, 1) + 6 * pulse(t, 11, 14.4, .8, .8)), **talons(lambda t, h: 13 * pulse(t, 2, 14, 1.4, 1.4) + w(t) * wave(t, 3.1, 5, h * .3)), **cells(15.5, .07, 6), **bris(lambda t, j: 9 * pulse(t, 1.8 + j * .05, 13.4, .7, 1.2))}, fps=14, loop=False, sound='roar', soundAt=2.2, power=[(0, .3), (1.6, .9), (2.6, 1.9), (6, 1.9), (8.4, 1), (10, .8), (12, 1.6), (13.2, .7), (15.5, .3)], glow=[(0, 1), (2, 2), (6, 1.4), (12, 1.7), (15.5, 1)])
s.order('Display', 'Idle', 'Walk', 'Feed', 'Bristle And Roar', 'Cruise', 'Bank Turn', 'Take Off And Landing'); s.done(runs=True)
