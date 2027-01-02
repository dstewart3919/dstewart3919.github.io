"""Dominion Battlecruiser: fourteen turrets train and fire by themselves, dishes sweep, four pairs of landing blocks take the weight."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _ships_anim import *
s = Ship('v085_dominionbattlecruiser')
SP = [f'spine{i}' for i in range(4)]
for n, (z, y) in zip(SP, ((14.5, 18.35), (8.5, 19.65), (2.5, 20.8), (-3, 21.9))): s.turret(n, (0, y, z), 1.25)
for i, (x, z, y) in enumerate(((8.6, 2, 18.2), (9.8, -8, 19.3), (9.6, -20, 19.6))): s.turret(f'deck{i}', (x, y, z), .9)
for i, (x, z) in enumerate(((19.5, -5.5), (24, -14.5))): s.turret(f'blade{i}', (x, 13.5 if x > 22 else 14, z), .85)
s.free('dish', [[3, 25, -23], [8, 29.5, -19]], (4.6, 27, -21), lo=lambda c: c[:, 0] > 4)
LG = []
for i, z in enumerate((4, -4, -12, -20)): LG += s.free(f'block{i}', [[2.7, -.05, z - 1.6], [4.5, 1.9, z + 1.6]], (3.6, 1.8, z))
s.flash(); s.bolts(4, (1., .16, .02), k=2.2)
DK = [f'deck{i}' for i in range(3)]; BL = [f'blade{i}' for i in range(2)]
dish = lambda dur, amp=26, sd=0: {'dish.L': dict(rot=lambda t: wave(t, dur, amp, .1 + sd) * Y + wave(t, dur / 2, 4, .3) * X), 'dish.R': dict(rot=lambda t: wave(t, dur, -amp, .33 + sd) * Y + wave(t, dur / 3, 3) * X)}
# resting on the blocks: the watch turret pair scans, dishes sweep, engines tick over
idle = s.gunnery(12, {'spine0': dict(aim=[(1, 0, 0), (3, 38, 4), (4.6, 38, 4), (7.4, -30, 2), (9, -30, 2), (11.4, 0, 0)]), 'spine3': dict(aim=[(4, 0, 0), (6.4, -55, 5), (8, -55, 5), (11, 0, 0)]), 'blade1.L': dict(aim=[(2, 0, 0), (4, 40, 3), (6, 40, 3), (8.4, 0, 0)]), 'blade1.R': dict(aim=[(6, 0, 0), (8, -45, 3), (9.4, -45, 3), (11.6, 0, 0)])})
s.play('Idle', 12, {**idle, **dish(12)}, power=[(0, .3), (3, .42), (6, .3), (9, .38), (12, .3)], glow=[(0, 1), (4, .92), (8, 1.04), (12, 1)])
# everything trains out in a wave from the bow, holds, comes home
P = {}
for i, n in enumerate(SP): a = 62 if i % 2 else -62; P[n] = dict(aim=[(.5 + i * .3, 0, 0), (2.6 + i * .3, a, 14), (4.6 + i * .2, a, 14), (6.4 + i * .2, a * -.5, 9), (7.4 + i * .1, a * -.5, 9)])
for i, n in enumerate(DK + BL):
    for sf, sg in (('.L', 1), ('.R', -1)): P[n + sf] = dict(aim=[(.8 + i * .25, 0, 0), (2.4 + i * .25, sg * 78, 16), (4.4 + i * .2, sg * 78, 16), (5.8 + i * .2, sg * 42, 6), (7.6, sg * 42, 6)])
s.play('Battle Stations', 10, {**s.gunnery(10, P), **dish(10, 40)}, loop=False, sound='horn', soundAt=.1, glow=[(0, 1), (.5, .45), (1.4, 1.5), (2.2, .8), (3, 1.4), (8, 1.25), (10, 1)], power=[(0, .35), (3, .9), (8, .8), (10, .35)])
# rolling broadside to the left: bow to stern, twice, the hull leans away from each shot
P, T = {}, []
for i, n in enumerate(SP + [d + '.L' for d in DK + BL]): f = [2.6 + i * .19, 5.1 + i * .16]; T += f; P[n] = dict(aim=[(.2 + i * .08, 0, 0), (2.0 + i * .08, 88 if i < 4 else 84, 10 if i < 4 else 5), (6.9 + i * .05, 88 if i < 4 else 84, 11 if i < 4 else 6)], fire=f)
for n in DK + BL: P[n + '.R'] = dict(aim=[(.5, 0, 0), (2.2, -60, 8), (7, -60, 8)])
push = lambda t: sum(spring(t, f, .16, .55, 1.6) for f in T)
s.play('Broadside', 9, {**s.gunnery(9, P), 'body': dict(rot=lambda t: push(t) * Z * 1.1, move=lambda t: np.maximum(push(t), 0) * .25 * Y)}, loop=False, sound='boom', soundAt=2.6, glow=[(0, 1), (2.4, 1.25), (6.6, 1.25), (9, 1)], power=.4)
# superfiring spine guns over the bow, stern turret first so each clears the one ahead
P, T = {}, []
for i, n in enumerate(SP): f = [2.2 + (3 - i) * .32, 3.95 + (3 - i) * .22]; T += f; P[n] = dict(aim=[(.1, 0, 0), (1.7, (-7, 7, -4, 4)[i], 9 + i * 3), (5.2, (-7, 7, -4, 4)[i], 9 + i * 3)], fire=f, rec=.55)
back = lambda t: sum(spring(t, f, .22, .7, 2.2) for f in T)
s.play('Bow Salvo', 7, {**s.gunnery(7, P), 'body': dict(move=lambda t: -back(t) * Z * .8, rot=lambda t: -np.maximum(back(t), 0) * X * .5)}, loop=False, sound='boom', soundAt=2.2, power=.4)
# up off the blocks, a hold in the air, and down again
H = [(0, 0), (2.4, 0), (3.4, .7), (7.6, 15), (10, 15.6), (14.4, .9, 'io'), (15.3, .08, 'out'), (15.8, .28), (16.6, 0)]
tr = s.fly(17, H); tr.update(s.legs(LG, 17, H, [(0, 0), (4.4, 0), (6, 1.7), (10.6, 1.7), (12.4, 0)], .7)); tr.update(dish(17, 14))
s.play('Take Off And Landing', 17, tr, loop=False, sound='engine', soundAt=.4, power=[(0, .35), (1.4, .7), (2.6, 1.7), (5, 1.9), (8, 1.1), (10.5, .8), (13.4, 1.5), (15.2, 1.2), (16.2, .4), (17, .35)], glow=[(0, 1), (2, .8), (3, 1.3), (9, 1.1), (17, 1)])
c = s.gunnery(12, {'spine1': dict(aim=[(2, 0, 0), (5, 24, 4), (8, 24, 4), (11, 0, 0)])})
s.play('Cruise', 12, {**c, **dish(12, 18), **{n: dict(move=hold(Y * 1.7)) for n in LG}, 'root': dict(move=lambda t: (9 + wave(t, 12, .5)) * Y), 'body': dict(rot=lambda t: wave(t, 12, .9) * Z + wave(t, 6, .35, .2) * X + wave(t, 12, .5, .3) * Y)}, power=[(0, 1.4), (3, 1.55), (6, 1.4), (9, 1.5), (12, 1.4)])
s.order('Display', 'Idle', 'Battle Stations', 'Broadside', 'Bow Salvo', 'Take Off And Landing', 'Cruise'); s.done()
