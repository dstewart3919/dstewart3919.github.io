from _propsC_kit import *
g = Gun('w71_tigerpump'); g.trigger(45); g.mv('pump', [0, 18, 37, 1, 24, 4, 22, 27], [0, .352, .25]); g.cyl([0, .3545, .08], [0, .3545, .38], .0165, bone='weapon', **STEEL)
g.hinge(g.ids(z=(-.7, -.2315))); g.case([0, .37, 0], shell=True, name='shell'); g.cuttail(); g.port((-.0305, .0365, .3805, .4045), shell=True)
bp = lambda P, T: g.boltkeys([(s + T * .1, T * .85) for s in P])
P = [.34]
g.fire('Fire', [.06], 1.25, kick=10, back=.03, f=2.8, d=6.5, bolt=False, ex=join(g.pumpkeys(P, .06, .44), {'bolt': bp(P, .44)}), add=g.pumpadd(P, .44), lag=.46, out=.14)
s = [.06, .42, .78, 1.14]; P = [x + .07 for x in s]
g.fire('Slam Fire', s, 2., kick=8, back=.024, f=3.4, d=8, climb=4, yaw=2.5, bolt=False, ex=join(g.pumpkeys(P, .06, .26), {'bolt': bp(P, .26)}), add=g.pumpadd(P, .26, 1.2), lag=.16, auto=True, out=.14)
L = [.45 + .36 * i for i in range(5)]
g.play('Load Shells', 2.8, join({'weapon': g.carry(2.8, (-8, 16, 32), (0, .07, 0), .35, .4, [(x + .31, (2.5, 0, -1.5), 6, 11) for x in L])}, g.shellkeys(L, (.03, -.14, .05), (.0, -.05, .01), .34, (30, 0, 0))), loop=False, sound='clack', soundAt=.75)
g.play('Rack Pump', 1.5, join({'weapon': g.carry(1.5, (-12, 18, 10), (0, .05, 0), .3, .35, [(.55, (-6, 0, 0), 3.5, 7), (.85, (6, 0, 0), 4, 8)])}, g.pumpkeys([.35], .06, .55), {'bolt': bp([.35], .55), 'case': g.casekeys([.55], .13)}), loop=False, sound='clack', soundAt=.82)
g.fold('Fold Stock', 2.7, rot=(-2, -10, 3))
g.done('Fire', 'Slam Fire', 'Load Shells', 'Rack Pump', 'Fold Stock')
