from _propsC_kit import *
g = Gun('w91_sentinelbattlerifle'); g.trigger(53); g.mag([9, 26, 44]); g.mv('top', [4, 34, 38, 17, 20, 50]); g.mv('side', [56, 57]); g.mv('sight', g.ids(18, 19, 51, y=(.385, .43), z=(.308, .335)), [0, .386, .32])
g.port((-.0945, -.0005, .3435, .3625), depth=.0025); q = g.inw; bx = (.0005, .0695, .3445, .3605); lo, hi = g.surf(bx); g.box([0, .3525, .035], [2 * lo - .006, .02, .075], bev=.0004, **DARK); g.cutpart('charge', bx)
ch = lambda a, b: {'charge': dict(move=[(0, O), (a, O), (a + .1, (0, 0, -.06), 'out'), (b, (0, 0, -.06)), (b + .07, O, 'in')], scale=[(0, (1, 1, 1)), (a, (1, 1, 1)), (a + .02, (q, 1, 1)), (b + .06, (q, 1, 1)), (b + .07, (1, 1, 1))])}
g.fire('Fire', [.06], 1.05, kick=6.5, back=.026, f=3, d=7, bolt=.06, cyc=.1, out=.15)
g.fire('Double Tap', [.06, .24], 1.3, kick=6, back=.024, f=3.2, d=7.5, climb=2, yaw=1.2, bolt=.06, cyc=.1, out=.15)
g.swap('Reload', 'pull', 2.9, .13, (-12, 14, 8), .1, side=.02)
t0 = 2. * .28; g.rack('Pull the Handle', 2., (-6, 22, 10), hold=.5, back=.06, ex=ch(t0, t0 + .6))
g.play('Dial the Scope', 2.8, join({'weapon': g.carry(2.8, (4, 26, 14), (0, .02, 0), .5, .5, [(.82, (0, 0, .7)), (1.06, (0, 0, .7)), (1.3, (0, 0, .7))])}, g.dialkeys('top', [(.75, 25), (1., 50), (1.24, 75), (2.1, 0)]), g.dialkeys('side', [(1.55, 35), (1.8, 70), (2.2, 0)], 'x')), loop=False, sound='clack', soundAt=.8)
g.play('Flip Front Sight', 2.1, {'sight': dict(rot=[(0, O), (.5, O), (.72, (-88, 0, 0), 'in'), (.8, (-81, 0, 0)), (.88, (-85, 0, 0)), (1.3, (-85, 0, 0)), (1.55, (3, 0, 0), 'snap'), (1.64, O)]), 'weapon': g.carry(2.1, (-2, 38, 6), (0, .03, 0), .4, .4, [(.72, (.8, 0, 0)), (1.42, (-.8, 0, 0))])}, loop=False, sound='clack', soundAt=.72)
g.done('Fire', 'Double Tap', 'Reload', 'Pull the Handle', 'Dial the Scope', 'Flip Front Sight')
