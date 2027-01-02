from _propsC_kit import *
g = Gun('w98_hexpumplauncher'); g.trigger(30); g.mv('pump', [0, 16, 18], [0, .36, .23]); g.mv('tube', [4, 34, 35], [0, .305, .225]); g.cyl([0, .305, .06], [0, .305, .2], .012, bone='weapon', **STEEL); g.cyl([0, .305, .068], [0, .305, .0795], .022, bone='weapon', **BLACK)
c = v(0, .305, .13); g.bone('shell', 'weapon', c); g.lathe(c - v(0, 0, .034), c + v(0, 0, .034), [(0, .017), (.05, .018), (.45, .018), (.47, .017), (.72, .0165), (.92, .01), (1, .002)], segs=18, bone='shell', color=(.42, .3, .02), rough=.45, metal=.3); g.child('shell', 'tube')
P = [.4]; gl = [(0, 1), (.08, 3), (.4, .3), (.85, .3), (.95, 2), (1.5, 1)]
g.fire('Fire', [.08], 1.6, kick=10, back=.036, f=2.1, d=5.5, sound='boom', ex=g.pumpkeys(P, .05, .52), add=g.pumpadd(P, .52, 3), glow=gl + [(1.6, 1)])
s = [.08, .72, 1.36]; P = [x + .16 for x in s]
g.fire('Pump Volley', s, 2.6, kick=9, back=.032, f=2.4, d=6.5, climb=3, yaw=2.5, sound='boom', ex=g.pumpkeys(P, .05, .4), add=g.pumpadd(P, .4, 2.5), glow=[(0, 1)] + sum([[(x, 3), (x + .15, .3), (x + .5, 1.6)] for x in s], []) + [(2.6, 1)])
L = [1.0, 1.55, 2.1]
g.play('Load Tube', 3.8, join({'tube': dict(rot=[(0, O), (.4, O), (.65, (0, 0, 60), 'back'), (2.85, (0, 0, 60)), (3.1, O, 'in')], move=[(0, O), (.6, O), (.9, (0, 0, .085), 'out'), (2.6, (0, 0, .085)), (2.85, O, 'in')]), 'weapon': g.carry(3.8, (-7, 14, 10), (0, .06, -.02), .4, .55, [(.62, (0, 0, 2), 3, 6)] + [(x + .45, (1.6, 0, 0), 5, 9) for x in L] + [(2.85, (-3, 0, 0), 3, 6), (3.1, (0, 0, -3), 3.5, 7)])}, g.shellkeys(L, (-.02, -.12, -.10), (0, 0, -.115), .5, (0, 30, 0))), loop=False, sound='clack', soundAt=2.85)
g.play('Rack Pump', 1.7, join({'weapon': g.carry(1.7, (-10, 16, 8), (0, .04, 0), .35, .4, [(.66, (-5, 0, 0), 3, 6), (1.06, (6, 0, 0), 3.5, 7)])}, g.pumpkeys([.42], .05, .66)), loop=False, sound='clack', soundAt=1.05, glow=[(0, 1), (.6, .2), (1.05, .2), (1.12, 3), (1.7, 1)])
g.play('Boot Up', 2.6, {'weapon': g.carry(2.6, (-4, 30, 6), (0, .04, 0), .5, .5, [(1.0, (.8, 0, .8)), (1.4, (.8, 0, -.8))]), 'pump': dict(move=[(0, O), (.95, O), (1.05, (0, 0, -.008)), (1.2, O), (1.35, O), (1.45, (0, 0, -.008)), (1.6, O)])}, loop=False, sound='charge', soundAt=.8, glow=[(0, 1), (.5, 0), (.8, 0), (1., 2.4), (1.1, .2), (1.4, 3), (1.5, .4), (2., 2.2), (2.6, 1)])
g.done('Fire', 'Pump Volley', 'Load Tube', 'Rack Pump', 'Boot Up')
