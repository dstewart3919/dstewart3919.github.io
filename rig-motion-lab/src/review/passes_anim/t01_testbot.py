from _heroes_people import *
m = Anim('t01_testbot')
# knees, ankles and wrists: every shell is already a separate piece, so each just needs its own bone
def ctr():
    C = {}
    for p, l in zip(m.P, m.L):
        for i in np.unique(l[l >= 0]): v = p['A']['POSITION'][l == i]; C[i] = (v.min(0) + v.max(0)) / 2
    return C
C = ctr(); par = {}
for p, l, i in zip(m.P, m.L, range(99)):
    bo = m.bone_of(i)
    for q in np.unique(l[l >= 0]): par[q] = m.bones[bo[l == q][0]]
# strays: lamps and trims all over the body hung on the left leg (they stayed behind when the arms moved): give each to the limb it sits on
def home(c):
    x, y, _ = c; s = 'L' if x > 0 else 'R'; a = abs(x)
    if a > .283: return ('arm.' if y > 1.19 else 'fore.') + s
    return 'head' if y > 1.6 else 'chest' if y > 1.06 else 'hips' if y > .97 or a < .05 else 'leg.' + s
st = {i: home(c) for i, c in C.items() if par[i].startswith('leg') and home(c) != par[i]}; print(len(st), 'stray pieces re-hung')
for h in sorted(set(st.values())): m.rig(m.sel(parts=[i for i, q in st.items() if q == h]), h)
par.update(st)
for s, x in (('L', 1), ('R', -1)):
    m.bone('shin.' + s, 'leg.' + s, [.14 * x, .52, 0]); m.bone('foot.' + s, 'shin.' + s, [.14 * x, .105, -.01]); m.bone('hand.' + s, 'fore.' + s, [.36 * x, .855, 0])
    lg = {i: c for i, c in C.items() if par[i] == 'leg.' + s}; fo = {i: c for i, c in C.items() if par[i] == 'fore.' + s}
    m.rig(m.sel(parts=[i for i, c in lg.items() if .115 < c[1] < .505]), 'shin.' + s); m.rig(m.sel(parts=[i for i, c in lg.items() if c[1] <= .115]), 'foot.' + s); m.rig(m.sel(parts=[i for i, c in fo.items() if c[1] < .858]), 'hand.' + s)
g = People(m, spine=('chest',), neck=None, arm='arm.%s', fore='fore.%s', hand='hand.%s', leg=('leg.%s', 'shin.%s', 'foot.%s', None), base=None, ball=[.14, 0, .15], heel=[.14, 0, -.08])
Q = lambda t, n=9: t
# idle: weight goes from one leg to the other, slow breath in the chest, small checks with the head
D = 8.0; sh = lambda t: _c(np.tanh(2.2 * np.sin(2 * np.pi * P(t) / D)) / .976); lk = lambda t: noise(t, D, 1, 4, 5)
o = {'hips': dict(move=lambda t: H(.022 * sh(t), -.012 + .003 * wave(t, 4), Z1(t)), rot=lambda t: H(Z1(t), 2.5 * sh(P(t) - .1), 1.8 * sh(t))), 'chest': dict(rot=lambda t: H(-.8 + 1.1 * wave(t, 4, 1, .1), -2 * sh(P(t) - .2), -2.2 * sh(P(t) - .1))), 'head': dict(rot=lambda t: H(2 * lk(P(t) + 1), 7 * lk(t), .8 * sh(t)))}
for k, q in (('L', 0), ('R', .3)): o.update(g.limb(k, lambda t, q=q: H(-3 + 1.2 * wave(t, 4, 1, q), Z1(t), 2.5 + .8 * wave(t, 4, 1, .1)), lambda t, q=q: 9 + 1.5 * wave(t, 4, 1, q + .1), lambda t, q=q: H(3 * wave(t, 8, 1, q), Z1(t), Z1(t))))
g.b.clip('Idle', D, o, dict(R=dict(yaw=lambda t: -3 + 0 * t)), loop=True)
g.walk('Walk', 1.06, 1.35, .60, .075, off=26, strike=-12, bob=.018, sway=.028, yaw=6, roll=2.5, lean=3, drop=.062, arm=20, elbow=20, head=0)
g.walk('Run', .66, 3.3, .36, .17, off=42, strike=-4, bob=.035, sway=.012, yaw=8, roll=2, lean=12, drop=.095, arm=38, elbow=78, head=2, back=.58)
def tk(cr, tu, y):
    q = lambda t: -cr(t) / .2; sw = lambda t: sm([(0, 0), (.3, 1), (.42, .8), (.6, -1.25), (.9, -.9), (1.15, .1), (1.6, 0), (2.0, 0)], t)
    o = g.up(lambda t: 20 * q(t) - 5 * tu(t), None, None, lambda t: H(-18 * q(t), Z1(t), Z1(t)))
    for k in 'LR': o.update(g.limb(k, lambda t: H(sw(t) * 42, Z1(t), 8 * tu(t)), lambda t: 30 * q(t) + 26 * tu(t), None))
    return o
g.jump('Jump', 2.0, .34, .48, 1.0, .2, tk, tuck=.13, lean=14, sound='servo', soundAt=.1)
# look around: the eyes lead, then the chest, then a half step of the hips; stops with a small robot bounce
D = 5.2; ya = lambda t: keys([(0, O3), (.55, (1, 0, 0), 'back'), (1.6, (1, 0, 0)), (2.3, (-1, 0, 0), 'back'), (3.5, (-1, 0, 0)), (4.15, (.12, 0, 0), 'back'), (4.6, (0, 0, 0)), (5.2, O3)], P(t))[:, :1]; pt = lambda t: sm([(0, 0), (.8, 0), (1.15, -1), (1.6, -.8), (2.6, .7), (3.2, 1), (3.6, 0), (5.2, 0)], t)
g.b.clip('Look Around', D, {'hips': dict(move=lambda t: H(-.02 * ya(P(t) - .2), Z1(t) - .012 * pulse(t, 0, D, .5, .5), Z1(t)), rot=lambda t: H(Z1(t), 9 * ya(P(t) - .22), Z1(t))), 'chest': dict(rot=lambda t: H(2 * pt(t), 17 * ya(P(t) - .1), -2 * ya(P(t) - .1))), 'head': dict(rot=lambda t: H(9 * pt(t), 40 * ya(t), 3 * ya(t)))
    , **g.limb('L', lambda t: H(-9 * ya(P(t) - .25), Z1(t), 4 * pulse(t, 0, D, .6, .6)), lambda t: 10 * pulse(t, 0, D, .6, .6), None), **g.limb('R', lambda t: H(9 * ya(P(t) - .25), Z1(t), 4 * pulse(t, 0, D, .6, .6)), lambda t: 10 * pulse(t, 0, D, .6, .6), None)}, sound='servo', soundAt=.1)
# bow: one arm folds across the waist, the other opens, the trunk hinges at the hips and the hips go back to keep balance
D = 3.6; on = lambda t: sm([(0, 0), (.25, -.05), (1.1, 1), (1.3, 1.03), (2.0, 1), (2.9, -.03), (3.2, 0), (3.6, 0)], t)
g.b.clip('Bow', D, {'hips': dict(move=lambda t: H(Z1(t), -.03 * on(t), -.10 * on(t)), rot=lambda t: 24 * on(t) * X), 'chest': dict(rot=lambda t: 24 * on(P(t) - .06) * X), 'head': dict(rot=lambda t: 12 * on(P(t) - .14) * X), **g.limb('L', lambda t: H(24 * on(t), Z1(t), 34 * on(P(t) - .05)), lambda t: 12 * on(t), None), **g.limb('R', None, None, None)},
    dict(R=dict(pos=lambda t: H(Z1(t), .03 * bump(t, .2, .45) + .03 * bump(t, 2.4, .5), -.13 * (ramp(t, .25, .62) - ramp(t, 2.45, 2.88))), pitch=lambda t: 16 * bump(t, .2, .4) + 14 * bump(t, 2.4, .45))), hands=dict(R=dict(at=lambda t: np.array([-.02, 1.13, .23]), w=lambda t: np.clip(on(P(t) + .05), 0, 1), pole=(-1, -.3, -.3))), sound='servo', soundAt=.2)
# dance step: side to side on the beat, knees give on every beat, arms pump, the chest pops against the hips
T = 1.0; D = 4.0; bt = lambda t, a, p=0.: _c(a * np.abs(np.cos(np.pi * (P(t) / (T / 2) - p)))); sd = lambda t, d=0.: wave(P(t) - d, 2 * T, 1); sq = lambda t, d=0.: _c(np.tanh(3 * np.sin(2 * np.pi * (P(t) - d) / (2 * T))) / .995); big = lambda t: _c(.5 - .5 * np.cos(2 * np.pi * P(t) / D))
o = {'hips': dict(move=lambda t: H(.075 * sd(t), -.045 - .035 * bt(t, 1, .5), Z1(t)), rot=lambda t: H(3 * bt(t, 1), 9 * sd(t, .1), -6 * sd(t, .05))), 'chest': dict(rot=lambda t: H(5 - 5 * bt(t, 1, .3), -16 * sd(t, .1), 9 * sd(t, .06))), 'head': dict(rot=lambda t: H(4 - 7 * bt(t, 1, .2), 10 * sd(t, .2), -6 * sd(t, .1)))}
for k, s in (('L', 1), ('R', -1)): o.update(g.limb(k, lambda t, s=s: H(-38 - 26 * s * sq(t, .06) - 34 * big(t) * (s > 0), Z1(t), 16 + 10 * sd(t, .1) * s), lambda t, s=s: 74 + 22 * s * sq(t, .12), lambda t, s=s: H(14 * sd(t, .2) * s, Z1(t), Z1(t))))
tap = lambda t, s: _c(np.maximum(-s * np.sin(2 * np.pi * P(t) / (2 * T)), 0) ** 2)
g.b.clip('Dance Step', D, o, {k: dict(pos=lambda t, s=s: H(.05 * s + .07 * s * tap(t, s), .075 * tap(t, s), .05 * tap(t, s)), pitch=lambda t, s=s: 30 * tap(P(t) + .04, s)) for k, s in (('L', 1), ('R', -1))}, loop=True)
# wave: the upper arm lifts and turns about its own length, so the elbow bends on its hinge and the palm faces the viewer; the forearm swings, the hand lags
from scipy.spatial.transform import Rotation as Rt
D = 3.6; up = lambda t: sm([(0, 0), (.2, -.03), (.75, 1.04), (.9, 1), (2.75, 1), (3.3, -.02), (3.6, 0)], t); wv = lambda t: _c(np.sin(2 * np.pi * 1.7 * (P(t) - .75))) * pulse(t, .72, 2.9, .2, .4)
def raised(t):
    u = up(t)[:, 0]; ax = lambda c, d: Rt.from_euler(c, np.asarray(d)[:, None], degrees=True); w = 2.5 * wv(t)[:, 0]
    return (ax('x', -16 * u) * ax('z', 72 * u + w) * ax('y', 84 * u)).as_euler('YXZ', degrees=True)[:, [1, 0, 2]]
g.b.clip('Wave', D, {'hips': dict(move=lambda t: H(-.02 * up(t), -.008 * up(t), Z1(t)), rot=lambda t: H(Z1(t), 2 * up(t), -1.5 * up(t))), 'chest': dict(rot=lambda t: H(-2 * up(t), 4 * up(t), -4 * up(t) + 1.2 * wv(P(t) - .06))), 'head': dict(rot=lambda t: H(-2 * up(t), 3 * up(t), 6 * up(t) + 2 * wv(P(t) - .1))),
    'arm.L': dict(rot=raised), 'fore.L': dict(rot=lambda t: H(-108 * up(P(t) - .05) - 24 * wv(t), Z1(t), Z1(t))), 'hand.L': dict(rot=lambda t: H(-16 * wv(P(t) - .08), Z1(t), Z1(t))), **g.limb('R', lambda t: H(-4 * up(t), Z1(t), 3 * up(t)), lambda t: 12 * up(t), None)}, sound='servo', soundAt=.1)
# joint test: each joint runs through its range one after the other, now with knees, ankles and wrists
D = 12.0; j = lambda t, a, w=1.1: keys([(0, O3), (a, O3), (a + w * .32, (1, 0, 0), 'back'), (a + w * .45, (1, 0, 0)), (a + w * .85, (0, 0, 0), 'back'), (D, O3)], P(t))[:, :1]; tw = lambda t, a, w=1.5: _c(np.sin(2 * np.pi * np.clip((P(t) - a) / w, 0, 1)) * np.sin(np.pi * np.clip((P(t) - a) / w, 0, 1)) ** .5)
o = {'hips': dict(move=lambda t: H(.05 * (-j(t, 6.6, 1.9) + j(t, 8.6, 1.9)), -.2 * j(t, 10.6, 1.3) - .035 * pulse(t, 6.4, 10.6, .3, .3), Z1(t))), 'chest': dict(rot=lambda t: H(12 * j(t, 10.6, 1.3), 28 * tw(t, 1.6), Z1(t))), 'head': dict(rot=lambda t: H(14 * tw(t, .9, 1.0) - 8 * j(t, 10.6, 1.3), 45 * tw(t, .1, 1.2), Z1(t)))}
for k, a in (('L', 3.0), ('R', 4.7)): o.update(g.limb(k, lambda t, a=a: H(-34 * j(t, 10.6, 1.3), Z1(t), 84 * j(t, a, 1.8)), lambda t, a=a: 92 * j(t, a + .35, 1.3) + 40 * j(t, 10.6, 1.3), lambda t, a=a: H(40 * tw(t, a + .4, .9), Z1(t), Z1(t))))
ft = {k: dict(pos=lambda t, a=a: H(Z1(t), .26 * j(t, a, 1.7), .20 * j(t, a, 1.7)), pitch=lambda t, a=a: 26 * tw(t, a + .3, 1.0)) for k, a in (('L', 6.7), ('R', 8.7))}
g.b.clip('Joint Test', D, o, ft, sound='servo', soundAt=.1)
# boot up: hangs slack with dark lights, a flicker, then joints lock from the feet up and the head comes on last
D = 4.6; sl = lambda d: (lambda t: _c(1 - keys([(0, O3), (1.5 + d, O3), (1.9 + d, (1, 0, 0), 'back'), (D, (1, 0, 0))], P(t))[:, 0]) * ramp(t, 0, .55)); jl = lambda t: spring(t, 1.25, 1, 9, 9)
o = {'hips': dict(move=lambda t: H(Z1(t), -.10 * sl(0)(t), -.02 * sl(0)(t)), rot=lambda t: H(7 * sl(.05)(t) + jl(t), Z1(t), Z1(t))), 'chest': dict(rot=lambda t: H(24 * sl(.25)(t) + 1.5 * jl(t), Z1(t), 2 * sl(.25)(t))), 'head': dict(rot=lambda t: H(28 * sl(.7)(t) + 3 * jl(t), 24 * tw(t, 3.1, 1.2), 5 * sl(.7)(t)))}
for k, d in (('L', .4), ('R', .52)): o.update(g.limb(k, lambda t, d=d: H(-30 * sl(d)(t), Z1(t), 4 * sl(d)(t)), lambda t, d=d: -6 * sl(d)(t) + 40 * bump(t, 2.5 + d, .9), lambda t, d=d: H(16 * sl(d)(t) + 14 * tw(t, 2.6 + d, .8), Z1(t), Z1(t))))
g.b.clip('Boot Up', D, o, glow=[(0, 1), (.4, .05), (1.2, .04), (1.25, 1.2), (1.32, .1), (1.45, 1.4), (1.52, .3), (2.3, 1.0), (2.75, 1.7), (3.4, 1), (4.6, 1)], sound='charge', soundAt=1.2)
m.order('Idle', 'Walk', 'Run', 'Jump', 'Wave', 'Look Around', 'Bow', 'Dance Step', 'Boot Up', 'Joint Test')
m.check(); [slide(m, c, ['foot.L', 'foot.R']) for c in ('Walk', 'Run')]; m.save(); report('t01_testbot', ['new knees, ankles and wrists (shells were already separate)', 'planted feet'], m.clips())
