import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _vehicles_ship import *
m = Ship('v053_bomberhammer')
h = Sheet(m.id); z, y = h.z, h.y; g = np.array([-1, 1, 1]); wing = m.foils()[0]; K = 1 / h.s['side']
m.pair('ail', *wing.cut(2.35, 3.35, .86), tn=.55)
# four legs draw up until their yellow pads sit under the hull
for q, u in (('F', 545), ('A', 800)): m.skid(q, ([.95, -.02, z(u) - .95], [2.15, y(262) + .55, z(u) + 1.15]), y(262), both=True, shrink=.9, s=m.less(m.inbox([-2.15, -.02, z(u) - .95], [2.15, y(262) + .55, z(u) + 1.15]), m.inbox([-3, y(262) - .12, -9], [3, 9, 9])))
# jaw with its three guns, on a hinge behind the plate
jaw = m.whole(lambda V: (np.abs(V[:, 0]) < .95) & (V[:, 1] < y(247) + .55) & (V[:, 1] > y(247) - .55) & (V[:, 2] > z(447) - .75), mats=lambda n: 'MAT_V01' not in n); m.joint('jaw', 'body', [0, y(247) + .1, z(447) - .55], X, jaw)
gs = []
for i in (-1, 0, 1): gs.append(m.joint(f'gun{i + 2}', 'jaw', [i * .3, y(246), z(430)], X, m.whole(lambda V: (np.hypot(V[:, 0] - i * .3, V[:, 1] - y(246)) < .1) & (V[:, 2] > z(431)))))
# bombs: four in the belly tray, three a side on the flank racks
B = []
for j, x in enumerate((.28, -.28, .66, -.66)): B.append(m.joint(f'bomb{j + 1}', 'body', [x, y(280), z(665)], X, m.whole(lambda V: (np.hypot(V[:, 0] - x, V[:, 1] - y(280)) < .175) & (np.abs(V[:, 2] - z(665)) < 1.75))))
F = []
for i, r in enumerate((262, 250, 238)):
    xx = 1.98 - .12 * (2 - i)
    for s, n in ((1, 'L'), (-1, 'R')): F.append(m.joint(f'flank{i + 1}.{n}', 'body', [s * xx, y(r) - .02, z(665)], X, m.whole(lambda V: (np.hypot(V[:, 0] - s * xx, V[:, 1] - y(r) + .02) < .19) & (np.abs(V[:, 2] - z(665)) < 1.9))))
m.setup([0, 0, z(800)], [0, 0, z(545)], .19); m.cockpit(); D = 8.
m.play('Idle', D, m.merge(m.fly(lambda t: (noise(t, D, .001 * m.size, 3, 13)) * Y), dict(jaw=dict(rot=lambda t: (wave(t, D, 1.5) + noise(t, D, .8, 4)) * X)), m.hinge(ail=lambda t: noise(t, D, 1.5, 6))), power=[(0, .35), (4, .55), (8, .35)], glow=[(0, 1), (4, 1.15), (8, 1)])
m.liftoff(T=12., t=(1.8, 5., 7.4, 10.5), gear=((3., 4.8), (6.8, 8.8)), nod=3, heavy=1.4, extra=m.hinge(ail=[(.5, 0), (1.5, 22), (5, 18), (6, 0), (7.4, 0), (8.2, 22), (10.6, 18), (11.6, 0)]))
H = m.H; T = 11.; dr = [(b, 1.8 + .28 * i) for i, b in enumerate(B + F)]; fall = H + .1
drops = m.merge(*[m.drop([b], t0, fall=fall + (.35 if b[0] == 'f' else 0), acc=6., back=9.) for b, t0 in dr])
for b in F: s = 1 if b[-1] == 'L' else -1; mv = drops[b]['move']; t0 = dict(dr)[b]; drops[b]['move'] = lambda t, mv=mv, s=s, t0=t0: mv(t) + (at(t, [(t0, 0), (t0 + .5, .55, 'out')]) * (1 - (t > 9.)[:, None])) * s * X
for b in B + F: drops[b]['scale'] = lambda t, f=drops[b]['scale']: np.where((t > 9.)[:, None], at(t, [(9., .001), (9.9, 1, 'back')]), f(t))
m.play('Carpet Run', T, m.merge(m.fly(lambda t: (H + pulse(t, 1.8, 5.6, 2.5, 2.) * .03 * m.size) * Y + noise(t, T, .05, 3, 9) * Y, lambda t: (-1 - pulse(t, 1.6, 5.5, 1.5, 2) * 2) * X + noise(t, T, 1., 5) * Z), m.legs([], up0=True), drops, m.hinge(ail=lambda t: noise(t, T, 3, 7))), speed=26, power=1., sound='clack', soundAt=1.8)
T = 4.5; sh = [(.9 + .22 * i, gs[i % 3]) for i in range(9)]
m.play('Jaw Guns', T, m.merge({n: dict(move=lambda t, n=n: sum(at(t, [(s - .01, 0), (s + .03, -.34, 'out'), (s + .3, 0)]) for s, k in sh if k == n) * Z) for n in gs}, dict(jaw=dict(rot=vec(lambda t: at(t, [(0, 0), (.8, 9), (2.9, 9), (3.8, 0)]) + sum(spring(t, s, .9, 5, 9) for s, _ in sh), [(.2, 0), (.9, -9), (2.9, 9), (3.8, 0)]))), m.fly(lambda t: -sum(spring(t, s, .003 * m.size, 2.2, 6) for s, _ in sh) * Z)), loop=False, sound='shot', soundAt=.9)
m.bank('Broad Turn', dur=9.5, roll=28., v=26., pull=4., ail=20, side=.06)
m.play('Canopy And Jaw', 6.5, m.merge(m.hinge(canopy=[(0, 0), (.15, 0), (1.5, 34, 'back'), (4.6, 34), (6.1, 0)], ail=([(1.4, 0), (2, 20), (2.8, -20), (3.4, 0)], [(1.4, 0), (2, -20), (2.8, 20), (3.4, 0)])), dict(jaw=dict(rot=vec([(2.4, 0), (3.2, 26, 'back'), (4., 26), (4.8, -1), (5, 0)])))), loop=False, sound='servo', soundAt=.15, power=.35)
m.finish('Idle', 'Lift Off And Land', 'Carpet Run', 'Jaw Guns', 'Broad Turn', 'Canopy And Jaw')
