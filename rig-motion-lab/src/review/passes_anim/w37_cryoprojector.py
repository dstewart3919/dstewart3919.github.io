import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _propsA_kit import *
m = Prop('w37_cryoprojector'); m.keep('Display'); CY = .335; ICE = (.15, .7, 1.2)
IC = list(range(3, 47)); mc = {p: m.mid([p]) - [0, CY, 0] for p in IC}
m.loose('bell', [0], [0, CY, .45]); m.bone('iceO', 'bell', [0, CY, .6]); m.bone('iceI', 'bell', [0, CY, .5]); SE = {}
for g, P in (('O', [p for p in IC if mc[p][2] > .58]), ('I', [p for p in IC if mc[p][2] <= .58])):
    for q in range(8):
        L = [p for p in P if int((np.arctan2(mc[p][1], mc[p][0]) / 2 / np.pi % 1) * 8) == q]
        if not L: continue
        a = (q + .5) / 8 * 2 * np.pi; r = v3(np.cos(a), np.sin(a), 0); V = m.pts(m.sel(parts=L)); R = np.linalg.norm(V[:, :2] - [0, CY], axis=1).min(); n = f'ice{g}{q}'; m.loose(n, L, v3(0, CY, V[:, 2].min()) + r * R, 'ice' + g); SE[n] = (r, g, q)
m.cyl([0, CY, .34], [0, CY, .45], .1, bone='bell', color=(.6, .68, .75), rough=.35, metal=.3)
# the two cold tanks lift out of the back, each with its glass
for x, s in ((1, 'L'), (-1, 'R')):
    a, b = (.03, .16) if x > 0 else (-.16, -.03); w = m.window([a, .43, -.236], [b, .6, -.026], .012); m.cut('tank.' + s, w, [x * .08, .45, -.13], unit(v3(x * .35, 1, 0)), .04, .002, color=(.1, .2, .28))
    for q in (.05, .078): m.box([x * q, .392, -.13], [.011, .008, .12], bone='weapon', color=(.3, .8, 1), glow=ICE)
    m.rig([k & (p['mat'] == 4) for p, k in zip(m.P, m.sel(box=[[min(a, b) - .02, .44, -.25], [max(a, b) + .02, .6, -.02]]))], 'tank.' + s); m.cyl([x * .076, .45, -.185], [x * .076, .45, -.055], .025, segs=18, bone='tank.' + s, color=(.4, .85, 1), glow=ICE)
def ice(f): return {n: dict(rot=lambda t, r=r, g=g, q=q: out(r, 1) * f(np.asarray(t), g, q)) for n, (r, g, q) in SE.items()}
def grow(f): return {'iceO': dict(scale=lambda t: 1 + v3(.05, .05, .5) * f(t)), 'iceI': dict(scale=lambda t: 1 + v3(.07, .07, .5) * f(np.asarray(t) - .12))}
UP = {'L': unit(v3(.35, 1, 0)), 'R': unit(v3(-.35, 1, 0))}
m.play('Idle', 9, {'weapon': m.hover(9, .5, 211), **ice(lambda t, g, q: 1.2 * breath(t - q * .1, 4.5) + 3 * sum(pbump(t, 9, a, .06) for a in np.random.RandomState(q + 9 * (g == 'O')).uniform(.3, 8.7, 2))), 'bell': dict(rot=lambda t: Z * 4 * wave(t, 9)), 'tank.L': dict(move=lambda t: UP['L'] * .0012 * breath(t, 4.5)), 'tank.R': dict(move=lambda t: UP['R'] * .0012 * breath(np.asarray(t) - .6, 4.5))}, glow=[(0, .75), (2.2, 1.2), (4.5, .75), (6.7, 1.2), (9, .75)])
b = lambda t: pulse(t, .6, 3.6, .15, .3)
m.play('Frost Spray', 4.4, {'weapon': dict(rot=lambda t: X * 2 * bump(t, .45, .3) + b(t) * (v3(-2.5, 0, 0) + noise(t, .24, .7, 2) + Y * 6 * wave(np.asarray(t) - .6, 3.0)), move=lambda t: b(t) * (v3(0, 0, -.022) + noise(t, .18, .0016, 4))), 'bell': dict(rot=lambda t: Z * 360 * _s(np.asarray(t) / 4.4)[:, None], move=lambda t: Z * (-.015 * bump(t, .45, .25) + .02 * b(t))), **ice(lambda t, g, q: 9 * b(t) + 5 * wave(t, .3, 1, q / 8 + (g == 'I') * .5) * b(t)), 'tank.L': dict(move=lambda t: UP['L'] * .004 * b(t) * (1 + wave(t, .2))), 'tank.R': dict(move=lambda t: UP['R'] * .004 * b(t) * (1 - wave(t, .2))), 'flash': m.flash([.6 + .25 * i for i in range(12)], [0, CY, .66], .12)}, loop=False, sound='hiss', soundAt=.55, glow=[(0, 1), (.55, 2), (.7, 2.7), (2, 2.2), (3.5, 2.6), (3.8, .5), (4.4, 1)])
f = lambda t: pulse(t, .3, 4.2, 2.6, .2)
m.play('Ice Growth', 5, {'weapon': dict(rot=lambda t: f(t) * v3(2, 14, -3) + noise(t, .3, .5, 7) * bump(t, 4.25, .3), move=lambda t: Y * .045 * f(t)), **grow(lambda t: 1.6 * f(t) - .4 * bump(t, 4.35, .2)), **ice(lambda t, g, q: f(t - .03 * q) * 12 + 3 * noise(t, 1.2, 1, q + 20 * (g == 'O')) * f(t) + 14 * bump(t, 4.24 + .01 * q, .1)), 'bell': dict(scale=lambda t: 1 + v3(.03, .03, 0) * f(t), rot=lambda t: Z * -20 * f(t))}, loop=False, sound='clack', soundAt=4.2, glow=[(0, 1), (2.6, .4), (4.1, .3), (4.25, 2.6), (5, 1)])
def tk(s, a): return dict(move=lambda t: UP[s] * (.10 * ramp(t, a + .12, a + .5) * (1 - ramp(t, a + 1.05, a + 1.45)) + .006 * ramp(t, a, a + .08) * (1 - ramp(t, a + 1.4, a + 1.5))) - Z * .03 * ramp(t, a + .3, a + .6) * (1 - ramp(t, a + .95, a + 1.25)), rot=lambda t: Z * (-14 if s == 'L' else 14) * ramp(t, a + .3, a + .6) * (1 - ramp(t, a + .95, a + 1.25)) + X * 8 * ramp(t, a + .3, a + .6) * (1 - ramp(t, a + .95, a + 1.25)))
m.play('Tank Swap', 4, {'weapon': dict(rot=[(0, O), (.5, (-3, 10, -12)), (1.7, (-3, 6, -12)), (2.2, (-3, -8, 12)), (3.4, (-3, -8, 12)), (4, O)], move=[(0, O), (.5, (0, .03, 0)), (3.4, (0, .03, 0)), (4, O)]), 'tank.L': tk('L', .45), 'tank.R': tk('R', 2.0), **ice(lambda t, g, q: 5 * bump(t, 1.97, .15) + 5 * bump(t, 3.52, .15)), 'bell': dict(rot=lambda t: Z * 45 * (ramp(t, 2, 2.3) + ramp(t, 3.55, 3.85)))}, loop=False, sound='clack', soundAt=1.92, glow=[(0, 1), (.6, .5), (1.8, .5), (1.98, 1.6), (2.2, .6), (3.4, .6), (3.55, 2.2), (4, 1)])
s_ = lambda t: pulse(t, .3, 2.6, .12, .9)
m.play('Shake Off', 3.2, {'weapon': dict(rot=lambda t: s_(t) * np.hstack([noise(t, .5, 1, 1), wave(t, .22, 1.6), wave(t, .22, 5, .1)]), move=lambda t: Y * .012 * s_(t)), **ice(lambda t, g, q: s_(t) * (10 * wave(t, .22, 1, q / 8) + 12)), 'bell': dict(rot=lambda t: Z * wave(t, .22, 7, .25) * s_(t)), 'tank.L': dict(move=lambda t: UP['L'] * .002 * (1 + wave(t, .22)) * s_(t)), 'tank.R': dict(move=lambda t: UP['R'] * .002 * (1 - wave(t, .22)) * s_(t)), **grow(lambda t: -.35 * s_(t))}, loop=False, sound='thud', soundAt=.35, glow=[(0, 1), (.4, 1.6), (.9, .8), (1.4, 1.5), (2, .9), (3.2, 1)])
m.done(['Idle', 'Frost Spray', 'Ice Growth', 'Tank Swap', 'Shake Off'], ['turning ice bell', f'44 icicles in {len(SE)} groups that flex and grow', '2 cold tanks that lift out of lit cradles'])
