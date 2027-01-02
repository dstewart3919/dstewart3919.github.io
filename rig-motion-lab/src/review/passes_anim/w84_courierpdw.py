from _propsC_kit import *
g = Gun('w84_courierpdw'); g.mv('trigger', [15, 16, 44], [0, .372, -.065]); g.mag([11, 21, 39]); st = g.ids(z=(-.7, -.26)); g.mv('stock', st, [0, .43, -.27]); g.cyl([0, .432, -.22], [0, .432, -.35], .0125, bone='weapon', **STEEL); g.cyl([0, .4, -.22], [0, .4, -.33], .006, bone='weapon', **BLACK); g.port((.0825, .1865, .4125, .4425))
tr = lambda S_: {'trigger': dict(rot=[(0, O)], move=[(0, O)] + sum([[(max(s - .04, .005), O), (s, (0, 0, -.004)), (s + .04, (0, 0, -.004)), (s + .09, O)] for s in S_], []))}
g.fire('Fire', [.06], .9, kick=5, back=.016, f=3.8, d=8, cyc=.09, ex=tr([.06]))
s = [.06, .13, .2]
g.fire('Triple Burst', s, 1.2, kick=3.4, back=.012, f=4.6, d=9, climb=3, yaw=1, cyc=.06, auto=True, ex=tr([.13]))
g.swap('Reload', 'slap', 2.3, .14, (-14, 16, 8), .11)
g.play('Extend Stock', 2.6, {'stock': dict(move=[(0, O), (.45, O), (.7, (0, 0, -.03), 'back'), (.95, (0, 0, -.03)), (1.15, (0, 0, -.055), 'back'), (1.7, (0, 0, -.055)), (1.95, (0, 0, .003), 'in'), (2.03, O)]), 'weapon': g.carry(2.6, (-4, -14, 6), (0, .02, .02), .4, .45, [(.7, (-1.5, 0, 0)), (1.15, (-2, 0, .5)), (1.95, (3.5, 0, 0))])}, loop=False, sound='clack', soundAt=1.95)
g.rack('Bolt Check', 1.9, (-5, 22, 10), hold=.5)
g.done('Fire', 'Triple Burst', 'Reload', 'Extend Stock', 'Bolt Check')
