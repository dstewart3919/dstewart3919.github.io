import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v050_marauderbrute')
h = Sheet(m.id); g = np.array([-1, 1, 1]); z, y = h.z, h.y
# the two great drive bells swing on gimbals; the slab pods tilt on their stubs; the chin gun slides in its cradle
for s, n in ((1, '.L'), (-1, '.R')):
    q = np.array([s, 1, 1]); o = np.array([2.12, y(196), z(792)]); m.joint('drive' + n, 'body', o * q, X, m.whole(lambda V: (np.hypot(V[:, 0] - 2.12 * s, V[:, 1] - o[1]) < 1.36) & (V[:, 2] < z(792) + .62) & (V[:, 2] > -7.2), mats=lambda k: 'MAT_V01' not in k))
    lo, hi = np.sort([np.array([2.9, .9, -4.3]) * q, np.array([5.2, 3.9, 1.0]) * q], 0); pod = m.inbox(lo, hi); pod = m.less(pod, m.whole(lambda V: V[:, 0] * s < 3.35)); m.joint('pod' + n, 'body', np.array([3.05, y(194), -1.9]) * q, X, pod)
m.show(m.on('pod.L'), 20); gy = y(256); br = m.whole(lambda V: (np.hypot(V[:, 0], V[:, 1] - gy) < .25) & (V[:, 2] > z(525))); m.joint('cannon', 'body', [0, gy, z(470)], X, m.both(br, m.whole(lambda V: (np.abs(V[:, 0]) < .46) & (np.abs(V[:, 1] - gy - .02) < .4) & (V[:, 2] > z(522)) & (V[:, 2] < 7.1), mats=lambda k: 'MAT_V01' not in k)))
m.joint('barrel', 'cannon', [0, gy, z(402)], X, m.whole(lambda V: (np.hypot(V[:, 0], V[:, 1] - gy) < .25) & (V[:, 2] > z(404)))); m.cyl([0, gy, z(430)], [0, gy, z(398)], .13, bone='cannon', segs=14, color=(.12, .12, .115), metal=.85, rough=.3)
bl = y(250); m.skid('F', ([1.0, -.05, z(450) - .9], [2.02, bl + .45, z(450) + 1.05]), bl - .05, both=True, shrink=.85); m.skid('A', ([1.5, -.05, z(720) - .9], [2.52, bl + .45, z(720) + 1.05]), bl - .05, both=True, shrink=.85)
ty = m.skiny(0, z(525))[-1]; m.lid('hatch', -.8, .8, z(552), z(506), (ty - .5, ty + .6), hinge='rear', depth=.35)
m.setup([0, 0, z(720)], [0, 0, z(450)], .16); m.left = ['cockpit panes stay shut (they are set in the hull plating)']
G = lambda fx, fy=None: {n: dict(rot=vec(fx, fy or 0.)) for n in ('drive.L', 'drive.R')}
C = lambda t0: [(t0 - .01, 0), (t0 + .03, -.62, 'out'), (t0 + .16, -.55), (t0 + 1.0, 0)]
m.play('Idle', 8., m.merge(m.fly(lambda t: (noise(t, 8, .0012 * m.size, 3, 14) + wave(t, .5, .0004 * m.size)) * Y), {'drive.L': dict(rot=lambda t: noise(t, 8, .7, 5) * X), 'drive.R': dict(rot=lambda t: noise(t, 8, .7, 6) * X), 'cannon': dict(rot=vec(lambda t: wave(t, 8, 2.5) + 1, lambda t: wave(t, 8, 3, .2)))}), glow=[(0, 1), (2, 1.2), (4, .95), (6, 1.25), (8, 1)], power=.4)
pods = lambda K: m.hinge(pod=K)
m.liftoff('Heavy Lift', T=13., t=(2.2, 6., 8.2, 11.8), gear=((3.4, 5.4), (7.4, 9.8)), nod=2.5, heavy=1.6, sound='engine', extra=m.merge(G([(0, 0), (.8, 0), (2., 24), (5., 20), (6.2, 0), (8., 8), (9., 24), (11.8, 20), (12.8, 0)]), pods([(1, 0), (2.2, -18), (5.2, -14), (6.4, 0), (8., 0), (9., -18), (11.6, -12), (12.7, 0)])))
m.bank('Lumbering Turn', dur=11., roll=20., v=16., pull=3., side=.05, extra=m.merge({n: dict(rot=vec(lambda t: 4 * wave(t, 11, 1, .1), lambda t: -wave(t, 11, 11, .08))) for n in ('drive.L', 'drive.R')}, m.hinge(pod=(lambda t: wave(t, 11, 12, .15), lambda t: -wave(t, 11, 12, .15)))))
T = 5.; K = lambda t0: (lambda t: spring(t, t0, 1., 1.4, 3.2))
m.play('Chin Cannon', T, m.merge(m.fly(lambda t: -(K(1.4)(t) + K(2.5)(t)) * .016 * m.size * Z, lambda t: -(K(1.4)(t) + K(2.5)(t)) * 1.5 * X, about=[0, 0, z(720)]), dict(cannon=dict(rot=vec([(0, 0), (.9, -5), (1.35, -4), (1.45, -7, 'out'), (2.2, -5), (2.55, -8, 'out'), (3.4, -4), (4.6, 0)], [(0, 0), (.9, 7), (1.8, 7), (2.3, -6), (3.4, -6), (4.6, 0)])), barrel=dict(move=lambda t: (at(t, C(1.4)) + at(t, C(2.5))) * Z))), loop=False, sound='boom', soundAt=1.4)
m.dash('Afterburner', T=8., t=(1.6, 2.8, 5.2, 7.2), kick=.10, pitch=3., v=45, shake=.0045, extra=m.merge(G([(0, 2), (1.4, 5), (2., -3), (5.2, 0), (6., 7), (7.4, 2)]), pods([(0, 0), (1.5, 6), (2.4, -4), (5.2, 0), (5.8, 22), (7.4, 0)])))
m.play('Systems Check', 9., m.merge({'drive.L': dict(rot=vec([(.4, 0), (1.1, 13), (2, -13), (2.8, 0)], [(2.6, 0), (3.2, 13), (4, -13), (4.7, 0)])), 'drive.R': dict(rot=vec([(.7, 0), (1.4, 13), (2.3, -13), (3.1, 0)], [(2.6, 0), (3.2, -13), (4, 13), (4.7, 0)]))}, m.hinge(pod=([(4.2, 0), (5., 26), (6, -20), (6.8, 0)], [(4.2, 0), (5., -20), (6, 26), (6.8, 0)]), hatch=[(5.4, 0), (6.6, 72, 'back'), (7.6, 72), (8.8, 0)]), dict(cannon=dict(rot=vec([(5., 0), (6., 12), (7.4, 0)], [(5., 0), (5.8, 24), (6.8, -24), (7.6, 0)])))), loop=False, sound='servo', soundAt=.4)
m.finish('Idle', 'Heavy Lift', 'Lumbering Turn', 'Chin Cannon', 'Afterburner', 'Systems Check')
