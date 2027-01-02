from _propsC_kit import *
g = Gun('w86_ravensuppressedsmg'); g.trigger(37); g.mag([9, 13, 32]); sp = g.ids(x=(-.03, .03), y=(.335, .39), z=(.148, .33)); lo, hi = g.bb(sp); c = (lo + hi) / 2; c[0] = 0; g.mv('can', sp, c)
g.cyl([0, c[1], .13], [0, c[1], .19], .0085, bone='weapon', **STEEL)
for i in range(6): g.cyl([0, c[1], .156 + i * .005], [0, c[1], .1585 + i * .005], .0098, bone='weapon', segs=18, **STEEL)
g.hinge(g.ids(z=(-.4, -.157))); g.cuttail(); g.port((-.0185, .0165, .3625, .3775), depth=.002)
puff = {'can': dict(move=[(0, O), (.06, O), (.08, (0, 0, .0015)), (.14, O)])}
g.fire('Fire', [.06], .8, kick=2.4, back=.01, f=3.6, d=9, cyc=.08, ex=puff, sound='whoosh')
s = [.06 + .1 * i for i in range(5)]
g.fire('Quiet Burst', s, 1.3, kick=1.3, back=.006, f=5, d=11, climb=1, yaw=.5, cyc=.07, auto=True, sound='whoosh')
g.play('Fit Suppressor', 3.8, {'can': dict(rot=spin(lambda t: 2 * ramp(t, .5, 1.35)[:, 0] - 2 * ramp(t, 2.3, 3.2)[:, 0], 'z'), move=[(0, O), (.5, O), (1.35, (0, 0, .032), 'lin'), (1.65, (.03, -.02, .11)), (1.95, (.03, -.02, .11)), (2.3, (0, 0, .032)), (3.2, O, 'lin')]), 'weapon': g.carry(3.8, (-8, 20, 0), (0, .05, -.04), .45, .5, [(.6, (0, 0, 2), 2, 4), (2.32, (-1.5, 0, 0), 4, 8), (3.18, (0, 0, -3), 4, 7)])}, loop=False, sound='clack', soundAt=3.18)
g.swap('Reload', 'pull', 2.4, .1, (-14, 14, -10), .08, side=-.02)
g.fold('Fold Stock', 2.6, rot=(-3, 16, 4))
g.look('Quick Aim', [(.35, (-8, -6, 6), (0, .05, 0)), (.6, (1, -14, 0), (0, .06, .015)), (1.2, (0, -14, 0), (0, .06, .015)), (1.5, (1, 16, 0), (0, .06, .015)), (2.1, (0, 15, 0), (0, .06, .015))], alive=.7)
g.done('Fire', 'Quiet Burst', 'Fit Suppressor', 'Reload', 'Fold Stock', 'Quick Aim')
