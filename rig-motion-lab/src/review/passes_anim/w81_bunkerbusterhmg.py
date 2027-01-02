from _propsC_kit import *
g = Gun('w81_bunkerbusterhmg'); g.trigger(25); g.mv('jacket', g.ids(z=(.093, .6)), [0, .394, .3]); g.cyl([0, .392, .02], [0, .392, .13], .028, bone='weapon', **STEEL); g.mv('grip', [7, 10, 22], [0, .343, -.4])
g.bone('mag', 'weapon', [0, .356, -.022]); g.U = v(0, 1, 0); g.box([0, .364, -.022], [.03, .036, .085], bev=.002, bone='mag', **BLACK); g.lathe([0, .3825, -.06], [0, .3825, .018], [(0, .007), (.62, .007), (.7, .005), (.9, .004), (1, .001)], segs=14, bone='mag', **BRASS); g.box([0, .3565, -.022], [.032, .001, .09], bev=.0002, bone='weapon', **DARK)
g.port((-.0605, -.0005, .4, .4205), depth=.003); g.pl = .05
q = lambda: g.sel(bone='weapon', fn=lambda P: (P[:, 2] > -.115) & (P[:, 2] < .06) & (P[:, 1] < .42)); g.slice([0, .3555, 0], Y, g.sel(bone='weapon')); g.part('mag', g.sel(bone='weapon', box=[[-.05, .1, -.09], [.05, .35551, .05]], fn=lambda P: P[:, 1] < .35551), None, inside=.0004)
jk = lambda S_: {'jacket': dict(move=[(0, O)] + sum([[(s, O), (s + .03, (0, 0, -.018), 'out'), (s + .11, O)] for s in S_], []))}
s = [.08, .25, .42]
g.fire('Fire', s, 1.6, kick=4, back=.022, f=3, d=7, climb=1.5, yaw=1, cyc=.13, auto=True, ex=jk(s), sound='boom', out=.16)
s = [.08 + .16 * i for i in range(12)]
g.fire('Barrage', s, 3., kick=3, back=.018, f=3.6, d=7.5, climb=4, yaw=2, roll=1.4, cyc=.12, auto=True, ex=jk(s), sound='boom', out=.16)
g.swap('Swap Magazine', 'pull', 3.2, .18, (-5, 16, 8), .16, side=.02, twist=0)
g.rack('Rack Bolt', 1.9, (-5, 22, 8))
g.play('Fold Rear Grip', 2.4, {'grip': dict(rot=[(0, O), (.4, O), (.8, (-62, 0, 0), 'in'), (.88, (-55, 0, 0)), (.95, (-59, 0, 0)), (1.45, (-59, 0, 0)), (1.85, (4, 0, 0), 'in'), (1.95, O)]), 'weapon': g.carry(2.4, (-4, -16, 6), (0, .03, 0), .4, .4, [(.8, (-1.6, 0, 1), 3, 6), (1.85, (1.6, 0, 0), 3, 6)])}, loop=False, sound='clack', soundAt=.8)
g.done('Fire', 'Barrage', 'Swap Magazine', 'Rack Bolt', 'Fold Rear Grip')
