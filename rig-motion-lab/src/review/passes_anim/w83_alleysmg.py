from _propsC_kit import *
g = Gun('w83_alleysmg'); g.trigger(35); g.drum([0, 31, 32], neck=(.02, .032)); g.hinge(g.ids(z=(-.4, -.128))); g.cuttail(); g.port((.0305, .0805, .3845, .3945), depth=.002)
g.fire('Fire', [.05, .11, .17], .95, kick=3, back=.01, f=5, d=10, climb=2, yaw=1.2, cyc=.05, auto=True, ex=g.tick('drum', [.05, .11, .17], 6, 8, 12))
s = [.06 + .075 * i for i in range(17)]
g.fire('Drum Dump', s, 2.3, kick=1.7, back=.007, f=7, d=12, climb=7, yaw=1.8, roll=1.6, cyc=.05, auto=True, ex=g.index('drum', s, 1, .05), out=.12)
g.swap('Swap Drum', 'drop', 2.4, .11, (-12, 18, 10), .1)
g.fold('Fold Stock', 2.2, rot=(-4, 14, -5))
g.rack('Rack Bolt', 1.5, (-8, 26, 14), n=2)
g.look('One Hand Aim', [(.4, (-10, 10, 16), (0, .06, 0)), (.75, (0, 16, 24), (0, .07, .02)), (1.6, (0, -16, 24), (0, .07, .02)), (2.3, (-2, 6, 14), (0, .06, .01))], alive=1.6)
g.done('Fire', 'Drum Dump', 'Swap Drum', 'Fold Stock', 'Rack Bolt', 'One Hand Aim')
