import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _propsA_kit import *
m = Prop('w01_voidlancer'); m.keep('Display'); C = v3(0, .36, 0)
# muzzle claws, flank spikes, the lit core
for n, p, r in (('claw.TR', 10, (-1, .8)), ('claw.TL', 12, (1, .8)), ('claw.BR', 9, (-1, -.8)), ('claw.BL', 11, (1, -.8))): m.loose(n, [p], where='back')
for i, (a, b) in enumerate(((13, 8), (14, 7), (15, 6))): m.loose(f'spike{i}.L', [a]); m.loose(f'spike{i}.R', [b])
m.loose('core', [4], [0, .36, .405])
# soft body: beak halves, breathing flanks, glass bladders, stock like a tail
hard = m.sel(parts=[0, 16, 24, 17, 23, 19, 21, 18, 22]); skin = m.sel(parts=[0])
m.bend('beak.T', 'weapon', [0, .405, .35], Z, .06, (1, .392, .408), skin); m.bend('beak.B', 'weapon', [0, .315, .35], Z, .06, (1, .328, .312), skin)
m.blob('chest', [0, .36, .01], [.17, .15, .2], s=hard); m.blob('neck', [0, .36, .25], [.11, .1, .14], s=hard)
m.blob('sac.L', [.075, .364, -.095], [.075, .07, .12], s=hard, x=1); m.blob('sac.R', [-.075, .364, -.095], [.075, .07, .12], s=hard, x=-1)
m.bend('tail', 'weapon', [0, .37, -.3], -Z, .16, None, hard)
CL = {'claw.TR': (-1, .8), 'claw.TL': (1, .8), 'claw.BR': (-1, -.8), 'claw.BL': (1, -.8)}
def spikes(f, lag=.08): return {f'spike{i}.{s}': dict(rot=lambda t, i=i, x=x: -out((x, 0), 1) * f(np.asarray(t) - i * lag)) for i in range(3) for s, x in (('L', 1), ('R', -1))}
def claws(f, lag=(0, .04, .07, .03)): return {n: dict(rot=lambda t, r=r, d=d: out(r, 1) * f(np.asarray(t) - d)) for (n, r), d in zip(CL.items(), lag)}
def body(b, k=1.): return {'chest': dict(scale=lambda t: 1 + b(t) * v3(.07, .06, .02) * k), 'neck': dict(scale=lambda t: 1 + b(np.asarray(t) - .25) * v3(.05, .05, 0) * k), 'sac.L': dict(scale=lambda t: 1 + b(np.asarray(t) + .3) * v3(.12, .1, .06) * k), 'sac.R': dict(scale=lambda t: 1 + b(np.asarray(t) + .2) * v3(.12, .1, .06) * k)}
b6 = lambda t: breath(t, 3)
m.play('Idle', 6, {'weapon': m.hover(6), **body(b6), **spikes(lambda t: 6 * b6(t) + 9 * pbump(t, 6, 4.4, .25)), **claws(lambda t: 3 * breath(t, 3, .1) + 6 * pbump(t, 6, 1.7, .3)), 'beak.T': dict(rot=lambda t: -X * 2.5 * b6(t)), 'beak.B': dict(rot=lambda t: X * 2.5 * b6(t)), 'tail': dict(rot=lambda t: np.hstack([wave(t, 6, 1.6), wave(t, 3, 1.6, .2), 0 * wave(t, 3)])), 'core': dict(scale=lambda t: 1 + .1 * breath(t, 1.5) * v3(1, 1, 0))}, glow=[(0, .8), (1.3, 1.1), (3, .8), (4.3, 1.1), (6, .8)])
gulp = lambda t, a: bump(t, a, .22)
k = m.shot([.62], .05, 7, 2.6, 6)
op = curve([(0, 0), (.45, 26, 'in'), (.62, 30), (.68, -5, 'out'), (.9, 6), (1.5, 0)])
m.play('Fire', 1.6, {'weapon': dict(rot=plus(k['rot'], [(0, O), (.5, (2.5, 0, 0)), (.62, (2.5, 0, 0)), (.8, O)]), move=plus(k['move'], [(0, O), (.5, (0, 0, -.012)), (.6, (0, 0, -.012)), (.75, O)])), **claws(op), **spikes(curve([(0, 0), (.4, 22), (.62, 26), (.8, -4, 'out'), (1.5, 0)]), .03),
    'sac.L': dict(scale=lambda t: 1 + v3(.3, .25, .12) * gulp(t, .22)), 'sac.R': dict(scale=lambda t: 1 + v3(.3, .25, .12) * gulp(t, .25)), 'chest': dict(scale=lambda t: 1 + v3(.12, .1, .03) * gulp(t, .38)), 'neck': dict(scale=lambda t: 1 + v3(.16, .16, 0) * gulp(t, .54)),
    'beak.T': dict(rot=lambda t: -X * .5 * op(t)), 'beak.B': dict(rot=lambda t: X * .5 * op(t)), 'tail': dict(rot=lambda t: X * spring(t, .68, 7, 2.4, 5)), 'core': dict(scale=lambda t: 1 + v3(1, 1, 0) * (.5 * ramp(t, .1, .6) - .85 * ramp(t, .62, .66) + .35 * ramp(t, .8, 1.5)), move=lambda t: Z * .012 * (ramp(t, .2, .6) - ramp(t, .62, .7))),
    'flash': m.flash([.62], [0, .36, .52])}, loop=False, sound='zap', soundAt=.62, glow=[(0, 1), (.55, 2.2), (.62, 2.8), (.75, .35), (1.6, 1)])
q = curve([(0, 0), (.7, 34), (2.6, 34), (3.1, 0)]); tr = lambda t: pulse(t, .5, 2.9, .5, .3)
m.play('Charge', 3.2, {'weapon': dict(rot=lambda t: -X * 5 * tr(t) + noise(t, .4, .7, 4) * tr(t), move=lambda t: Y * .02 * tr(t)), **claws(lambda t: q(t) + tr(t) * wave(t, .28, 2.5), (0, .08, .16, .24)), **spikes(lambda t: 30 * tr(t), .12), 'beak.T': dict(rot=lambda t: -X * 13 * tr(t)), 'beak.B': dict(rot=lambda t: X * 13 * tr(t)),
    **{n: dict(scale=lambda t, d=d, a=a: 1 + v3(a, a, .04) * tr(t) * (.6 + .5 * breath(np.asarray(t) + d, .7))) for n, d, a in (('chest', 0, .1), ('neck', -.17, .13), ('sac.L', .17, .2), ('sac.R', .17, .2))}, 'core': dict(scale=lambda t: 1 + v3(1, 1, .3) * tr(t) * (.35 + .2 * breath(t, .35)), move=lambda t: Z * .012 * tr(t)), 'tail': dict(rot=lambda t: -X * 6 * tr(t))}, loop=False, sound='charge', soundAt=.4, glow=[(0, 1), (.6, .7), (2.4, 2.6), (2.7, 2.6), (3.2, 1)])
m.play('Claw Flex', 3.0, {'weapon': dict(rot=[(0, O), (.5, (-10, 24, 8)), (2.3, (-8, 28, 5)), (3, O)], move=[(0, O), (.5, (0, .03, 0)), (2.3, (0, .03, 0)), (3, O)]), **{n: dict(rot=lambda t, r=r, d=d: out(r, 1) * (32 * bump(t, .8 + d, .3) + 30 * bump(t, 1.95 + d * .25, .3) - 8 * bump(t, 1.15 + d, .15))) for (n, r), d in zip(CL.items(), (0, .22, .66, .44))},
    'beak.T': dict(rot=lambda t: -X * 9 * bump(t, 1.95, .4)), 'beak.B': dict(rot=lambda t: X * 9 * bump(t, 2.05, .4)), 'tail': dict(rot=lambda t: Y * 8 * bump(t, 1, .7) - Y * 6 * bump(t, 2.1, .6)), **body(lambda t: bump(t, 1.95, .5))}, loop=False, sound='hiss', soundAt=1.7, glow=[(0, 1), (1.9, 1.7), (3, 1)])
sh = lambda t: pulse(t, .1, 1.5, .1, .8); n = lambda t: noise(t, .5, 1, 9)
m.play('Startle', 2.0, {'weapon': dict(rot=lambda t: (-X * 6 + Z * 5) * sh(t) + n(t) * sh(t) * v3(1.2, 1.6, 1.4), move=lambda t: (Y * .018 - Z * .03) * sh(t)), **spikes(lambda t: 38 * sh(t) + 5 * wave(t, .1) * sh(t), .025), **claws(lambda t: -9 * sh(t) + 2 * wave(t, .125) * sh(t)), 'beak.T': dict(rot=lambda t: X * 6 * sh(t)), 'beak.B': dict(rot=lambda t: -X * 6 * sh(t)), 'chest': dict(scale=lambda t: 1 - v3(.06, .05, 0) * sh(t)), 'tail': dict(rot=lambda t: -X * 12 * sh(np.asarray(t) - .05) + Y * wave(t, .25, 2) * sh(t))}, loop=False, sound='roar', soundAt=.1, glow=[(0, 1), (.12, .25), (.5, .3), (1.2, 1.4), (2, 1)])
m.done(['Idle', 'Fire', 'Charge', 'Claw Flex', 'Startle'], ['4 muzzle claws', 'upper and lower beak', '6 flank spikes', 'chest, neck and glass bladders (breathing)', 'tail-like stock', 'lit core'])
