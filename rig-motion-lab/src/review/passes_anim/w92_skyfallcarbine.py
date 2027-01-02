from _propsC_kit import *
g = Gun('w92_skyfallcarbine'); g.trigger(43); g.mag([11, 16, 38]); g.mv('foregrip', [10, 13, 41], [0, .345, .235]); g.hinge(g.ids(z=(-.6, -.1765))); g.cuttail(); g.port((-.0075, .0785, .3822, .4022))
g.fire('Fire', [.05, .13], .95, kick=4.4, back=.014, f=4, d=8.5, climb=1, cyc=.07)
s = [.05 + .08 * i for i in range(9)]
g.fire('Full Auto', s, 1.6, kick=2.6, back=.01, f=5.4, d=10.5, climb=4.5, yaw=1.6, cyc=.065, auto=True)
g.swap('Reload', 'slap', 2.1, .12, (-15, 14, 10), .1)
g.fold('Fold Stock', 2.4, rot=(-4, -16, 4))
g.play('Twist Foregrip', 2.2, {'foregrip': dict(rot=[(0, O), (.4, O), (.75, (0, 90, 0), 'back'), (1.3, (0, 90, 0)), (1.6, O, 'back')], move=[(0, O), (.3, O), (.42, (0, -.006, 0)), (.75, (0, -.006, 0)), (.82, O), (1.2, O), (1.3, (0, -.006, 0)), (1.58, (0, -.006, 0)), (1.65, O)]), 'weapon': g.carry(2.2, (-6, 20, 8), (0, .05, 0), .35, .4, [(.8, (-1.6, 0, 1)), (1.64, (-1.6, 0, -1))])}, loop=False, sound='clack', soundAt=.8)
g.play('Sight Check', 2.8, {'weapon': g.carry(2.8, (8, 150, 0), (0, .03, 0), .7, .7, [], 1.2)}, loop=False, sound='zap', soundAt=.9, glow=[(0, 1), (.75, 1), (.85, 0), (1., 0), (1.04, 3), (1.1, .2), (1.18, 2.6), (1.6, 2.2), (2.2, 1), (2.8, 1)])
g.done('Fire', 'Full Auto', 'Reload', 'Fold Stock', 'Twist Foregrip', 'Sight Check')
