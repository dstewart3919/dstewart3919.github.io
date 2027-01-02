import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v054_scoutpebble')
h = Sheet(m.id); z, y = h.z, h.y; from collections import OrderedDict
dz = z(628); DY = .417; ey = y(187) + DY; PL = lambda n: 'MAT_V01' not in n and 'lining' not in n
dome = m.whole(lambda V: (np.hypot(V[:, 0], V[:, 2] - dz) < 1.9) & (V[:, 1] > 11.25)); m.show(dome); m.joint('dome', 'body', [0, 11.4, dz], Y, dome)
# find the sixteen thruster pots by their round hoods
C = []
for i, p in enumerate(m.P):
    if len(p['F']) and PL(m.J['materials'][p['mat']]['name']):
        for l in np.unique(m.L[i][p['F'][:, 0]]):
            k = m.L[i] == l; V = p['A']['POSITION'][k]; q = np.ptp(V, 0); n = (m.L[i][p['F'][:, 0]] == l).sum()
            if n > 500 and 1. < q.max() < 1.95 and np.sort(q)[1] > .9 and V[:, 1].mean() < 10.9 and V[:, 2].mean() > -5.8: C.append((V.min(0) + V.max(0)) / 2)
C = np.array(C); C = C[np.argsort(-C[:, 1])]; print('pots', len(C), np.round(C, 1).tolist())
sel_ = lambda c, r: m.whole(lambda V: np.linalg.norm(V - c, axis=1) < r, mats=PL); pots = []
for c in C:
    sd = 'L' if c[0] > 0 else 'R'; ring = c[1] > 2.6 and abs(c[2] + .6) < .5; j = sum(p[0][3:].startswith(('R' if ring else 'B')) and p[0].endswith(sd) for p in pots) + 1; n = f'pot{"R" if ring else "B"}{j}.{sd}'; d = unit(c - [0, ey, -.6]) if ring else unit([np.sign(c[0]) * .55, -.8, 0]); m.joint(n, 'body', c - d * .35, None, [a & b for a, b in zip(sel_(c, 1.08), m.on('body'))]); pots.append((n, c, d, ring))
main = m.whole(lambda V: (np.hypot(V[:, 0], V[:, 1] - ey) < 1.46) & (V[:, 2] < -5.5) & (V[:, 2] > -7.9), mats=PL); m.joint('nozzle', 'body', [0, ey, -6.4], X, m.less(main, m.whole(lambda V: V[:, 2] < 99, mats=lambda n: 'Light' in n))); m.show(m.on('nozzle'))
b = m.skiny(1.7, 3.)[0]
for q, zz in (('F', 3.0), ('A', -3.2)): m.skid(q, ([1.0, -.05, zz - .7], [2.4, 1.6, zz + .7]), 1.05, both=True, shrink=.9)
hatch = m.whole(lambda V: (np.abs(V[:, 0]) > 4.2) & (np.abs(V[:, 1] - y(182) - DY) < .8) & (np.abs(V[:, 2] - z(668)) < .85), mats=PL)
for s, n in ((1, 'hatch.L'), (-1, 'hatch.R')):
    q = [k & (p['A']['POSITION'][:, 0] * s > 0) for k, p in zip(hatch, m.P)]
    print(n, m.n(q))
    if m.n(q): lo, hi = m.bounds(q); m.joint(n, 'body', [lo[0] if s > 0 else hi[0], (lo[1] + hi[1]) / 2, hi[2]], -Y * s, q); m.cube([(lo[0] if s > 0 else hi[0]) - .02 * s, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], [.12, (hi - lo)[1] * .84, (hi - lo)[2] * .84], rot=rotm('z', -6 * s), bone='body', color=(.012, .012, .013), rough=.9)
wh = m.whole(lambda V: (np.abs(V[:, 0] - 1.95) < .35) & (V[:, 1] > 9.) & (np.abs(V[:, 2] + 2.7) < .4), mats=PL); m.joint('whip', 'body', [1.9, 9.9, -2.6], X, wh); print('whip', m.n(wh))
m.setup([0, 0, -3.2], [0, 0, 3.], .15); D = 8.; T0 = lambda c, d: unit(np.cross(d, [0, 0, 1.]))
def jig(f):
    """Every pot swivels: f(t, i) degrees about its own tangent (fore and aft) and radial axes."""
    out = {}
    for i, (n, c, d, ring) in enumerate(pots): out[n] = dict(rot=lambda t, i=i, c=c, ring=ring: (lambda u: np.hstack([u[:, :1], u[:, 1:2] * (1 if ring else .4), u[:, 1:2] * np.sign(c[0]) * (0 if ring else 1)]))(np.asarray(f(t, i, c, ring), float)))
    return out
two = lambda a, b: np.hstack([np.asarray(a, float).reshape(-1, 1), np.asarray(b, float).reshape(-1, 1)])
dm = lambda f: dict(dome=dict(rot=spin(f, Y))); wp = lambda f: dict(whip=dict(rot=lambda t: np.asarray(f(t), float) * X))
m.play('Idle', D, m.merge(m.fly(lambda t: noise(t, D, .0008 * m.size, 3, 10) * Y), dm(lambda t: at(t, [(0, 0), (1., 0), (2.4, 70), (3.6, 60), (5.4, -50), (6.6, -40), (8, 0)]).ravel() / 360), wp(lambda t: noise(t, D, 1.2, 8, 9)), jig(lambda t, i, c, r: two(noise(t, D, 1.6, 40 + i), noise(t, D, 1.6, 70 + i)))), power=[(0, .3), (4, .45), (8, .3)], glow=[(0, 1), (4, 1.1), (8, 1)])
st = lambda t, t0, t1: pulse(t, t0, t1, .5, .7)
m.liftoff('Pop Up And Settle', T=11., nod=5, H=.15 * m.size, extra=m.merge(jig(lambda t, i, c, r: two((22 if r else 6) * st(t, .8, 10.2) + st(t, 1.4, 9.8) * noise(t, 11, 7, 90 + i, 10), st(t, 1.4, 9.8) * noise(t, 11, 7, 60 + i, 10))), dm(lambda t: at(t, [(1.2, 0), (4, 1), (7, 2), (9.6, 2)]).ravel()), wp(lambda t: spring(t, 1.6, 9, 1.5, 1.4) + spring(t, 9.8, -14, 1.7, 1.5))))
hy = lambda t: wave(t, D / 2, .030 * m.size) ; hr = lambda t: wave(t, D, 7) ; hp = lambda t: wave(t, D / 2, 4, .2)
m.play('Bobbing Hover', D, m.merge(m.fly(lambda t: .09 * m.size * Y + hy(t) * Y + wave(t, D, .02 * m.size, .25) * -X, lambda t: hr(t) * Z + hp(t) * X + wave(t, D, 14, .4) * Y), m.legs([], up0=True), jig(lambda t, i, c, r: two(hp(t) * -3 + wave(t, D / 4, 4, .1 * i), hr(t) * 2 * np.sign(c[0]) + wave(t, D / 5, 5, .13 * i))), dict(nozzle=dict(rot=lambda t: np.hstack([hp(t) * 1.5, hr(t) * .6, 0 * hp(t)]))), dm(lambda t: t / D), wp(lambda t: wave(t, D / 2, -6, .08) + wave(t, D / 8, 1.5))), power=.7, sound=None)
T = 7.; an = lambda t: at(t, [(0, 0), (.9, 8), (3.6, -368), (4.3, -355), (5., -360), (7, -360)])
m.play('Tumble', T, m.merge(m.fly(lambda t: (.30 * m.size) * Y + pulse(t, .8, 4.6, 1.2, 1.2) * .03 * m.size * Y, lambda t: an(t) * X), m.legs([], up0=True), jig(lambda t, i, c, r: two(at(t, [(0, 0), (.6, 0), (1.1, 40, 'back'), (2.6, 36), (3.4, -42, 'back'), (4.2, 10), (5, 0)]), noise(t, T, 5, 50 + i))), dm(lambda t: 2 * t / T), wp(lambda t: at(t, [(.8, 0), (1.8, 22), (3.2, 18), (3.9, -26), (4.5, 12), (5.1, -6), (5.7, 0)]))), power=[(0, .7), (1, .2), (4.2, .2), (5, .9), (7, .7)], sound='whoosh', soundAt=.8)
m.dash('Scoot', T=6., t=(1., 1.8, 3.6, 5.2), kick=.09, pitch=9, H=.12 * m.size, v=35, extra=m.merge(jig(lambda t, i, c, r: two(at(t, [(0, 0), (.6, 0), (1.1, 44, 'back'), (3.5, 40), (4.1, -40, 'back'), (5.3, 0)]), noise(t, 6, 4, 50 + i))), dm(lambda t: at(t, [(0, 0), (6, 1)]).ravel()), wp(lambda t: at(t, [(.9, 0), (1.5, -24), (3.6, -14), (4.2, 20), (5., -5), (5.6, 0)]))))
m.play('Look Around', 9., m.merge(m.dip(lambda t: noise(t, 9, .004, 3) * pulse(t, .2, 8.8)), dm(lambda t: at(t, [(0, 0), (.4, 0), (1.5, 95, 'back'), (2.6, 95), (4.4, -120, 'back'), (5.4, -120), (7.4, 360), (9, 360)]).ravel() / 360), m.hinge(hatch=([(4.6, 0), (5.6, 100, 'back'), (7.2, 100), (8.6, 0)], [(0, 0)])), wp(lambda t: spring(t, 1.5, 5, 1.8, 1.6) + spring(t, 4.4, -6, 1.8, 1.6)), {pots[k][0]: dict(rot=(lambda t, k=k: at(t, [(2.6 + .13 * k, 0), (3. + .13 * k, 20), (3.5 + .13 * k, -20), (3.9 + .13 * k, 0)]) * X)) for k in range(len(pots))}), loop=False, sound='servo', soundAt=.4)
m.finish('Idle', 'Pop Up And Settle', 'Bobbing Hover', 'Tumble', 'Scoot', 'Look Around')
