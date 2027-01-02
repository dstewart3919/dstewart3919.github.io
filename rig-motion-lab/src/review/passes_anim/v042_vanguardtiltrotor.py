import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v042_vanguardtiltrotor')
h = Sheet(m.id); wing, tail, fin = m.foils(); G = m.trgears()[::-1] if m.trgears()[0]['x'] > 0 else m.trgears(); fl = np.array([-1, 1, 1])
RC, NP = np.array([8.1, h.y(47), h.z(636)]), np.array([7.2, h.y(126), h.z(636)])
m.pair('flap', *wing.cut(2.55, 4.76, .72), tn=.55); m.pair('ail', *wing.cut(4.80, 6.92, .72), tn=.5); m.pair('elev', *tail.cut(.95, 3.95, .62), tn=.3); m.pair('rud', *fin.cut(4.8, 6.35, .66), tn=.25)
# nacelles turn on the wing tips, rotors on the nacelles
for s, q in ((1, '.L'), (-1, '.R')):
    f = np.array([s, 1, 1]); rot = m.whole(lambda V: (V[:, 1] > h.y(68.5)) & (np.hypot(V[:, 0] - s * RC[0], V[:, 2] - RC[2]) < 4.1) & (V[:, 0] * s > 3.8)); nac = m.whole(lambda V: V[:, 0] * s > 6.93)
    m.joint('nacelle' + q, 'body', NP * f, X, nac); m.joint('rotor' + q, 'nacelle' + q, RC * f, Y, rot)
# cargo ramp with its side struts
A, B = np.array([0, h.y(244), h.z(778)]), np.array([0, h.y(279), h.z(868)]); y1 = A[1] + .25
rp = m.whole(lambda V: (np.abs(V[:, 0]) < 1.56) & (V[:, 2] < A[2] + .12) & (V[:, 2] > B[2] - .3) & (V[:, 1] < A[1] + .22 + (V[:, 2] - A[2]) * .28 + .0)); st = m.whole(lambda V: (np.abs(np.abs(V[:, 0]) - 1.4) < .08) & (V[:, 2] < A[2] - 1) & (V[:, 2] > B[2] - .3) & (V[:, 1] < h.y(196) + .1) & (V[:, 1] > .2), mats=lambda n: 'MAT_V01' not in n)
m.joint('ramp', 'body', A, X, m.both(rp, st)); m.show(m.on('ramp'))
m.leg('N', G[0], aft=1, shrink=.8)
W = G[1]['wheels']; plate = lambda: m.both([a & b for a, b in zip(m.tex(), m.on('body'))], m.inbox([1.9, .85, -2.2], [3.2, 1.15, -.4]), m.inbox([-3.2, .85, -2.2], [-1.9, 1.15, -.4]))
a = m.bay('door.M.L', 1.97, 2.73, -1.86, -.75, .95, ylim=(.8, 1.2), sel=plate, ribs=2); b = m.bay('door.M.R', -2.73, -1.97, -1.86, -.75, .95, ylim=(.8, 1.2), sel=plate, side=-1, ribs=2)
m.gearpair('gear.M', ([1.85, .1, -2.3], [2.9, 1.6, -.2]), [2.35, 1.285, -1.304], W, axis=X, doors=(a, b), fold=0, shrink=.8, tuck=(0, .72, 0))
m.setup([0, .19, -1.304], [0, .19, 7.838], .2)
rt = lambda k: {'rotor.L': dict(rot=spin(k, Y)), 'rotor.R': dict(rot=spin((lambda t: -np.asarray(k(t))) if callable(k) else -k, Y))}
tilt = lambda F: {n: dict(rot=(lambda t, F=F: (at(t, F) if isinstance(F, list) else np.asarray(F(t))) * X)) for n in ('nacelle.L', 'nacelle.R')}
m.idle(dur=6., shake=.004, extra=m.merge(rt(5), tilt(lambda t: noise(t, 6, .4, 9))), power=.5, sound=None)
m.taxi(v=4., steer=26, flap=20, extra=m.merge(rt(11), tilt(lambda t: 12 + noise(t, 5, .6, 9) * 0)), bob=1.4)
T = 13.; pit = lambda t: at(t, [(2., 0), (3., -1.2), (4.4, .6), (6., -.4), (8, 0), (9.6, -1.6), (11.2, -.5), (11.8, 0)]); rl = lambda t: pulse(t, 2.4, 11.4, 1, 1) * noise(t, T, 1.6, 5, 5); w = lambda t: at(t, [(0, 0), (2.2, 5, 'in'), (11., 32, 'lin'), (13., 36, 'out')]).ravel()
m.play('Vertical Take Off', T, m.merge(m.fly(lambda t: at(t, [(0, 0), (2.1, 0), (2.8, .02), (5.8, 1), (8.4, 1.0), (11.2, .012), (11.7, 0)]) * m.H * Y + pulse(t, 3, 11) * noise(t, T, .10, 8) * X, lambda t: pit(t) * X + rl(t) * Z), rt(w), tilt(lambda t: -pit(t) * 2.4 + pulse(t, 2, 11) * noise(t, T, .8, 3)), dict(ramp=dict(rot=lambda t: at(t, [(.2, 0), (2., 47), (11.2, 47), (12.8, 0)]) * X)), m.legs([(4.2, 6.2, 'up'), (7.2, 9.4, 'down')]), m.hinge(flap=[(0, 0), (1.6, 50), (10.8, 50), (12.4, 0)], ail=(lambda t: at(t, [(0, 0), (1.6, 35), (10.8, 35), (12.4, 0)]) - rl(t) * 3, lambda t: at(t, [(0, 0), (1.6, 35), (10.8, 35), (12.4, 0)]) + rl(t) * 3))), loop=False, sound='engine', soundAt=.1)
# conversion: hover, nacelles swing forward, it leans on its wings, then back into the hover
T = 14.; c = lambda t: at(t, [(0, 0), (1.5, 0), (5., 1), (8.6, 1), (12.4, 0), (14, 0)]); H = max(m.H, 3.72 - (NP[1] - .19) + 1.2)
m.play('Conversion', T, m.merge(m.fly(lambda t: (H + wave(t, T / 4, .10) * (1 - c(t))) * Y + at(t, [(0, 0), (1.5, 0), (5, .05), (8.6, .05), (11, -.02), (13.6, 0)]) * m.size * Z, lambda t: at(t, [(0, 0), (1.4, 0), (2.8, 5), (5.4, -1), (8.4, -1), (10, -8), (12., -3), (13.8, 0)]) * X + (wave(t, T, 1.6) * (1 - c(t)) + c(t) * noise(t, T, 1.5, 4)) * Z), rt(36), tilt(lambda t: c(t) * 88), m.legs([], up0=True), dict(ramp=dict(rot=lambda t: np.full((len(t), 1), 47.) * X)), m.hinge(flap=lambda t: 48 * (1 - c(t)), ail=(lambda t: 32 * (1 - c(t)) + noise(t, T, 2, 7), lambda t: 32 * (1 - c(t)) - noise(t, T, 2, 7)), elev=lambda t: at(t, [(0, 0), (2, 0), (3, 8), (5, -2), (8.6, -1), (10, -12), (12.6, 0)]), rud=lambda t: noise(t, T, 3, 3))), speed=9., sound='engine')
bk = lambda t: m.merge(rt(24), tilt(lambda t: np.full((len(t), 1), 88.)), dict(ramp=dict(rot=lambda t: np.full((len(t), 1), 47.) * X)))
m.bank('Forward Flight', dur=10., roll=26., v=26., pull=3., ail=13, rud=8, H=H, extra=bk(0))
m.play('Cargo Ramp', 8., m.merge(rt(4), dict(ramp=dict(rot=lambda t: at(t, [(.2, 0), (3., 47), (4., 47), (6.8, -.8), (7.2, .6), (7.6, 0)]) * X)), m.dip(lambda t: noise(t, 8, .003, 3) + at(t, [(6.6, 0), (6.85, .012), (7.3, 0)]))), loop=False, sound='servo', soundAt=.2)
m.play('Control Check', 9., m.merge(rt(5), tilt([(0, 0), (.4, 0), (2.6, 60), (3.4, 60), (5., -5), (5.8, 0)]), m.hinge(flap=[(4., 0), (5.4, 60), (6.4, 60), (8., 0)], ail=([(5.4, 0), (5.9, 20), (6.7, -20), (7.3, 0)], [(5.4, 0), (5.9, -20), (6.7, 20), (7.3, 0)]), elev=[(6.8, 0), (7.2, -20), (7.8, 16), (8.4, 0)], rud=[(7.2, 0), (7.7, 20), (8.3, -20), (8.8, 0)])), loop=False, sound='servo', soundAt=.3)
m.finish('Idle', 'Taxi', 'Vertical Take Off', 'Conversion', 'Forward Flight', 'Cargo Ramp', 'Control Check')
