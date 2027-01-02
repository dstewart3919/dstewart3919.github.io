from _heroes_kit import *
m = Anim('stego'); LG = {}
for s in 'LR':
    x = .66 if s == 'L' else -.66; LG['H' + s] = Leg(f'thigh_{s}', f'shin_{s}', f'foot_{s}', ball=[x, 0, -.25], heel=[x, 0, -.6]); LG['F' + s] = Leg(f'arm_{s}', f'fore_{s}', f'hand_{s}', ball=[x * .92, 0, 2.42], heel=[x * .92, 0, 2.1])
b = Body(m, LG, hips='root'); TL = ['tail1', 'tail2', 'tail3', 'tail4']; NK = ['neck1', 'neck2', 'head']; R0 = b.p0['root']; HIP = np.array([0, 1.88, -.55])
bump = lambda t, a, w: _c(np.sin(np.pi * np.clip((np.asarray(t) - a) / w, 0, 1)) ** 2)
# graze: the front end sinks on bent forelegs, the mouth works along the ground, two pulls, a pause to look up
D = 7.0; dn = lambda t: sm([(0, 0), (1.3, 1), (4.7, 1), (5.9, .1), (6.4, -.05), (7, 0)], t); sw = lambda t: sm([(0, 0), (1.2, 0), (2.2, 1), (2.6, .95), (3.8, -1), (4.6, -.8), (5.8, 0), (7, 0)], t); pull = lambda t: bump(t, 1.9, .5) + bump(t, 2.9, .5) + bump(t, 4.0, .5); ch = lambda t: _c(np.sin(2 * np.pi * 1.6 * np.asarray(t))) * pulse(t, 5.2, 6.8, .3, .4)
f = lambda t: np.hstack([5.5 * dn(t), -2 * sw(t), 1.5 * sw(t)])
floor(b, ['head', 'neck2'], 'neck1', 'Graze', D, {'root': dict(rot=f, move=about(HIP, R0, f)), 'chest': dict(rot=lambda t: np.hstack([9 * dn(t), 5 * sw(t), 0 * sw(t)])), 'neck1': dict(rot=lambda t: np.hstack([15 * dn(t) - 6 * pull(t), 13 * sw(t), 0 * sw(t)])), 'neck2': dict(rot=lambda t: np.hstack([8 * dn(t) - 6 * pull(t), 12 * sw(np.asarray(t) - .1), 5 * pull(t)])),
    'head': dict(rot=lambda t: np.hstack([-14 * dn(t) + 7 * pull(np.asarray(t) - .05) + 2.5 * ch(t), 7 * sw(np.asarray(t) - .2), 7 * pull(t)])), **chain(TL, lambda t: -1.2 * dn(t), lambda t: 3 * wave(t, 3.5) * pulse(t, 0, D, .8, .8), d=.25)}, gap=.03)
# tail swing: weight onto the far legs, the hips wind up, then lead; the tail cracks late and rings out
D = 3.4; sw = lambda t: sm([(0, 0), (.75, 1), (.95, 1.04), (1.32, -1.25), (1.5, -1.2), (1.95, .42), (2.35, -.16), (2.8, .04), (3.4, 0)], t); lo = lambda t: pulse(t, .1, 2.9, .6, 1.0)
f = lambda t: np.hstack([1.5 * lo(t), 7.5 * sw(t), -3.5 * sw(np.asarray(t) - .08)])
b.clip('Tail Swing', D, {'root': dict(rot=f, move=lambda t: np.hstack([-.16 * sw(t), -.13 * lo(t), 0 * lo(t)])), 'chest': dict(rot=lambda t: np.hstack([-1.5 * lo(t), -7 * sw(np.asarray(t) + .05), 2 * sw(t)])), **{n: dict(rot=lambda t, i=i: np.hstack([-3 * lo(t), -9 * sw(np.asarray(t) + .05), 0 * lo(t)])) for i, n in enumerate(NK)},
    **{n: dict(rot=lambda t, i=i: np.hstack([[-3, -1, 3, 5][i] * lo(t), [15, 17, 19, 22][i] * sw(np.asarray(t) - .075 * i), 6 * sw(np.asarray(t) - .075 * i)])) for i, n in enumerate(TL)}}, sound='whoosh', soundAt=1.1)
# rear up: rocks back onto the hind legs, forelegs tuck and paw, holds, and falls back with a thud that runs through the body
D = 4.6; up = lambda t: sm([(0, 0), (.55, -.16), (1.55, 1), (2.0, 1.07), (2.7, .97), (3.22, 0), (3.36, -.13), (3.75, .03), (4.6, 0)], t); hit = lambda t: spring(t, 3.24, 1, 2.6, 4.5); paw = lambda t: _c(np.sin(2 * np.pi * 1.3 * np.asarray(t))) * pulse(t, 1.5, 2.9, .4, .3)
air = lambda t: np.clip(up(t), 0, 1.1)
f = lambda t: np.hstack([-25 * up(t) + 2.5 * hit(t), 0 * up(t), 0 * up(t)]); mv = about(HIP, R0, f)
tr = {'root': dict(rot=f, move=lambda t: mv(t) + np.hstack([0 * up(t), -.10 * air(t) - .05 * np.abs(hit(t)), -.22 * up(t)])), 'chest': dict(rot=lambda t: X * (-7 * up(np.asarray(t) - .05) + 3 * hit(t))), 'neck1': dict(rot=lambda t: X * (5 * up(np.asarray(t) - .1) + 7 * hit(np.asarray(t) - .06))), 'neck2': dict(rot=lambda t: X * (9 * up(np.asarray(t) - .15) + 8 * hit(np.asarray(t) - .1))), 'head': dict(rot=lambda t: X * (8 * up(np.asarray(t) - .15) + 8 * hit(np.asarray(t) - .14))),
      **{n: dict(rot=lambda t, i=i: X * ([3, 8, 9, 9][i] * up(np.asarray(t) - .06 * i) + 5 * hit(np.asarray(t) - .05 * i))) for i, n in enumerate(TL)}}
ft = {}
for s, q in (('L', 1), ('R', -1)): ft['F' + s] = dict(pos=lambda t, q=q: np.hstack([0 * up(t), 1.22 * air(t) + .16 * q * paw(t), -.42 * air(t) + .22 * q * paw(np.asarray(t) - .12)]), pitch=lambda t, q=q: 38 * air(t) + 10 * q * paw(np.asarray(t) - .1))
floor(b, ['tail3', 'tail4'], 'tail2', 'Rear Up', D, tr, ft, sign=-1, gap=.05, sound='thud', soundAt=3.24)
# stand-off: head low, hips high and turned to the threat, the spikes sweep slowly and a forefoot scrapes the ground
D = 5.0; on = lambda t: pulse(t, .1, 4.8, .9, 1.0); sw = lambda t: _c(np.sin(2 * np.pi * np.asarray(t) / 1.7)) * pulse(t, .7, 4.5, .6, .7); scr = [1.55, 2.6]
def sc(t): u = [np.clip((np.asarray(t) - a) / .85, 0, 1) for a in scr]; return np.hstack([0 * on(t), sum(.16 * _c(np.sin(np.pi * np.clip(x / .42, 0, 1)) ** 2) for x in u), sum(_c(.34 * _s(x / .42) - .46 * _s((x - .42) / .38) + .12 * _s((x - .8) / .2)) for x in u)])
f = lambda t: np.hstack([4.5 * on(t), 5 * on(t) + 1.5 * sw(t), 1.5 * sw(t)])
b.clip('Stand Off', D, {'root': dict(rot=f, move=lambda t: np.hstack([.05 * on(t), -.06 * on(t), -.06 * on(t)])), 'chest': dict(rot=lambda t: np.hstack([3 * on(t), -4 * on(t), 0 * on(t)])), **{n: dict(rot=lambda t, i=i: np.hstack([[4, -3, -6][i] * on(t) + noise(t, D, 1.2, i) * on(t), -6 * on(t) - 1.5 * sw(np.asarray(t) - .2), 0 * on(t)])) for i, n in enumerate(NK)},
    **{n: dict(rot=lambda t, i=i: np.hstack([[4, 5, 6, 6][i] * on(np.asarray(t) - .1 * i), [7, 9, 11, 13][i] * sw(np.asarray(t) - .14 * i) - 3 * on(t), 0 * on(t)])) for i, n in enumerate(TL)}}, dict(FL=dict(pos=sc, pitch=lambda t: 60 * sc(t)[:, 1:2])), sound='hiss', soundAt=1.9)
m.order('Idle', 'Walk', 'Trot', 'Graze', 'Look Around', 'Tail Swing', 'Stand Off', 'Rear Up', 'Bellow')
m.check(); m.save(); report('stego', ['4 legs with planted feet', 'neck and tail chains'], ['Graze (rebuilt)', 'Tail Swing (rebuilt)', 'Rear Up', 'Stand Off', 'kept: Idle, Walk, Trot, Look Around, Bellow'])
