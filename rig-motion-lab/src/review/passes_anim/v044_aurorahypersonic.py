import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v044_aurorahypersonic')
h = Sheet(m.id); fin, stab = m.foils(); G = m.trgears()
rows = [(541, 124, 505), (535, 144, 505), (526, 170, 504), (521, 190, 500), (518, 202, 480), (505, 256, 471), (491, 306, 462), (486, 319, 461), (470, 342, 460), (440, 380, 457), (410, 419, 454), (398, 435, 453)]
f = m.planfoil(rows, h)
for nm, r0, r1, c in (('flap', 483, 445, 15), ('ail', 440, 405, 12.5)):
    a, b = f.pt(h.x(r0), 1), f.pt(h.x(r1), 1); d = np.array([0, 0, c * h.s['top']]); m.pair(nm, a + d, b + d, [0, 0, -c * h.s['top'] * 1.7], tn=.25)
P = [np.array([1.02, 3.1, -9.3]), np.array([2.75, 4.2, -5.5])]; ax = unit(stab.pt(2.4, .4) - stab.pt(1.1, .4))
for s, n in ((1, 'stab.L'), (-1, 'stab.R')): g = np.array([s, 1, 1]); m.joint(n, 'body', stab.pt(1.1, .55) * g, -np.array([ax[0], s * ax[1], 0]), m.whole(lambda V: ((V >= np.sort([P[0] * g, P[1] * g], 0)[0]) & (V <= np.sort([P[0] * g, P[1] * g], 0)[1])).all(1) & (V[:, 1] > 3.05 + (np.abs(V[:, 0]) - 1.05) * .33)))
m.leg('N', G[0], aft=1, shrink=.8); m.leg('M', G[1], aft=1, shrink=.72, belly=2.16, ylim=(1.95, 2.35), x01=(2.10, 2.52)); m.setup([0, 1.209, -3.8], [0, 1.209, 2.884], .17); m.cockpit()
m.idle(dur=7., shake=.003, extra=m.hinge(stab=lambda t: noise(t, 7, 1.2, 4))); m.taxi(v=6., steer=12, flap=0)
m.circuit(T=11., pitch=9., v=24., flap=12, lift=(2.8, 5.4), land=(7.4, 9.9), gear=((3.9, 5.5), (6., 8.2)), extra=m.hinge(stab=[(1.9, 0), (2.5, -14), (3.4, -3), (5, 0), (9, -5), (9.7, -14), (10.5, 0)]), power=(1.2, 2))
# throttle up: a surge, a shudder as the shock takes hold, then dead smooth at full burn
T = 10.; q = lambda t: at(t, [(0, 0), (1.2, 0), (3.2, 1), (7, 1), (9, 0), (10, 0)]); sh = lambda t: pulse(t, 1.6, 3.6, .5, .7)
m.play('Hypersonic Dash', T, m.merge(m.fly(lambda t: (m.H * .9) * Y + at(t, [(0, 0), (1.2, 0), (1.9, -.04), (3.4, .12), (7., .10), (9.2, 0)]) * m.size * Z + sh(t) * noise(t, 2, .05, 3, 13) * Y, lambda t: at(t, [(0, -1), (1.2, -1), (2., -4), (3.4, 1.2), (7, .8), (8.2, -2.5), (9.6, -1)]) * X + (sh(t) * noise(t, 2, .7, 6, 13) + (1 - q(t)) * noise(t, T, 1, 5)) * Z), m.legs([], up0=True), m.hinge(stab=lambda t: at(t, [(0, 0), (1.4, -4), (3.4, 2), (7, 1), (8., -4), (9.6, 0)]) + sh(t) * noise(t, 2, 1.5, 9, 13), ail=(lambda t: (1 - q(t)) * noise(t, T, 2, 7), lambda t: -(1 - q(t)) * noise(t, T, 2, 7)), flap=[(0, 0), (1.4, 0), (3.2, -5), (7, -5), (9, 0)])), speed=60, sound='jet', soundAt=1.2, power=[(0, 1), (1.2, 1), (2.2, 2), (7, 2), (8.4, .8), (10, 1)], glow=[(0, 1), (1.2, 1), (2.6, 2.6), (7, 2.6), (8.8, 1), (10, 1)])
m.bank('High Speed Turn', dur=9., roll=42., v=50., pull=4., ail=12, rud=0, side=.04); m.preflight(T=8.5, canopy=30., flap=20)
m.finish('Idle', 'Taxi', 'Take Off And Land', 'Hypersonic Dash', 'High Speed Turn', 'Preflight Check')
