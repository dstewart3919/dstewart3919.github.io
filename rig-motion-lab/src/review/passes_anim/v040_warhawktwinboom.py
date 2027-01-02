import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v040_warhawktwinboom')
h = Sheet(m.id); wing, fin, tail = m.foils(); G = m.trgears()
m.pair('flap1', *wing.cut(1.05, 1.80, .75), tn=.24); m.pair('flap2', *wing.cut(2.74, 4.15, .73), tn=.2); m.pair('ail', *wing.cut(4.24, 6.18, .73), tn=.2); m.pair('elev', *tail.cut(.13, 2.5, .665), tn=.18); m.pair('rud', *fin.cut(6.35, 7.95, .66), tn=.2)
m.leg('N', G[0], aft=-1); m.leg('M', G[1], aft=-1, shrink=.8, belly=3.14, ylim=(2.95, 3.7)); m.setup([0, 1.707, -1.304], [0, 1.707, 5.862], .16)
m.cockpit()
fan = m.whole(lambda V: (np.hypot(np.abs(V[:, 0]) - 3.3, (V[:, 1] - 3.9)) < .56) & (V[:, 2] > 2.45) & (V[:, 2] < 3.1))
for s, n in ((1, 'fan.L'), (-1, 'fan.R')): m.joint(n, 'body', [3.3 * s, 3.896, 2.64], Z, [k & (p['A']['POSITION'][:, 0] * s > 0) for k, p in zip(fan, m.P)])
sp = lambda k: {n: dict(rot=spin(k, Z)) for n in ('fan.L', 'fan.R')}
m.idle(extra=sp(8)); m.taxi(v=4.8, steer=20, flap=16, extra=sp(10), bob=1.3)
m.circuit(T=12., pitch=8., v=15., flap=30, extra=sp(40), lift=(2.4, 5.6), land=(7.9, 10.9), gear=((3.8, 5.9), (6.6, 9.0)), rollk=4)
m.bank('Lazy Turn', dur=9., roll=34., v=24., ail=14, rud=11, pull=3, extra=sp(20))
# a wing-over: up, round on one wing, and down the other way
T = 9.; r = lambda t: at(t, [(0, 0), (1, 0), (3, 78), (4, 78), (5.6, 0), (6, 0), (7.2, -26), (8.6, 0)]); p = lambda t: at(t, [(0, 0), (1, -16), (2.4, -22), (3.8, 2), (4.8, 16), (6, 8), (7.2, -5), (8.6, 0)])
m.play('Wing Over', T, m.merge(m.fly(lambda t: (m.H * 1.25 + at(t, [(0, 0), (.6, 0), (3.2, .12), (5.9, -.03), (8, 0)]) * m.size) * Y - at(t, [(1.6, 0), (4, .07), (7.6, 0)]) * m.size * X, lambda t: r(t) * Z + p(t) * X - at(t, [(1.8, 0), (3.6, 30), (6.6, 0)]) * Y), m.legs([], up0=True), sp(22), m.hinge(ail=(lambda t: at(t, [(.7, 0), (1.3, 15), (3, 2), (3.9, -4), (4.5, -15), (5.6, -2), (6.4, -10), (7.2, 0), (7.8, 9), (8.6, 0)]), lambda t: -at(t, [(.7, 0), (1.3, 15), (3, 2), (3.9, -4), (4.5, -15), (5.6, -2), (6.4, -10), (7.2, 0), (7.8, 9), (8.6, 0)])), elev=[(0, 0), (.5, -9), (2.4, -6), (3.6, -14), (5, -9), (6.4, -6), (7.4, 3), (8.6, 0)], rud=lambda t: at(t, [(1.4, 0), (2.8, -18), (4.4, -6), (6, 6), (7.6, 0)]))), speed=22, power=1.2, sound='whoosh', soundAt=1.)
m.preflight(T=9.5, canopy=36., flap=36, rud=22)
m.finish('Idle', 'Taxi', 'Take Off And Land', 'Lazy Turn', 'Wing Over', 'Preflight Check')
