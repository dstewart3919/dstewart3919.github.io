from _propsC_kit import *
g = Gun('w23_grenadiergl'); g.trigger(55); g.mv('drum', [0, 32, 35], [.034, .353, .018]); g.box([0, .418, .018], [.078, .124, .168], bev=.001, bone='weapon', **DARK); g.cyl([0, .418, -.066], [0, .418, .102], .012, bone='weapon', **STEEL)
for k in range(5): a = 2 * np.pi * k / 5; c = v(.026 * np.cos(a), .418 + .036 * np.sin(a), -.0715); g.cyl(c - v(0, 0, .0004), c + v(0, 0, .02), .0135, bone='drum', segs=16, **BRASS)
c = v(0, .418, -.03); g.bone('shell', 'weapon', c); g.lathe(c - v(0, 0, .035), c + v(0, 0, .035), [(0, .013), (.42, .013), (.43, .0125), (.7, .0122), (.9, .008), (1, .002)], segs=18, bone='shell', color=(.12, .13, .05), rough=.5, metal=.3)
g.mv('grip', [14, 20, 51, 77, 80], [0, .335, .4]); 
jog = lambda S_: {'drum': dict(rot=lambda t: Z * 5 * sum(spring(t, s + .12, 1, 4, 8) for s in S_), move=lambda t: -Z * .004 * sum(spring(t, s, 1, 5, 10) for s in S_))}
g.fire('Fire', [.08], 1.4, kick=9, back=.04, f=2.1, d=5.5, ex=jog([.08]), sound='boom', glow=[(0, 1), (.08, 3), (.6, 1)])
s = [.08 + .36 * i for i in range(5)]
g.fire('Drum Volley', s, 2.5, kick=6, back=.032, f=2.6, d=7, climb=5, yaw=2, ex=jog(s), sound='boom', auto=False, glow=[(0, 1)] + sum([[(x, 2.6), (x + .2, 1)] for x in s], []) + [(2.5, 1)])
L = [1.05, 1.6, 2.15]
g.play('Reload Drum', 3.9, join({'drum': dict(rot=[(0, O), (.5, O), (.85, (0, 0, -80), 'in'), (.93, (0, 0, -73)), (1., (0, 0, -77)), (2.9, (0, 0, -77)), (3.2, O, 'in')]), 'weapon': g.carry(3.9, (-8, -16, -4), (0, .05, 0), .45, .6, [(.85, (0, 0, -4), 3, 6)] + [(x + .42, (2, 0, 0), 5, 10) for x in L] + [(3.2, (0, 0, 5), 4, 7)])}, g.shellkeys(L, (.10, .0, -.22), (.088, -.012, -.075), .5, (0, 0, 0))), loop=False, sound='clack', soundAt=3.2)
g.play('Fold Front Grip', 2.3, {'grip': dict(rot=[(0, O), (.4, O), (.8, (76, 0, 0), 'in'), (.88, (70, 0, 0)), (.95, (74, 0, 0)), (1.4, (74, 0, 0)), (1.8, (-4, 0, 0), 'in'), (1.9, O)]), 'weapon': g.carry(2.3, (-4, 18, 8), (0, .04, 0), .4, .4, [(.8, (2.5, 0, 0), 3, 7), (1.8, (-2.5, 0, 0), 3, 7)])}, loop=False, sound='clack', soundAt=.8)
g.look('Inspect', [(.8, (-12, 30, -8), (0, .05, 0)), (1.7, (-10, 24, -6), (0, .05, 0)), (2.5, (4, -36, 16), (0, .05, 0)), (3.3, (3, -30, 14), (0, .05, 0))], glow=[(0, 1), (1.7, .4), (2.5, 2), (4, 1)])
g.done('Fire', 'Drum Volley', 'Reload Drum', 'Fold Front Grip', 'Inspect')
