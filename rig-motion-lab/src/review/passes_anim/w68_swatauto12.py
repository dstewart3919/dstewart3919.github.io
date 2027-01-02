from _propsC_kit import *
g = Gun('w68_swatauto12'); g.trigger(25); g.port((-.031, .041, .3755, .4015), depth=.003, shell=True); g.case([0, .372, -.02], shell=True, name='shell')
g.fire('Fire', [.06], 1.05, kick=9, back=.028, f=2.8, d=7, cyc=.14, out=.15)
s = [.06, .28, .5, .72, .94]
g.fire('Rapid Fire', s, 1.9, kick=7, back=.022, f=3.4, d=8, climb=4, yaw=2, cyc=.13, out=.14)
L = [.5 + .42 * i for i in range(5)]
g.play('Load Shells', 3.2, join({'weapon': g.carry(3.2, (-4, 10, 30), (0, .06, 0), .4, .5, [(x + .36, (2, 0, -2), 5, 10) for x in L])}, g.shellkeys(L, (.06, -.13, -.05), (.004, -.05, 0), .4)), loop=False, sound='clack', soundAt=.85)
g.rack('Rack Bolt', 1.7, (-7, 20, 6))
bl = [(0, 1), (.6, 1)] + sum([[(.62 + .11 * i, 4), (.66 + .11 * i, 4), (.67 + .11 * i, .05), (.72 + .11 * i, .05)] for i in range(12)], []) + [(2.1, 1), (2.7, 1)]
g.play('Light Strobe', 2.7, {'weapon': dict(rot=lambda t: pulse(t, 0, 2.7, .5, .5) * (Y * 16 * np.sin((np.asarray(t) - .5) * 3.2)[:, None] - X * 2) + pulse(t, 0, 2.7, .5, .5) * np.hstack([noise(t, 2.7, 1, 1), noise(t, 2.7, 1, 2), noise(t, 2.7, 1.5, 3)]), move=lambda t: Y * .06 * pulse(t, 0, 2.7, .5, .5))}, loop=False, sound='zap', soundAt=.6, glow=bl)
g.done('Fire', 'Rapid Fire', 'Load Shells', 'Rack Bolt', 'Light Strobe')
