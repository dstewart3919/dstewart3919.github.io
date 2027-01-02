from _propsC_kit import *
g = Gun('w94_pyreflamethrower'); g.trigger(39); g.mv('flame', [45], [0, .3755, .462]); g.mv('pilot', [58], [0, .3235, .384]); g.mv('needle', [81, 82], [0, .3955, -.1005]); g.mv('tank', [0, 40, 41], [0, .262, .13])
for z in (.18, .06): g.cyl([0, .3, z], [0, .337, z], .011, bone='tank', **STEEL); g.cyl([0, .322, z], [0, .327, z], .015, bone='tank', **BRASS)
flk = lambda t, a=.12: 1 + a * np.sin(np.asarray(t) * 41)[:, None] * np.sin(np.asarray(t) * 23 + 1)[:, None] + a * .7 * np.sin(np.asarray(t) * 67 + 2)[:, None]
def flame(env, w=.9, l=2.4): return {'flame': dict(scale=lambda t: np.hstack([1 + w * env(t), 1 + w * env(t), 1 + l * env(t)]) * np.hstack([flk(t), flk(np.asarray(t) + .3), flk(np.asarray(t) + .7, .15)]), rot=lambda t: np.hstack([2.5 * np.sin(np.asarray(t) * 19)[:, None], 2.5 * np.sin(np.asarray(t) * 27)[:, None], 0 * _c(t)]) * pulse(t, 0, float(np.max(t)), .1, .1))}
def pil(a=.3): return {'pilot': dict(scale=lambda t: np.hstack([flk(t, .1), flk(np.asarray(t) + .2, .1), 1 + a * (flk(np.asarray(t) + .5, .5) - 1)]))}
def ndl(f): return {'needle': dict(rot=lambda t: X * f(t))}
rest = lambda T: {}
def ends(tr, dur):
    f = tr['scale']; tr['scale'] = lambda t: 1 + (f(t) - 1) * pulse(t, 0, dur, .06, .06); return tr
def burn(name, a, b, dur, l, w, kick, **kw):
    e = lambda t: ramp(t, a, a + .12) * (1 - ramp(t, b, b + .3)); T = flame(e, w, l); T['flame'] = ends(T['flame'], dur); P = pil(); P['pilot'] = ends(P['pilot'], dur); sw = kw.get('sweep', 0)
    return g.play(name, dur, join(T, P, ndl(lambda t: -40 * e(t) + 6 * wave(t, .11) * e(t)), {'flash': g.flashkeys([a]), 'trigger': dict(rot=[(0, O), (a - .06, O), (a, (14, 0, 0)), (b, (14, 0, 0)), (b + .12, O)]),
        'tank': dict(rot=lambda t: e(t) * .35 * np.hstack([noise(t, dur, 1, 5, 30), 0 * _c(t), noise(t, dur, 1, 6, 30)])),
        'weapon': dict(rot=lambda t: -X * kick * spring(t, a, 1, 1.8, 4) - X * 1.5 * e(t) + e(t) * .5 * np.hstack([noise(t, dur, 1, 1, 34), noise(t, dur, 1, 2, 34), noise(t, dur, 1, 3, 34)]) + (Y * sw * np.sin(2 * np.pi * ramp(t, a, b + .3)) if sw else 0), move=lambda t: -Z * .018 * e(t) - Z * .012 * spring(t, a, 1, 2, 4))}), loop=False, sound='roar', soundAt=a, glow=[(0, 1), (a, 1), (a + .1, 2.6), (b, 2.4), (b + .3, 1), (dur, 1)])
burn('Fire', .12, .75, 1.6, 2.4, .9, 4)
burn('Sweep the Room', .15, 2.6, 3.4, 3., 1.2, 3, sweep=24)
T = 2.4; n = lambda s, a: (lambda t: 1 + noise(t, T, a, s, 14))
g.play('Pilot Flicker', T, {'flame': dict(scale=lambda t: np.hstack([n(1, .09)(t), n(2, .09)(t), n(3, .2)(t)]), rot=lambda t: np.hstack([noise(t, T, 3, 4, 8), noise(t, T, 3, 5, 8), 0 * _c(t)])), 'pilot': dict(scale=lambda t: np.hstack([n(6, .1)(t), n(7, .1)(t), n(8, .28)(t)])), 'needle': dict(rot=lambda t: X * noise(t, T, 2.5, 9, 10)), 'weapon': dict(rot=lambda t: np.hstack([noise(t, T, .5, 10, 3), noise(t, T, .6, 11, 3), noise(t, T, .4, 12, 3)]))}, loop=True, glow=[(0, 1), (.3, 1.2), (.7, .85), (1.1, 1.15), (1.6, .9), (2.1, 1.1), (2.4, 1)])
D = .15
g.play('Swap Tank', 3.6, join({'tank': dict(move=[(0, O), (.6, O), (.75, (0, -.012, 0)), (1.2, (.02, -D, .01), 'in'), (1.7, (.02, -D, .01)), (2.2, (0, -.02, 0)), (2.35, O, 'in')], rot=[(0, O), (.75, O), (1.2, (6, 0, 8)), (1.7, (6, 0, 8)), (2.1, O)]), 'weapon': g.carry(3.6, (-6, 12, 6), (0, D * .9, 0), .5, .6, [(.7, (2, 0, 2), 4, 7), (2.35, (-4, 0, 0), 3, 6)])}, ndl(lambda t: 55 * ramp(t, .7, 1.) * (1 - ramp(t, 2.4, 3.1)) + 5 * spring(t, 3., 1, 4, 6)), {'flame': dict(scale=lambda t: 1 - .92 * pulse(t, .7, 2.9, .25, .3) * np.ones(3)), 'pilot': dict(scale=lambda t: 1 - .9 * pulse(t, .75, 2.7, .1, .1) * np.ones(3))}), loop=False, sound='clack', soundAt=2.35, glow=[(0, 1), (.7, 1), (1., .2), (2.5, .2), (2.8, 2), (3.6, 1)])
g.play('Vent Pressure', 2.8, join({'weapon': g.carry(2.8, (-4, 28, 8), (0, .04, 0), .45, .5, [(.8, (-3, 0, 1), 2, 4)]), 'tank': dict(rot=lambda t: pulse(t, .8, 2.1, .05, .8) * .6 * np.hstack([noise(t, 2.8, 1, 5, 40), 0 * _c(t), noise(t, 2.8, 1, 6, 40)]))}, ndl(lambda t: -45 * ramp(t, .2, .75) * (1 - ramp(t, .8, 2.1)) + 4 * wave(t, .09) * pulse(t, .5, 1.2, .2, .4)), {'flame': dict(scale=lambda t: (1 + .8 * pulse(t, .2, .85, .5, .1) - .5 * pulse(t, .82, 2.3, .06, .6)) * np.ones(3))}), loop=False, sound='hiss', soundAt=.8, glow=[(0, 1), (.78, 2.4), (.9, .3), (2.2, .7), (2.8, 1)])
g.done('Fire', 'Sweep the Room', 'Pilot Flicker', 'Swap Tank', 'Vent Pressure')
