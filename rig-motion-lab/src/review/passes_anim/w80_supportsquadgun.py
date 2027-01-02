from _propsC_kit import *
g = Gun('w80_supportsquadgun'); g.trigger(36); g.mag([1, 20, 24], neck=.03, up=[0, 1, 0], wide=.7); g.mv('legs', [37, 38, 39, 40, 41, 42, 43, 44, 46], [0, .328, .368]); g.port((-.0345, .0305, .3665, .3775), depth=.003)
s = [.06 + .09 * i for i in range(6)]
g.fire('Fire', s, 1.5, kick=2, back=.012, f=5, d=9, climb=.8, yaw=.8, cyc=.07, auto=True, out=.14)
s = [.06 + .085 * i for i in range(20)]
g.fire('Long Burst', s, 2.7, kick=1.6, back=.01, f=5.6, d=10, climb=1.6, yaw=1.2, roll=.6, cyc=.07, auto=True, out=.14)
g.swap('Swap Ammo Box', 'pull', 3., .13, (-5, 14, 8), .1, side=.04)
g.play('Fold Bipod', 2.8, {'legs': dict(rot=[(0, O), (.5, O), (.95, (90, 0, 0), 'in'), (1.03, (83, 0, 0)), (1.1, (87, 0, 0)), (1.7, (87, 0, 0)), (2.1, (-4, 0, 0), 'in'), (2.2, O)]), 'weapon': g.carry(2.8, (-6, 14, 8), (0, .07, 0), .45, .45, [(.95, (2.5, 0, 0), 3, 7), (2.1, (-2.5, 0, 0), 3, 7), (2.42, (1.5, 0, 0), 5, 10)])}, loop=False, sound='clack', soundAt=.95)
g.rack('Rack Bolt', 1.8, (-3, 18, 6), n=2)
g.look('Carry', [(.7, (-4, 8, -4), (0, .13, 0)), (1.2, (3, 8, 3), (0, .125, .015)), (1.7, (-3, 8, -3), (0, .14, .02)), (2.2, (3, 8, 3), (0, .125, .015)), (2.7, (-2, 6, -2), (0, .135, 0))], alive=.5)
g.done('Fire', 'Long Burst', 'Swap Ammo Box', 'Fold Bipod', 'Rack Bolt', 'Carry')
