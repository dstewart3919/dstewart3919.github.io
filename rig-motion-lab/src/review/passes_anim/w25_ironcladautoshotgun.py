from _propsC_kit import *
g = Gun('w25_ironcladautoshotgun'); g.trigger(43); g.drum([0, 75, 76, 77], neck=(.03, .07)); g.mv('sleeve', g.ids(5, 9, 19, 38, x=(-.03, .03), y=(.32, .392), z=(.225, .6)), [0, .355, .35]); g.cyl([0, .354, .22], [0, .354, .47], .012, bone='weapon', **STEEL)
g.port((-.0375, .0805, .3925, .4175), shell=True)
g.slice([0, .338, 0], Y, g.sel(bone='weapon', fn=lambda P: (P[:, 2] > .02) & (P[:, 2] < .095) & (P[:, 1] < .37))); g.part('mag', g.sel(bone='weapon', box=[[-.04, .2, .04], [.04, .33801, .095]]), None)
kx = lambda S_: {'sleeve': dict(move=[(0, O)] + sum([[(s, O), (s + .04, (0, 0, -.016), 'out'), (s + .15, O)] for s in S_], []))}
g.fire('Fire', [.06], 1.2, kick=10, back=.036, f=2.5, d=6.5, bolt=.055, cyc=.15, ex=join(g.tick('drum', [.06], 7), kx([.06])), sound='boom', out=.16)
s = [.06 + .21 * i for i in range(8)]
g.fire('Full Auto', s, 2.5, kick=6, back=.026, f=3.6, d=8, climb=5, yaw=2.2, roll=1.5, bolt=.055, cyc=.13, auto=True, ex=join(g.index('drum', s), kx(s)), sound='boom', out=.16)
g.swap('Swap Drum', 'pull', 3., .16, (-8, 16, -8), .15, side=.04, ex={'drum': dict(rot=[(0, O), (.95, O), (1.35, (0, 0, 40)), (1.6, O)])})
g.play('Spin the Drum', 2.6, join({'weapon': g.carry(2.6, (-6, 26, 8), (0, .04, 0), .4, .4, [(.6, (0, 0, -3), 2, 5), (2.0, (0, 0, 2), 5, 9)]), 'drum': dict(rot=spin(lambda t: 2 * (1 - (1 - np.clip((np.asarray(t) - .55) / 1.5, 0, 1)) ** 3), 'z'))}), loop=False, sound='clack', soundAt=2.)
g.rack('Rack Bolt', 1.9, (-5, 24, 10), back=.055)
g.done('Fire', 'Full Auto', 'Swap Drum', 'Spin the Drum', 'Rack Bolt')
