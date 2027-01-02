import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v047_voidneedle')
top, low = m.foils(); zs = lambda u: 6.99 - (u - 280) * 13.98 / 655; ys = lambda r: (305 - r) * 13.98 / 655
m.surf('rud', *top.cut(2.95, 4.15, .62), tn=.18)
# the two lower fins swing out from the hull on root hinges
r0, r1 = low.pt(1.09, .1), low.pt(1.09, .9)
for s, n in ((1, 'fin.L'), (-1, 'fin.R')): q = np.array([s, 1, 1]); lo, hi = np.sort([np.array([.98, .2, -6.75]) * q, np.array([3., 2.05, -3.2]) * q], 0); m.joint(n, 'body', (r0 + r1) / 2 * q, Z * s, m.whole(lambda V: ((V >= lo) & (V <= hi)).all(1)))
m.skid('N', ([-.25, -.05, zs(500) - 1.0], [.25, 2.1, zs(500) + .6]), ys(237), shrink=.72); m.setup([0, 0, -5.], [0, 0, zs(500)], .2); m.cockpit()
gl = [(0, .8), (2, 1.25), (4, .8), (6, 1.35), (8, .8)]
m.play('Idle', 8., m.merge(m.fly(lambda t: noise(t, 8, .0012 * m.size, 3, 10) * Y), m.hinge(rud=lambda t: noise(t, 8, 2, 4))), power=.35, glow=gl)
up = lambda K: m.hinge(fin=K)
m.liftoff(H=.2 * m.size, nod=5., t=(1.6, 4.4, 7., 9.8), extra=up([(1.7, 0), (3.8, 34, 'back'), (7.2, 34), (9.2, 0)]))
m.hover('Drift', dur=9., H=.17 * m.size, amt=1.3, up=True, extra=m.hinge(fin=(lambda t: 34 + wave(t, 9, 5, .1), lambda t: 34 + wave(t, 9, 5, .6)), rud=lambda t: wave(t, 9, 8, .3)), glow=[(0, .9), (4.5, 1.4), (9, .9)])
# spins round its own needle axis, faster and faster, then stops dead
T = 6.; an = lambda t: at(t, [(0, 0), (.8, 0), (3.2, 540, 'in'), (4.5, 1080, 'out'), (6, 1080)]); m.play('Drill', T, m.merge(m.fly(lambda t: .2 * m.size * Y + pulse(t, .6, 4.8, 1, 1) * .06 * m.size * Z, lambda t: an(t) * Z), m.air(up([(0, 34), (.7, 34), (1.6, -4), (3.6, -4), (4.6, 40), (5.4, 34)]))), speed=55, power=[(0, 1), (.8, 1.6), (3.4, 2), (4.6, .8), (6, 1)], glow=[(0, 1), (3.2, 2.4), (4.6, .8), (6, 1)], sound='whoosh', soundAt=.8)
m.dash('Needle Dash', kick=.13, H=.2 * m.size, pitch=3., extra=m.hinge(fin=[(0, 34), (1., 40), (1.5, 12, 'snap'), (4.6, 12), (5.2, 46), (6.4, 34)], rud=lambda t: noise(t, 7, 2, 6)), sound='zap')
m.play('Cockpit Open', 6., m.merge(m.hinge(canopy=[(0, 0), (.2, 0), (1.5, 36, 'back'), (4.2, 36), (5.7, 0)], rud=[(1.8, 0), (2.4, 22), (3.2, -22), (3.8, 0)])), loop=False, sound='hiss', soundAt=.2, glow=[(0, 1), (1, .5), (4.4, .5), (6, 1)])
m.finish('Idle', 'Lift Off And Land', 'Drift', 'Drill', 'Needle Dash', 'Cockpit Open')
