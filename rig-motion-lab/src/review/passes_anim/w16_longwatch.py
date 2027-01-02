from _propsC_kit import *
g = Gun('w16_longwatch'); g.trigger(57); lo, hi = g.mag([15, 22, 51], neck=.03)
g.mv('handle', [93], [0, .387, -.25]); g.cyl([.004, .386, -.25], [.034, .337, -.2515], .0036, bone='handle', segs=12, **STEEL); g.cyl([0, .388, -.07], [0, .388, -.27], .0085, bone='handle', segs=18, **STEEL)
g.mv('legs', g.ids(86, 87, 88, 89, 90, 91, 64, 73, 92), [0, .298, .232]); g.mv('top', [14, 28, 48], None); g.mv('side', [84, 85], None)
g.port((-.176, -.083, .386, .399), depth=.002)
g.fire('Fire', [.08], 2.1, kick=6.5, back=.04, f=2.1, d=5, bolt=False, ex=g.boltact(.75, .85), add=g.boltadd(.75, .85), lag=1.05, out=.1)
g.play('Work the Bolt', 1.7, join({'weapon': g.carry(1.7, (-5, 16, -6), (0, .02, 0), .35, .35, g.boltbump(.4, .95, 1.4))}, g.boltact(.4, .95), {'case': g.casekeys([.75], .1)}), loop=False, sound='clack', soundAt=.8)
T = {**g.boltact(2.15, .7)}
g.swap('Reload', 'pull', 3.1, .085, (-8, 14, -14), .06, ex=T, rack=False)
g.play('Fold Bipod', 3., {'legs': dict(rot=[(0, O), (.5, O), (1.0, (-86, 0, 0), 'in'), (1.08, (-81, 0, 0)), (1.16, (-84, 0, 0)), (1.8, (-84, 0, 0)), (2.25, (3, 0, 0), 'in'), (2.35, O)]), 'weapon': g.carry(3., (-7, 10, 6), (0, .07, 0), .45, .5, [(1.0, (-3, 0, 0), 4, 7), (2.27, (3, 0, 0), 4, 7), (2.62, (1.5, 0, 0), 5, 10)])}, loop=False, sound='clack', soundAt=1.)
g.play('Dial the Scope', 3., join({'weapon': g.carry(3., (-2, 24, 10), (0, .02, 0), .5, .5, [(.92, (0, 0, .8)), (1.15, (0, 0, .8)), (1.38, (0, 0, .8))])}, g.dialkeys('top', [(.8, 24), (1.03, 48), (1.26, 72), (2.2, 0)]), g.dialkeys('side', [(1.6, -30), (1.85, -60), (2.35, 0)], 'x')), loop=False, sound='clack', soundAt=.85)
aim = {'rot': lambda t: pulse(t, 0, 2.1, .5, .3) * np.hstack([noise(t, 3, 1., 1, 4), noise(t, 3, 1.3, 2, 4), 0 * _c(t)]) * (1 - .8 * ramp(t, 1.2, 1.7)), 'move': lambda t: Y * .006 * wave(t, 1.6) * (1 - ramp(t, 1.1, 1.6))}
g.fire('Steady Shot', [2.1], 3.3, kick=7, back=.042, f=2.1, d=5, bolt=False, case=False, add=aim, press=.35)
g.done('Fire', 'Work the Bolt', 'Reload', 'Fold Bipod', 'Dial the Scope', 'Steady Shot')
