import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v058_ghostraptor')
h = Sheet(m.id); z = lambda p: h.z(p, 'top'); DY = 0.
rows = [(572, 129, 518), (565, 138, 518), (555, 152, 516), (545, 166, 504), (530, 188, 490), (520, 205, 480), (500, 228, 456), (485, 247, 446), (475, 262, 440), (450, 283, 424), (420, 309, 402), (390, 306, 382), (360, 301, 363), (330, 296, 345), (306, 293, 331), (298, 293, 324)]
f = m.planfoil(rows, h); print([np.round(q[0], 2).tolist() for q in f.S[::4]])
for nm, r0, r1, c in (('elevA', 469, 423, 26), ('elevB', 419, 375, 24), ('elevC', 373, 329, 22)):
    a, b = f.pt(h.x(r0), 1), f.pt(h.x(r1), 1); d = np.array([0, 0, c * h.s['top']]); m.pair(nm, a + d, b + d, [0, 0, -c * h.s['top'] * 1.6], tn=.3)
# the layered plates at the stern lift one after another like feathers
fe = []
for off, p0, p1, w in ((.95, 470, 520, .34), (.6, 478, 530, .26), (2.0, 462, 497, .3)):
    for s, n in ((1, 'L'), (-1, 'R')):
        q = m.whole(lambda V: (np.abs(V[:, 0] - s * off) < w + .03) & (V[:, 2] < z(p0) + .06) & (V[:, 2] > z(p1) - .08) & (V[:, 1] > m.skiny(off, z(p0) - .1)[-1] - .55), mats=lambda k: 'MAT_V01' not in k and 'glow' not in k and 'Light' not in k); q = [a & b & (np.ptp(p['A']['POSITION'][b], 0)[2] > 0 if b.any() else a) for a, b, p in zip(m.on('body'), q, m.P)]
        if m.n(q): lo, hi = m.bounds(q); i = len(fe) // 2 + 1; fe.append(m.joint(f'feather{i}.{n}', 'body', [s * off, hi[1], hi[2]], X, q)); print(fe[-1], m.n(q))
for q, px, o in (('F', 292, 1.0), ('A', 392, 1.25)): zz = z(px); b = m.skiny(o, zz)[0]; m.skid(q, ([o - .33, h.g - .05, zz - .8], [o + .33, b + .5, zz + .8]), b, both=True, shrink=.85)
D, B = m.bays('Bay', -.5, .5, z(434), z(342), .62, n=2, kind=(2.2, .10), ylim=(-1.2, .2), ribs=3, col=(.05, .055, .06))
m.setup([0, h.g, z(392)], [0, h.g, z(292)], .17); T = 8.
gz = lambda: [k & np.full(len(k), 'Pane' in m.J['materials'][p['mat']]['name'] and 'HUD' not in m.J['materials'][p['mat']]['name']) for k, p in zip(m.on('body'), m.P)]
m.cockpit(tol=.07); fl = lambda f: {b: m.ang(b, (lambda t, i=i: f(t, i // 2))) for i, b in enumerate(fe)}
el = lambda f: m.hinge(**{n: ((lambda t, i=i: f(t, i, 1)), (lambda t, i=i: f(t, i, -1))) for i, n in enumerate(('elevA', 'elevB', 'elevC'))})
glow = [(0, .55), (2, 1.3), (4, .55), (6, 1.3), (8, .55)]
m.play('Idle', T, m.merge(m.fly(lambda t: noise(t, T, .0008 * m.size, 3, 9) * Y), fl(lambda t, i: 1 + noise(t, T, 1.2, 9 + i)), el(lambda t, i, s: noise(t, T, 1., 20 + i + 5 * s))), glow=glow, power=.35)
m.liftoff('Silent Lift', T=11., nod=2.5, H=.15 * m.size, sound='hiss', extra=m.merge(fl(lambda t, i: at(t, [(.6 + .15 * i, 0), (1.7 + .15 * i, 20, 'back'), (4.6, 14), (6, 0), (7.4, 0), (8.4 + .1 * i, 22), (10., 0)])), el(lambda t, i, s: at(t, [(.6, 0), (1.6 + .2 * i, 16), (4.8, 10), (6, 0), (7.4, 0), (8.4, 16), (10.4, 0)]))))
m.bank('Ghost Turn', dur=10., roll=30., v=30., pull=4., side=.05, extra=m.merge(el(lambda t, i, s: s * wave(t, 10, 15, .22 - .02 * i) - 3 * np.abs(wave(t, 10))), fl(lambda t, i: 3 + 3 * np.abs(wave(t, 10, 1, .05 * i)))), glow=[(0, 1), (2.5, 1.5), (5, 1), (7.5, 1.5), (10, 1)])
# lights go out, it sinks a little and slips by, then everything wakes again from nose to tail
m.play('Go Dark', 9., m.merge(m.fly(lambda t: (m.H - pulse(t, 1., 7.4, 2, 2) * .045 * m.size) * Y + noise(t, 9, .03, 5) * X, lambda t: noise(t, 9, 1.2, 3) * Z + at(t, [(1, 0), (2.4, 3), (4, 0), (6.6, 0), (7.6, -3), (8.8, 0)]) * X), m.legs([], up0=True), fl(lambda t, i: at(t, [(0, 4), (1. + .2 * i, 4), (1.8 + .2 * i, 0), (6.4, 0), (7.2 + .2 * i, 14, 'back'), (8.8, 4)])), el(lambda t, i, s: noise(t, 9, 2, 40 + i + 5 * s))), speed=26, sound='whoosh', soundAt=.9, glow=[(0, 1), (.8, 1), (1.3, .3), (1.5, .8), (2.1, .0), (6.2, .0), (6.5, .7), (6.7, .2), (7.6, 2.), (9, 1)], power=[(0, .9), (2, .1), (6.3, .1), (7.4, 1.6), (9, .9)])
rk = lambda t: at(t, [(1.6, 0), (2.6, 1, 'back'), (5., 1), (6., 0)])
m.play('Bay Open', 8., m.merge(m.fly(lambda t: m.H * Y + noise(t, 8, .04, 4) * Y, lambda t: noise(t, 8, 1, 5) * Z - X), m.legs([], up0=True), {d: m.ang(d, [(.4, 0), (1.4, 98, 'back'), (6.2, 98), (7.2, 0)]) for d in D}, {b: dict(move=lambda t: rk(t) * np.array([0, -.62, 0])) for b in B}, el(lambda t, i, s: noise(t, 8, 1.5, 40 + i + 5 * s)), fl(lambda t, i: 0 * t)), speed=30, sound='servo', soundAt=.4, glow=[(0, 1), (1.4, .5), (6, .5), (8, 1)], power=.9)
m.play('Surface Check', 8., m.merge(el(lambda t, i, s: at(t, [(.4 + .3 * i, 0), (.9 + .3 * i, 22 * s), (1.6 + .3 * i, -22 * s), (2.2 + .3 * i, 0)])), fl(lambda t, i: at(t, [(2.6 + .3 * i, 0), (3.2 + .3 * i, 34, 'back'), (4.2 + .3 * i, 34), (4.9 + .3 * i, 0)])), m.hinge(canopy=[(4.4, 0), (5.4, 40, 'back'), (6.6, 40), (7.8, 0)])), loop=False, sound='servo', soundAt=.4)
m.finish('Idle', 'Silent Lift', 'Ghost Turn', 'Go Dark', 'Bay Open', 'Surface Check')
