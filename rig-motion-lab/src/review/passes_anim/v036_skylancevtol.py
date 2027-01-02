import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v036_skylancevtol')
wing, belly, tail = m.foils(); G = m.trgears()
m.pair('flap', *wing.cut(2.75, 4.2, .80), tn=.25); m.pair('ail', *wing.cut(4.3, 5.8, .76), tn=.2); m.pair('elev', *belly.cut(2.45, 3.4, .55), tn=.25); m.pair('rud', *tail.cut(5.3, 7.05, .68), tn=.25)
# the lift fan in its ring, and four swivelling lift jets under the belly
FZ = -2.9; m.joint('fan', 'body', [0, 5.75, FZ], Y, m.whole(lambda V: (np.hypot(V[:, 0], V[:, 2] - FZ) < 1.11) & (V[:, 1] > 5.35) & (V[:, 1] < 6.4)))
J = []
for sd, X_ in (('L', 1), ('R', -1)):
    for q, zz, yb in (('F', .62, 1.31), ('A', -5.61, 1.61)):
        s = m.whole(lambda V: (np.hypot(V[:, 0] - X_ * 1.6, V[:, 2] - zz) < .66) & (V[:, 1] < yb + .35) & (V[:, 1] > yb - .35)); n = m.joint(f'jet{q}.{sd}', 'body', [X_ * 1.6, yb + .12, zz], X, s); J.append(n)
        m.cyl([X_ * 1.6, yb - .02, zz], [X_ * 1.6, yb + .06, zz], .43, bone=n, segs=14, color=(.01, .01, .012)); [m.cube([X_ * 1.6, yb - .16, zz + o], [.82, .16, .03], bone=n, color=(.10, .10, .105), metal=.8, rough=.4) for o in (-.2, 0, .2)]
m.leg('N', G[0], aft=1); m.leg('M', G[1], aft=-1, shrink=.8, ylim=(1.1, 1.95), belly=1.45)
m.setup([0, 0, -3.16], [0, 0, 5.85], .2); m.cockpit()
jets = lambda f: {j: dict(rot=lambda t, i=i: np.asarray(f(t, i), float) * X) for i, j in enumerate(J)}
fan = lambda f: dict(fan=dict(rot=spin(f, Y)))
m.idle(extra=m.merge(fan(3), jets(lambda t, i: wave(t, 6, 1.5, i * .25))), glow=1., shake=.004)
m.taxi(v=4.5, steer=24, flap=10, extra=fan(4))
T = 12.; w = lambda t: at(t, [(0, 0), (1.6, 6, 'in'), (9.6, 62, 'lin'), (12, 70, 'out')]).ravel()
sw = lambda t, i: at(t, [(0, 0), (.5, 0), (1.2, 14), (2.0, -4), (2.6, 0), (5.2, 0), (6., 16), (7, 12), (8., -6), (9.6, 0), (10.6, 0)]) + pulse(t, 1.6, 10, .5, .8) * noise(t, T, 3, 20 + i, 9)
pit = lambda t: at(t, [(0, 0), (1.6, 0), (2.4, .8), (4., -.5), (5.4, -1), (6.2, 4), (7.4, 1), (8.2, -3), (9.2, -.8), (10.2, .3), (10.7, 0)]); rl = lambda t: pulse(t, 1.8, 10, .8, 1.2) * noise(t, T, 1.8, 5, 5)
m.play('Vertical Take Off', T, m.merge(m.fly(lambda t: at(t, [(0, 0), (1.7, 0), (2.3, .02), (5.0, 1.), (7.6, 1.02), (10.0, .015), (10.4, 0)]) * m.H * Y + at(t, [(0, 0), (5.2, 0), (6.8, .05), (8.6, 0)]) * m.size * Z + pulse(t, 2, 9.8) * noise(t, T, .05, 8) * X, lambda t: pit(t) * X + rl(t) * Z), fan(w), jets(sw), m.legs([(3.4, 5.4, 'up'), (6.6, 8.8, 'down')]), m.hinge(flap=[(0, 0), (.9, 26), (5, 26), (6, 6), (7, 26), (10.6, 26), (11.8, 0)], elev=lambda t: pit(t) * -3, ail=(lambda t: -rl(t) * 4, lambda t: rl(t) * 4))), loop=False, sound='jet', power=[(0, .3), (1.6, 1.8), (9.5, 1.5), (11, .4)], glow=[(0, 1), (1.6, 1.8), (9.5, 1.6), (11.5, 1)])
D = 8.; hr = lambda t: wave(t, D, 3.2) + wave(t, D / 3, .8, .2); hp = lambda t: wave(t, D / 2, 1.4, .3) + wave(t, D / 3, .5)
m.play('Hover', D, m.merge(m.fly(lambda t: (m.H + wave(t, D / 2, .16)) * Y + wave(t, D, .32, .22) * -X + wave(t, D / 2, .12, .1) * Z, lambda t: hp(t) * X + hr(t) * Z + wave(t, D, 2.5, .35) * Y), fan(lambda t: 48 * t / D), jets(lambda t, i: -hp(t) * 3 + (wave(t, D, 5, .3 + .1 * i)) + wave(t, D / 5, 1.5, .2 * i)), m.legs([], up0=True), m.hinge(flap=28, ail=(lambda t: -hr(t) * 3, lambda t: hr(t) * 3), elev=lambda t: hp(t) * -4, rud=lambda t: wave(t, D, 5, .4))), power=1.5, glow=1.5, sound='jet')
m.bank(roll=42., dur=7.5, extra=fan(2))
F = lambda t: at(t, [(0, 0), (.6, 0), (3.4, 22, 'in'), (4.6, 34, 'lin'), (8.6, 48, 'out'), (9, 48)]).ravel()
m.play('Lift System Check', 9., m.merge(m.dip(lambda t: pulse(t, 2.4, 5.6, 1, 1.5) * (-.03 + noise(t, 9, .008, 3, 9))), fan(F), jets(lambda t, i: at(t, [(0, 0), (4.4 + i * .3, 0), (4.8 + i * .3, 22), (5.2 + i * .3, -22), (5.7 + i * .3, 0)])), m.hinge(canopy=[(0, 0), (.1, 0), (1.2, 32, 'back'), (1.9, 32), (3.0, 0)], flap=[(6.2, 0), (7., 30), (7.6, 30), (8.6, 0)])), loop=False, sound='jet', soundAt=.8, glow=[(0, 1), (3.4, 1.7), (5, 1.7), (8, 1)])
m.finish('Idle', 'Taxi', 'Vertical Take Off', 'Hover', 'Bank Turn', 'Lift System Check')
