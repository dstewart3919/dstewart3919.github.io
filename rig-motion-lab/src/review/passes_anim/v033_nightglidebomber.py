import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v033_nightglidebomber')
h = Sheet(m.id); T = m.trgears()
rows = [(612, 119, 501), (600, 132, 491), (590, 146, 482), (582, 160, 475), (574, 172, 469), (566, 184, 474), (556, 200, 481), (548, 212, 486), (540, 222, 480), (520, 247, 462), (500, 273, 443), (480, 299, 426), (465, 317, 413), (440, 345, 431), (420, 366, 447), (400, 388, 464), (380, 410, 481), (360, 432, 497), (342, 450, 510), (330, 470, 518)]
f = m.planfoil(rows, h); te = lambda r: np.interp(-r, [-q[0] for q in rows], [q[2] for q in rows])
for nm, r0, r1, c in (('rud', 370, 333, 18.5), ('ail', 415, 370, 20.5), ('elev', 458.75, 415, 21.5)):
    a, b = f.pt(h.x(r0), 1), f.pt(h.x(r1), 1); d = np.array([0, 0, c * h.s['top']]); m.pair(nm, a + d, b + d, [0, 0, -c * h.s['top'] * 1.9], tn=.3)
m.gears_(-1, 1, m_split=True)
D, B = m.bays('Bay', -1.05, 1.05, -4.1, 1.9, 1.15, n=2, rows=2, kind=(2.4, .26), ribs=4)
m.idle(shake=.003); m.taxi(v=4.5, steer=14, flap=0)
m.circuit(T=13., pitch=6., v=17., flap=16, lift=(2.8, 6.4), land=(8.6, 12.), gear=((4.2, 6.8), (7.0, 9.8)), rollk=3)
m.bank('Night Turn', dur=12., roll=24., v=24., ail=10, pull=2.5, rud=0)
F = lambda t: m.H * Y + noise(t, 10., .06, 2) * Y
m.play('Bomb Run', 10., m.merge(m.fly(F, lambda t: noise(t, 10, .5, 5) * Z - (1 + pulse(t, 4.0, 7.4, .8, 1.6) * 1.2) * X), m.hinge(**{'door.Bay': 0}), m.legs([], up0=True), {d: m.ang(d, [(0, 0), (1.2, 0), (2.8, 100, 'back'), (6.6, 100), (8.3, 0)]) for d in D}, m.drop(B, 3.4, .45, fall=m.belly_ + m.H * .9, back=9.), m.hinge(ail=(lambda t: noise(t, 10, 2, 7), lambda t: noise(t, 10, 2, 8)), elev=lambda t: noise(t, 10, 1.5, 9) - pulse(t, 3.4, 5.6) * 4, rud=(lambda t: noise(t, 10, 2, 3), lambda t: noise(t, 10, 2, 4)))), speed=24, power=1., sound='servo', soundAt=1.2)
W = lambda k: lambda t: at(t, [(.5 + k, 0), (.9 + k, 22), (1.5 + k, 22), (2.1 + k, -20), (2.6 + k, -20), (3.1 + k, 0)])
m.play('Trailing Edge Check', 7., m.merge(m.hinge(elev=(W(.5), W(.5)), ail=(W(1.), W(1.)), rud=(W(1.5), W(1.5))), {q: m.ang(q, lambda t, s=s, k=k: at(t, [(4.6 + k, 0), (5.0 + k, 24 * s), (5.4 + k, -24 * s), (5.8 + k, 0)]) + W(k0)(t)) for q, s, k, k0 in (('ail.L', 1, 0, 1.), ('ail.R', -1, 0, 1.), ('rud.L', 1, .2, 1.5), ('rud.R', -1, .2, 1.5))}), loop=False, sound='servo', soundAt=.5)
m.finish('Idle', 'Taxi', 'Take Off And Land', 'Night Turn', 'Bomb Run', 'Trailing Edge Check')
