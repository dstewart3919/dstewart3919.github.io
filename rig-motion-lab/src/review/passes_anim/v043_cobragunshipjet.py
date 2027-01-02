import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v043_cobragunshipjet')
DY = -1.101                                       # the finished model was set down on its tanks
wing, tail, fin = [Foil([([a[0], a[1] + DY, a[2]], [b[0], b[1] + DY, b[2]], t) for a, b, t in f.S]) for f in m.foils()]
m.pair('flap', *wing.cut(3.0, 5.6, .80), tn=.28); m.pair('ail', *wing.cut(7.6, 10.4, .74), tn=.2); m.pair('elev', *tail.cut(1.95, 4.1, .55), tn=.18); m.surf('rud', *fin.cut(5.45, 7.25, .72), tn=.2)
k = 17.93 / 546; gy = (290 - 211) * k + DY; Zs = lambda u: 8.965 - (u - 372) * k
m.joint('mount', 'body', [0, gy + .4, Zs(505)], Y, m.whole(lambda V: (np.abs(V[:, 0]) < .75) & (np.abs(V[:, 1] - gy) < .55) & (V[:, 2] > Zs(540)) & (V[:, 2] < 9.)))
m.joint('barrels', 'mount', [0, gy, Zs(440)], Z, m.whole(lambda V: (np.hypot(V[:, 0], V[:, 1] - gy) < .28) & (V[:, 2] > Zs(456))))
fans = m.whole(lambda V: (np.hypot(np.abs(V[:, 0]) - 1.901, V[:, 1] - 4.909 - DY) < .9) & (V[:, 2] > 1.0) & (V[:, 2] < 1.6))
for s, n in ((1, 'fan.L'), (-1, 'fan.R')): m.joint(n, 'body', [1.901 * s, 4.909 + DY, 1.14], Z, [q & (p['A']['POSITION'][:, 0] * s > 0) for q, p in zip(fans, m.P)])
# drop tanks and wing rockets come off their pylons
tk = {}
for s, n in ((1, '.L'), (-1, '.R')):
    q = np.array([s, 1, 1]); tk['tank' + n] = m.joint('tank' + n, 'body', np.array([4.7, 1.97 + DY, -.8]) * q, X, m.inbox(np.array([3.6, -.2, -6.3]) * q, np.array([5.8, 3.05 + DY, 2.8]) * q)); m.joint('rocket' + n, 'body', np.array([7., 3.17 + DY, -4.4]) * q, X, m.inbox(np.array([6.55, 2.7 + DY, -6.5]) * q, np.array([7.45, 3.6 + DY, -2.4]) * q))
m.setup([0, 0, -1.], [0, 0, 5.], .2); m.cockpit()
sp = lambda k: {n: dict(rot=spin(k, Z)) for n in ('fan.L', 'fan.R')}
gun = lambda yaw, pit: dict(mount=dict(rot=vec(pit, yaw)))
# it has no wheels: it idles on station, nose hunting a little
D = 8.
m.play('Idle', D, m.merge(m.fly(lambda t: (.30 + .0 * t[:, None] + wave(t, D, .10) + wave(t, D / 3, .025, .2)) * Y + wave(t, D, .08, .3) * X, lambda t: (wave(t, D / 2, .5) + wave(t, D / 5, .12)) * X + (wave(t, D, .8, .15) + wave(t, D / 4, .25)) * Z), sp(26), gun(lambda t: wave(t, D, 9, .1) + wave(t, D / 2, 4), lambda t: 3 + wave(t, D / 2, 3, .3)), m.hinge(ail=(lambda t: noise(t, D, 1.5, 1), lambda t: noise(t, D, 1.5, 2)), elev=lambda t: noise(t, D, 1.5, 4), rud=lambda t: noise(t, D, 1.5, 5))), power=.6, sound=None)
m.bank('Hunting Turn', dur=8.5, roll=36., v=30., pull=4, ail=16, side=.05, extra=m.merge(sp(30), gun(lambda t: -wave(t, 8.5, 24, .02), lambda t: 8 + 0 * t)))
T = 9.; B = lambda t: pulse(t, 2.9, 5.2, .08, .12); g = lambda t: at(t, [(0, 0), (2.3, 0), (2.9, 3, 'in'), (5.2, 29, 'lin'), (6.8, 35, 'out'), (9, 35)]).ravel()
m.play('Strafing Run', T, m.merge(m.fly(lambda t: (m.H + at(t, [(0, 0), (.8, 0), (2.4, .08), (5.2, -.06), (6.8, .07), (8.6, 0)]) * m.size) * Y + B(t) * noise(t, 1.5, .03, 4, 9) * Y - B(t) * .12 * Z, lambda t: (at(t, [(0, -1), (.8, -5), (1.8, 4), (2.8, 12), (5.1, 10), (6., -14), (7.6, -5), (8.7, -1)]) + B(t) * noise(t, 1.5, .4, 8, 9)) * X + at(t, [(.5, 0), (1.5, -18), (2.7, 0), (5.4, 0), (6.6, 16), (8.2, 0)]) * Z), sp(34), dict(barrels=dict(rot=spin(g, Z))), gun([(1.6, 0), (2.4, -7), (3.4, 5), (4.4, -4), (5.2, 6), (6.2, 0)], [(1.4, 0), (2.2, 5), (5.2, 9), (6.2, 0)]), m.hinge(elev=[(0, -1), (.7, -9), (1.8, 7), (2.8, 1), (5, 1), (5.5, -16), (7., -4), (8.7, -1)], ail=(lambda t: at(t, [(.3, 0), (.7, -13), (1.6, 11), (2.6, 0), (5.3, 0), (5.7, 13), (6.8, -10), (8.2, 0)]), lambda t: -at(t, [(.3, 0), (.7, -13), (1.6, 11), (2.6, 0), (5.3, 0), (5.7, 13), (6.8, -10), (8.2, 0)])), rud=lambda t: noise(t, T, 3, 6))), speed=32, power=1.4, sound='boom', soundAt=2.9)
f = lambda t0, end: (lambda t: at(t, [(0, 0), (t0, 0), (t0 + 1., 1, 'in'), (t0 + 1.02, 1), (7.9, 1), (7.95, 0, 'hold')])); T = 9.
drop = {}
for n, t0, dx in (('tank.L', 1.6, .5), ('tank.R', 2.0, -.5)):
    q = f(t0, 0); drop[n] = dict(move=lambda t, q=q, dx=dx: q(t) * np.array([dx, -2.9, -1.6]), rot=lambda t, q=q, dx=dx: q(t) * np.array([26., 0, -30. * np.sign(dx)]), scale=lambda t, t0=t0: np.repeat(at(t, [(0, 1), (t0 + .96, 1), (t0 + 1., .001, 'lin'), (8.0, .001), (8.7, 1, 'back')]), 3, 1))
m.play('Drop Tanks', T, m.merge(m.fly(lambda t: (m.H * 1.1 + at(t, [(1.5, 0), (2.6, .035), (4.5, 0)]) * m.size) * Y + noise(t, T, .06, 3) * Y, lambda t: (at(t, [(1.6, 0), (1.75, 4, 'out'), (2.0, 3), (2.2, -4, 'out'), (3.2, 0)]) + noise(t, T, 1, 5)) * Z + at(t, [(0, -1), (1.6, -1), (2.4, -4), (4, -1)]) * X), sp(32), drop, m.hinge(ail=(lambda t: at(t, [(1.6, 0), (1.8, 9), (2.1, -9), (2.6, 0)]), lambda t: -at(t, [(1.6, 0), (1.8, 9), (2.1, -9), (2.6, 0)])), elev=lambda t: noise(t, T, 2, 9))), speed=30, power=1.2, sound='clack', soundAt=1.6)
m.play('Control Check', 9., m.merge(sp(20), m.hinge(canopy=[(0, 0), (.15, 0), (1.3, 38, 'back'), (7.4, 38), (8.7, 0)], ail=([(1.4, 0), (1.8, 18), (2.2, 18), (2.7, -18), (3.1, -18), (3.5, 0)], [(1.4, 0), (1.8, -18), (2.2, -18), (2.7, 18), (3.1, 18), (3.5, 0)]), elev=[(3.2, 0), (3.6, -20), (4., -20), (4.5, 16), (4.8, 16), (5.2, 0)], rud=[(4.6, 0), (5., 20), (5.6, -20), (6.1, 0)], flap=[(5.8, 0), (6.6, 32), (7.4, 32), (8.4, 0)]), gun([(3.8, 0), (4.6, 28), (5.6, -28), (6.4, 0)], [(3.8, 0), (4.4, 14), (5.8, 14), (6.6, 0)]), dict(barrels=dict(rot=spin(lambda t: at(t, [(5.6, 0), (6.4, 1), (7.6, 1.5, 'out')]).ravel(), Z)))), loop=False, sound='servo', soundAt=.2, power=.4)
m.finish('Idle', 'Hunting Turn', 'Strafing Run', 'Drop Tanks', 'Control Check')
