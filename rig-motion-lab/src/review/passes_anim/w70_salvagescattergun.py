from _propsC_kit import *
g = Gun('w70_salvagescattergun'); g.trigger(65); g.mv('pump', [3], [0, .334, .3]); g.cyl([0, .332, .2], [0, .332, .43], .017, bone='weapon', **STEEL)
r = g.ids(x=(.0115, .04), y=(.3, .41), z=(-.024, .125)); r = [i for i in r if i != 15]; g.mv('rack', r, [.024, .355, .048]); g.case([0, .36, .16], shell=True); g.cup = .02
rat = lambda S_, k=1: {'rack': dict(rot=lambda t: k * sum(Z * 3 * spring(t, s, 1, 7, 7) + Y * 2 * spring(t, s + .02, 1, 9, 8) for s in S_), move=lambda t: X * .0012 * k * sum(np.abs(spring(t, s, 1, 7, 7)) for s in S_))}
P = [.42]
g.fire('Fire', [.06], 1.5, kick=12, back=.036, f=2.2, d=5.5, roll=2, ex=join(g.pumpkeys(P, .048, .5), rat([.06, .62, .92])), add=g.pumpadd(P, .5, 3.5), case=False, sound='boom')
s = [.06, .36]
g.fire('Double Blast', s, 1.9, kick=11, back=.034, f=2.4, d=5.5, climb=4, yaw=3, roll=3, ex=join(g.pumpkeys([.95], .048, .5), rat([.06, .36, 1.45], 1.6)), add=g.pumpadd([.95], .5, 3.5), case=False, sound='boom')
g.play('Swap Shell Rack', 3., {'rack': dict(move=[(0, O), (.5, O), (.65, (.012, 0, 0), 'out'), (1.0, (.13, -.07, 0), 'in'), (1.35, (.13, -.07, 0)), (1.8, (.014, 0, 0)), (1.95, (.014, 0, 0)), (2.02, O, 'in')], rot=[(0, O), (.65, O), (1., (0, 0, -40)), (1.35, (0, 0, -40)), (1.75, O)]), 'weapon': g.carry(3., (-6, -4, 6), (0, .06, 0), .45, .5, [(.6, (0, 0, 4), 4, 7), (2.02, (0, 3, -6), 4, 7)])}, loop=False, sound='clack', soundAt=2.02)
g.play('Rack Pump', 1.7, join({'weapon': g.carry(1.7, (-9, 14, 8), (0, .03, 0), .35, .4, [(.68, (-6, 0, 2), 3, 6), (1.1, (7, 0, -1), 3.6, 7)])}, g.pumpkeys([.42], .048, .7), rat([.7, 1.1], 1.3)), loop=False, sound='clack', soundAt=1.05)
B = [.5, .72, .94, 1.16]
g.play('Shake It', 2.3, join({'weapon': dict(rot=lambda t: pulse(t, .1, 2.1, .35, .5) * v(-6, 18, 6) + sum(8 * (-1) ** i * Z * spring(t, b, 1, 4.5, 9) + 3 * X * spring(t, b, 1, 6, 9) for i, b in enumerate(B)), move=lambda t: Y * (.05 * pulse(t, .1, 2.1, .35, .5) - .012 * sum(spring(t, b, 1, 4.5, 10) for b in B)))}, rat(B, 2), {'pump': dict(move=lambda t: -Z * .008 * sum(np.abs(spring(t, b + .02, 1, 5, 8)) for b in B)), 'trigger': dict(rot=lambda t: X * 5 * sum(spring(t, b + .03, 1, 8, 9) for b in B))}), loop=False, sound='clack', soundAt=.5)
g.look('Inspect', [(.8, (-10, 34, 18), (0, .05, 0)), (1.6, (-8, 28, 14), (0, .05, 0)), (2.4, (6, -26, -8), (0, .06, 0)), (3.2, (5, -22, -8), (0, .06, 0))])
g.done('Fire', 'Double Blast', 'Swap Shell Rack', 'Rack Pump', 'Shake It', 'Inspect')
