from _propsC_kit import *
g = Gun('w85_mobdrumsmg'); g.trigger(36); g.drum([0, 33, 34], neck=(.018, .03)); g.mv('sight', [12, 13, 32], [0, .3935, -.045]); g.port((-.0295, .0215, .3745, .3895), depth=.002)
s = [.05 + .085 * i for i in range(4)]
g.fire('Fire', s, 1.1, kick=3.2, back=.011, f=4.6, d=9, climb=1.5, yaw=1.2, roll=1, cyc=.07, auto=True, ex=g.tick('drum', s, 5, 7, 11))
s = [.35 + .08 * i for i in range(26)]
g.fire('Rattle and Hose', s, 3.3, kick=2.1, back=.009, f=6, d=11, climb=2, yaw=1.6, roll=2, cyc=.065, auto=True, ex=g.index('drum', s, 1, .06), add={'rot': lambda t: Y * 24 * np.sin(2 * np.pi * ramp(t, .05, 3.2)) + Z * -6 * pulse(t, .1, 3.1, .3, .6)}, out=.12)
g.swap('Swap Drum', 'pull', 2.7, .12, (-10, 14, 10), .1, side=.05, ex={'drum': dict(rot=[(0, O), (.95, O), (1.2, (0, 0, -30)), (1.4, O)])})
g.play('Flip Sight', 2.1, {'sight': dict(rot=[(0, O), (.45, O), (.75, (-82, 0, 0), 'back'), (1.3, (-82, 0, 0)), (1.55, (3, 0, 0), 'in'), (1.65, O)]), 'weapon': g.carry(2.1, (6, 26, 12), (0, .04, 0), .4, .4, [(.7, (-.9, 0, 0)), (1.55, (1, 0, 0))])}, loop=False, sound='clack', soundAt=1.55)
g.look('Swagger', [(.45, (-34, 10, 6), (0, .1, -.02)), (.9, (-30, 6, -4), (0, .09, -.02)), (1.3, (-34, 14, 8), (0, .1, -.02)), (1.75, (4, 8, 0), (0, .06, .02)), (2.2, (-2, 4, 0), (0, .05, 0))], sound='whoosh', soundAt=.1)
g.rack('Rack Bolt', 1.4, (-6, 20, 10))
g.done('Fire', 'Rattle and Hose', 'Swap Drum', 'Flip Sight', 'Rack Bolt', 'Swagger')
