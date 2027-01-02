import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v032_razorstrike')
wing, can, fin = m.foils()
m.pair('flap', *wing.cut(1.75, 3.35, .82)); m.pair('ail', *wing.cut(3.4, 5.1, .76)); m.surf('rud', *fin.cut(4.1, 6.7, .70), tn=.25)
# the foreplanes turn as a whole on a spigot
for s, q in ((1, '.L'), (-1, '.R')):
    f = np.array([s, 1, 1]); m.joint('canard' + q, 'body', np.array([.8, 3.32, 2.75]) * f, X * s, None); m.ax['canard' + q] = -X
    m.rig(m.inbox(np.array([.78, 3.1, .9]) * f, np.array([2.9, 3.85, 4.1]) * f), 'canard' + q); m.cyl(np.array([.55, 3.32, 2.75]) * f, np.array([1.0, 3.36, 2.75]) * f, .07, bone='canard' + q, segs=12)
m.gears_(1, 1, m_inx=-.25)
m.cockpit()
m.idle(shake=.005); m.taxi(v=6., steer=20.); m.circuit(T=10., pitch=13., v=19., gear=((3., 4.8), (5.7, 7.6)), land=(6.8, 9.1), canardk=.8)
m.bank(roll=52., dur=7., pull=6.)
# two quick quarter rolls with a stop between them, then the other way round
m.setup(m.main, m.nose, .24)
an = lambda t: at(t, [(0, 0), (.8, 0), (1.35, 92, 'snap'), (1.9, 90), (2.0, 90), (2.55, 182, 'snap'), (3.1, 180), (3.2, 180), (4.3, 364), (4.7, 359), (5.1, 360)])
s = lambda t: at(t, [(0, 0), (.7, 0), (.85, 22), (1.15, -8), (1.4, 0), (1.9, 0), (2.05, 22), (2.35, -8), (2.6, 0), (3.1, 0), (3.3, 20), (4.1, 14), (4.35, -9), (4.8, 0)])
m.play('Point Roll', 6., m.merge(m.fly(lambda t: m.H * Y + noise(t, 6, .05, 3) * Y + np.sin(np.radians(an(t))) * -.35 * X, lambda t: an(t) * Z - (2 + np.sin(np.radians(an(t) / 2)) * 3) * X), m.hinge(ail=(s, lambda t: -s(t)), flap=(lambda t: s(t) * .6, lambda t: -s(t) * .6), canard=lambda t: 3 + np.abs(s(t)) * .5, rud=lambda t: np.sin(np.radians(an(t))) * -10), m.air()), speed=38, power=1.6, sound='whoosh', soundAt=.8)
m.preflight(T=9.5, canopy=38.)
m.finish('Idle', 'Taxi', 'Take Off And Land', 'Bank Turn', 'Point Roll', 'Preflight Check')
