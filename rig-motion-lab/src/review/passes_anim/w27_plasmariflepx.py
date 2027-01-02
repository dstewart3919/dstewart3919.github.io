import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _propsA_kit import *
m = Prop('w27_plasmariflepx'); m.keep('Display'); m.tol = .0022; CY = .362; HOT = (1.2, .2, .75)
m.loose('muzzle', [2, 3, 5, 33], [0, CY, .44]); m.loose('rotor', list(range(6, 26)), [0, CY, .48], 'muzzle'); m.loose('core', [4], [0, CY, .455], 'muzzle')
m.cyl([0, CY, .34], [0, CY, .415], .074, bone='muzzle', color=(.05, .05, .055), rough=.35, metal=.85)                              # sleeve behind the muzzle, seen when it runs out
DR = {}
for x, s in ((1, 'L'), (-1, 'R')):
    a, b = (.04, .16) if x > 0 else (-.16, -.04)
    DR['vent.T' + s] = m.door('vent.T' + s, [a, .416, .092], [b, .447, .168], x, 'top', glow=HOT, bars=3, tilt=.7); DR['vent.B' + s] = m.door('vent.B' + s, [a, .283, .092], [b, .309, .176], x, 'bottom', glow=HOT, bars=3, tilt=-.5)
m.cut('cell', m.window([-.12, .2, -.1], [.12, .262, .012], normal=0), [0, .25, -.045], -Y, .05, .002)
m.box([0, .272, -.044], [.05, .04, .09], bev=.004, bone='cell', color=(.05, .05, .055), rough=.4, metal=.8)
for z in (-.072, -.044, -.016): m.cyl([-.03, .276, z], [.03, .276, z], .0105, bone='cell', color=(1, .2, .7), glow=HOT)
def vents(f): return {n: dict(rot=lambda t, a=a, i=i: a * f(np.asarray(t) - .05 * i)) for i, (n, a) in enumerate(DR.items())}
m.play('Idle', 8, {'weapon': m.hover(8, .6, 111), 'rotor': dict(rot=spin(1, 'z')), 'core': dict(scale=lambda t: 1 + v3(.07, .07, 0) * breath(t, 2)), 'muzzle': dict(move=lambda t: Z * .0015 * wave(t, 4))}, sound='servo', glow=[(i, (.85, 1.1)[i % 2]) for i in range(9)])
k = m.shot([.45], .035, 5, 3, 7)
m.play('Fire', 1.5, {'weapon': k, 'muzzle': dict(move=[(0, O), (.4, (0, 0, .012)), (.45, (0, 0, .012)), (.5, (0, 0, -.03), 'out'), (.62, (0, 0, -.026)), (.95, O)]), 'rotor': dict(rot=spin(lambda t: 1 * ramp(t, .05, 1.35), 'z')), 'core': dict(scale=lambda t: 1 + v3(.7, .7, 0) * bump(t, .42, .22) - v3(.5, .5, 0) * bump(t, .62, .15)), **vents(lambda t: 26 * ramp(t, .5, .56) * (1 - ramp(t, .8, 1.2))), 'flash': m.flash([.45], [0, CY, .55])}, loop=False, sound='zap', soundAt=.45, glow=[(0, 1), (.4, 2.4), (.46, 3), (.65, .4), (1.5, 1)])
r = lambda t: 7 * _s(np.asarray(t) / 4.2) ; v = lambda t: pulse(t, .1, 3.6, 2.2, .6)
m.play('Charge', 4.2, {'weapon': dict(rot=lambda t: v(t) * (v3(-3, 0, 0) + noise(t, .22, .55, 3)), move=lambda t: noise(t, .2, .0015, 6) * v(t)), 'muzzle': dict(move=lambda t: Z * .034 * v(t)), 'rotor': dict(rot=spin(r, 'z')), 'core': dict(scale=lambda t: 1 + v3(.8, .8, .2) * v(t) + v3(.12, .12, 0) * wave(t, .16) * v(t)), **vents(lambda t: 12 * ramp(t, 1.2, 1.5) * (1 - ramp(t, 3.4, 3.8)) + 14 * bump(t, 3.5, .25))}, loop=False, sound='charge', soundAt=.2, glow=[(0, .8), (1.2, 1.3), (2.6, 2.6), (3.3, 3), (3.7, 1.2), (4.2, 1)])
o = lambda t: ramp(t, .5, .75) * (1 - ramp(t, 3.4, 3.9))
m.play('Vent Heat', 4.3, {'weapon': dict(rot=lambda t: o(t) * v3(-5, 16, 12) + noise(t, .3, .5, 2) * bump(t, 1, .7), move=lambda t: Y * .02 * o(t)), **vents(lambda t: 72 * o(t) + 5 * spring(t, .72, 1, 6, 6) + 1.2 * wave(t, .09) * pulse(t, .8, 2.4, .1, .8)), 'rotor': dict(rot=spin(lambda t: 2 * (1 - (1 - np.clip(np.asarray(t) / 4.3, 0, 1)) ** 2.5), 'z')), 'muzzle': dict(move=lambda t: Z * .02 * o(t)), 'core': dict(scale=lambda t: 1 - v3(.4, .4, 0) * o(t))}, loop=False, sound='hiss', soundAt=.55, glow=[(0, 2.6), (.6, 2.8), (2.2, 1.2), (3.2, .55), (4.3, 1)])
D = -Y
m.play('Cell Swap', 3.0, {'weapon': dict(rot=[(0, O), (.45, (-12, 16, -22)), (1.7, (-13, 15, -25)), (1.83, (-16, 15, -27), 'out'), (2.1, (-10, 10, -18)), (3, O)], move=[(0, O), (.45, (0, .05, 0)), (2, (0, .05, 0)), (3, O)]), 'cell': dict(move=[(.45, O), (.55, (0, -.008, 0), 'out'), (.7, (0, -.008, 0)), (1, (0, -.15, 0), 'in'), (1.3, (0, -.15, 0)), (1.72, (0, -.01, 0), 'out'), (1.8, O, 'in')], rot=[(.75, O), (1, (18, 0, 0)), (1.3, (18, 0, 0)), (1.6, O)]), 'rotor': dict(rot=spin(lambda t: 1 * ramp(t, 1.8, 2.9), 'z')), 'core': dict(scale=lambda t: 1 - v3(.8, .8, 0) * pulse(t, .5, 2.2, .3, .4))}, loop=False, sound='clack', soundAt=1.78, glow=[(0, 1), (.7, .8), (.95, .3), (1.75, .3), (1.95, 2.2), (3, 1)])
m.done(['Idle', 'Fire', 'Charge', 'Vent Heat', 'Cell Swap'], ['sliding muzzle on a sleeve', 'light rotor with 14 lamps and 6 lugs', 'core', '4 hinged heat vents with lit bays', 'plasma cell and its bay'], left=['the long side coil is painted on the skin: glow only'])
