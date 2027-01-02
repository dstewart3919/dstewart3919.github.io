from _heroes_kit import *
m = Anim('rex')
LG = {k: Leg(f'thigh.{k}', f'shin.{k}', f'ankle.{k}', f'foot.{k}', digit=True) for k in 'LR'}
b = Body(m, LG)
SP, NK, TL = ['spine1', 'spine2'], ['neck0', 'neck1', 'neck2'], [f'tail{i}' for i in range(1, 9)]
C = lambda T, amp, ph=0., k=1: (lambda t: _c(amp * np.cos(2 * np.pi * k * (np.asarray(t) / T - ph))))
def both(d): return {k + s: v for k, v in d.items() for s in ('.L', '.R')}
# ---- walk and run: feet stand still on the running ground, the hips ride over the standing leg, tail and head follow late
def go(name, T, v, duty, lift, bob, sway, yaw, roll, lean, tail, off_pitch, back, drop, arm, jaw):
    mid = duty / 2 + .02; g = dict(L=gait(0, duty, T, v, lift, off_pitch, strike=8, back=back, side=-.0, droop=26), R=gait(.5, duty, T, v, lift, off_pitch, strike=8, back=back, droop=26)); c = lambda a, p=0., k=1: C(T, a, p, k)
    tr = {'hips': dict(move=lambda t: np.hstack([c(sway, mid)(t), c(bob, mid if duty > .5 else mid + .27, 2)(t) - drop, c(bob * .5, mid + .1, 2)(t)]), rot=lambda t: np.hstack([lean + c(1.2 if duty > .5 else 2.4, mid + .12, 2)(t), c(-yaw)(t), c(roll, mid)(t)])),
          'spine1': dict(rot=lambda t: np.hstack([-lean * .3 + c(.8, mid + .2, 2)(t), c(yaw * .8, .04)(t), c(-roll * .5, mid + .04)(t)])), 'spine2': dict(rot=lambda t: np.hstack([-lean * .3 + c(.8, mid + .26, 2)(t), c(yaw * .7, .08)(t), c(-roll * .4, mid + .06)(t)])),
          'jaw': dict(rot=lambda t: _c(jaw + jaw * .5 * np.cos(4 * np.pi * (np.asarray(t) / T - mid - .15))) * X)}
    for i, n in enumerate(NK): tr[n] = dict(rot=lambda t, i=i: np.hstack([-lean * .12 + c(1.1, mid + .32 + .05 * i, 2)(t), c(-yaw * .28, .1 + .04 * i)(t), 0 * c(1)(t)]))
    tr['head'] = dict(rot=lambda t: np.hstack([-lean * .1 + c(-1.6, mid + .3, 2)(t), c(yaw * .25, .06)(t), c(-roll * .2, mid)(t)]))
    for i, n in enumerate(TL): tr[n] = dict(rot=lambda t, i=i: np.hstack([-lean * .16 + c(1.1, mid + .2 + .055 * i, 2)(t), c(tail * (.7 + .09 * i), .1 + .055 * i)(t), 0 * c(1)(t)]))
    for s, q in (('.L', 0), ('.R', .5)): tr['upperarm' + s] = dict(rot=lambda t, q=q: (c(arm, q + .1)(t) - arm * .6) * X); tr['forearm' + s] = dict(rot=lambda t, q=q: (c(arm * .8, q + .2, 1)(t) - arm) * X); tr['hand' + s] = dict(rot=lambda t, q=q: c(arm * .7, q + .3)(t) * X)
    b.clip(name, T, tr, g, loop=True, speed=v)
go('Walk', 1.8, 2.0, .62, .62, .055, .13, 6, 2.6, 1.5, 2.6, 36, .53, .10, 4, 1.5)
go('Run', .92, 7.0, .36, .95, .10, .06, 7, 2.2, 6, 2.4, 48, .56, .17, 8, 6)
# ---- one-shots
def tail(yaw=None, pitch=None, d=.05, grow=.1): return {n: dict(rot=lambda t, i=i: np.hstack([(pitch(np.asarray(t) - d * i) if pitch else np.zeros((len(t), 1))), (yaw(np.asarray(t) - d * i) * (1 + grow * i) if yaw else np.zeros((len(t), 1))), np.zeros((len(t), 1))])) for i, n in enumerate(TL)}
def bend(bones, fx=None, fy=None, fz=None, d=.04, k=None):
    z = lambda t: np.zeros((len(t), 1)); k = k or [1. / len(bones)] * len(bones); return {n: dict(rot=lambda t, i=i: k[i] * np.hstack([(f or z)(np.asarray(t) - d * i) for f in (fx, fy, fz)])) for i, n in enumerate(bones)}
# shake off: a twist that runs from the head down to the tail tip, water-dog style
D = 3.0; env = lambda t: pulse(t, .45, 2.35, .35, .7); tw = lambda a, d: (lambda t: _c(np.sin(2 * np.pi * 3.1 * (np.asarray(t) - d))) * a * env(np.asarray(t) - d * .8))
low = lambda t: pulse(t, .1, 2.7, .5, .6)
tr = {'hips': dict(move=lambda t: -Y * low(t) * .16, rot=lambda t: np.hstack([3 * low(t), 0 * low(t), tw(3.5, .22)(t)])), 'spine1': dict(rot=lambda t: np.hstack([2 * low(t), tw(1.5, .2)(t), tw(4, .17)(t)])), 'spine2': dict(rot=lambda t: np.hstack([2 * low(t), tw(2, .15)(t), tw(5, .12)(t)])), 'jaw': dict(rot=lambda t: X * (6 * env(t) + tw(3, .05)(t)))}
for i, n in enumerate(NK): tr[n] = dict(rot=lambda t, i=i: np.hstack([5 * low(t), tw(3, .08 - .03 * i)(t), tw(6, .09 - .03 * i)(t)]))
tr['head'] = dict(rot=lambda t: np.hstack([-6 * low(t), tw(4, 0)(t), tw(11, 0)(t)])); tr.update({n: dict(rot=lambda t, i=i: np.hstack([0 * low(t), tw(3 + .8 * i, .3 + .045 * i)(t), tw(1.5, .3 + .045 * i)(t)])) for i, n in enumerate(TL)})
for s in ('.L', '.R'): tr['upperarm' + s] = dict(rot=lambda t: (tw(9, .2)(t) - 6 * env(t)) * X); tr['forearm' + s] = dict(rot=lambda t: tw(12, .26)(t) * X); tr['hand' + s] = dict(rot=lambda t: tw(12, .32)(t) * X)
b.clip('Shake Off', D, tr, sound='hiss', soundAt=.5)
# sniff the trail: the nose goes down to the ground, works left and right in little sniffs, stops, the head comes up
D = 7.0; dn = lambda t: sm([(0, 0), (1.3, 1), (4.6, 1), (4.9, .92), (6.3, 0), (7, 0)], t); sw = lambda t: sm([(0, 0), (1.3, 0), (2.1, -1), (2.5, -.95), (3.5, 1), (4.1, .9), (4.8, .3), (5.6, 0), (7, 0)], t); sn = lambda t: _c(np.sin(2 * np.pi * 3.3 * np.asarray(t))) * pulse(t, 1.2, 4.5, .4, .3)
alert = lambda t: sm([(0, 0), (4.7, 0), (5.5, 1), (6.2, .9), (7, 0)], t)
tr = {'hips': dict(move=lambda t: np.hstack([sw(t) * .09, -.36 * dn(t), .08 * dn(t)]), rot=lambda t: np.hstack([15 * dn(t), -4 * sw(t), 2 * sw(t)])), **bend(SP, lambda t: 13 * dn(t), lambda t: 11 * sw(t)), **bend(NK, lambda t: 20 * dn(t) + .8 * sn(t) - 7 * alert(t), lambda t: 28 * sw(t), d=.06),
      'head': dict(rot=lambda t: np.hstack([-13 * dn(t) + 1.6 * sn(np.asarray(t) - .05) - 3 * alert(t), 12 * sw(np.asarray(t) - .15), 5 * sw(np.asarray(t) - .1)])), 'jaw': dict(rot=lambda t: X * (2.5 * np.maximum(sn(t), 0) + 5 * alert(t))), **tail(lambda t: -3.2 * sw(t), lambda t: -2.2 * dn(t), .09)}
for s, q in (('.L', 0), ('.R', .3)): tr['upperarm' + s] = dict(rot=lambda t, q=q: X * (-14 * dn(np.asarray(t) - .1) + 2 * wave(t, 1.75, 1, q))); tr['hand' + s] = dict(rot=lambda t, q=q: X * (8 * dn(np.asarray(t) - .2) + 6 * wave(t, 1.4, 1, q) * dn(t)))
floor(b, ['head', 'jaw'], 'neck1', 'Sniff the Trail', D, tr, sound='hiss', soundAt=1.5)
# feeding: bites down, plants one foot forward on the prey, tears with three yanks, throws the head up and gulps
D = 6.4; yk = [2.05, 2.75, 3.45]
def yank(t): return sum(_c(np.where((np.asarray(t) > a) & (np.asarray(t) < a + .62), np.sin(np.pi * np.clip((np.asarray(t) - a) / .62, 0, 1) ** .6) ** 2, 0.)) for a in yk)
sd = lambda t: sum(s * _c(np.sin(np.pi * np.clip((np.asarray(t) - a) / .7, 0, 1)) ** 2) for a, s in zip(yk, (1, -1, .8)))
dn = lambda t: sm([(0, 0), (.35, -.1), (1.05, 1), (3.95, 1), (4.45, -.32), (5.3, -.25), (6.1, 0), (6.4, 0)], t)
def jaw(t): return sm([(0, 0), (.4, 4), (.85, 27), (1.1, 26), (1.22, 3), (4.0, 3), (4.4, 6), (4.6, 20), (4.75, 3), (4.95, 17), (5.12, 1), (6.4, 0)], t)
tr = {'hips': dict(move=lambda t: np.hstack([-.10 * np.clip(dn(t), 0, 1) + .05 * sd(t), -.42 * np.clip(dn(t), 0, 1) + .12 * yank(t), .12 * dn(t) - .24 * yank(t)]), rot=lambda t: np.hstack([17 * dn(t) - 5 * yank(t), 5 * sd(t), 3 * sd(t)])), **bend(SP, lambda t: 14 * dn(t) - 8 * yank(t), lambda t: 7 * sd(t)),
      **bend(NK, lambda t: 18 * dn(t) - 15 * yank(t), lambda t: 15 * sd(t), lambda t: 10 * sd(t)), 'head': dict(rot=lambda t: np.hstack([-4 * dn(t) + 12 * yank(np.asarray(t) - .05), 5 * sd(t), 16 * sd(np.asarray(t) - .05)])), 'jaw': dict(rot=lambda t: jaw(t) * X), **tail(lambda t: -3 * sd(t), lambda t: -2.5 * dn(t) + 1.8 * yank(t), .06)}
for s in ('.L', '.R'): tr['upperarm' + s] = dict(rot=lambda t: X * (-18 * dn(np.asarray(t) - .1) + 10 * yank(np.asarray(t) - .08))); tr['forearm' + s] = dict(rot=lambda t: X * (-14 * yank(np.asarray(t) - .12)))
step = dict(pos=lambda t: np.hstack([0 * ramp(t, 0, 1), .38 * (_c(np.sin(np.pi * np.clip((np.asarray(t) - 1.25) / .55, 0, 1))) + _c(np.sin(np.pi * np.clip((np.asarray(t) - 5.2) / .6, 0, 1)))), .62 * (ramp(t, 1.25, 1.8) - ramp(t, 5.2, 5.8))]), pitch=lambda t: 14 * (_c(np.sin(np.pi * np.clip((np.asarray(t) - 1.25) / .55, 0, 1))) + _c(np.sin(np.pi * np.clip((np.asarray(t) - 5.2) / .6, 0, 1)))))
floor(b, ['head', 'jaw'], 'neck1', 'Feed', D, tr, dict(R=step), sound='snap', soundAt=1.18)
m.order('Idle', 'Walk', 'Run', 'Roar', 'Bite', 'Feed', 'Sniff the Trail', 'Look Around', 'Shake Off', 'Tail Swipe', 'Stomp')
m.check(); [slide(m, c, ['foot.L', 'foot.R']) for c in ('Walk', 'Run')]; m.save()
report('rex', ['3-segment legs with planted toes', 'neck, jaw, tail chains'], ['Walk (rebuilt)', 'Run (rebuilt)', 'Feed', 'Sniff the Trail', 'Shake Off', 'kept: Idle, Roar, Bite, Look Around, Tail Swipe, Stomp'])
