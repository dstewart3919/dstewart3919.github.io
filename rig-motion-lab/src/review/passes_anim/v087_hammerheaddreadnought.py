"""Hammerhead Dreadnought: the spinal cannon charges, runs back in its cradle and shakes the hull; ten casemate turrets, four triple deck turrets, ram run."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v087_hammerheaddreadnought')
s.free('spinal', [[-5.5, 5.7, 34.9], [5.5, 16.7, 42.2]], (0, 11.2, 36))
for i, z in enumerate((5, -1, -7, -13, -19)): s.turret(f'side{i}', (17.6, 14.2, z), .85, fwd=(1, 0, .5))
for i, (z, y) in enumerate(((25.4, 18.8), (18.4, 20.2), (11, 22.2), (4.8, 22.8))): s.turret(f'deck{i}', (0, y, z), 1.35, barrels=3)
for i, y in enumerate((9, 13)): s.free(f'horn{i}', [[14.4, y - 1.1, 38.4], [16.7, y + 1.1, 40.8]], (15.6, y, 38.5))
PD = []
for i, z in enumerate((-7, -20)): PD += s.free(f'pad{i}', [[5.7, .1, z - 3.3], [12.3, 3.1, z + 3.3]], (9, 2.6, z))
s.flash(); s.bolts(4, (1., .1, .02)); s.beam((0, 11.2, 0), 34, .75, (1., .08, .02))
DK = [f'deck{i}' for i in range(4)]; SD = [f'side{i}' for i in range(5)]
g = s.gunnery(16, {'deck0': dict(aim=[(1, 0, 0), (4.5, 48, 3), (6.5, 48, 3), (11, -36, 5), (12.4, -36, 5), (15.6, 0, 0)]), 'deck3': dict(aim=[(6, 0, 0), (9, 70, 8), (11, 70, 8), (15, 0, 0)]), 'side1.L': dict(aim=[(3, 63.4, 0), (5, 100, 4), (8, 100, 4), (10, 63.4, 0)]), 'side3.R': dict(aim=[(8, -63.4, 0), (10, -110, 4), (12, -110, 4), (14.6, -63.4, 0)])})
s.play('Idle', 16, g, power=[(0, .3), (5, .42), (10, .28), (16, .3)], glow=[(0, 1), (4, .85), (8, 1.08), (12, .9), (16, 1)])
# lights sink, the bore fills, one discharge: the gun runs back three metres and creeps home
F = 4.6; hit = lambda t: spring(t, F, 1, .5, 1.5)
s.play('Spinal Cannon', 10, {'spinal': dict(move=lambda t: -Z * (3 * kick(t, F, .07, 3.2) - pulse(t, 1, F - .1, 2, .1) * .5) + noise(t, 10, .06, 5, 9) * pulse(t, 2.4, F, 1.8, .05) * Y), **s.beamed(F, 41.5, .55), **s.shots([(F, A([0, 11.2, 42.4]), Z, 1.5)]), 'body': dict(move=lambda t: -Z * hit(t) * 1.5 + noise(t, 10, .05, 8, 10) * pulse(t, 2, F, 2.4, .05) * Y, rot=lambda t: -X * np.maximum(hit(t), 0) * .9), **{n + sf: dict(move=lambda t: -Z * .9 * kick(t, F + .03, .06, 1.6)) for n in ('horn0', 'horn1') for sf in ('.L', '.R')}}, loop=False, sound='boom', soundAt=F, glow=[(0, 1), (1.4, .35), (3, .8), (4.4, 2.6), (4.62, 3), (5.3, .4), (7, .5), (9, 1), (10, 1)], power=[(0, .4), (3, .1), (4.6, .05), (5.2, 1.2), (7, .4), (10, .4)])
# casemates of both sides in a ripple from the bow, then all at once
P, T = {}, []
for i, n in enumerate(SD):
    for sf, q in (('.L', 1), ('.R', -1)): f = [2 + i * .34 + (.17 if q < 0 else 0), 4.4 + i * .3 + (.15 if q < 0 else 0), 6.7 + i * .05]; T += [(v, q) for v in f]; P[n + sf] = dict(aim=[(.1, q * 63.4, 0), (1.6 + i * .1, q * (74 + i * 8), 7), (4, q * (74 + i * 8), 7), (4.3, q * (96 - i * 6), 4), (7.6, q * (96 - i * 6), 4)], fire=f)
s.play('Broadside Barrage', 9.5, {**s.gunnery(9.5, P), 'body': dict(rot=lambda t: sum(spring(t, v, .09 * q, .6, 1.8) for v, q in T) * Z)}, loop=False, sound='boom', soundAt=2, power=.4, glow=[(0, 1), (1.8, 1.3), (7.4, 1.3), (9.5, 1)])
P = {}
for i, n in enumerate(DK): a = (22, -18, 14, -26)[i]; P[n] = dict(aim=[(.1 + .15 * i, 0, 0), (2.1 + .15 * i, a, 10 + 3 * i), (4.3, a, 10 + 3 * i), (5.6 + .1 * i, -a, 8 + 3 * i), (7.4, -a, 8 + 3 * i)], fire=[2.7 + (3 - i) * .3, 3.95 + i * .02 + (.14 * i), 6.1 + (3 - i) * .26], rec=.5)
T = [f for d in P.values() for f in d['fire']]
s.play('Deck Guns', 10, {**s.gunnery(10, P), 'body': dict(rot=lambda t: -X * np.maximum(sum(spring(t, f, .1, .8, 2.4) for f in T), 0), move=lambda t: -Z * sum(spring(t, f, .12, .8, 2.4) for f in T))}, loop=False, sound='boom', soundAt=2.7, power=.4)
# engines wind up, the ship squats back, throws its hammer forward and brakes
s.play('Ramming Speed', 9, {'root': dict(move=[(0, O), (1.6, (0, 2.6, 0)), (3, (0, 3, -5)), (3.4, (0, 3, -5.4)), (5, (0, 2.6, 13), 'in'), (5.12, (0, 2.7, 12.2), 'out'), (5.4, (0, 2.9, 12.7)), (8, (0, .5, 0)), (9, O)]), 'body': dict(rot=lambda t: keys([(1.6, O), (3.2, (-1.6, 0, 0)), (4.8, (1.8, 0, 0)), (5.05, (-1.4, 0, 0), 'out'), (6, (.4, 0, 0)), (8, O)], t) + spring(t, 5, .7, 2.6, 2.4) * Z), **{n: dict(move=[(1, O), (1.6, (0, -1.4 * 0, 0)), (2.6, (0, 1.5, 0)), (7, (0, 1.5, 0)), (8.2, O)]) for n in PD}, **{f'deck{i}': dict(rot=[(4.9, O), (5.05, (0, 3 - i, 0), 'out'), (5.7, O)]) for i in range(4)}}, loop=False, sound='engine', soundAt=1.2, power=[(0, .4), (1.4, 1.2), (3.2, 1.2), (3.6, 2), (4.95, 2), (5.1, .2), (6.4, .6), (9, .4)], glow=[(0, 1), (3, 1.6), (5, 1.9), (5.2, .5), (6, 1), (9, 1)])
H = [(0, 0), (2.8, 0), (3.8, .6), (9, 14), (11, 14.4), (16, .8), (17, .06, 'out'), (17.6, .24), (18.5, 0)]
tr = s.fly(19, H, lean=.5, roll=.5); tr.update(s.legs(PD, 19, H, [(0, 0), (4.6, 0), (6.4, 1.6), (11.6, 1.6), (13.6, 0)], .6))
s.play('Take Off And Landing', 19, tr, loop=False, sound='engine', soundAt=.4, power=[(0, .35), (1.4, .7), (3, 1.9), (7, 2), (9.6, 1), (12, .8), (15, 1.6), (17, 1.2), (18, .35), (19, .3)], glow=[(0, 1), (2, .7), (3, 1.4), (9, 1), (19, 1)])
s.play('Cruise', 14, {**s.gunnery(14, {'deck1': dict(aim=[(2, 0, 0), (5, -30, 5), (9, -30, 5), (12.6, 0, 0)])}), **{n: dict(move=hold(Y * 1.6)) for n in PD}, 'root': dict(move=lambda t: (8 + wave(t, 14, .5)) * Y), 'body': dict(rot=lambda t: wave(t, 14, .7) * Z + wave(t, 7, .3, .2) * X)}, power=[(0, 1.4), (4, 1.6), (9, 1.4), (14, 1.4)])
s.order('Display', 'Idle', 'Spinal Cannon', 'Broadside Barrage', 'Deck Guns', 'Ramming Speed', 'Take Off And Landing', 'Cruise'); s.done()
