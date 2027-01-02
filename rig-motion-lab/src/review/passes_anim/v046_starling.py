import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v046_starling')
h = Sheet(m.id); rows = [(484, 50, 492), (475, 70, 490), (460, 106, 488), (440, 166, 484), (425, 214, 480), (410, 250, 446), (400, 270, 434), (392, 281, 433), (375, 308, 436), (350, 350, 444), (315, 407, 455)]
f = m.planfoil(rows, h)
for nm, r0, r1, c in (('flap', 389, 354.5, 16.5), ('ail', 353, 321, 14)):
    a, b = f.pt(h.x(r0), 1), f.pt(h.x(r1), 1); d = np.array([0, 0, c * h.s['top']]); m.pair(nm, a + d, b + d, [0, 0, -c * h.s['top'] * 1.6], tn=.22)
# the canted fins lean in and out on their roots
fin = m.foils()[0]; R0, R1 = fin.pt(3.174, .1), fin.pt(3.174, .9); g = np.array([-1, 1, 1])
for s, n in ((1, 'fin.L'), (-1, 'fin.R')):
    q = np.array([s, 1, 1]); lo, hi = np.sort([np.array([1.55, 3.0, -6.6]) * q, np.array([3.45, 5.75, -1.4]) * q], 0); m.joint(n, 'body', (R0 + R1) / 2 * q, Z * s, m.whole(lambda V: ((V >= lo) & (V <= hi)).all(1) & (V[:, 1] > 3.02 + (np.abs(V[:, 0]) - 1.75) * .9)))
b0 = m.skiny(.0, h.z(440))[0]; b1 = m.skiny(1.0, h.z(686))[0]
m.skid('N', ([-.3, .4, h.z(440) - .7], [.3, b0 + .3, h.z(440) + .8]), b0); m.skid('M', ([.7, .4, h.z(686) - .7], [1.4, b1 + 1.3, h.z(686) + .8]), b1, both=True)
m.setup([0, h.g, h.z(686)], [0, h.g, h.z(440)], .2); m.cockpit()
m.play('Idle', 6., m.merge(m.fly(lambda t: noise(t, 6, .0015 * m.size, 3, 9) * Y), m.hinge(fin=(lambda t: noise(t, 6, .7, 2), lambda t: noise(t, 6, .7, 3)), ail=(lambda t: noise(t, 6, 1.2, 4), lambda t: noise(t, 6, 1.2, 5)))), power=[(0, .35), (3, .5), (6, .35)], glow=[(0, 1), (3, 1.12), (6, 1)])
m.liftoff(extra=m.hinge(fin=[(1.4, 0), (3.6, 14), (7, 14), (9.4, 0)], flap=[(.4, 0), (1.3, 24), (4, 24), (5, 0), (6.6, 24), (9.8, 24), (10.8, 0)]))
m.bank('Swoop', dur=7., roll=50., v=34., pull=8., side=.08, ail=18, extra=m.hinge(fin=(lambda t: wave(t, 7, 9, .1), lambda t: -wave(t, 7, 9, .1))))
m.barrel(dur=5., t0=.8, t1=3.2, rad=.09, v=40, extra=m.hinge(fin=[(0, 0), (.6, 0), (1.2, -10), (3.2, -10), (4.2, 0)]))
m.dash(kick=.12, extra=m.hinge(fin=[(0, 0), (.9, 6), (1.5, -26, 'back'), (4.6, -26), (5.8, 4), (6.6, 0)], flap=[(4.6, 0), (5.0, 30), (5.7, 30), (6.5, 0)]))
m.play('Cockpit Check', 8., m.merge(m.hinge(canopy=[(0, 0), (.1, 0), (1.4, 42, 'back'), (6.2, 42), (7.7, 0)], fin=([(1.6, 0), (2.3, 18), (3., -18), (3.6, 0)], [(1.8, 0), (2.5, 18), (3.2, -18), (3.8, 0)]), ail=([(3.6, 0), (4., 22), (4.6, -22), (5, 0)], [(3.6, 0), (4., -22), (4.6, 22), (5, 0)]), flap=[(4.6, 0), (5.2, 32), (5.8, 32), (6.5, 0)])), loop=False, sound='servo', soundAt=.1, power=.3)
m.finish('Idle', 'Lift Off And Land', 'Swoop', 'Barrel Roll', 'Boost', 'Cockpit Check')
