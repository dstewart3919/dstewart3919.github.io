from _propsC_kit import *
g = Gun('w90_fieldmastertrenchsmg'); g.trigger(26); g.mag([6, 12, 21]); j = g.ids(z=(.088, .33)); lo, hi = g.bb(j); g.mv('jacket', j, [0, .384, .19]); g.cyl([0, .384, .05], [0, .384, .285], .0085, bone='weapon', **STEEL); g.cyl([0, .384, .08], [0, .384, .108], .0165, bone='weapon', **BLACK)
for i in range(5): g.cyl([0, .384, .12 + .03 * i], [0, .384, .124 + .03 * i], .0115, bone='weapon', segs=18, **STEEL)
g.port((.0155, .0715, .3862, .399), depth=.002)
s = [.06, .18, .3]
g.fire('Fire', s, 1.2, kick=3.6, back=.012, f=4, d=8.5, climb=1.5, yaw=1, cyc=.09, auto=True)
s = [.06 + .11 * i for i in range(12)]
g.fire('Long Burst', s, 2.2, kick=2.8, back=.01, f=4.8, d=9.5, climb=4, yaw=1.8, roll=1, cyc=.08, auto=True)
g.swap('Rock-In Reload', 'rock', 2.8, .1, (-10, 18, 10), .09, twist=34)
g.play('Field Strip', 4., {'jacket': dict(rot=[(0, O), (.6, O), (1., (0, 0, 55), 'back'), (2.9, (0, 0, 55)), (3.25, (0, 0, -2), 'in'), (3.33, O)], move=[(0, O), (1.0, O), (1.6, (0, 0, .115)), (2.25, (0, 0, .115)), (2.8, O)]), 'weapon': g.carry(4., (-6, 18, 6), (0, .05, -.05), .5, .55, [(1., (0, 0, 2), 3, 6), (2.78, (-3, 0, 0), 4, 7), (3.25, (0, 0, -3), 4, 7)])}, loop=False, sound='clack', soundAt=2.78)
g.rack('Rack Bolt', 1.7, (-5, 20, 10), hold=.4)
g.look('Shoulder', [(.6, (-18, 8, 8), (0, .07, -.01)), (1.05, (0, 4, 0), (0, .09, -.02)), (2.1, (1, -10, 0), (0, .09, -.02)), (2.9, (0, 8, 0), (0, .09, -.02))], alive=1.4)
g.done('Fire', 'Long Burst', 'Rock-In Reload', 'Field Strip', 'Rack Bolt', 'Shoulder')
