import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _propsA_kit import *
m = Prop('w34_novalauncher'); m.keep('Display'); CY = .397; CN = (.15, 1.6, 1.9)
m.loose('crown', [1] + list(range(3, 19)), [0, CY, .48])
for s, p, x in (('L', [27, 29, 31], 1), ('R', [26, 28, 30], -1)): m.loose('dial.' + s, p, [x * .116, .398, -.11])
for x, s in ((1, 'L'), (-1, 'R')):
    m.cyl([x * .085, .398, -.11], [x * .112, .398, -.11], .0145, bone='dial.' + s, color=(.05, .05, .06), rough=.35, metal=.85); m.cyl([x * .1, .398, -.11], [x * .106, .398, -.11], .0155, bone='dial.' + s, color=(.2, 1, 1), glow=CN)
    for a in range(3): r = rotm('x', a * 120) @ v3(0, .024, 0); m.box([x * .126, .398 + r[1], -.11 + r[2]], [.003, .005, .005], rot=rotm('x', a * 120), bone='dial.' + s, color=(.2, .2, .22), rough=.3, metal=.9)
m.cyl([0, CY, .3], [0, CY, .402], .1, bone='crown', color=(.05, .055, .06), rough=.4, metal=.8)
for q in (.345, .372): m.cyl([0, CY, q], [0, CY, q + .008], .1035, bone='crown', color=(.2, 1, 1), glow=CN)
DR = {}
for x, s in ((1, 'L'), (-1, 'R')):
    a, b = (.04, .2) if x > 0 else (-.2, -.04); DR['bay.' + s] = m.door('bay.' + s, [a, .272, .095], [b, .335, .235], x, 'bottom', .04, None, 0)
CELL = (.125, .165, .205); xs = []                                                                                 # three nova cells wait behind each door
for z in CELL: V = m.pts(m.sel(bone='bay.L')); V = V[(np.abs(V[:, 2] - z) < .022) & (V[:, 1] > .285)]; xs.append(np.percentile(V[:, 0], 3) - .012)
xb = float(np.mean(xs))
for x, s in ((1, 'L'), (-1, 'R')):
    m.bone('cells.' + s, 'weapon', [x * xb, .3, .165])
    for z, q in zip(CELL, xs): m.cyl([x * (q - .03), .304, z], [x * q, .304, z], .0135, segs=12, bev=0, bone='cells.' + s, color=(.2, 1, 1), glow=(.1, 1.1, 1.3)); m.cyl([x * (q - .012), .304, z], [x * (q - .005), .304, z], .0155, segs=12, bev=0, bone='cells.' + s, color=(.05, .05, .06), rough=.35, metal=.85)
print('cells at', np.round(xs, 3))
def bays(f): return {n: dict(rot=lambda t, a=a, i=i: a * f(np.asarray(t) - .1 * i)) for i, (n, a) in enumerate(DR.items())}
def dials(f): return {'dial.L': dict(rot=lambda t: X * f(t)), 'dial.R': dict(rot=lambda t: -X * f(t))}
m.play('Idle', 10, {'weapon': m.hover(10, .5, 181), 'crown': dict(rot=spin(1, 'z')), **dials(lambda t: 30 * wave(t, 10))}, sound='servo', glow=[(0, .85), (2.5, 1.15), (5, .85), (7.5, 1.15), (10, .85)])
k = m.shot([.9], .08, 8, 1.6, 4.2)
m.play('Launch', 2.7, {'weapon': dict(rot=plus(k['rot'], lambda t: X * 2 * bump(t, .7, .35)), move=k['move']), 'crown': dict(move=[(0, O), (.6, (0, 0, .03)), (.9, (0, 0, .03)), (.98, (0, 0, -.004), 'out'), (1.1, (0, 0, -.003)), (2, O)], rot=spin(lambda t: .5 * ramp(t, .1, .8) + .5 * ramp(t, .95, 2.3), 'z')), 'dial.L': dict(rot=lambda t: X * 180 * (ramp(t, .1, .8) + ramp(t, 1.2, 2.4)), move=lambda t: X * .012 * ramp(t, .95, 1.05) * (1 - ramp(t, 1.7, 2.2))), 'dial.R': dict(rot=lambda t: -X * 180 * (ramp(t, .1, .8) + ramp(t, 1.2, 2.4)), move=lambda t: -X * .012 * ramp(t, .95, 1.05) * (1 - ramp(t, 1.7, 2.2))), 'flash': m.flash([.9], [0, CY, .62], .07)}, loop=False, sound='boom', soundAt=.9, glow=[(0, 1), (.8, 2.6), (.92, 3), (1.15, .3), (2.7, 1)])
v = lambda t: pulse(t, .2, 4.8, 2.8, .7)
m.play('Nova Charge', 5.6, {'weapon': dict(rot=lambda t: v(t) * (v3(-3, 0, 0) + noise(t, .22, .55, 3)), move=lambda t: noise(t, .2, .0016, 6) * v(t)), 'crown': dict(rot=spin(lambda t: 6 * _s(np.asarray(t) / 5.6), 'z'), move=lambda t: Z * .045 * v(t)), **{f'dial.{s}': dict(rot=lambda t, x=x: X * x * 360 * 3 * _s(np.asarray(t) / 5.6)[:, None], move=lambda t, x=x: X * x * .014 * v(t)) for s, x in (('L', 1), ('R', -1))}}, loop=False, sound='charge', soundAt=.1, glow=[(0, .6), (1.5, 1), (3.2, 2.4), (4.2, 3), (4.9, 1.6), (5.6, 1)])
P = (.5, .9, 1.3, 1.7); st = lambda t: sum(ramp(t, a, a + .14) + .05 * spring(t, a + .14, 1, 9, 14)[:, 0:1] for a in P)
m.play('Ring Lock', 3.2, {'weapon': dict(rot=lambda t: v3(-5, 18, 0) * pulse(t, .1, 2.8, .4, .4) - Z * 2.2 * sum(spring(t, a + .1, 1, 6, 9) for a in P), move=lambda t: Y * .01 * pulse(t, .1, 2.8, .4, .4)), 'crown': dict(rot=lambda t: Z * 45 * (st(t) + 4 * ramp(t, 2.1, 2.7)), move=lambda t: Z * .03 * (ramp(t, .2, .42) * (1 - ramp(t, 2.72, 2.8)))), **dials(lambda t: 90 * st(t))}, loop=False, sound='clack', soundAt=.62, glow=[(0, 1)] + [x for a in P for x in ((a, .9), (a + .15, 2), (a + .3, 1))] + [(2.8, 2.4), (3.2, 1)])
o = lambda t: ramp(t, .4, .9) * (1 - ramp(t, 3.5, 4))
m.play('Open Bays', 4.6, {'weapon': dict(rot=lambda t: o(t) * v3(-3, -16, 10), move=lambda t: Y * .012 * o(t)), **bays(lambda t: 86 * o(t) + 5 * spring(t, .88, 1, 4, 5)), **{f'cells.{s}': dict(move=lambda t, x=x: X * x * (.024 * ramp(t, 1.05, 1.4) * (1 - ramp(t, 2.9, 3.2)) + .002 * spring(t, 1.4, 1, 6, 8))) for s, x in (('L', 1), ('R', -1))}, 'crown': dict(rot=lambda t: Z * 45 * (ramp(t, 1.5, 1.7) + ramp(t, 2.4, 2.6)))}, loop=False, sound='servo', soundAt=.4, glow=[(0, 1), (1, .7), (1.6, 2), (2.8, 1.7), (3.4, .8), (4.6, 1)])
m.done(['Idle', 'Launch', 'Nova Charge', 'Ring Lock', 'Open Bays'], ['big muzzle crown on a lit sleeve', '2 side dials on axles', '2 bay doors, 3 nova cells behind each'])
