from _propsC_kit import *
g = Gun('w82_riotrotary'); g.trigger(51); print('spin c', g.cluster([i for i in g.ids(z=(.2805, .7)) if i not in (4, 19, 22)])); g.mv('grip', [8, 12, 31, 9, 18], [0, .375, .168])
s = [1. + .09 * i for i in range(14)]
g.gat('Fire', s, 3.4, 8, (.1, 1.), climb=3, kick=1.6, back=.01, glow=[(0, 1), (.1, 1), (1., 2.6), (2.2, 3), (3., 1), (3.4, 1)], sound='zap')
p = [.6, .95, 1.3]
g.gat('Pulse Shots', p, 2.6, 5, (.1, .55), climb=2, kick=4, back=.02, shake=.3, glow=[(0, 1), (.5, 1.6)] + sum([[(x, 3), (x + .15, .4), (x + .3, 1.6)] for x in p], []) + [(2.6, 1)], sound='zap')
g.spinup('Spin Up', 3.2, 9, 1.4, 1.9, glow=[(0, 1), (1.4, 2.8), (1.9, 2.8), (3., 1), (3.2, 1)])
g.play('Power Cycle', 3.6, {'spin': dict(rot=spin(lambda t: .5 * ramp(t, 1.3, 1.9)[:, 0] + .5 * ramp(t, 2.0, 2.4)[:, 0], 'z')), 'weapon': dict(rot=lambda t: 5 * X * ramp(t, .1, .8) * (1 - ramp(t, 1.2, 1.7)) - 5 * X * pulse(t, 1.2, 3.4, .5, .7) + 12 * Y * pulse(t, .2, 3.4, .7, .7) + np.hstack([noise(t, 3.6, .7, 1), noise(t, 3.6, .9, 2), noise(t, 3.6, .7, 3)]) * pulse(t, 0, 3.6, .4, .4), move=lambda t: Y * .04 * pulse(t, .1, 3.5, .7, .7))}, loop=False, sound='charge', soundAt=1.2, glow=[(0, 1), (.5, .5), (.6, 1), (.9, 0), (1.2, 0), (1.28, 1.5), (1.34, .1), (1.5, 2), (1.56, .3), (2., 3), (3., 1.3), (3.6, 1)])
g.play('Fold Front Grip', 2.3, {'grip': dict(rot=[(0, O), (.4, O), (.8, (56, 0, 0), 'in'), (.88, (49, 0, 0)), (.95, (53, 0, 0)), (1.4, (53, 0, 0)), (1.8, (-4, 0, 0), 'in'), (1.9, O)]), 'weapon': g.carry(2.3, (-4, 16, 6), (0, .04, 0), .4, .4, [(.8, (2.2, 0, 0), 3, 7), (1.8, (-2.2, 0, 0), 3, 7)])}, loop=False, sound='clack', soundAt=.8)
g.done('Fire', 'Pulse Shots', 'Spin Up', 'Power Cycle', 'Fold Front Grip')
