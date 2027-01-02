import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v052_crystaldart')
h = Sheet(m.id); z, y, zt = h.z, h.y, lambda p: h.z(p, 'top'); g3 = lambda n: 'gem' in n
# every crystal with its stone sheath swings on the claw that holds it
P = {'horn': ([0, y(126), z(622)], [0, y(24), z(856)], 1.05, None), 'quill': ([1.0, y(166), z(792)], [2.0, y(104), z(918)], .62, 1), 'wingF': ([1.75, y(226), zt(250)], [3.35, y(214), zt(372)], .72, 1), 'wingA': ([1.65, y(212), zt(380)], [3.5, y(196), zt(506)], .78, 1), 'legF': ([.75, y(292), z(592)], [1.6, y(350), z(738)], .6, 1), 'legA': ([1.25, y(268), z(696)], [2.55, y(351), z(896)], .78, 1)}
AX = {'horn': X, 'quill': [.55, 0, .8], 'wingF': Y, 'wingA': Y, 'legF': [-1, 0, .25], 'legA': [-1, 0, .25]}
used = None
for k, (A, B, r, mir) in P.items():
    for s, sf in (((1, '.L'), (-1, '.R')) if mir else ((1, ''),)):
        f = np.array([s, 1, 1]); a, b = np.array(A, float) * f, np.array(B, float) * f; d = unit(b - a); L = np.linalg.norm(b - a)
        def fn(V): q = (V - a) @ d; return (q > -.10 * L) & (q < 1.12 * L) & (np.linalg.norm(V - a - q[:, None] * d, axis=1) < r)
        s_ = m.whole(fn); s_ = [u & v for u, v in zip(s_, m.on('body'))]; ax = np.array(AX[k], float) * ([1, 1, 1] if s > 0 else [1, -1, -1]); m.joint(k + sf, 'body', a, ax, s_); print(k + sf, m.n(s_))
o = np.array([.98, y(244), z(745)])
for s, n in ((1, 'core.L'), (-1, 'core.R')): m.joint(n, 'body', o * [s, 1, 1] + [0, 0, -.6], Z, m.whole(lambda V: (np.hypot(V[:, 0] - s * o[0], V[:, 1] - o[1]) < .62) & (V[:, 2] < o[2] + .6) & (V[:, 2] > o[2] - 1.2), mats=lambda n: 'gem' not in n and 'MAT_V01' not in n))
can = m.whole(lambda V: (np.abs(V[:, 0]) < .9) & (V[:, 1] > 5.5) & (V[:, 1] < 8.2) & (V[:, 2] > .1) & (V[:, 2] < 5.7), mats=g3); m.joint('canopy', 'body', [0, y(150), z(608)], -X, can)
# the cradle under the canopy crystal
m.cube([0, 6.02, 2.4], [.62, .24, 2.5], bone='body', color=(.04, .038, .042), metal=.7, rough=.4); m.lathe([0, 6.12, 2.6], [0, 6.42, 2.6], [(0, .3), (.6, .22), (1, .03)], segs=6, bone='body', angle=12, mat=m.newmat('Crystal heart', .3, 0., (1.1, .35, 2.6)), color=(.7, .4, 1), wear=0)
m.setup([0, 2.5, -3.], [0, 2.5, 3.], .13); fan = lambda f, ph=.12: m.merge(*[m.hinge(**{k: (lambda t, i=i: f(t, i))}) for i, k in enumerate(P)])
spin_ = lambda k: {'core.L': dict(rot=spin(k, Z)), 'core.R': dict(rot=spin(-k if not callable(k) else (lambda t: -np.asarray(k(t))), Z))}
D = 10.; p, r = m.sway(D, 1.5)
br = lambda t, i: 2.2 * wave(t, D / 2, 1., -.07 * i) + noise(t, D, .8, 30 + i)
m.play('Idle', D, m.merge(m.fly(lambda t: p(t) + .45 * Y, r), fan(br), spin_(3)), glow=[(0, .9), (2.5, 1.35), (5, .9), (7.5, 1.35), (10, .9)], power=.6)
B = [(0, 0), (.5, -5), (1.9, 1, 'back'), (4.4, 1), (6.4, 0)]
bl = {'horn': 20, 'quill': -24, 'wingF': -28, 'wingA': -30, 'legF': 22, 'legA': 24}
m.play('Bloom', 7., m.merge(m.fly(lambda t: at(t, [(0, 0), (1.4, .19), (4.6, .19), (6.6, 0)]) * m.size * Y + noise(t, 7, .004 * m.size, 4) * pulse(t, .5, 6.5) * X, lambda t: at(t, [(.6, 0), (2.2, -7), (4.6, -6), (6.4, 0)]) * X), m.merge(*[m.hinge(**{k: (lambda t, a=a, i=i: at(t - .12 * i, [(0, 0), (.6, -.14), (1.9, 1, 'back'), (4.3, 1), (6., 0)]) * a)}) for i, (k, a) in enumerate(bl.items())]), m.hinge(canopy=[(1.2, 0), (2.6, 30, 'back'), (4., 30), (5.6, 0)]), spin_(lambda t: at(t, [(0, 0), (6.6, 6)]).ravel())), loop=False, sound='charge', soundAt=.3, glow=[(0, 1), (1.9, 3.), (4.3, 2.6), (6.4, 1), (7, 1)], power=[(0, .6), (2, .3), (4.3, .3), (6, .9), (7, .6)])
fold = {'horn': -12, 'quill': 12, 'wingF': 20, 'wingA': 14, 'legF': -26, 'legA': -20}
m.dash('Crystal Dash', T=7., H=.17 * m.size, kick=.12, pitch=5., v=70, sound='zap', extra=m.merge(*[m.hinge(**{k: (lambda t, a=a, i=i: at(t, [(0, 0), (.7, 0), (1.15, -.4), (1.7 + .05 * i, 1, 'back'), (4.6, 1), (5.3, -.7), (6.5, 0)]) * a)}) for i, (k, a) in enumerate(fold.items())], spin_(10)))
m.bank('Glide Turn', dur=9., roll=36., v=26., pull=5, side=.07, H=.24 * m.size, extra=m.merge(fan(lambda t, i: wave(t, 9., 6, .05 * i)), spin_(6)))
T = 6.; an = lambda t: at(t, [(0, 0), (.7, -14), (4.3, 372, 'io'), (5., 357), (5.5, 360)])
op = lambda t, i: at(t, [(0, 0), (.7, -.1), (2.2 + .08 * i, .8), (4.4, .7), (5.1, -.15), (5.8, 0)])
m.play('Pirouette', T, m.merge(m.fly(lambda t: (.6 + pulse(t, .2, 5.7, 1.2, 1.4) * 1.5) * Y, lambda t: an(t) * Y + pulse(t, .6, 5, 1, 1) * 9 * Z), m.merge(*[m.hinge(**{k: (lambda t, a=a, i=i: op(t, i) * a)}) for i, (k, a) in enumerate(bl.items())]), spin_(8)), glow=[(0, 1), (2.4, 2.2), (4.4, 2), (6, 1)], power=.9, sound='whoosh', soundAt=.7)
m.finish('Idle', 'Bloom', 'Crystal Dash', 'Glide Turn', 'Pirouette')
