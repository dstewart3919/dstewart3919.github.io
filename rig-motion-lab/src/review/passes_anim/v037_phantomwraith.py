import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v037_phantomwraith')
h = Sheet(m.id); fin, stab = m.foils(); G = m.trgears()
rows = [(538, 151, 452), (530, 166, 452), (520, 186, 452), (510, 208, 450), (502, 221, 446), (495, 239, 436), (488, 280, 430), (480, 291, 428), (460, 311, 424), (440, 331, 416), (424, 348, 414), (400, 372, 408), (393, 380, 405)]
f = m.planfoil(rows, h)
for nm, r0, r1, c in (('flap', 480, 445, 18.5), ('ail', 430, 400, 15.5)):
    a, b = f.pt(h.x(r0), 1), f.pt(h.x(r1), 1); d = np.array([0, 0, c * h.s['top']]); m.pair(nm, a + d, b + d, [0, 0, -c * h.s['top'] * 1.7], tn=.3)
m.pair('rud', *fin.cut(4.3, 6.05, .70), tn=.2)
# the tail planes turn as a whole on their spigots
q = stab.pt(2.2, .45); zz = h.Z(452); fl = np.array([-1, 1, 1])
for s, n in ((1, 'stab.L'), (-1, 'stab.R')):
    g = np.array([s, 1, 1]); m.joint(n, 'body', np.array([1.9, h.y(189), zz]) * g, -X, m.both(m.inbox(np.array([1.84, 2.4, -9.1]) * g, np.array([5.3, 2.9, -5.6]) * g), m.inbox(np.array([1.65, 2.5, zz - .2]) * g, np.array([2.35, 3., zz + .2]) * g)))
m.leg('N', G[0], aft=1); m.leg('M', G[1], aft=1, shrink=.8, belly=1.57, ylim=(1.4, 2.0)); m.setup([0, .32, -1.563], [0, .32, 5.673], .17)
D, B = m.bays('Bay', -.60, .60, -2.4, 1.3, .95, n=2, kind=(3.0, .15), ylim=(1.7, 2.6), ribs=3, col=(.13, .13, .135))
m.cockpit(cut=None)
m.idle(shake=.0035, dur=7.); m.taxi(v=5.5, steer=15); m.circuit(T=11., pitch=11., v=20., flap=18)
sb = lambda k, o=0: (k, k)
m.bank('Combat Turn', dur=7., roll=62., pull=7., ail=14, v=36., rud=9)
m.barrel('Aileron Roll', dur=5., t0=.8, t1=2.9, rad=.02, ail=20, v=40.)
rk = lambda t: at(t, [(0, 0), (2.2, 0), (3.2, 1, 'back'), (5.6, 1), (6.6, 0), (9, 0)])
m.play('Weapons Bay', 9., m.merge(m.fly(lambda t: m.H * Y + noise(t, 9, .05, 2) * Y + noise(t, 9, .06, 4) * X, lambda t: noise(t, 9, 1.2, 5) * Z - 1.5 * X), m.legs([], up0=True), {d: m.ang(d, [(0, 0), (.8, 0), (1.7, 104, 'back'), (6.9, 104), (7.9, 0)]) for d in D}, {b: dict(move=lambda t: rk(t) * np.array([0, -.78, .12]), rot=lambda t: rk(t) * 2.5 * X) for b in B}, m.hinge(ail=(lambda t: noise(t, 9, 2, 7), lambda t: noise(t, 9, 2, 8)), stab=lambda t: noise(t, 9, 1.4, 9), rud=lambda t: noise(t, 9, 1.5, 3))), speed=34, power=1.1, sound='servo', soundAt=.8)
m.preflight(T=9., canopy=36.)
m.finish('Idle', 'Taxi', 'Take Off And Land', 'Combat Turn', 'Aileron Roll', 'Weapons Bay', 'Preflight Check')
