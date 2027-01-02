import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v039_stormcrownaval')
h = Sheet(m.id); wing, fin, stab = m.foils(); G = m.trgears(); fl = np.array([-1, 1, 1])
# outer wings fold at 3.25 m: everything outside comes along, ailerons hang on them
XF = 3.25; y0 = wing.pt(XF, .5)[1]
for s, n in ((1, 'fold.L'), (-1, 'fold.R')):
    g = np.array([s, 1, 1]); lo, hi = np.sort([np.array([XF, 2.1, -4.95]) * g, np.array([5.6, 3.5, 1.2]) * g], 0); bx = lambda V: ((V >= lo - 1e-3) & (V <= hi)).all(1)
    m.slice([s * XF, 0, 0], X * s, m.near(lo - [.2, 0, 0] if s > 0 else lo, hi if s > 0 else hi + [.2, 0, 0], s=m.on('body')))
    m.part(n, [k & bx(p['A']['POSITION']) for k, p in zip(m.on('body'), m.P)], [s * XF, y0 + .12, -1.5], 'body', cap=(.05, .055, .06), inside=.002); m.ax[n] = Z * s; m.parts_.append(n)
    for zz in (-3.4, -2.4, -1.4, -.4): m.cyl(np.array([XF - .06, y0 + .10, zz - .14]), np.array([XF - .06, y0 + .10, zz + .14]), .035, bone='body', segs=8, color=(.3, .3, .31), metal=.8, rough=.35) if s > 0 else m.cyl(np.array([-XF + .06, y0 + .10, zz - .14]), np.array([-XF + .06, y0 + .10, zz + .14]), .035, bone='body', segs=8, color=(.3, .3, .31), metal=.8, rough=.35)
m.pair('flap', *wing.cut(1.45, 3.17, .77), tn=.25); m.pair('ail', *wing.cut(3.32, 4.88, .73), tn=.2, parent='fold'); m.pair('rud', *fin.cut(3.75, 5.6, .68), tn=.2)
for s, n in ((1, 'stab.L'), (-1, 'stab.R')): g = np.array([s, 1, 1]); m.joint(n, 'body', np.array([1.3, stab.pt(1.4, .5)[1], -5.75]) * g, -X, m.inbox(np.array([1.12, 2.05, -7.5]) * g, np.array([3.9, 2.62, -4.3]) * g))
hy, hz = h.y(202), h.z(858); m.joint('hook', 'body', [0, hy, hz], X, m.both(m.whole(lambda V: (np.abs(V[:, 0]) < .25) & (V[:, 2] < hz + .1) & (V[:, 1] < hy + .12))))
m.leg('N', G[0], aft=-1); m.leg('M', G[1], aft=1, inx=-.18, shrink=.8, belly=1.56, ylim=(1.4, 2.1)); m.setup([0, .058, -3.196], [0, .058, 3.482], .17); m.cockpit()
HK = lambda f: dict(hook=dict(rot=lambda t: at(t, f) * X))                       # + drops it, - tucks it up
m.idle(shake=.0045); m.taxi(v=5., steer=30, flap=20, extra=m.merge(m.hinge(fold=112), HK([(0, -22)])), name='Taxi Wings Folded')
# catapult: squat against the holdback, kick, away and up
T = 9.; sq = lambda t: at(t, [(0, 0), (.8, 0), (1.8, -.07), (2.0, -.07), (2.35, .05), (2.9, 0)]); hh = lambda t: at(t, [(0, 0), (2.6, 0), (4.6, 1), (6.6, 1), (8.7, 0), (9, 0)])
b = m.fly(lambda t: hh(t) * m.H * Y + at(t, [(0, 0), (2.0, 0), (2.9, .16, 'in'), (4.6, .1), (8., 0)]) * m.size * Z + pulse(t, .8, 2.0, .3, .1) * noise(t, 1, .012, 2, 9) * Y, lambda t: at(t, [(0, 0), (.8, 0), (1.8, .7), (2.0, .7), (2.4, -.6), (2.9, -9), (4.2, -7), (5.2, -2), (6.8, -1.5), (8.2, -6), (8.7, -4), (9, 0)]) * X + at(t, [(3, 0), (3.6, 5), (4.6, -5), (5.6, 0)]) * Z, about=m.main)
m.play('Catapult Launch', T, m.merge(b, {'gear.N': dict(move=lambda t: -sq(t) * Y * 0)}, m.legs([(3.2, 5.0, 'up'), (5.4, 7.6, 'down')]), HK([(0, -22), (9, -22)]) if 0 else HK([(0, 0), (.5, -22), (8.2, -22), (9, 0)]), m.roll(lambda t: 3.4 * at(t, [(0, 0), (2.0, 0), (2.9, 1, 'in'), (9, 1)])), m.hinge(flap=[(0, 0), (.6, 24), (4.2, 24), (5, 0), (6, 24), (8.6, 24), (9, 0)], stab=[(0, 0), (.9, 0), (1.3, -10), (2.6, -12), (3.4, -3), (5, 0), (7.6, -6), (8.4, -10), (9, 0)], ail=(lambda t: at(t, [(.9, 0), (1.1, 12), (1.4, -12), (1.7, 0), (3, 0), (3.4, 9), (4.2, -9), (5, 0)]), lambda t: -at(t, [(.9, 0), (1.1, 12), (1.4, -12), (1.7, 0), (3, 0), (3.4, 9), (4.2, -9), (5, 0)])))), loop=False, sound='jet', soundAt=.8, power=[(0, .4), (.8, .6), (1.4, 2), (4.6, 1.8), (6, .9), (9, .4)], glow=[(0, 1), (1.4, 1.8), (4.6, 1.6), (6, 1), (9, 1)])
m.play('Wing Fold', 8., m.merge({n: m.ang(n, [(0, 0), (d, 0), (3.2 + d, 112), (4.6 + d, 112), (7.4 + d, 0)]) for n, d in (('fold.L', .3), ('fold.R', .55))}, m.dip(lambda t: noise(t, 8, .003, 3, 7) * pulse(t, .3, 7.8)), m.hinge(ail=[(.1, 0), (.4, 0)])), loop=False, sound='servo', soundAt=.3)
# steep approach, hook catches, thrown forward on the straps, rocks back
A = 7.; ay = lambda t: at(t, [(0, 0), (1.4, 1), (2.0, 1), (3.55, .0, 'lin'), (7, 0)]); az = lambda t: at(t, [(0, 0), (1.4, -.10), (3.5, -.05), (4.6, .07, 'out'), (5.3, .055), (6.8, 0)])
m.play('Arrested Landing', A, m.merge(m.fly(lambda t: ay(t) * m.H * .8 * Y + az(t) * m.size * Z, lambda t: at(t, [(0, 0), (1.3, -8), (3.5, -8), (3.62, -7.5), (4.0, .8, 'in'), (4.4, 1.1), (5.0, -.5), (5.6, .2), (6.2, 0)]) * X + at(t, [(.5, 0), (1.6, 3), (2.5, -3), (3.3, 0)]) * Z, about=m.main), {'gear.N': dict(move=lambda t: at(t, [(3.9, 0), (4.3, .12), (5.0, -.03), (5.6, 0)]) * Y)}, HK([(0, 0), (.6, 0), (1.5, 24), (3.7, 24), (3.9, 8, 'snap'), (4.6, 12), (5.4, 12), (6.6, 0)]), m.roll(lambda t: 4. * at(t, [(0, 0), (3.5, 0), (4.6, 1, 'out'), (7, 1)])), m.hinge(flap=[(0, 0), (1.2, 32), (5, 32), (6.6, 0)], stab=lambda t: at(t, [(0, 0), (1.2, -7), (3.5, -9), (4., 4), (5, 0)]) + pulse(t, 1.2, 3.5) * noise(t, A, 2.5, 3, 9), ail=(lambda t: pulse(t, .8, 3.5) * noise(t, A, 5, 4, 9), lambda t: -pulse(t, .8, 3.5) * noise(t, A, 5, 4, 9)), rud=lambda t: pulse(t, .8, 3.6) * noise(t, A, 4, 6, 8))), loop=False, sound='thud', soundAt=3.55, power=[(0, .4), (1, 1), (3.5, 1.7), (4.6, 1.7), (5.4, .4), (7, .4)])
m.bank(roll=46., dur=8.); m.preflight(T=9., canopy=36.)
m.finish('Idle', 'Taxi Wings Folded', 'Wing Fold', 'Catapult Launch', 'Arrested Landing', 'Bank Turn', 'Preflight Check')
