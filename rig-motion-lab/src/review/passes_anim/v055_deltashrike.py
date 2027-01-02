import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v055_deltashrike')
wing, sm, fin = m.foils(); G = m.trgears(); dy = m.pts()[:, 1].min() - (-.55); print('dy', dy)
for f in (wing, sm, fin): f.S = [([a[0], a[1] + dy, a[2]], [b[0], b[1] + dy, b[2]], t) for a, b, t in f.S]; f.p = np.array([s[0][f.k] for s in f.S])
for q in G: q['ytop'] += dy; q['wheels'] = [(c + [0, dy, 0], r, w) for c, r, w in q['wheels']]
m.pair('flap', *wing.cut(2.05, 3.05, .80), tn=.2); m.pair('ail', *wing.cut(3.1, 3.95, .76), tn=.2); m.surf('rud', *fin.cut(4.3 + dy, 6.3 + dy, .70), tn=.2)
m.leg('N', G[0], aft=1, shrink=.8); m.leg('M', G[1], aft=1, shrink=.75); m.setup([0, 0, G[1]['z']], [0, 0, G[0]['z']], .2); m.cockpit()
# the hooked tips are springy: they bend from a line across the outer wing
for s, n in ((1, 'tip.L'), (-1, 'tip.R')): m.soft(n, m.whole(lambda V: V[:, 0] * s > .5) and [k & (p['A']['POSITION'][:, 0] * s > 2.6) & (p['A']['POSITION'][:, 1] < 3.45) for k, p in zip(m.on('body', 'flap' + n[-2:], 'ail' + n[-2:]), m.P)], 'body', [3.55 * s, wing.pt(3.55, .4)[1], -2.6], [s, 0, 0], .9); m.ax[n] = Z * s; m.parts_.append(n)
tip = lambda f: m.hinge(tip=f)
m.idle(extra=tip((lambda t: noise(t, 6, .7, 3), lambda t: noise(t, 6, .7, 4)))); m.taxi(v=4.5, steer=18, extra=tip((lambda t: noise(t, 6, 1.5, 3, 9) * 0 + wave(t, 1, 0), lambda t: wave(t, 1, 0))))
m.circuit(T=10.5, pitch=11., v=18., extra=tip([(1.6, 0), (2.8, 9), (4.4, 3), (8.6, 3), (9.5, 7), (9.75, -5), (10.2, 0)]))
m.bank('Stoop And Turn', dur=7.5, roll=55., pull=7., v=34., side=.08, ail=18, extra=tip((lambda t: 6 + wave(t, 7.5, 7, .15), lambda t: 6 - wave(t, 7.5, 7, .15))))
# three slow wing beats: tips sweep down, the body lifts on each one
T = 6.; bt = lambda t: wave(t, 2., 1.); m.play('Wing Beat', T, m.merge(m.fly(lambda t: m.H * Y + wave(t, 2., .012 * m.size, -.28) * Y + noise(t, T, .003 * m.size, 2) * X, lambda t: wave(t, 2., 1.6, .1) * X + noise(t, T, 1.2, 5) * Z), m.legs([], up0=True), tip(lambda t: 4 + bt(t) * 15), m.hinge(ail=lambda t: wave(t, 2., -10, -.08), flap=lambda t: wave(t, 2., -6, -.14))), speed=20, power=1., sound='whoosh', soundAt=.4)
m.dash('Strike', kick=.12, extra=m.merge(tip([(0, 2), (.9, 10), (1.5, -13, 'back'), (4.6, -11), (5.4, 14), (6.6, 2)]), m.hinge(flap=[(4.6, 0), (5.1, 26), (5.8, 26), (6.6, 0)])))
m.preflight(T=8.5, canopy=38., extra=tip([(6.6, 0), (7.1, 12), (7.7, -10), (8.3, 0)]))
m.finish('Idle', 'Taxi', 'Take Off And Land', 'Stoop And Turn', 'Wing Beat', 'Strike', 'Preflight Check')
