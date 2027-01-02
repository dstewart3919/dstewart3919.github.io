from _propsC_kit import *
g = Gun('w69_leverhunter'); g.trigger(24); g.mv('lever', [22, 23], [0, .345, -.112]); g.mv('hammer', [7, 8, 21], [0, .404, -.163]); g.box([0, .335, -.125], [.007, .05, .012], bev=.001, bone='lever', **BRASS)
g.port((-.0745, .0025, .3885, .4115), shell=True); g.case([0, .37, -.03], shell=True, name='shell')
def lev(T0, T=.55, A=-52):
    L, H, B, C = [(0, O)], [(0, O)], [], []
    for s in T0: L += [(s, O), (s + T * .38, (A, 0, 0), 'out'), (s + T * .5, (A, 0, 0)), (s + T * .92, (3, 0, 0), 'in'), (s + T, O)]; H += [(s + T * .05, O), (s + T * .3, (-42, 0, 0)), (s + T, (-42, 0, 0))]; B += [(s + T * .1, T * .85)]
    return L, H, B
def act(T0, falls, T=.55): L, H, B = lev(T0, T); H = sorted(H + sum([[(f - .02, (-42, 0, 0)), (f, O, 'in')] for f in falls], []), key=lambda k: k[0]); return {'lever': dict(rot=L), 'hammer': dict(rot=H), 'bolt': g.boltkeys(B)}
sway = lambda T0, T: {'rot': lambda t: sum(-5 * X * spring(t, s + T * .3, 1, 2.6, 6) + 5 * X * spring(t, s + T * .9, 1, 3.5, 8) + pulse(t, s - .05, s + T + .1, .15, .2) * v(-3, 2, -5) for s in T0)}
A = act([.5], [.0], .55); A['hammer'] = dict(rot=[(0, O), (.55, O), (.75, (-42, 0, 0)), (1.35, (-42, 0, 0)), (1.6, O)])
g.fire('Fire', [.08], 1.7, kick=9, back=.032, f=2.4, d=6, bolt=False, ex=A, add=sway([.5], .55), lag=.62, out=.13)
s = [.08, .72, 1.36]; T0 = [x + .14 for x in s]; L, H, B = lev(T0, .42); H = [(0, O)] + sum([[(x - .015, O if i == 0 else (-42, 0, 0)), (x, O, 'in'), (x + .2, O), (x + .32, (-42, 0, 0))] for i, x in enumerate(s)], []) + [(1.95, (-42, 0, 0)), (2.2, O)]
g.fire('Rapid Lever', s, 2.4, kick=7, back=.026, f=3, d=7.5, climb=2, yaw=2, bolt=False, ex={'lever': dict(rot=L), 'hammer': dict(rot=H), 'bolt': g.boltkeys(B)}, add=sway(T0, .42), lag=.24, out=.13)
P = [.5, .95, 1.4, 1.85]
g.play('Load Rounds', 2.9, join({'weapon': g.carry(2.9, (-5, 16, 10), (0, .04, 0), .4, .5, [(x + .38, (1, -2, 2), 5, 10) for x in P])}, g.shellkeys(P, (.12, -.05, -.07), (.035, 0, -.01), .42, (0, 30, 0))), loop=False, sound='clack', soundAt=.85)
A = act([.45], [1.95], .75)
g.play('Cock the Hammer', 2.5, join({'weapon': g.carry(2.5, (-8, 24, -6), (0, .05, 0), .4, .45, [(.7, (-4, 0, 1), 3, 6), (1.13, (4, 0, 0), 4, 8), (1.95, (1.5, 0, 0), 6, 10)]), 'trigger': dict(rot=[(0, O), (1.85, O), (1.94, (12, 0, 0)), (2.1, O)])}, A), loop=False, sound='clack', soundAt=1.1)
g.look('Inspect', [(.8, (4, -34, 24), (0, .05, 0)), (1.8, (3, -28, 20), (0, .05, 0)), (2.6, (-14, 26, 10), (0, .06, 0)), (3.3, (-12, 22, 8), (0, .06, 0))])
g.done('Fire', 'Rapid Lever', 'Load Rounds', 'Cock the Hammer', 'Inspect')
