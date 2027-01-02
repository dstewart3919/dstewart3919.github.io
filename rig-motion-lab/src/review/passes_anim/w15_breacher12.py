from _propsC_kit import *
g = Gun('w15_breacher12'); g.trigger(44); g.mv('pump', [1, 25, 29, 13, 18, 39], [0, .36, .2]); g.cyl([0, .365, .05], [0, .365, .345], .0195, bone='weapon', **STEEL)
g.case([0, .375, -.02], shell=True); g.cup = -.02; g.case([0, .372, -.05], shell=True, name='shell', L=.056)
P = [.38]
g.fire('Fire', [.06], 1.35, kick=11, back=.03, f=2.6, d=6.5, ex=g.pumpkeys(P, .036), add=g.pumpadd(P), lag=.46, out=.07)
s = [.06, .5, .94]; P = [x + .1 for x in s]
g.fire('Slam Fire', s, 1.9, kick=9, back=.026, f=3, d=8, climb=3, yaw=2, ex=g.pumpkeys(P, .036, .3), add=g.pumpadd(P, .3, 1.5), lag=.2, out=.06, auto=True)
s = [.5, .95, 1.4, 1.85]
g.play('Load Shells', 2.9, join({'weapon': g.carry(2.9, (-6, 14, 26), (0, .05, 0), .4, .5, [(x + .37, (2.5, 0, -1.5), 5, 10) for x in s])}, g.shellkeys(s, (.05, -.13, -.02), (.0, -.055, .02), .42)), loop=False, sound='clack', soundAt=.85)
g.play('Rack Pump', 1.7, join({'weapon': g.carry(1.7, (-10, 10, -8), (0, .03, 0), .35, .4, [(.68, (-5, 0, 1), 3.5, 7), (1.1, (6, 0, 0), 4, 8)])}, g.pumpkeys([.45], .036, .68)), loop=False, sound='clack', soundAt=1.05)
g.look('Inspect', [(.7, (6, -30, 28), (0, .05, 0)), (1.7, (4, -24, 24), (0, .05, 0)), (2.4, (-20, 24, -10), (0, .06, 0)), (3., (-18, 20, -10), (0, .06, 0))])
g.done('Fire', 'Slam Fire', 'Load Shells', 'Rack Pump', 'Inspect')
