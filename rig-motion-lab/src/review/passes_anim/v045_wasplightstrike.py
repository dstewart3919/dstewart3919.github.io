import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v045_wasplightstrike')
wing, lt, tail, fin = m.foils(); G = m.trgears()
m.pair('flap', *wing.cut(1.75, 4.95, .80), tn=.32); m.pair('ail', *wing.cut(5.05, 8.45, .77), tn=.26); m.pair('elev', *tail.cut(1.15, 3.95, .58), tn=.2); m.surf('rud', *fin.cut(3.85, 6.55, .68), tn=.24)
m.leg('N', G[0], aft=-1); m.leg('M', G[1], aft=1, shrink=.78, belly=1.40, ylim=(1.2, 1.62)); m.setup([0, 0, -1.15], [0, 0, 6.177], .17)
m.cockpit(hinge=[-.86, 2.95, 3.8], axis=Z, tol=.1)                                  # one long canopy over both seats, hinged along its right-hand rail
m.idle(shake=.0045); m.taxi(v=5., steer=19, flap=20)
m.circuit('Touch And Go', T=11., pitch=8., v=17., flap=32, lift=(2.2, 5.), land=(7.2, 10.), gear=((3.4, 5.2), (5.9, 8.1)), rollk=6)
m.bank(dur=8., roll=45., v=28., ail=17, rud=10, pull=5.)
# a tight inside loop on the spot
T = 7.; an = lambda t: at(t, [(0, 0), (1., 0), (5.2, 360), (7, 360)]); rr = .085 * m.size; H = .3 * m.size
m.play('Inside Loop', T, m.merge(m.fly(lambda t: (H * .95 + rr * (1 - np.cos(np.radians(an(t))))) * Y + rr * np.sin(np.radians(an(t))) * Z, lambda t: -(1 + an(t) * 360 / 360) * X), m.legs([], up0=True), m.hinge(elev=[(0, -1), (.6, -1), (1.1, -19), (3.2, -15), (4.8, -17), (5.4, 3), (6.2, -1)], ail=(lambda t: noise(t, T, 2, 7), lambda t: -noise(t, T, 2, 7)), rud=lambda t: at(t, [(1, 0), (2.4, 5), (4, -4), (5.4, 0)]))), speed=26, power=[(0, 1), (1, 1.8), (3.4, 1.8), (4.6, .7), (6, 1), (7, 1)], sound='whoosh', soundAt=1.)
m.preflight('Student Check', T=9., canopy=62., flap=34, order=())
m.finish('Idle', 'Taxi', 'Touch And Go', 'Bank Turn', 'Inside Loop', 'Student Check')
