from _propsC_kit import *
g = Gun('w74_trenchsweeper'); g.trigger(36); g.trigger(35, 'trigger2'); g.drum([0, 32, 33], neck=(.024, .06)); g.port((-.1455, -.0435, .4025, .4255), shell=True)
g.fire('Fire', [.06], 1.1, kick=10, back=.03, f=2.7, d=6.5, bolt=.06, cyc=.15, ex=g.tick('drum', [.06], 8), out=.15)
s = [.06, .34]
g.fire('Second Trigger', s, 1.5, kick=10, back=.032, f=2.6, d=6.5, climb=3, roll=3, bolt=.06, cyc=.15, ex=join(g.tick('drum', s, 8), {'trigger': dict(rot=[(0, O), (.06, (14, 0, 0)), (.18, O)]), 'trigger2': dict(rot=[(0, O), (.26, O), (.34, (14, 0, 0)), (.46, O)])}), out=.15)
s = [.06 + .24 * i for i in range(8)]
g.fire('Sweep', s, 2.7, kick=6, back=.022, f=3.4, d=8, climb=3, roll=1.5, bolt=.06, cyc=.14, auto=True, ex=g.index('drum', s, 1, .1), add={'rot': lambda t: Y * 20 * np.sin(np.pi * ramp(t, 0, 1.0) * 1 + np.pi * ramp(t, 1., 2.2)), 'move': lambda t: 0 * _c(t) * X}, out=.15)
g.swap('Swap Drum', 'pull', 3., .15, (-9, 14, 8), .13, side=.04)
g.rack('Rack Bolt', 1.7, (-6, 18, 12), back=.06)
g.play('Showman Roll', 2., {'weapon': dict(rot=lambda t: Z * 360 * ramp(t, .35, 1.35) - X * 10 * pulse(t, .1, 1.9, .4, .5) + X * 4 * spring(t, 1.35, 1, 3, 6), move=lambda t: Y * (.15 * pulse(t, .1, 1.7, .5, .5) - .012 * spring(t, 1.5, 1, 3, 6)))}, loop=False, sound='whoosh', soundAt=.45)
g.done('Fire', 'Second Trigger', 'Sweep', 'Swap Drum', 'Rack Bolt', 'Showman Roll')
