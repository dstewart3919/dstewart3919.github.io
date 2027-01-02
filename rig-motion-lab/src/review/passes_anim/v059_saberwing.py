import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v059_saberwing')
wing, fin = m.foils(); k = 13.97 / 528; z, y = lambda u: 6.985 - (u - 365) * k, lambda r: (278 - r) * k; kt = 13.97 / 547
m.pair('ail', *wing.cut(2.6, 3.95, .84), tn=.2); m.pair('rud', *fin.cut(4.6, 5.75, .68), tn=.16)
# the sabre wings swing up and down on the shoulders, taking their ailerons along
for s, n in ((1, 'wing.L'), (-1, 'wing.R')):
    q = np.array([s, 1, 1]); lo, hi = np.sort([np.array([1.38, -.1, -7.1]) * q, np.array([4.9, 3.8, .75]) * q], 0); w = m.whole(lambda V: ((V >= lo) & (V <= hi)).all(1)); w = m.less(w, m.whole(lambda V: np.abs(V[:, 0]) < 1.95)); m.joint(n, 'body', np.array([1.55, wing.pt(1.55, .5)[1], -1.8]) * q, Z * s, w); m.reparent('ail.' + n[-1], n); print(n, m.n(w))
    m.joint('gun.' + n[-1], 'body', np.array([72 * kt, y(154), 6.985 - (262 - 26) * kt]) * q, X, m.whole(lambda V: (np.hypot(V[:, 0] - s * 72 * kt, V[:, 1] - y(154)) < .11) & (V[:, 2] > 6.985 - (263 - 26) * kt)))
for q, x, u, b in (('N', 0, 520, y(200)), ('M', 26 * kt, 745, y(222))): m.skid(q, ([x - .42 if x else -.42, -.2, z(u) - .85], [x + .42, b + .35, z(u) + .85]), b, both=x > 0, shrink=.8)
m.setup([0, 0, z(745)], [0, 0, z(520)], .2); m.cockpit(tol=.07); D = 7.
w2 = lambda f, g=None: m.hinge(wing=(f, g or f))
m.play('Idle', D, m.merge(m.fly(lambda t: noise(t, D, .0012 * m.size, 3, 10) * Y), w2(lambda t: noise(t, D, .7, 5) + .7, lambda t: noise(t, D, .7, 6) + .7), m.hinge(rud=lambda t: noise(t, D, 1.6, 8))), glow=[(0, 1), (3.5, 1.2), (7, 1)], power=.4)
m.liftoff(T=11., nod=5., extra=m.merge(w2([(1.5, 0), (3.8, 27, 'back'), (7., 27), (9.4, 0)]), m.hinge(ail=[(.6, 0), (1.5, 20), (4.4, 0), (7, 18), (9.6, 0)])))
m.bank('Slashing Turn', dur=6.5, roll=62., v=40., pull=9., side=.09, H=.30 * m.size, extra=m.merge(w2(lambda t: 22 + wave(t, 6.5, 13, .16), lambda t: 22 - wave(t, 6.5, 13, .16))))
m.dash('Sabre Strike', T=6.5, t=(1.2, 1.9, 4., 5.8), kick=.13, pitch=6., H=.22 * m.size, v=65, extra=m.merge(w2([(0, 27), (1.1, 42), (1.7, 4, 'snap'), (4., 6), (4.8, 40), (6.2, 27)]), m.hinge(rud=lambda t: noise(t, 6.5, 2.5, 6), ail=[(4., 0), (4.5, 28), (5.2, 28), (6., 0)])))
T = 5.; sh = [(1. + .2 * i, 'LR'[i % 2]) for i in range(10)]
m.play('Wing Guns', T, m.merge(m.fly(lambda t: .19 * m.size * Y - sum(spring(t, s, .0035 * m.size, 2.6, 7) for s, _ in sh) * Z + noise(t, T, .03, 4) * Y, lambda t: at(t, [(0, 0), (.9, 3), (3.1, 3), (4.2, 0)]) * X + sum(spring(t, s, .5 * (1 if c == 'L' else -1), 3, 7) for s, c in sh) * Y), m.legs([], up0=True), w2(lambda t: 27 + noise(t, T, 1.5, 3)), {'gun.' + c: dict(move=lambda t, c=c: sum(at(t, [(s - .01, 0), (s + .03, -.4, 'out'), (s + .28, 0)]) for s, q in sh if q == c) * Z) for c in 'LR'}), speed=34, sound='shot', soundAt=1., power=1.1)
m.barrel(dur=5.5, t0=.9, t1=3.7, rad=.08, v=42, H=.27 * m.size, extra=w2([(0, 27), (.8, 27), (1.6, 14), (3.6, 14), (4.6, 27)]))
m.play('Wing And Cockpit Check', 8.5, m.merge(m.hinge(canopy=[(0, 0), (.2, 0), (1.5, 38, 'back'), (6.6, 38), (8.1, 0)], rud=[(3.8, 0), (4.4, 22), (5.2, -22), (5.8, 0)], ail=([(5., 0), (5.5, 20), (6.3, -20), (6.9, 0)], [(5., 0), (5.5, -20), (6.3, 20), (6.9, 0)])), w2([(1.3, 0), (2.6, 24, 'back'), (3.6, 24), (4.8, 0)])), loop=False, sound='servo', soundAt=.2)
m.finish('Idle', 'Lift Off And Land', 'Slashing Turn', 'Sabre Strike', 'Wing Guns', 'Barrel Roll', 'Wing And Cockpit Check')
