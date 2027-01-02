from _propsC_kit import *
g = Gun('w78_tripodgatling'); base = [52, 50, 51, 54, 55, 58, 59, 64, 65, 66, 67, 69, 71, 72, 73, 76, 77, 78, 79, 80]; g.stand(base, (0, .386, .01))
g.trigger(57); print('spin c', g.cluster(g.ids(y=(.44, .6), z=(.1035, .7)))); c = v(0, .47, -.121); g.mv('crank', [68, 70, 74, 75, 81, 82], c); g.cyl(c - v(.036, 0, 0), c + v(.036, 0, 0), .01, bone='crank', **STEEL)
g.case([0, .5, -.02]); g.cup = .02
cr = lambda fn, k=.5: {'spin': dict(rot=spin(fn, 'z')), 'crank': dict(rot=spin(lambda t: fn(t) / k, 'x'))}
def crank(name, dur, n, a, b, e, shots, ex=None, add=None):
    fn = g.turns(a, b, e, dur - .15, n); push = lambda t: pulse(t, a, dur - .2, .3, .5) * (X * .9 * np.sin(4 * np.pi * fn(np.asarray(t)))[:, None] + Z * .7 * np.cos(4 * np.pi * fn(np.asarray(t)))[:, None])
    ad = {'rot': lambda t: push(t) + (add(t) if add else 0)}
    if shots: g.fire(name, shots, dur, kick=1.1, back=.005, f=5, d=10, yaw=.4, auto=True, ex=cr(fn), add=ad, out=.16, press=.05)
    else: g.play(name, dur, {**cr(fn), 'weapon': dict(rot=ad['rot'])}, loop=False, sound='clack', soundAt=a + .2)
crank('Fire', 3.4, 4, .1, .7, 2.5, [.55 + .15 * i for i in range(14)])
crank('Slow Crank', 4., 2, .15, .6, 3., None)
crank('Sweeping Fire', 4.6, 6, .1, .8, 3.7, [.6 + .15 * i for i in range(21)], add=lambda t: Y * 30 * np.sin(2 * np.pi * ramp(t, .1, 4.5)) - X * 1.5 * pulse(t, .1, 4.5, .6, .6))
g.play('Take Aim', 4.8, {'weapon': dict(rot=[(0, O), (1., (0, -34, 0)), (1.15, (0, -32, 0)), (1.8, (-9, -32, 0)), (2.1, (-8, -32, 0)), (3.2, (4, 24, 0)), (3.35, (4, 22, 0)), (3.9, (4, 22, 0)), (4.7, O)])}, loop=False, sound='servo', soundAt=.1)
q = g.turns(.0, .15, .75, 2.6, 5)
g.play('Free Spin', 3., {'spin': dict(rot=spin(q, 'z')), 'weapon': dict(rot=lambda t: -4 * Z * spring(t, .05, 1, 1.4, 3) + pulse(t, .1, 2.2, .1, 1.5) * .35 * np.hstack([noise(t, 3, 1, 1, 40), noise(t, 3, 1, 2, 40), noise(t, 3, 1, 3, 40)]))}, loop=False, sound='whoosh', soundAt=.05)
g.done('Fire', 'Slow Crank', 'Sweeping Fire', 'Take Aim', 'Free Spin')
