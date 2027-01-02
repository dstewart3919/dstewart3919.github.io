from _propsC_kit import *
g = Gun('w73_rotaryshellslinger'); g.trigger(67); d = [0, 68, 69, 85, 86, 87, 88]; lo, hi = g.bb(d); c = (lo + hi) / 2; c[0] = 0; g.bone('crane', 'weapon', c); g.mv('drum', d, c, 'crane'); g.cyl([0, c[1], -.01], [0, c[1], .19], .011, bone='weapon', **STEEL); g.box([0, .37, .172], [.05, .1, .003], bone='weapon', **DARK)
g.case(c, shell=True, name='shell', L=.07)
g.fire('Fire', [.08], 1.3, kick=9, back=.03, f=2.4, d=6, ex=g.tick('drum', [.12], 14, 3, 6), sound='boom')
s = [.08 + .3 * i for i in range(6)]
g.fire('Fan the Drum', s, 2.7, kick=7, back=.026, f=3, d=7.5, climb=4, yaw=2.5, roll=1.5, ex=g.index('drum', s, 1, .15, dt=.05), sound='boom')
g.play('Spin the Drum', 2.8, {'drum': dict(rot=spin(lambda t: 3 * (1 - (1 - np.clip((np.asarray(t) - .5) / 1.8, 0, 1)) ** 2.6), 'z')), 'weapon': g.carry(2.8, (-6, 14, -6), (0, .03, 0), .4, .45, [(.5, (0, 0, -4), 2, 4), (2.3, (0, 0, 2), 6, 9)])}, loop=False, sound='clack', soundAt=2.25)
L = [1.15, 1.6, 2.05]
g.play('Reload', 3.9, join({'crane': dict(move=[(0, O), (.5, O), (.9, (.125, -.02, 0), 'in'), (.98, (.118, -.02, 0)), (1.05, (.122, -.02, 0)), (2.9, (.122, -.02, 0)), (3.2, O, 'in')]), 'drum': dict(rot=spin(lambda t: ramp(t, 1.0, 1.3)[:, 0] / 6 + ramp(t, 1.62, 1.75)[:, 0] / 6 + ramp(t, 2.07, 2.2)[:, 0] / 6 + ramp(t, 2.5, 2.9)[:, 0] / 2, 'z')), 'weapon': g.carry(3.9, (-7, -8, -4), (0, .06, 0), .45, .6, [(.9, (0, 0, -5), 2.5, 5), (3.2, (0, 0, 6), 3.5, 6)])}, g.shellkeys(L, (.122, .02, -.24), (.122, .015, -.09), .42, O)), loop=False, sound='clack', soundAt=3.2)
g.look('Inspect', [(.8, (-8, 40, 10), (0, .05, 0)), (1.8, (-6, 34, 8), (0, .05, 0)), (2.6, (6, -30, -10), (0, .06, 0)), (3.4, (5, -26, -8), (0, .06, 0))], ex={'drum': dict(rot=spin(lambda t: ramp(t, 1., 1.6)[:, 0], 'z'))})
g.done('Fire', 'Fan the Drum', 'Spin the Drum', 'Reload', 'Inspect')
