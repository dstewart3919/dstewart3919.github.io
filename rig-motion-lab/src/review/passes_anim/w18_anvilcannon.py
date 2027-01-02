from _propsC_kit import *
g = Gun('w18_anvilcannon'); g.trigger(51); lo, hi = g.mag([0, 28, 30, 49, 70, 71, 87, 88, 90, 91, 92], neck=.03, up=[0, 1, 0], wide=.4)
g.mv('barrel', g.ids(9, z=(.535, .7)), [0, .38, .55]); g.mv('grip', [15, 16, 48, 40, 41], [0, .48, .06]); g.mv('cover', [27], [.053, .336, 0])
for y in (.358, .376, .394, .412): g.lathe([.0515, y, -.055], [.0515, y, .055], [(0, .0065), (.62, .0065), (.7, .005), (.9, .004), (1, .001)], segs=14, bone='weapon', **BRASS)
g.case([0, .385, 0], r=.0075, L=.07)
bar = lambda S_: {'barrel': dict(move=[(0, O)] + sum([[(s, O), (s + .035, (0, 0, -.055), 'out'), (s + .06, (0, 0, -.055)), (s + .3, O)] for s in S_], []))}
g.fire('Fire', [.08], 1.7, kick=8, back=.055, f=1.7, d=4.5, ex=bar([.08]), sound='boom', out=.17, glow=[(0, 1), (.08, 2.5), (.8, 1)])
s = [.08, .46, .84, 1.22]
g.fire('Heavy Volley', s, 2.4, kick=5, back=.045, f=2.4, d=6, climb=4, yaw=1.5, ex=bar(s), auto=True, sound='boom', out=.17)
g.swap('Swap Ammo Box', 'pull', 3.4, .17, (-4, 14, -8), .16, side=.03, ex={'grip': dict(rot=[(0, O), (.4, (0, 0, 4)), (1.85, O), (1.95, (0, 0, -6)), (2.1, O)])})
g.play('Feed Cover', 3., {'cover': dict(rot=[(0, O), (.6, O), (1.0, (0, 0, -118), 'in'), (1.1, (0, 0, -108)), (1.2, (0, 0, -113)), (2.05, (0, 0, -113)), (2.35, O, 'in')]), 'weapon': g.carry(3., (-4, -8, -10), (0, .03, 0), .5, .55, [(1.0, (0, 0, -3), 3, 7), (2.35, (0, 0, 4), 4, 8)])}, loop=False, sound='clack', soundAt=2.35)
g.play('Carry Handle', 2.6, {'grip': dict(rot=[(0, O), (.4, O), (.8, (0, 0, -88), 'in'), (.88, (0, 0, -80)), (.96, (0, 0, -86)), (1.5, (0, 0, -86)), (1.95, (0, 0, 3)), (2.05, O)]), 'weapon': g.carry(2.6, (3, 16, 6), (0, .02, 0), .4, .5, [(.8, (0, 0, -2.5), 3, 6), (1.96, (0, 0, 2.5), 3, 6)])}, loop=False, sound='clack', soundAt=.8)
g.look('Inspect', [(.9, (-6, 30, 10), (0, .05, 0)), (2., (-5, 24, 8), (0, .05, 0)), (2.9, (6, -28, -12), (0, .07, 0)), (3.6, (5, -24, -10), (0, .07, 0))], glow=[(0, 1), (1, 1), (1.2, .1), (1.3, 2), (1.6, 1), (4.3, 1)])
g.done('Fire', 'Heavy Volley', 'Swap Ammo Box', 'Feed Cover', 'Carry Handle', 'Inspect')
