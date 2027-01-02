from _propsC_kit import *
g = Gun('w97_boomstickdmr'); g.trigger(37); g.mag(g.ids(8, 20, x=(-.02, .02), y=(.21, .33), z=(-.104, .015))); g.mv('top', [11, 14, 34]); g.mv('side', [40, 41]); g.port((-.093, -.006, .3605, .379), depth=.002)
g.fire('Fire', [.06], 1.15, kick=8, back=.03, f=2.7, d=6.5, bolt=.055, cyc=.11, out=.15)
g.fire('Three Quick', [.06, .36, .66], 1.8, kick=7, back=.027, f=3, d=7, climb=2.5, yaw=2, roll=1, bolt=.055, cyc=.11, out=.15)
g.swap('Rock-In Reload', 'rock', 3., .1, (-9, 16, 8), .08, twist=28)
g.rack('Rack Bolt', 1.7, (-6, 22, 12), hold=.3, back=.055)
aim = {'rot': lambda t: pulse(t, 0, 1.9, .5, .3) * np.hstack([noise(t, 3, 1.1, 5, 4), noise(t, 3, 1.5, 6, 4), noise(t, 3, .6, 7, 4)]) * (1 - .85 * ramp(t, 1., 1.5)), 'move': lambda t: Y * .007 * wave(t, 1.4) * (1 - ramp(t, .9, 1.4))}
g.fire('Steady Shot', [1.9], 3.1, kick=8, back=.032, f=2.6, d=6, bolt=.055, cyc=.11, add=aim, press=.3, out=.15)
g.play('Dial the Scope', 2.5, join({'weapon': g.carry(2.5, (5, 24, 12), (0, .02, 0), .45, .5, [(.8, (0, 0, .7)), (1.05, (0, 0, .7))])}, g.dialkeys('top', [(.72, 35), (.98, 70), (1.85, 0)]), g.dialkeys('side', [(1.28, -40), (1.5, -80), (1.95, 0)], 'x')), loop=False, sound='clack', soundAt=.78)
g.done('Fire', 'Three Quick', 'Steady Shot', 'Rock-In Reload', 'Rack Bolt', 'Dial the Scope')
