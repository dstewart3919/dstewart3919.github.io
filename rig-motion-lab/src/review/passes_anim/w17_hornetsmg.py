from _propsC_kit import *
g = Gun('w17_hornetsmg'); g.trigger(38); g.mag([10, 17, 32]); g.hinge(g.ids(z=(-.4, -.156)))
g.cuttail(); g.port((.0105, .0735, .394, .4125))
g.fire('Fire', [.05, .115, .18], .95, kick=2.6, back=.009, f=5, d=10, climb=2, yaw=1, cyc=.055, auto=True, glow=[(0, 1), (.05, 2.2), (.2, 2.2), (.7, 1), (.95, 1)])
n = [.06 + .075 * i for i in range(12)]
g.fire('Full Auto', n, 1.8, kick=1.7, back=.007, f=6.5, d=12, climb=4.5, yaw=1.2, roll=.8, cyc=.06, auto=True, glow=[(0, 1), (.9, 3), (1.1, 2.6), (1.7, 1), (1.8, 1)])
g.swap('Reload', 'pull', 2.2, .11, (-16, 16, -26), .09, side=.02)
g.fold('Fold Stock', 2.4, rot=(-4, -14, 4))
g.play('Power Check', 2.6, {'weapon': g.carry(2.6, (-6, 32, 8), (0, .03, 0), .5, .6, [(.8, (1, 0, 1)), (1.15, (1, 0, -1))]), 'trigger': dict(rot=[(0, O), (.72, O), (.8, (10, 0, 0)), (.95, O), (1.07, O), (1.15, (10, 0, 0)), (1.3, O)])}, loop=False, sound='charge', soundAt=.75, glow=[(0, 1), (.55, 1), (.7, .05), (.82, 2.5), (.95, .1), (1.17, 3), (1.9, 1.2), (2.6, 1)])
g.done('Fire', 'Full Auto', 'Reload', 'Fold Stock', 'Power Check')
