import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v038_mirageinterceptor')
_play = m.play; m.play = lambda *a, **k: _play(*a, **dict(dict(fps=15), **k))          # a small file: fewer keys keep it under the size limit
wing, vent, fin = m.foils(); G = m.trgears()
m.pair('flap', *wing.cut(1.45, 2.75, .83), tn=.2); m.pair('ail', *wing.cut(2.8, 4.15, .78), tn=.16); m.surf('rud', *fin.cut(4.1, 6.3, .70), tn=.22)
m.leg('N', G[0], aft=1); m.leg('M', G[1], aft=1, shrink=.78); m.setup([0, 0, -3.888], [0, 0, 4.354], .18)
for s, n in ((1, 'brake.L'), (-1, 'brake.R')): m.lid(n, *sorted((s * .30, s * .62)), 1.3, 2.35, (2.4, 3.9), depth=.10)
m.cockpit()
m.idle(shake=.0045); m.taxi(v=6.5, steer=13, flap=0)
m.circuit(T=10.5, pitch=12., v=22., flap=14, lift=(2.4, 5.), land=(7., 9.4), gear=((3.4, 5.0), (5.7, 7.7)))
# nose high, burner lit, a half turn round its own axis on the way up, then over the top and level
T = 8.; up = lambda t: at(t, [(0, 0), (1.0, 0), (2.9, 1), (4.8, 1), (6.8, 0), (8, 0)]); tw = lambda t: at(t, [(0, 0), (2.4, 0), (4.6, 180), (5.0, 180), (6.8, 360)])
m.H = .26 * m.size
m.play('Zoom Climb', T, m.merge(m.fly(lambda t: (m.H + up(t) * .05 * m.size) * Y, lambda t: -(1 + up(t) * 30) * X + tw(t) * Z), m.legs([], up0=True), m.hinge(ail=(lambda t: at(t, [(2.1, 0), (2.5, 15), (4.2, 8), (4.7, -8), (4.9, 0), (5.1, 14), (6.4, 6), (6.9, -5), (7.4, 0)]), lambda t: -at(t, [(2.1, 0), (2.5, 15), (4.2, 8), (4.7, -8), (4.9, 0), (5.1, 14), (6.4, 6), (6.9, -5), (7.4, 0)])), flap=[(.9, 0), (1.5, -14), (2.5, 1), (4.8, 2), (5.6, -9), (6.6, 0)], rud=lambda t: noise(t, T, 2.5, 3))), speed=36, power=[(0, 1), (1., 1), (1.8, 2), (4.8, 2), (6, 1), (8, 1)], glow=[(0, 1), (1.8, 1.8), (4.8, 1.8), (6, 1), (8, 1)], sound='jet', soundAt=1.)
m.H = .18 * m.size; m.bank('Fast Turn', dur=6.5, roll=58., pull=8., v=40., ail=15, rud=8)
m.preflight(T=9., canopy=42.)
m.finish('Idle', 'Taxi', 'Take Off And Land', 'Zoom Climb', 'Fast Turn', 'Preflight Check')
