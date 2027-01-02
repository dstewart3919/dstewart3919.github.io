import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v056_twinhullcobra')
h = Sheet(m.id); z, y = h.z, h.y; XB = 2.42; f = np.array([-1, 1, 1])
# each side hull is one piece on the bridge spars: it slides out and pitches on them
out = m.whole(lambda V: np.abs(V[:, 0]) > 1.38)
for s, n in ((1, 'hull.L'), (-1, 'hull.R')): m.joint(n, 'body', [1.7 * s, y(188), -.3], X, [k & (p['A']['POSITION'][:, 0] * s > 0) for k, p in zip(out, m.P)]); print(n, m.n(m.on(n)))
for q in (560, 620, 700, 780): m.cyl([-2.1, y(190), z(q)], [2.1, y(190), z(q)], .11, segs=12, bone='body', color=(.45, .45, .44), metal=.95, rough=.2)
# skids under the side hulls, twin chin guns, sensor vane, main bells
for q, u in (('F', 470), ('A', 780)):
    for s, n in ((1, 'L'), (-1, 'R')):
        c = np.array([XB * s, 0, z(u)]); b = float(m.skiny2(XB * s, z(u))) if hasattr(m, 'skiny2') else 1.0; sel = [k & ~t for k, t in zip(m.whole(lambda V: (np.abs(V[:, 0] - c[0]) < .42) & (np.abs(V[:, 2] - c[2]) < .8) & (V[:, 1] < h.g + 1.15)), m.tex())]; sel = m.less(sel, m.whole(lambda V: V[:, 1] > h.g + .35)); lo, hi = m.bounds(sel); by = hi[1] - .12; nm = f'gear.{q}.{n}'; m.joint(nm, 'hull.' + n, [c[0], by, c[2]], X, sel); L = by - lo[1]; m.gears[nm] = dict(fold=0, doors=[], wheels=[], tuck=np.array([0, L * .85 - .05, 0]), shrink=.85, steer=None, open=88, keep=True); print(nm, m.n(sel), round(L, 2))
guns = m.whole(lambda V: (np.abs(V[:, 0]) < .27) & (np.abs(V[:, 1] - y(227)) < .2) & (V[:, 2] > z(446)), mats=lambda k: 'MAT_V01' not in k); m.joint('turret', 'body', [0, y(226), z(436)], Y, guns)
for s, n in ((1, 'gun.L'), (-1, 'gun.R')): m.joint(n, 'turret', [.13 * s, y(228), z(420)], X, m.whole(lambda V: (np.hypot(V[:, 0] - .13 * s, V[:, 1] - y(228)) < .07) & (V[:, 2] > z(422))))
vane = m.whole(lambda V: (np.abs(V[:, 0]) < .06) & (V[:, 1] > y(79) - .13) & (np.abs(V[:, 2] - z(735)) < .4)); m.joint('vane', 'body', [0, y(79), z(735)], Y, vane)
bells = m.whole(lambda V: (V[:, 2] < z(860)) & (np.abs(V[:, 0]) < .85) & (V[:, 1] > y(218)) & (V[:, 1] < y(158)) & (V[:, 2] < z(872)), mats=lambda k: 'MAT_V01' not in k)
top = m.skiny(0, z(790))[-1]; m.lid('hatch', -.5, .5, z(812), z(764), (top - .4, top + .4), hinge='front', depth=.3)
m.setup([0, h.g, z(780)], [0, h.g, z(470)], .17); D = 8.
sl = lambda fx, fr=None, fz=None: {n: dict(move=(lambda t, s=s: np.asarray(at(t, fx) if isinstance(fx, list) else fx(t), float) * s * X + (0 if fz is None else np.asarray(fz(t, s), float) * Z)), rot=(lambda t, s=s: 0. * t[:, None] * X if fr is None else np.asarray(fr(t, s), float))) for n, s in (('hull.L', 1), ('hull.R', -1))}
tu = lambda a, b=0.: dict(turret=dict(rot=vec(b, a)))
m.play('Idle', D, m.merge(m.fly(lambda t: noise(t, D, .0012 * m.size, 3, 12) * Y), tu([(0, 0), (1.5, 0), (2.6, 18), (3.8, 18), (5.6, -14), (6.6, -14), (8, 0)]), dict(vane=dict(rot=lambda t: wave(t, D, 35) * Y + wave(t, D / 2, 14, .1) * Y))), glow=[(0, 1), (4, 1.25), (8, 1)], power=.4)
m.liftoff(T=11.5, t=(1.6, 4.6, 7.2, 10.1), gear=((2.6, 4.2), (6.8, 8.6)), nod=3.5, extra=m.merge(sl([(1.8, 0), (4.8, .42, 'back'), (7.2, .42), (9.4, 0)]), dict(vane=dict(rot=spin(1, Y)))))
m.play('Hull Spread', 8., m.merge(m.fly(lambda t: .055 * m.size * Y + wave(t, 8, .05) * Y, lambda t: wave(t, 4, .8) * X + wave(t, 8, 1.4) * Z), m.legs([], up0=True), sl([(0, 0), (.4, 0), (1.8, .62, 'back'), (6., .62), (7.6, 0)], fr=lambda t, s: at(t, [(1.8, 0), (2.8, 7 * s), (4.2, -7 * s), (5.4, 0)]) * X, fz=lambda t, s: at(t, [(1.8, 0), (2.8, .3 * s), (4.2, -.3 * s), (5.4, 0)]))), sound='servo', soundAt=.4, glow=[(0, 1), (2, 1.5), (6, 1.5), (8, 1)], power=.7)
m.bank('Scissor Turn', dur=8.5, roll=36., v=28., pull=5., side=.06, extra=m.merge(sl(lambda t: .25 + 0 * t[:, None], fr=lambda t, s: wave(t, 8.5, 9 * s, .2) * X, fz=lambda t, s: wave(t, 8.5, -.35 * s, .15))))
T = 5.; sh = [(1. + .16 * i, i % 2) for i in range(12)]
m.play('Twin Guns', T, m.merge({n: dict(move=lambda t, j=j: sum(at(t, [(s - .01, 0), (s + .025, -.26, 'out'), (s + .22, 0)]) for s, k in sh if k == j) * Z) for j, n in enumerate(('gun.L', 'gun.R'))}, tu(lambda t: at(t, [(0, 0), (.9, 20), (3., -20), (4.2, 0)]) + sum(spring(t, s, .8, 7, 14) for s, _ in sh), [(0, 0), (.9, 4), (3, 4), (4.2, 0)]), m.fly(lambda t: -sum(spring(t, s, .0012 * m.size, 3, 8) for s, _ in sh) * Z)), loop=False, sound='shot', soundAt=1.)
m.dash('Six Engine Burn', T=7.5, t=(1.3, 2.2, 4.8, 6.6), kick=.12, v=60, pitch=3., extra=sl([(0, .2), (1., .5), (1.7, -.02, 'back'), (4.8, -.02), (5.8, .45), (7.2, .2)], fz=lambda t, s: at(t, [(0, 0), (1.2, -.2), (2., .25, 'back'), (4.8, .2), (6.2, 0)])))
m.play('Hatch And Sensors', 7., m.merge(m.hinge(hatch=[(.2, 0), (1.6, 70, 'back'), (4.6, 70), (6.2, 0)]), dict(vane=dict(rot=spin(lambda t: at(t, [(.6, 0), (5.8, 3)]).ravel(), Y))), tu([(1, 0), (2, 40), (3.6, -40), (4.8, 0)], [(1, 0), (2, 10), (4, 10), (4.8, 0)])), loop=False, sound='hiss', soundAt=.2)
m.left = ['cockpit panes are set in the hull and stay shut; a dorsal hatch opens instead']
m.finish('Idle', 'Lift Off And Land', 'Hull Spread', 'Scissor Turn', 'Twin Guns', 'Six Engine Burn', 'Hatch And Sensors')
