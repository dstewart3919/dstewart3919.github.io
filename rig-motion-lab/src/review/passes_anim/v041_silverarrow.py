import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_air import *
m = Air('v041_silverarrow')
h = Sheet(m.id); wing, fin, tail = m.foils(); G = m.trgears()
m.pair('flap', *wing.cut(1.80, 3.08, .71), tn=.22); m.pair('ail', *wing.cut(3.16, 4.62, .69), tn=.18); m.pair('elev', *tail.cut(.42, 2.25, .62), tn=.15); m.surf('rud', *fin.cut(6.9, 8.2, .68), tn=.2)
fz = 7.514; m.joint('fan', 'body', [0, 5.788, fz], Z, m.whole(lambda V: (np.hypot(V[:, 0], V[:, 1] - 5.788) < .5) & (V[:, 2] > fz - .12) & (V[:, 2] < fz + .35)))
# air brakes: the side plates swing out from their front edge, over a dark recess
bz = h.z(806); by = h.y(170)
for s, n in ((1, 'brake.L'), (-1, 'brake.R')):
    m.joint(n, 'body', [1.06 * s, by, bz + .62], -Y * s, m.inbox(*np.sort([np.array([.85 * s, by - .45, bz - .8]), np.array([1.25 * s, by + .45, bz + .8])], 0)))
    m.cube([.955 * s, by, bz], [.02, .5, 1.12], rot=rotm('z', 8 * s) @ rotm('y', -7 * s), bone='body', color=(.02, .02, .021)); m.tube([[.95 * s, by, bz - .1], [1.03 * s, by, bz - .3]], .035, segs=6, bone=n, color=(.6, .6, .6), metal=.9, rough=.2)
m.leg('N', G[0], aft=1, shrink=.8); m.leg('M', G[1], aft=-1, flat=True, shrink=.62, py=5.38, belly=5.26, depth=.27, ylim=(5.05, 5.5)); m.setup([0, 2.794, -.002], [0, 2.794, 7.763], .17)
m.cockpit(tol=.08); slide = lambda K: dict(canopy=dict(move=lambda t: at(t, K) * np.array([0, .05, -1.25])))
sp = lambda k: dict(fan=dict(rot=spin(k, Z)))
m.idle(shake=.005, extra=m.merge(sp(9)), power=.35); m.taxi(v=5., steer=17, flap=18, extra=m.merge(sp(10), slide([(0, 1)])), name='Taxi Canopy Open', bob=1.3)
m.circuit(T=11.5, pitch=8., v=17., flap=30, extra=sp(40), lift=(2.5, 5.4), land=(7.6, 10.3), gear=((3.7, 5.7), (6.4, 8.6)), power=(1., 1.7))
m.bank(dur=8., roll=48., v=30., pull=5, ail=15, rud=9, extra=sp(20)); m.barrel('Victory Roll', dur=6.5, t0=1.1, t1=4.5, rad=.075, extra=sp(20))
br = [(0, 0), (.6, 0), (1.0, 52, 'back'), (3.8, 52), (4.6, 0), (7, 0)]
m.play('Air Brakes', 7., m.merge(m.fly(lambda t: m.H * Y + at(t, [(0, 0), (.7, 0), (2.2, -.05), (4.4, -.045), (6.6, 0)]) * m.size * Z + pulse(t, .8, 4.4) * noise(t, 7, .04, 3, 11) * Y, lambda t: at(t, [(0, -1), (.8, -1), (1.6, 3.2), (3.8, 2), (4.8, -4), (6.6, -1)]) * X + noise(t, 7, 1., 5) * Z), m.legs([], up0=True), sp(20), m.hinge(brake=br, elev=[(0, 0), (1, 0), (1.6, -5), (3.8, -4), (4.6, 2), (6, 0)], ail=(lambda t: noise(t, 7, 2, 7), lambda t: -noise(t, 7, 2, 7)), rud=lambda t: noise(t, 7, 2, 9))), speed=30, power=[(0, 1), (.6, 1), (1, .3), (3.8, .3), (4.8, 1.7), (6.2, 1), (7, 1)], sound='whoosh', soundAt=.6)
m.preflight(T=9., canopy=0, flap=40, extra=m.merge(slide([(0, 0), (.15, 0), (1.5, 1), (7.4, 1), (8.7, 0), (9, 0)]), sp(6)))
m.finish('Idle', 'Taxi Canopy Open', 'Take Off And Land', 'Bank Turn', 'Victory Roll', 'Air Brakes', 'Preflight Check')
