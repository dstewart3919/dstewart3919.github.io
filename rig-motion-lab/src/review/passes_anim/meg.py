from _heroes_kit import *
m = Anim('meg'); b = Body(m, {}, hips='root', base=('Cruise', 0))
SP = ['spine1', 'spine2', 'spine3', 'spine4', 'caudal']; R0 = b.p0['root']; P = lambda t: np.asarray(t, float)
z = lambda t: np.zeros((len(t), 1))
def swim(t, T, amp, i, ph=0.): return _c(np.sin(2 * np.pi * (P(t) / T - .135 * i - ph))) * amp * [.45, .75, 1.1, 1.5, 2.1][i]
def fins(L=None, R=None, tip=.5, d=.12):
    """pectoral fins: rot curves (functions of t giving n x 3); the tips follow later."""
    o = {}
    for s, f in (('L', L), ('R', R or L)): o['pec_' + s] = dict(rot=f); o[f'pec_{s}2'] = dict(rot=lambda t, f=f: f(P(t) - d) * tip)
    return o
# bank turn: the body leans in and bends into a C, the near fin drops, the tail drives it round; high enough that the fin clears the sea bed
D = 6.4; k = lambda t: sm([(0, 0), (.4, -.06), (1.6, 1), (4.0, 1), (5.3, .04), (5.8, -.05), (6.4, 0)], t); beat = lambda t: pulse(t, 0, D, .5, .5)
tr = {'root': dict(rot=lambda t: np.hstack([-3 * k(t), 26 * k(t), -40 * k(P(t) + .15)]), move=lambda t: np.hstack([.5 * k(t), 1.15 * k(P(t) + .3), 0 * k(t)])), 'spine_f': dict(rot=lambda t: np.hstack([-2 * k(t), 9 * k(P(t) + .1) - swim(t, 1.6, .8, 0) * beat(t), z(t)])), 'head': dict(rot=lambda t: np.hstack([-3 * k(t), 10 * k(P(t) + .2) - swim(t, 1.6, .9, 0, .1) * beat(t), 7 * k(t)])), 'jaw': dict(rot=lambda t: X * 3 * k(t)), 'dorsal': dict(rot=lambda t: 5 * k(P(t) - .2) * Z),
      **{n: dict(rot=lambda t, i=i: np.hstack([z(t), -7 * k(P(t) - .1 * i) + swim(t, 1.6, 4.2, i) * beat(t), z(t)])) for i, n in enumerate(SP)}, **fins(lambda t: np.hstack([6 * k(t), z(t), 14 * k(t)]), lambda t: np.hstack([-10 * k(t), z(t), 12 * k(t)]))}
b.clip('Bank Turn', D, tr, speed=2.6, sound='whoosh', soundAt=1.0)
# death roll: the jaws close on something, then two turns about the long axis with the tail screwing against it
D = 5.0; ro = lambda t: sm([(0, 0), (1.0, -.035), (1.25, 0), (2.2, .95), (3.0, 1.9), (3.5, 2.03), (4.0, 1.99), (4.4, 2), (5, 2)], t); on = lambda t: pulse(t, .8, 4.3, .5, .9); rise = lambda t: pulse(t, .2, 4.8, .9, 1.2); vel = lambda t: pulse(t, 1.1, 3.6, .5, .6)
jw = lambda t: sm([(0, 0), (.5, 24), (.72, 27), (.86, 2), (3.6, 3), (4.0, 9), (4.4, 1), (5, 0)], t)
b.clip('Death Roll', D, {'root': dict(rot=lambda t: np.hstack([-4 * on(t), z(t), 360 * ro(t)]), move=lambda t: np.hstack([z(t), 1.55 * rise(t), .5 * _c(np.exp(-((P(t) - .85) / .25) ** 2))])), 'spine_f': dict(rot=lambda t: np.hstack([z(t), 7 * vel(t), z(t)])), 'head': dict(rot=lambda t: np.hstack([-9 * _c(np.exp(-((P(t) - .6) / .2) ** 2)), 10 * vel(t), 5 * spring(t, .86, 1, 4, 5)])), 'jaw': dict(rot=lambda t: jw(t) * X), 'dorsal': dict(rot=lambda t: -7 * vel(P(t) - .1) * Z),
    **{n: dict(rot=lambda t, i=i: np.hstack([z(t), (-5 - 1.5 * i) * vel(P(t) - .09 * i) + swim(t, 1.0, 4.5, i) * on(t), -5 * vel(P(t) - .1 * i)])) for i, n in enumerate(SP)}, **fins(lambda t: np.hstack([-8 * vel(t), z(t), 13 * vel(t)]), lambda t: np.hstack([8 * vel(t), z(t), 13 * vel(t)]))}, speed=1.5, sound='snap', soundAt=.86)
# stalk: hardly any tail, a long glide; the head swings slowly from side to side, the jaws hang a little open
D = 8.0; w = lambda t, T, a, p=0.: wave(t, T, a, p); st = lambda t: _c(np.maximum(np.sin(2 * np.pi * (P(t) / 4 + .05)), 0) ** 1.5)
b.clip('Stalk', D, {'root': dict(rot=lambda t: np.hstack([1.5 + w(t, 8, 1.2), w(t, 8, 3, .1), w(t, 8, 4.5, .02)]), move=lambda t: np.hstack([w(t, 8, .12), w(t, 8, .12, .3) + .12, z(t)])), 'spine_f': dict(rot=lambda t: np.hstack([z(t), w(t, 8, 5, .16), z(t)])), 'head': dict(rot=lambda t: np.hstack([w(t, 4, .8, .2), w(t, 8, 8, .2), w(t, 8, -3, .2)])), 'jaw': dict(rot=lambda t: X * (4 + w(t, 4, 1.8) + noise(t, D, .5, 3))), 'dorsal': dict(rot=lambda t: w(t, 8, 2, -.1) * Z),
    **{n: dict(rot=lambda t, i=i: np.hstack([z(t), -w(t, 8, 1.8, .1 - .03 * i) + _c(np.sin(2 * np.pi * (P(t) / 2 - .135 * i))) * (.35 + st(P(t) - .1 * i)) * [1.2, 2, 3, 4, 5.5][i], z(t)])) for i, n in enumerate(SP)}, **fins(lambda t: np.hstack([w(t, 4, 2, .1), z(t), w(t, 8, 3.5, .3)]), lambda t: np.hstack([w(t, 4, 2, .3), z(t), w(t, 8, 3.5, .3)]))}, loop=True, speed=1.4)
# tail slap: coils the back half to one side and whips it through; the whole body recoils the other way
D = 3.4; sw = lambda t: sm([(0, 0), (.85, 1), (1.05, 1.03), (1.42, -1.3), (1.6, -1.24), (2.1, .38), (2.55, -.12), (3.0, .03), (3.4, 0)], t); lo = lambda t: pulse(t, .1, 3.2, .7, 1.1)
b.clip('Tail Slap', D, {'root': dict(rot=lambda t: np.hstack([-5 * lo(t), -9 * sw(P(t) + .06), 8 * sw(t)]), move=lambda t: np.hstack([-.25 * sw(t), .5 * lo(t), z(t)])), 'spine_f': dict(rot=lambda t: np.hstack([z(t), -7 * sw(P(t) + .05), z(t)])), 'head': dict(rot=lambda t: np.hstack([-3 * lo(t), 9 * sw(P(t) - .05), z(t)])), 'jaw': dict(rot=lambda t: X * (6 * lo(t) + 8 * _c(np.exp(-((P(t) - 1.4) / .2) ** 2)))),
    **{n: dict(rot=lambda t, i=i: np.hstack([[1, 1, 2, 2, 0][i] * lo(t), [10, 14, 17, 18, 24][i] * sw(P(t) - .06 * i), z(t)])) for i, n in enumerate(SP)}, **fins(lambda t: np.hstack([-9 * lo(t), z(t), 9 * lo(t) + 5 * sw(t)]), lambda t: np.hstack([-9 * lo(t), z(t), -9 * lo(t) + 5 * sw(t)]))}, speed=1.2, sound='whoosh', soundAt=1.25)
# the older one-shots dipped the fins into the bottom: same moves, swum higher
def lift(name, f): m.clip(name, 'root', lambda t, v: v + f(t) * Y, path='translation')
lift('Thrash', lambda t: .35 * pulse(t, 0, 3, .6, .6)); lift('Lunge', lambda t: .2 * pulse(t, 0, 3, .6, .6))
m.order('Cruise', 'Swim', 'Stalk', 'Bite', 'Lunge', 'Thrash', 'Death Roll', 'Tail Slap', 'Gape', 'Bank Turn')
m.check(); m.save(); report('meg', ['spine chain to the tail fin', 'two-part pectoral fins', 'jaw', 'dorsal fin'], ['Bank Turn (rebuilt)', 'Stalk', 'Death Roll', 'Tail Slap', 'raised: Thrash, Lunge', 'kept: Cruise, Swim, Bite, Gape'])
