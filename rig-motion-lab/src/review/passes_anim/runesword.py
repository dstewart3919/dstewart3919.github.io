from _heroes_blades import *
m = Anim('runesword')
m.soft('blade', m.sel(fn=lambda V: V[:, 1] > .40, box=[[-.05, .4, -.02], [.05, 1.3, .02]]), 'weapon', [0, .44, 0], along=[0, 1, 0], length=.6)
# the two wings of the guard turn on their roots: every feather, gold rib and lamp outside the hub
W = lambda sx: m.sel(fn=lambda V: (V[:, 0] * sx > .017) & (V[:, 1] > .325) & (V[:, 1] < .445))
L = {}
for i, (p, l) in enumerate(zip(m.P, m.L)):
    for q in np.unique(l[l >= 0]): v = p['A']['POSITION'][l == q]; L[q] = ((v.min(0) + v.max(0)) / 2, np.ptp(v, 0))
for n, sx in (('wing.L', 1), ('wing.R', -1)): m.bone(n, 'weapon', [sx * .024, .352, 0]); m.rig(m.sel(parts=[q for q, (c, z) in L.items() if c[0] * sx > .03 and .33 < c[1] < .445 and z[1] < .2]), n)
wings = lambda f, fold=None: {'wing.L': dict(rot=lambda t: H(Z1(t), (fold(t) if fold else Z1(t)), f(t))), 'wing.R': dict(rot=lambda t: H(Z1(t), -(fold(t) if fold else Z1(t)), -f(t)))}
fl = lambda f: {'blade': dict(rot=lambda t: f(t) * X)}; w = lambda t, T, a=1., p=0.: wave(t, T, a, p)
# rest: it stands and lives: the wings breathe, the runes swell
D = 6.0; m.play('Idle', D, {'weapon': dict(move=lambda t: Y * (.012 + w(t, 3, .006)), rot=lambda t: H(w(t, 6, .7), w(t, 6, 2.5, .2), w(t, 3, .5, .3))), **wings(lambda t: w(t, 3, 4, .1) + 9 * bump(t, 3.6, .5) + 7 * bump(t, 4.1, .5))}, loop=True, glow=[(0, .8), (1.5, 1.35), (3, .8), (3.8, 1.7), (4.5, 1.3), (6, .8)])
# awaken: lifts off, turns once, the wings throw open and the runes flare
D = 5.0; up = lambda t: sm([(0, 0), (1.6, .9), (2.4, 1), (3.6, .97), (4.6, .03), (4.75, 0), (5, 0)], t); op = lambda t: sm([(0, 0), (.6, -.5), (1.35, -.6), (1.6, 1.15), (1.8, .95), (2.0, 1), (3.5, .95), (4.3, -.1), (5, 0)], t)
m.play('Awaken', D, {'weapon': dict(move=lambda t: Y * (.26 * up(t) + .008 * w(t, 1.25) * up(t)), rot=lambda t: H(3 * spring(t, 1.55, 1, 3, 4), 360 * sm([(0, 0), (.5, 0), (2.6, .82), (4.2, 1), (5, 1)], t), 1.5 * w(t, 2.5) * up(t))), **wings(lambda t: 34 * op(t) + 3 * w(t, .5) * up(t) * ramp(t, 1.9, 2.4)), **fl(lambda t: spring(t, 1.55, 2, 9, 5))}, loop=False, glow=[(0, 1), (.8, .5), (1.4, .4), (1.6, 3.2), (2.0, 2.0), (3.4, 2.2), (4.6, .9), (5, 1)], sound='charge', soundAt=.9)
# two cuts joined: falling diagonal, a turn of the wrist, rising diagonal; the wings lie back into the stroke
D = 2.3; s = stroke((0, 0, 0, 0), (.45, 30, 28, -62, -.08, .28, -.05), (.56, 32, 30, -68, -.09, .29, -.06), (.76, 38, 42, 60, .08, .22, .08), (.86, 38, 44, 100, .11, .18, .08), (1.02, 34, 60, 122, .10, .18, .02), (1.2, 28, 66, 96, .04, .22, .08), (1.36, 24, 58, -30, -.08, .30, .06), (1.46, 22, 54, -66, -.11, .32, .02), (1.62, 18, 44, -74, -.10, .30, 0), (1.95, 6, 14, -22, -.02, .10), (2.2, 0, 1, -1, 0, .01), (2.3, 0, 0, 0))
sp = lambda t: _c(np.exp(-((P(t) - .76) / .1) ** 2) + np.exp(-((P(t) - 1.34) / .1) ** 2)); m.play('Slash', D, {**s, **wings(lambda t: -26 * sp(P(t) - .03) + 10 * sp(P(t) - .22)), **fl(lambda t: 4 * sp(t) - 2.5 * sp(P(t) - .13))}, loop=False, glow=[(0, 1), (.55, 1.1), (.76, 2.4), (1.05, 1.2), (1.34, 2.6), (1.7, 1.2), (2.3, 1)], sound='whoosh', soundAt=.62)
D = 1.9; s = stroke((0, 0, 0, 0), (.45, 90, 0, 72, 0, .27, -.18), (.62, 90, 0, 86, 0, .29, -.24), (.76, 90, 0, 90, 0, .30, .22), (.85, 90, 0, 91, 0, .30, .25), (1.1, 90, 0, 88, 0, .29, .17), (1.45, 58, 0, 38, 0, .14, .02), (1.8, 2, 0, 2, 0, .01), (1.9, 0, 0, 0))
m.play('Thrust', D, {**s, **wings(lambda t: -30 * pulse(t, .4, 1.1, .2, .3) + 12 * bump(t, 1.0, .4)), **fl(lambda t: spring(t, .78, 3, 9, 7))}, loop=False, glow=[(0, 1), (.6, 1.5), (.78, 3), (1.2, 1.3), (1.9, 1)], sound='whoosh', soundAt=.64)
# hovering spin: opens the wings, whirls flat about its own balance point and stops dead over the ground
D = 3.0; tn = lambda t: sm([(0, 0), (.55, -.06), (1.0, .35), (1.5, 1.5), (1.95, 2.75), (2.2, 3.03), (2.4, 2.99), (2.55, 3), (3, 3)], t); up = lambda t: pulse(t, .1, 2.95, .6, .65); lay = lambda t: pulse(t, .45, 2.75, .55, .6)
m.play('Whirl', D, {'weapon': dict(rot=lambda t: H(84 * lay(t), Z1(t), 360 * tn(t)), move=lambda t: Y * .42 * up(t)), **wings(lambda t: 24 * lay(t) - 14 * pulse(t, 1.1, 2.1, .3, .3)), **fl(lambda t: -4 * pulse(t, 1.0, 2.1, .3, .2) + spring(t, 2.15, 4, 7, 6))}, loop=False, glow=[(0, 1), (.8, 1.4), (1.7, 2.6), (2.3, 1.5), (3, 1)], sound='whoosh', soundAt=1.0)
m.drop('Flourish'); m.order('Display', 'Idle', 'Awaken', 'Slash', 'Thrust', 'Whirl'); m.check(); m.save(); report('runesword', ['wing.L / wing.R of the guard', 'blade that flexes', 'runes and gems by glow curve'], m.clips(), ['Flourish replaced by Whirl'])
