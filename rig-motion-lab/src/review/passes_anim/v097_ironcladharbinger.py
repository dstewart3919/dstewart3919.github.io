"""Ironclad Harbinger: the four long flank guns run out, fire and slide back in their brass cradles; bow battery, eight turrets, sprung landing feet."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v097_ironcladharbinger')
for n, y in (('long', 15.4), ('short', 11.6)): s.free(n, [[16.9, y - 1.8, -19.6], [20.6, y + 1.8, 27]], (18.7, y, 0), ext=lambda q: q[:, 2] > 40)
for n, x in (('nose', 9.8), ('cheek', 13)): s.free(n, [[x - 1.6, 5.4, 38.4], [x + 1.6, 8.6, 41.4]], (x, 7, 39))
for i, z in enumerate((24, 14)): s.turret(f'fore{i}', (0, 24.9, z), 1.5)
for i, (x, y, z) in enumerate(((7, 28, 6), (6.6, 28, -29), (4.2, 30.4, -23))): s.turret(f'roof{i}', (x, y, z), 1.05, fwd=(0, 0, 1 if z > 0 else -1))
s.flash(); s.bolts(4, (1., .28, .03), L=3.6, r=.28)
GR = [b for b in s.bones if b.startswith('gear')]
s.play('Idle', 13, {**s.gunnery(13, {'fore0': dict(aim=[(1, 0, 0), (4, -40, 3), (6, -40, 3), (10, 24, 4), (12.4, 0, 0)]), 'roof0.L': dict(aim=[(3, 0, 0), (6, 66, 5), (8, 66, 5), (11.6, 0, 0)]), 'roof1.R': dict(aim=[(5, 180, 0), (8, 230, 5), (10, 230, 5), (12.8, 180, 0)])}), **{n + sf: dict(move=lambda t, p=p: (wave(t, 6.5, .12, p) - wave(A([0.]), 6.5, .12, p)) * Z) for n, p in (('long', 0), ('short', .4)) for sf in ('.L', '.R')}}, power=[(0, .25), (3, .4), (3.6, .22), (8, .34), (13, .25)], glow=[(0, 1), (3, 1.12), (6, .94), (13, 1)])
G = [('long.L', 1, 15.4, 0), ('long.R', -1, 15.4, .5), ('short.L', 1, 11.6, 1.05), ('short.R', -1, 11.6, 1.5)]; tr, ev = {}, []
for n, q, y, d in G:
    f = [2.8 + d, 6.2 + d * .8]; ev += [(v, A([18.7 * q, y, 28.4]), Z, .95 if y > 15 else .75) for v in f]; tr[n] = dict(move=lambda t, f=f, d=d: Z * (val([(.4 + d * .5, 0), (1.9 + d * .5, 2.4, 'back'), (8 + d * .3, 2.4), (9.6 + d * .3, 0)], t) - 4.6 * np.clip(sum(kick(t, v, .06, 2.) for v in f), 0, 1)))
hit = lambda t, k: sum(spring(t, v, k * (1 if p[0] > 0 else -1), .7, 1.9) for v, p, *_ in ev)
s.play('Long Guns', 11, {**tr, **s.shots(ev), 'body': dict(rot=lambda t: hit(t, .5) * -Y, move=lambda t: -Z * sum(spring(t, v, .4, .7, 1.9) for v, *_ in ev))}, loop=False, sound='boom', soundAt=2.8, power=.35, glow=[(0, 1), (2.6, 1.5), (3, .8), (6, 1.4), (6.6, .8), (9, 1), (11, 1)])
tr, ev = {}, []
for i, (n, x) in enumerate((('nose', 9.8), ('cheek', 13))):
    for sf, q in (('.L', 1), ('.R', -1)): f = [1.4 + .28 * i + (.14 if q < 0 else 0) + j * .72 for j in range(5)]; ev += [(v, A([x * q, 7, 41.8]), Z, .5) for v in f]; tr[n + sf] = dict(move=lambda t, f=f: -Z * 1.7 * np.clip(sum(kick(t, v, .04, .42) for v in f), 0, 1))
P = {f'fore{i}': dict(aim=[(.2, 0, 0), (1.3, (-6, 6)[i], -2 + 3 * i), (5.6, (-6, 6)[i], -2 + 3 * i)], fire=[2.2 + i * .5, 3.9 + i * .5]) for i in range(2)}
g = s.gunnery(7.5, P, extra=ev); g.update(tr)
s.play('Bow Battery', 7.5, {**g, 'body': dict(move=lambda t: -Z * sum(spring(t, v, .09, 1.2, 3) for v, *_ in ev), rot=lambda t: noise(t, 7.5, .12, 5, 16) * pulse(t, 1.4, 5.2, .2, .6) * X)}, loop=False, sound='shot', soundAt=1.4, power=.35, glow=[(0, 1), (1.3, 1.4), (5, 1.4), (7.5, 1)])
P = {}
for i in range(3):
    for sf, q in (('.L', 1), ('.R', -1)): a = 0 if i == 0 else 180; P[f'roof{i}{sf}'] = dict(aim=[(.2, q * a, 0), (1.8 + .1 * i, q * (56 + 36 * i), 16), (4, q * (78 + 26 * i), 18), (6.6, q * (40 + 46 * i), 22)], fire=[2.1 + .3 * i + (.15 if q < 0 else 0) + .86 * j for j in range(5)])
for i in range(2): P[f'fore{i}'] = dict(aim=[(.2, 0, 0), (2, (64, -58)[i], 12), (6.6, (40, -76)[i], 15)], fire=[2.5 + i * .7, 4.1 + i * .7, 5.6 + i * .5])
s.play('Turret Barrage', 9, s.gunnery(9, P), loop=False, sound='boom', soundAt=2.1, power=.35, glow=[(0, 1), (2, 1.3), (6.6, 1.3), (9, 1)])
# feet are sprung: they stretch when the hull comes off them, take it back with a bounce
H = [(0, 0), (2.8, 0), (4, .9), (9, 14), (11.4, 14.8), (16, 1.1), (17.2, .1, 'out'), (17.8, .5), (18.5, .05), (19.1, .15), (19.8, 0)]
tr = s.fly(20.5, H, lean=.4, roll=.5); tr.update(s.legs(GR, 20.5, H, [(0, 0), (4.8, 0), (7, 5.2), (11.8, 5.2), (14.4, 0)], .9))
s.play('Take Off And Landing', 20.5, tr, loop=False, sound='engine', soundAt=.6, power=[(0, .3), (1.8, .9), (3.2, 2), (7.4, 2), (10, 1.1), (12.4, .8), (15, 1.6), (17.2, 1.2), (18.6, .35), (20.5, .25)], glow=[(0, 1), (3, 1.4), (9, 1), (15, 1.2), (20.5, 1)])
s.play('Cruise', 13, {**{n: dict(move=hold(Y * 5.2)) for n in GR}, **s.gunnery(13, {'fore1': dict(aim=[(2, 0, 0), (5, 28, 4), (8, 28, 4), (12, 0, 0)])}), 'root': dict(move=lambda t: (8 + wave(t, 13, .55)) * Y), 'body': dict(rot=lambda t: wave(t, 13, .8) * Z + wave(t, 6.5, .35, .2) * X)}, power=[(0, 1.4), (6, 1.6), (13, 1.4)])
s.drop('Lift Off', 'Landing'); s.order('Display', 'Idle', 'Long Guns', 'Bow Battery', 'Turret Barrage', 'Take Off And Landing', 'Cruise'); s.done()
