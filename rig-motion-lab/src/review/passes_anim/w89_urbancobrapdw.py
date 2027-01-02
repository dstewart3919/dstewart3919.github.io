from _propsC_kit import *
g = Gun('w89_urbancobrapdw'); g.trigger(31); g.mag([7, 15, 25]); t_ = g.ids(2, 39, 40, y=(.31, .37), z=(.24, .48)); g.mv('torch', t_, [0, .378, .33]); g.port((.0785, .157, .4285, .4575))
g.fire('Fire', [.06], .95, kick=5.5, back=.018, f=3.4, d=7.5, cyc=.09)
s = [.06 + .09 * i for i in range(7)]
g.fire('Spray', s, 1.6, kick=2.8, back=.011, f=5, d=10, climb=4, yaw=1.6, cyc=.07, auto=True)
g.swap('Rock-In Reload', 'rock', 2.6, .12, (-13, 12, 8), .1, twist=26)
K = [(0, 1), (.65, 1), (.7, 0), (.95, 0), (.97, 3.5), (1.15, 3.5), (1.17, 0), (1.35, 0), (1.37, 3.5), (1.55, 3.5), (1.57, 0), (1.75, 0), (1.77, 3), (2.4, 2.4), (2.9, 1), (3., 1)]
g.play('Torch Signal', 3., {'torch': dict(rot=[(0, O), (.6, O), (.9, (0, 0, 14), 'back'), (2.2, (0, 0, 14)), (2.45, O, 'back')]), 'weapon': g.carry(3., (-3, 26, 0), (0, .05, 0), .5, .5, [(.97, (.6, 0, 0)), (1.37, (.6, 0, 0)), (1.77, (.6, 0, 0))], 1.5)}, loop=False, sound='clack', soundAt=.95, glow=K)
g.rack('Bolt Check', 2., (-4, 24, 10), hold=.55)
g.look('Inspect', [(.6, (-12, 38, 14), (0, .05, 0)), (1.4, (-10, 32, 12), (0, .05, 0)), (2., (4, -40, -14), (0, .07, 0)), (2.7, (3, -34, -12), (0, .07, 0))])
g.done('Fire', 'Spray', 'Rock-In Reload', 'Torch Signal', 'Bolt Check', 'Inspect')
