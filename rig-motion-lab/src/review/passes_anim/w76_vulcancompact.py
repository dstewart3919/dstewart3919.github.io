from _propsC_kit import *
g = Gun('w76_vulcancompact'); g.trigger(53); b = [i for i in g.ids(z=(.217, .7)) if i not in (9, 31)]; print('spin c', g.cluster(b)); g.mag([3, 23, 27], neck=.03, up=[0, 1, 0], wide=.6); g.mv('hose', [13, 16, 37], [0, .34, .165]); g.mv('chute', [6, 22, 28], [0, .292, 0])
g.case([0, .42, 0])
hs = lambda a, z, k=1.5: {'hose': dict(rot=lambda t: k * pulse(t, a, z, .2, .6) * np.hstack([noise(t, 4, 1, 4, 30), noise(t, 4, 1, 7, 30), 0 * _c(t)])), 'chute': dict(move=lambda t: .0012 * pulse(t, a, z, .1, .3) * np.hstack([0 * _c(t), noise(t, 4, 1, 2, 40), noise(t, 4, 1, 3, 40)]))}
s = [.7 + .06 * i for i in range(22)]
g.gat('Fire', s, 3.4, 10, (.1, .7), ex=hs(.6, 2.4), climb=3, kick=1, shake=.7, out=.15)
g.gat('Three Bursts', [.6 + .06 * i for i in range(4)] + [1.15 + .06 * i for i in range(4)] + [1.7 + .06 * i for i in range(6)], 3., 9, (.1, .6), ex=hs(.5, 2.3), climb=2, out=.15)
g.play('Overheat', 3.8, join({'spin': dict(rot=spin(g.turns(.0, .5, 1.6, 3., 8), 'z')), 'weapon': dict(rot=lambda t: pulse(t, .3, 2.6, 1.2, .8) * .9 * np.hstack([noise(t, 3.8, 1, 1, 50), noise(t, 3.8, 1, 2, 50), noise(t, 3.8, 1, 3, 50)]) - 6 * X * spring(t, 1.7, 1, 1.6, 3), move=lambda t: Y * .012 * pulse(t, .1, 3.6, .8, .8))}, hs(.4, 2.8, 3)), loop=False, sound='hiss', soundAt=1.7, glow=[(0, 1), (1.6, 3), (1.75, .1), (1.95, 2.5), (2.05, .1), (2.3, 1.8), (2.4, .1), (2.9, .6), (3.8, 1)])
g.swap('Swap Ammo Box', 'slap', 3., .15, (-5, 14, -8), .14)
g.spinup('Spin Up', 3., 8, 1.1, 1.6, ex=hs(.3, 2.4, .8))
g.done('Fire', 'Three Bursts', 'Spin Up', 'Overheat', 'Swap Ammo Box')
