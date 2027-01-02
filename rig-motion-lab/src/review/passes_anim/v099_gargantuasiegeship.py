"""Gargantua Siege Ship: sixteen blades close and open round the furnace eye, the collar turns, eight drum thrusters spin, nine siege turrets."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v099_gargantuasiegeship'); C = 19.; N = np.linalg.norm
s.free('eye', lambda P: (P[:, 2] > 29.1) & (P[:, 2] < 32.6) & (N(P - [0, C, 30.4], axis=1) < 5.3) & (N(P[:, :2] - [0, C], axis=1) < 5.05), (0, C, 29.4), lo=lambda c: (N(c[:, :2] - [0, C], axis=1) < 1.5) & (c[:, 2] > 29.3))
BL = []
for i in range(16):
    a = np.radians(i * 22.5 + 11.25); e = A([np.sin(a), np.cos(a), 0]); f = np.cross(e, Z); c = A([0, C, 33]) + e * 8.7; R = np.stack([f, e, Z], 1) @ rotm('x', 28)
    s.free(f'fang{i}', lambda P: (np.abs((P - c) @ R) < [.45, 2.15, 2.2]).all(1), A([0, C, 34.6]) + e * 10.6, both=False, quiet=i > 0); BL.append((f'fang{i}', np.cross(Z, e), e))
s.free('collar', lambda P: (P[:, 2] > 31) & (N(P[:, :2] - [0, C], axis=1) > 12.9) & (N(P[:, :2] - [0, C], axis=1) < 15.4), (0, C, 33.6), lo=lambda c: N(c[:, :2] - [0, C], axis=1) > 13)
ax = unit(A([1, -.18, 0])); DR = []
for i, (z, y, r) in enumerate(((12, 6.4, 4.4), (1.6, 5.8, 4.6), (-9.4, 6, 4.4), (-19.6, 7, 3.8))): p = A([15, y, z]); s.free(f'drum{i}', lambda P: ((P - p) @ ax > -.2) & ((P - p) @ ax < 7.4) & (N(P - p - ((P - p) @ ax)[:, None] * ax, axis=1) < r * 1.09), p + ax * 5); DR += [(f'drum{i}.L', ax, 1), (f'drum{i}.R', ax * [-1, 1, 1], -1)]
for i, z in enumerate((5, -5)): s.turret(f'side{i}', (24.6, 23, z), 1.15, fwd=(1, 0, 1.2), el=14)
for n, x, y, z in (('fore', 9, 39.6, 12), ('aft', 10, 39.8, -12), ('crown', 0, 38, 17)): s.turret(n, (x, y, z), 1.4, barrels=2 + (x == 0), fwd=(0, 0, 1 if z > 0 else -1))
d0 = unit(A([.3, 1, .3])); s.free('dish', lambda P: (N(P - A([5.4, 42.4, 6]) - d0 * 1.4, axis=1) < 3.1) & ((P - [5.4, 42.4, 6]) @ d0 > -.45), A([5.4, 42.4, 6]) + d0 * .5, lo=lambda c: (c - [5.4, 42.4, 6]) @ d0 > .5)
PD = []
for i, z in enumerate((10, -14)): PD += s.free(f'pad{i}', [[7, .05, z - 3.1], [12.2, 2.8, z + 3.1]], (9.6, 2.4, z), lo=lambda c: c[:, 1] < 2.6)
s.flash(); s.bolts(5, (1., .06, .02), L=3.6, r=.28); s.beam((0, C, -6), 34, 1.9, (1., .1, .02), 2.4)
fang = lambda f: {n: dict(rot=lambda t, i=i, a=a: aa(a, f(t, i).ravel())) for i, (n, a, _) in enumerate(BL)}      # positive: the inner tip swings forward and the mouth closes
drum = lambda k: {n: dict(rot=spin((lambda t, q=q: k(t) * q) if callable(k) else k * q, a)) for n, a, q in DR}
eye = lambda f: {'eye': dict(scale=lambda t: 1 + f(t) * [1, 1, 1.6])}
dish = lambda D, a=50: {'dish.L': dict(rot=lambda t: wave(t, D, a) * Y), 'dish.R': dict(rot=lambda t: wave(t, D, -a, .2) * Y)}
sg = 14.
s.play('Idle', 16, fps=12, tracks={**drum(1), **eye(lambda t: wave(t, 4, .05) + wave(t, 16, .02)), **fang(lambda t, i: 3 * (1 - np.cos(2 * np.pi * t / 4))), **dish(16), **s.gunnery(16, {'crown': dict(aim=[(1, 0, 0), (5, 40, 4), (7, 40, 4), (12, -40, 3), (15.4, 0, 0)])})}, power=[(0, .3), (8, .4), (16, .3)], glow=[(0, 1), (1, .88), (3, 1.2), (5, .9), (7, 1.18), (9, .88), (11, 1.2), (13, .9), (15, 1.14), (16, 1)])
F = 5.4; hit = lambda t: spring(t, F, 1, .5, 1.4)
s.play('Furnace Blast', 11.5, {**fang(lambda t, i: val([(.4 + i * .05, 0), (2.2 + i * .05, 46), (F - .5, 50), (F, -16, 'snap'), (F + 1.2, -12), (8 + i * .06, -8), (10 + i * .06, 0)], t)), 'collar': dict(rot=lambda t: val([(.4, 0), (F, 200, 'in'), (F + .2, 200), (10.8, 360)], t) * Z, move=lambda t: -Z * 1.6 * kick(t, F, .06, 2.6)), **eye(lambda t: val([(.6, 0), (2.6, -.25), (F - .1, .3, 'in'), (F + .1, .75, 'out'), (F + 1, .1), (7, -.2), (10, 0)], t) + noise(t, 11.5, .03, 4, 16) * pulse(t, 2, F, 2, .1)), **s.beamed(F, 34, .9), **s.shots([(F, A([0, C, 39]), Z, 2.2)]), **drum(lambda t: 2 * ramp(t, .5, 10.8)), 'body': dict(move=lambda t: -Z * hit(t) * 1.8 + noise(t, 11.5, .06, 8, 12) * pulse(t, 2.4, F, 2.4, .05) * Y, rot=lambda t: -X * np.maximum(hit(t), 0) * .9)}, loop=False, sound='boom', soundAt=F, power=[(0, .4), (3, .1), (5.3, .05), (6, 1.4), (8, .5), (11.5, .4)], glow=[(0, 1), (2, .5), (3.6, 1.2), (5.2, 2.4), (5.5, 2.9), (6.6, .5), (8, .6), (10, 1), (11.5, 1)])
# the maw chews: blades run round it like a wave, and it swallows
s.play('Iris Test', 9, fps=20, tracks={**fang(lambda t, i: 34 * pulse(t, .5, 4.6, .6, .8)[:, 0] * (.5 + .5 * np.sin(2 * np.pi * (t / 1.3 - i / 8))) + 50 * pulse(t, 5, 7.8, .7, .9)[:, 0]), 'collar': dict(rot=lambda t: -360 * ramp(t, .5, 8.6) * Z), **eye(lambda t: pulse(t, .6, 8, .8, .8) * wave(t, 1.3, .07) - .3 * pulse(t, 5, 7.8, .7, .9)), **drum(lambda t: ramp(t, .4, 8.6))}, loop=False, sound='servo', soundAt=.5, power=.35, glow=[(0, 1), (2, 1.4), (4.4, 1.2), (5.8, .4), (7, .4), (7.8, 1.6), (9, 1)])
P = {'crown': dict(aim=[(.2, 0, 0), (2.4, 12, 18), (7.6, -14, 20)], fire=[2.7, 4.5, 6.4], rec=.6)}
for sf, q in (('.L', 1), ('.R', -1)):
    d = .2 if q < 0 else 0; P['fore' + sf] = dict(aim=[(.3, 0, 0), (2.4, q * 36, 18), (7.6, q * 58, 22)], fire=[3 + d, 4.8 + d, 6.7 + d]); P['aft' + sf] = dict(aim=[(.3, q * 180, 0), (2.6, q * 104, 18), (7.6, q * 128, 22)], fire=[3.45 + d, 5.2 + d, 7 + d])
    for i in range(2): P[f'side{i}{sf}'] = dict(aim=[(.3, q * 39.8, 0), (2, q * (70 + 24 * i), 6), (7.4, q * (96 - 14 * i), 9)], fire=[3.9 + .32 * i + d * .7 + 1.7 * j for j in range(2)])
T = [f for d in P.values() for f in d['fire']]
s.play('Siege Barrage', 10, {**s.gunnery(10, P), **drum(1), 'body': dict(move=lambda t: -np.abs(sum(spring(t, f, .05, .8, 2.4) for f in T)) * 0 * Y, rot=lambda t: sum(spring(t, f, .05, .8, 2.4) for f in T) * X)}, loop=False, sound='boom', soundAt=2.7, power=.35, glow=[(0, 1), (2.4, 1.3), (7.6, 1.3), (10, 1)])
H = [(0, 0), (3, 0), (4.4, .6), (10, 13), (12.4, 13.8), (17.6, 1), (18.8, .06, 'out'), (19.5, .24), (20.4, 0)]
tr = s.fly(21, H, lean=.3, roll=.5); tr.update(s.legs(PD, 21, H, [(0, 0), (5.2, 0), (7.4, 2.2), (12.8, 2.2), (15.2, 0)], .6)); tr.update(drum(lambda t: 8 * ramp(t, 1, 20)))
s.play('Take Off And Landing', 21, tr, loop=False, sound='engine', soundAt=.6, power=[(0, .3), (2, .9), (3.4, 2), (8, 2), (11, 1.1), (13.4, .8), (16.4, 1.7), (18.8, 1.2), (20, .35), (21, .3)], glow=[(0, 1), (2.4, .7), (3.6, 1.7), (10, 1.1), (16.4, 1.6), (21, 1)])
s.play('Cruise', 14, fps=10, tracks={**drum(3), **eye(lambda t: wave(t, 3.5, .06)), **fang(lambda t, i: -6 + 3 * np.sin(2 * np.pi * (t / 7 - i / 16))), **dish(14, 30), **{n: dict(move=hold(Y * 2.2)) for n in PD}, 'root': dict(move=lambda t: (8 + wave(t, 14, .5)) * Y), 'body': dict(rot=lambda t: wave(t, 14, .7) * Z + wave(t, 7, .3, .2) * X)}, power=[(0, 1.4), (7, 1.6), (14, 1.4)], glow=[(0, 1.1), (3.5, 1.3), (7, 1.1), (10.5, 1.3), (14, 1.1)])
s.order('Display', 'Idle', 'Furnace Blast', 'Iris Test', 'Siege Barrage', 'Take Off And Landing', 'Cruise'); s.done()
