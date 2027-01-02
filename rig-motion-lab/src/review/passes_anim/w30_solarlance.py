import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _propsA_kit import *
m = Prop('w30_solarlance'); m.keep('Display'); CY = .371; SUN = (1.8, .85, .12)
PR = {'ray.BR': (7, (-1, -.9)), 'ray.TR': (8, (-1, .9)), 'ray.BL': (9, (1, -.9)), 'ray.TL': (10, (1, .9))}
for n, (p, r) in PR.items(): m.loose(n, [p], where='back')
m.loose('barrel', [2, 3, 4, 5, 20], [0, CY, .43]); m.loose('disc.L', [11, 13, 23], [.036, .372, .36]); m.loose('disc.R', [6, 12, 17], [-.036, .372, .36]); m.loose('crown', [19], [0, .42, .3])
m.cyl([0, CY, .34], [0, CY, .425], .0125, bone='barrel', color=(.5, .27, .04), rough=.25, metal=.95)
for x in (1, -1): m.cyl([x * .012, .372, .36], [x * .037, .372, .36], .012, bone='disc.L' if x > 0 else 'disc.R', color=(1, .8, .2), glow=SUN)
# solar wings: side plates of the upper shell swing out over a lit bay; the amber wedge below is a sun cell
W = {}
for x, s in ((1, 'L'), (-1, 'R')):
    a, b = (.025, .15) if x > 0 else (-.15, -.025); W['wing.' + s] = m.door('wing.' + s, [a, .335, .088], [b, .362, .196], x, 'bottom', .014, SUN, 6)
s = m.window([-.12, .2, -.074], [.12, .296, .012], normal=0)
m.cut('cell', s, [0, .29, -.03], -Y, .045, .002);
m.rig([k & (p['mat'] in (8, 9)) for p, k in zip(m.P, m.sel(box=[[-.08, .265, -.06], [.08, .31, -.012]]))], 'cell')
m.box([0, .305, -.032], [.03, .045, .05], bev=.003, bone='cell', color=(.55, .3, .05), rough=.25, metal=.95); m.box([0, .312, -.032], [.034, .022, .032], bev=.002, bone='cell', color=(1, .8, .2), glow=SUN)
def rays(f, lag=.03): return {n: dict(rot=lambda t, r=r, i=i: out(r, 1) * f(np.asarray(t) - i * lag)) for i, (n, (p, r)) in enumerate(PR.items())}
def wings(f): return {n: dict(rot=lambda t, a=a, i=i: a * f(np.asarray(t) - .06 * i)) for i, (n, a) in enumerate(W.items())}
def discs(f): return {'disc.L': dict(move=lambda t: X * f(t)), 'disc.R': dict(move=lambda t: -X * f(np.asarray(t) - .05))}
m.play('Idle', 8, {'weapon': m.hover(8, .8, 141), **rays(lambda t: 1.5 + 1.5 * breath(t, 4) - 1.5), 'crown': dict(move=lambda t: Y * .003 * breath(t, 4)), **discs(lambda t: .002 * breath(np.asarray(t) - .5, 4)), 'barrel': dict(move=lambda t: Z * .003 * breath(t, 4))}, glow=[(0, .8), (2, 1.2), (4, .8), (6, 1.2), (8, .8)])
k = m.shot([.6], .03, 4.5, 2.8, 6.5)
m.play('Fire', 1.7, {'weapon': k, 'barrel': dict(move=[(0, O), (.5, (0, 0, .014)), (.6, (0, 0, .014)), (.65, (0, 0, -.026), 'out'), (.8, (0, 0, -.022)), (1.2, O)]), **rays(curve([(0, 0), (.5, 7), (.6, 22, 'snap'), (.9, 9), (1.4, 0)]), .0), **discs(lambda t: .012 * ramp(t, .15, .5) * (1 - ramp(t, .61, .7))), 'crown': dict(move=lambda t: Y * .008 * ramp(t, .2, .5) * (1 - ramp(t, .8, 1.3))), **wings(lambda t: 14 * bump(t, .72, .25)), 'flash': m.flash([.6], [0, CY, .52])}, loop=False, sound='zap', soundAt=.6, glow=[(0, 1), (.55, 2.4), (.61, 3), (.8, .4), (1.7, 1)])
v = lambda t: pulse(t, .3, 4.3, 1, .7)
m.play('Sunrise', 5, {'weapon': dict(rot=lambda t: v(t) * v3(-10, 14, 0) + noise(t, 2, .5, 3) * v(t), move=lambda t: Y * .03 * v(t)), **wings(lambda t: 96 * pulse(t, .6, 4, .9, .7) + 3 * spring(t, 1.45, 1, 3, 4)), **rays(lambda t: 30 * pulse(t, .9, 4, .8, .5), .12), **discs(lambda t: .016 * pulse(t, 1.2, 3.9, .5, .4)), 'crown': dict(move=lambda t: Y * .014 * pulse(t, 1.4, 3.8, .5, .4)), 'barrel': dict(move=lambda t: Z * .025 * pulse(t, 1.6, 3.9, .6, .3))}, loop=False, sound='charge', soundAt=.6, glow=[(0, .7), (1.5, 1.4), (3, 2.8), (3.7, 2.4), (5, 1)])
b = lambda t: pulse(t, .5, 3.3, .12, .3)
m.play('Beam', 4, {'weapon': dict(rot=lambda t: b(t) * v3(-1.5, 0, 0) + noise(t, .2, .3, 2) * b(t) + Y * 3 * wave(np.asarray(t) - .6, 2.6) * b(t), move=lambda t: b(t) * (v3(0, 0, -.018) + noise(t, .15, .0012, 5))), 'barrel': dict(move=lambda t: Z * (.018 * ramp(t, .1, .45) * (1 - ramp(t, 3.3, 3.7)) + .002 * wave(t, .1) * b(t))), **rays(lambda t: 12 * ramp(t, .2, .5) * (1 - ramp(t, 3.3, 3.8)) + 2 * wave(t, .12) * b(t), .01), **discs(lambda t: .01 * b(t)), **wings(lambda t: 18 * ramp(t, 1, 2.8) * (1 - ramp(t, 3.3, 3.9))), 'flash': m.flash([.5 + .28 * i for i in range(11)], [0, CY, .52], .12)}, loop=False, sound='charge', soundAt=.35, glow=[(0, 1), (.45, 1.8), (.55, 2.8), (1.6, 2.4), (2.4, 2.9), (3.3, 2.5), (3.5, .5), (4, 1)])
m.play('Cell Swap', 3, {'weapon': dict(rot=[(0, O), (.45, (-13, -14, 20)), (1.65, (-14, -13, 23)), (1.77, (-17, -13, 25), 'out'), (2.05, (-10, -9, 15)), (3, O)], move=[(0, O), (.45, (0, .05, 0)), (2, (0, .05, 0)), (3, O)]), 'cell': dict(move=[(.45, O), (.55, (0, -.006, 0), 'out'), (.68, (0, -.006, 0)), (.98, (0, -.12, .02), 'in'), (1.25, (0, -.12, .02)), (1.65, (0, -.01, 0), 'out'), (1.73, O, 'in')], rot=[(.7, O), (1, (-15, 25, 0)), (1.25, (-15, 25, 0)), (1.6, O)]), **discs(lambda t: .008 * bump(t, 2.1, .3)), 'crown': dict(move=lambda t: Y * .009 * bump(t, 2.15, .35)), **rays(lambda t: 9 * bump(t, 2.2, .3))}, loop=False, sound='clack', soundAt=1.71, glow=[(0, 1), (.65, .8), (.95, .15), (1.72, .15), (2.1, 2.2), (3, 1)])
m.done(['Idle', 'Fire', 'Sunrise', 'Beam', 'Cell Swap'], ['telescoping gold barrel', '4 ray prongs', 'side discs on lit axles', 'crown glass', '2 solar wings over lit bays', 'sun cell with its bay'])
