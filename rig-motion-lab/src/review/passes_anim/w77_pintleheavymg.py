from _propsC_kit import *
g = Gun('w77_pintleheavymg'); g.stand(range(35, 44), (0, .392, .092)); g.cyl([0, .29, .092], [0, .33, .092], .022, bone='base', **STEEL)
g.trigger(46); g.mag([4, 17, 25], neck=.03, up=[0, 1, 0], wide=.8); g.mv('grips', [8, 14, 28], [0, .391, .32]); g.port((-.0525, .0245, .4185, .4385), depth=.003)
s = [.08 + .13 * i for i in range(5)]
g.fire('Fire', s, 1.6, kick=1.6, back=.006, f=5, d=9, climb=1, yaw=.8, roll=.6, cyc=.1, auto=True, out=.15)
s = [.5 + .12 * i for i in range(20)]
arc = lambda A, a, b: (lambda t: Y * A * (np.sin(np.pi * 2 * ramp(t, a, b))))
g.fire('Sweeping Fire', s, 3.8, kick=1.2, back=.005, f=5.5, d=10, yaw=.6, roll=.6, cyc=.1, auto=True, add={'rot': lambda t: arc(26, .1, 3.7)(t) - X * 2 * pulse(t, .1, 3.7, .5, .6)}, out=.15)
g.play('Traverse', 5.2, {'weapon': dict(rot=[(0, O), (.9, (0, 38, 0)), (1.05, (0, 36, 0)), (1.5, (0, 36, 0)), (2.0, (-8, 36, 0)), (2.3, (-7, 36, 0)), (3.5, (-3, -34, 0)), (3.65, (-3, -32, 0)), (4.1, (3, -32, 0)), (5.0, O)])}, loop=False, sound='servo', soundAt=.1)
g.swap('Swap Ammo Box', 'pull', 3.2, .085, (-4, 6, 0), 0, side=.09)
g.play('Fold Grips', 2.4, {'grips': dict(rot=[(0, O), (.4, O), (.85, (84, 0, 0), 'in'), (.93, (76, 0, 0)), (1.0, (80, 0, 0)), (1.5, (80, 0, 0)), (1.9, (-5, 0, 0), 'in'), (2., O)]), 'weapon': g.carry(2.4, (-3, -14, 0), O, .4, .4, [(.85, (1.4, 0, 0), 3, 6), (1.9, (-1.4, 0, 0), 3, 6)])}, loop=False, sound='clack', soundAt=.85)
g.rack('Charge Bolt', 1.8, (-3, -10, 0), 0, hold=.3)
g.done('Fire', 'Sweeping Fire', 'Traverse', 'Swap Ammo Box', 'Fold Grips', 'Charge Bolt')
