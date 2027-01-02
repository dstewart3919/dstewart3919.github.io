"""Leviathan Freighter: four tilting lift nacelles, containers that ride out of their cradles, seven turrets for the convoy."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v095_leviathanfreighter')
CT = []
for i, j in ((0, 1), (1, 0), (1, 2), (2, 1), (3, 0), (3, 2)): z, y = 14.6 - i * 9.8, 9.6 + j * 4.3; CT.append((i, j, s.free(f'box{i}{j}', [[13.4, y - 2.15, z - 4.65], [19.2, y + 2.15, z + 4.65]], (16.2, y, z), lo=lambda c: c[:, 0] > 15, quiet=True)))
for i, (x, y, z, d) in enumerate(((5.2, 26, -5, 1), (5.2, 26, -15.5, -1), (7.4, 22, 24.5, 1))): s.turret(f'gun{i}', (x, y, z), 1.3, fwd=(0, 0, d))
s.turret('bow', (0, 21.2, 32), 1.4)
for a, b, c in ((36.2, 44.6, 0), (34.5, 41, 1.6)): s.free('mast' if c == 0 else 'whip', [[c - .5, a, 7.5], [c + .5, b, 9.6]], (c, a + .6, 9 if c == 0 else 8.4))
s.flash(); s.bolts(4, (1., .2, .03), L=3., r=.22)
NC = [b for b in s.bones if b.startswith('nacelle')]
nac = lambda f, lag=(0, .25, .12, .37): {n: dict(rot=lambda t, d=d: f(t - d) * X) for n, d in zip(NC, lag)}
ms = lambda f: {n: dict(rot=lambda t, k=k: f(t) * k) for n, k in (('mast', 1), ('whip.L', 1.4), ('whip.R', 1.3))}
s.play('Idle', 14, {**nac(lambda t: wave(t, 7, 1.2) + wave(t, 14, 1.4, .3)), **s.gunnery(14, {'bow': dict(aim=[(1, 0, 0), (4, 44, 3), (6.4, 44, 3), (10.6, -30, 3), (13.4, 0, 0)]), 'gun1.L': dict(aim=[(5, 180, 0), (8, 118, 6), (10, 118, 6), (13, 180, 0)])}), **ms(lambda t: wave(t, 3.5, .8) * Z + wave(t, 7, .6, .2) * X)}, power=[(0, .3), (4, .42), (8, .28), (14, .3)], glow=[(0, 1), (7, 1.08), (14, 1)])
# the cradles work: six containers a side come out on their rails, one after the other, stop with a jolt and go home
tr = {}
for k, (i, j, nn) in enumerate(CT):
    for n in nn: q = 1 if n.endswith('L') else -1; a = .5 + k * .55 + (0 if q > 0 else .28); b = 7.4 + (5 - k) * .5 + (0 if q > 0 else .25); tr[n] = dict(move=[(a, O), (a + .2, (-.06 * q, 0, 0)), (a + 2.2, (6.3 * q, 0, 0)), (a + 2.32, (6.0 * q, 0, 0), 'out'), (a + 2.5, (6.1 * q, 0, 0)), (b, (6.1 * q, 0, 0)), (b + 2.1, (-.05 * q, 0, 0)), (b + 2.3, O)])
s.play('Cargo Shift', 13, {**tr, 'body': dict(rot=lambda t: sum(spring(t, .5 + k * .55 + 2.2, .07, 1.4, 3) - spring(t, .5 + k * .55 + 2.48, .07, 1.4, 3) for k in range(6)) * Z)}, loop=False, sound='servo', soundAt=.6, power=.2, glow=[(0, 1), (1, 1.2), (10, 1.2), (13, 1)])
# lift-off on tilted nacelles, back to level flight, tilt again to come down
H = [(0, 0), (3.6, 0), (4.6, .5), (10.4, 15), (13, 16), (15, 15.6), (20, 2.4), (21.4, .06, 'out'), (22, .22), (23, 0)]
th = lambda t: val([(.8, 0), (3.2, -5), (4.9, -5), (7.4, -80), (9.6, -78), (12, 2), (12.6, 0), (13.8, 0), (16.6, -84), (17.6, -80), (19.4, -6), (21, -4), (22.6, 0)], t)
tr = s.fly(23.5, H, lean=.3, roll=.6); tr.update(nac(th)); tr.update(ms(lambda t: noise(t, 23.5, 1.6, 4, 16) * pulse(t, 2, 22.5, 2, 2) * Z))
s.play('Lift Off And Landing', 23.5, tr, loop=False, sound='engine', soundAt=.8, power=[(0, .3), (2, .8), (4, 1.9), (9, 2), (12, 1.3), (14.4, .9), (17, 1.7), (21, 1.5), (22.4, .4), (23.5, .3)], glow=[(0, 1), (4, 1.3), (12, 1), (20, 1.2), (23.5, 1)])
s.play('Hover (nacelles down)', 12, {'root': dict(move=lambda t: (13 + wave(t, 6, .6)) * Y), 'body': dict(rot=lambda t: wave(t, 12, 3, .1) * Y + wave(t, 12, 1.1, .3) * Z + wave(t, 6, .5) * X), **nac(lambda t: -80 + wave(t, 6, 5, .1) + wave(t, 4, 1.5)), **ms(lambda t: wave(t, 3, 1) * Z)}, power=[(0, 1.4), (3, 1.7), (6, 1.4), (9, 1.7), (12, 1.4)])
P = {'bow': dict(aim=[(.2, 0, 0), (1.8, 30, 10), (4.2, 30, 10), (5.6, -34, 12), (7.6, -34, 12)], fire=[2.2, 3.3, 5.9, 6.9])}
for i in range(3):
    for sf, q in (('.L', 1), ('.R', -1)): a0 = 180 if i == 1 else 0; P[f'gun{i}{sf}'] = dict(aim=[(.2 + .1 * i, q * a0, 0), (2 + .1 * i, q * (72 + 34 * (i == 1) - 14 * (i == 2)), 14), (7.4, q * (88 + 24 * (i == 1) - 14 * (i == 2)), 10)], fire=[2.5 + i * .33 + (.16 if q < 0 else 0) + 1.45 * j for j in range(4)])
s.play('Convoy Defence', 9.5, s.gunnery(9.5, P), loop=False, sound='boom', soundAt=2.2, power=.35, glow=[(0, 1), (2, 1.3), (7, 1.3), (9.5, 1)])
s.play('Cruise', 14, {'root': dict(move=lambda t: (8 + wave(t, 14, .6)) * Y), 'body': dict(rot=lambda t: wave(t, 14, 1.) * Z + wave(t, 7, .4, .2) * X), **nac(lambda t: wave(t, 7, 2.2, .1) - 2), **ms(lambda t: wave(t, 2, .7) * X - 2.5 * X)}, power=[(0, 1.4), (7, 1.6), (14, 1.4)])
s.drop('Lift Off'); s.order('Display', 'Idle', 'Cargo Shift', 'Convoy Defence', 'Lift Off And Landing', 'Hover (nacelles down)', 'Cruise'); s.done()
