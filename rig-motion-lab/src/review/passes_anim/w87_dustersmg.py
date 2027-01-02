from _propsC_kit import *
g = Gun('w87_dustersmg'); g.trigger(59); g.mag([14, 22, 43]); g.mv('bolt', [51, 55], None); g.inw = 1; g.pl = .035; g.hinge(g.ids(15, 20, 45, z=(-.4, -.128))); g.case([0, .385, .02]); g.cuttail()
g.fire('Fire', [.06, .19, .27], 1.15, kick=4, back=.013, f=4.2, d=8, climb=1.5, yaw=2, roll=1.5, bolt=.026, cyc=.07, auto=True)
rs = np.random.RandomState(7); s = list(.06 + np.cumsum(np.r_[0, rs.choice([.08, .09, .1, .17], 13)]))
g.fire('Sputter', s, 2.4, kick=3, back=.011, f=5, d=9, climb=3.5, yaw=2.4, roll=2.2, bolt=.026, cyc=.07, auto=True)
g.swap('Rock-In Reload', 'rock', 2.7, .1, (-12, 16, 8), .09, twist=30)
g.fold('Fold Stock', 2.3, rot=(-4, 14, 5))
g.play('Pull the Rod', 1.7, {'bolt': dict(move=[(0, O), (.4, O), (.65, (0, 0, -.034), 'io'), (.95, (0, 0, -.034)), (1.02, O, 'in')]), 'case': g.casekeys([.6]), 'weapon': g.carry(1.7, (-7, 22, 10), (0, .03, 0), .35, .4, [(.62, (-3.5, 0, 1), 3, 7), (1.02, (5, 0, 0), 5, 8)])}, loop=False, sound='clack', soundAt=1.02)
B = [.5, .68, .86]
g.play('Knock the Dust Off', 2.2, {'weapon': dict(rot=lambda t: pulse(t, .05, 2., .4, .5) * v(-14, 20, -6) + sum((7 * X + 4 * Z) * spring(t, b, 1, 5, 10) for b in B), move=lambda t: Y * (.05 * pulse(t, .05, 2., .4, .5) - .014 * sum(spring(t, b, 1, 5, 11) for b in B))), 'mag': dict(rot=lambda t: X * 1.2 * sum(spring(t, b + .02, 1, 9, 9) for b in B)), 'bolt': dict(move=lambda t: -Z * .006 * sum(np.abs(spring(t, b + .01, 1, 6, 9)) for b in B)), 'trigger': dict(rot=lambda t: X * 5 * sum(spring(t, b + .02, 1, 8, 9) for b in B))}, loop=False, sound='clack', soundAt=.5)
g.done('Fire', 'Sputter', 'Rock-In Reload', 'Fold Stock', 'Pull the Rod', 'Knock the Dust Off')
