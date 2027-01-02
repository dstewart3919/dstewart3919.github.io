from _heroes_people import *
# third-party figure: the mesh and its dances stay as they are; only clips are added or repaired
M = 'mixamorig:'
def fig(base): return People(m, hips=M + 'Hips', spine=[M + 'Spine', M + 'Spine1', M + 'Spine2'], neck=M + 'Neck', head=M + 'Head', arm=M + '%sArm', fore=M + '%sForeArm', hand=M + '%sHand', leg=(M + '%sUpLeg', M + '%sLeg', M + '%sFoot', M + '%sToeBase'), sides=('Left', 'Right'), base=base)
m = Anim('xbot'); g = fig(('Idle', 0)); sad = fig(('Sad pose', 0)); snk = fig(('Sneak pose', 0))
# finger curl for a fist: about the axis across the palm, worked out from the resting T pose (palms down, fingers along x)
def fist(b, k, f):
    s = 1 if k == 'L' else -1; o = {}
    for n in ('Index', 'Middle', 'Ring', 'Pinky'):
        for j in (1, 2, 3): bn = f"{M}{'Left' if k == 'L' else 'Right'}Hand{n}{j}"; pa = b.pa[bn]; ax = b.B[pa] @ np.array([0, 0, -s]); o[bn] = dict(rot=(lambda ax, j: lambda t: Rt.from_rotvec(ax * f(t) * np.radians([62, 70, 45][j - 1])).as_euler('YXZ', degrees=True)[:, [1, 0, 2]])(ax, j))
    return o
def src(name, s): next(a for a in m.J['animations'] if a['name'] == name)['extras']['source'] = s
def ground_speed(name):
    a = next(a for a in m.J['animations'] if a['name'] == name); dur = max(m._val(s['input']).max() for s in a['samplers']); v = []; e = 1 / 120
    for t in np.linspace(0, dur - e, 60):
        W0, W1 = m.pose(a, t), m.pose(a, t + e); f = min((W0[g.b.idx[M + s + 'ToeBase']][1, 3], s) for s in ('Left', 'Right')); q = g.b.idx[M + f[1] + 'ToeBase']; v.append((f[0], (W0[q][2, 3] - W1[q][2, 3]) / e))
    v = np.array(v); lo = v[:, 0].min(); return float(np.median(v[v[:, 0] < lo + .02, 1]))
for n in ('Walk', 'Run'): v = ground_speed(n); next(a for a in m.J['animations'] if a['name'] == n)['extras']['speed'] = round(v, 2); print(n, 'ground speed', round(v, 2))
# sad: long breaths, the weight sinks from one hip to the other, a sigh, the head shakes a little
D = 9.0; sf = lambda t: _c(np.tanh(2 * np.sin(2 * np.pi * P(t) / D)) / .964); br = lambda t: _c(np.sin(2 * np.pi * P(t) / 4.5 - .6)); sigh = lambda t: bump(t, 3.0, 3.2); no = lambda t: _c(np.sin(2 * np.pi * (P(t) - 6.4) / 1.1)) * pulse(t, 6.4, 8.6, .4, .8)
o = {M + 'Hips': dict(move=lambda t: H(.020 * sf(t), -.012 - .006 * sf(t) ** 2 - .008 * sigh(P(t) - .8), Z1(t)), rot=lambda t: H(.6 * br(t), 2.2 * sf(t), 1.8 * sf(t))), **sad.up(lambda t: -1.4 * br(t) - 4.5 * sigh(t) + 5 * sigh(P(t) - 1.3), lambda t: -2 * sf(P(t) - .2), lambda t: -2.6 * sf(P(t) - .1), lambda t: H(1.2 * br(P(t) - .3) - 4 * sigh(P(t) - .2) + 7 * sigh(P(t) - 1.5), 5 * no(t) + 1.5 * sf(t), 1.2 * sf(P(t) - .4)))}
for k, q in (('L', .1), ('R', .25)): o.update(sad.limb(k, lambda t, q=q: H(.8 * br(P(t) - q) + 1.5 * sf(P(t) - q), Z1(t), -.8 * br(t)), lambda t, q=q: 1.5 * br(P(t) - q - .2) + 3 * sigh(P(t) - 1.4), None))
sad.b.clip('Sad pose', D, o, loop=True); src('Sad pose', 'Xbot.glb (built in) held pose; breathing and weight shift keyed for the Lab')
# sneak: holds low, listens, sways over its feet and looks to both sides
D = 6.0; lk = lambda t: sm([(0, 0), (.5, .2), (1.2, 1), (2.2, .95), (3.0, -.8), (4.2, -.85), (5.1, 0), (6, 0)], t); br = lambda t: wave(t, 2.0)
o = {M + 'Hips': dict(move=lambda t: H(.020 * wave(t, 6, 1, .05), -.012 + .008 * wave(t, 3) + .004 * br(t), .014 * wave(t, 6, 1, .3)), rot=lambda t: H(1.2 * wave(t, 6, 1, .2), 3 * lk(P(t) - .25), Z1(t))), **snk.up(lambda t: 1.3 * br(P(t) - .1) + 2 * wave(t, 6, 1, .4), lambda t: 9 * lk(P(t) - .15), None, lambda t: H(-1.5 * br(P(t) - .2), 24 * lk(t), 3 * lk(t)))}
for k, q in (('L', .1), ('R', .4)): o.update(snk.limb(k, lambda t, q=q: H(2 * wave(P(t) - q, 3), Z1(t), 1.5 * br(P(t) - q)), lambda t, q=q: 2.5 * wave(P(t) - q - .2, 3), lambda t, q=q: H(4 * wave(P(t) - q - .4, 3), Z1(t), Z1(t))))
snk.b.clip('Sneak pose', D, o, loop=True); src('Sneak pose', 'Xbot.glb (built in) held pose; breathing and look-round keyed for the Lab')
MADE = 'keyed for the Lab on the idle stance'
# crouch walk: long low steps, elbows in, hands ready
def more(T, c, mid):
    o = {}
    for k, q, s in (('L', 0, 1), ('R', .5, -1)): o.update(g.limb(k, lambda t, q=q: H(-26 + c(t, 13, q + .04), Z1(t), 5 + c(t, 2, q)), lambda t, q=q: 66 + c(t, 9, q + .5), None)); o.update(fist(g.b, k, lambda t: .45 + 0 * P(t)[:, None]))
    return o
g.walk('Crouch Walk', 1.24, 1.15, .62, .11, off=42, strike=-7, bob=.016, sway=.03, yaw=9, roll=3, lean=30, drop=.23, head=2, more=more, width=.03); src('Crouch Walk', MADE)
# duck and weave: guard up, dips under to one side, comes up on the other, a small counter hop back to centre
D = 2.4; gd = lambda t: pulse(t, .02, 2.38, .32, .55); wx = lambda t: sm([(0, 0), (.3, .15), (.62, 1), (1.0, .1), (1.38, -1), (1.65, -.85), (2.05, 0), (2.4, 0)], t); dp = lambda t: sm([(0, 0), (.3, .25), (.52, .55), (.98, 1.05), (1.38, .35), (1.7, .3), (2.1, 0), (2.4, 0)], t)
o = {M + 'Hips': dict(move=lambda t: H(.15 * wx(t), -.26 * dp(t) - .03 * gd(t), -.03 * gd(t)), rot=lambda t: H(10 * dp(t), -14 * gd(t) - 8 * wx(t), 3 * wx(t))), **g.up(lambda t: 26 * dp(t) + 5 * gd(t), lambda t: -10 * wx(P(t) - .05), lambda t: -26 * wx(P(t) - .02), lambda t: H(-22 * dp(t), 14 * gd(t) + 12 * wx(t), 12 * wx(P(t) - .05)))}
for k in 'LR': o.update(fist(g.b, k, lambda t: gd(t)))
hd = lambda s, z, y: dict(at=lambda t: np.array([s * .13, y, z]) + H(0 * dp(t), .02 * dp(t), 0 * dp(t)), w=lambda t: gd(t), pole=(s * .8, -1, .1))
g.b.clip('Duck and Weave', D, o, dict(L=dict(pos=lambda t: H(.05 * gd(t), .05 * bump(t, .02, .3) + .04 * bump(t, 1.85, .4), .14 * gd(t))), R=dict(pos=lambda t: H(-.06 * gd(t), .05 * bump(t, .12, .3) + .04 * bump(t, 1.95, .4), -.12 * gd(t)), pitch=lambda t: 22 * gd(t) + 10 * wx(t).clip(0))), hands=dict(L=hd(1, .33, 1.44), R=hd(-1, .24, 1.45)), sound='whoosh', soundAt=.45); src('Duck and Weave', MADE)
# victory: gathers, throws one fist up on a hop, pumps it twice, and the arms open to the crowd
D = 4.2; ga = lambda t: sm([(0, 0), (.45, 1), (.6, .95), (.8, -.12), (1.4, 0), (4.2, 0)], t); up = lambda t: sm([(0, 0), (.5, 0), (.82, 1.06), (1.0, 1), (2.2, 1), (2.7, 0), (4.2, 0)], t); pm = lambda t: bump(t, 1.2, .42) + bump(t, 1.68, .42); op = lambda t: sm([(0, 0), (2.2, 0), (2.75, 1.05), (2.95, 1), (3.4, .97), (4.0, 0), (4.2, 0)], t); hop = lambda t: _c(.13 * 4 * np.clip((P(t) - .68) / .34, 0, 1) * (1 - np.clip((P(t) - .68) / .34, 0, 1)))
la = lambda t: spring(t, 1.02, 1, 3, 7)
o = {M + 'Hips': dict(move=lambda t: H(Z1(t), -.13 * ga(t).clip(0) + hop(t) - .06 * la(t) - .025 * pm(t) - .012 * (up(t) + op(t)).clip(0), Z1(t)), rot=lambda t: H(5 * ga(t), 10 * ga(t) - 6 * up(t), 2 * up(t))), **g.up(lambda t: 20 * ga(t) - 9 * up(t) + 7 * pm(t) - 8 * op(t), lambda t: 16 * ga(t) - 12 * up(t), lambda t: 6 * up(t), lambda t: H(8 * ga(t) - 14 * up(t) - 8 * op(t) + 4 * pm(P(t) - .06), 8 * up(t), Z1(t)))}
o.update(g.limb('L', lambda t: H(12 * ga(t) - 10 * op(t), Z1(t), 16 * up(t) + 58 * op(P(t) - .04)), lambda t: 30 * ga(t) + 62 * up(t) + 24 * op(P(t) - .06), lambda t: H(Z1(t), Z1(t), 10 * op(P(t) - .15)))); o.update(g.limb('R', lambda t: H(-10 * op(t), Z1(t), 58 * op(P(t) - .06)), lambda t: 24 * op(P(t) - .08), None)); o.update(fist(g.b, 'R', lambda t: (ga(t).clip(0) + up(t)).clip(0, 1))); o.update(fist(g.b, 'L', lambda t: .8 * (ga(t).clip(0) + up(t)).clip(0, 1)))
at = lambda t: keys([(0, (-.3, .95, .1)), (.45, (-.24, 1.12, .22)), (.62, (-.22, 1.2, .24)), (.84, (-.24, 1.98, .10), 'in'), (1.2, (-.24, 1.96, .08)), (1.41, (-.26, 1.70, .14)), (1.64, (-.24, 1.97, .08)), (1.89, (-.26, 1.70, .14)), (2.12, (-.24, 1.96, .08)), (2.7, (-.5, 1.3, .1))], P(t))
fh = {k: dict(pos=lambda t: hop(t) * Y, pitch=lambda t: sm([(0, 0), (.55, 0), (.68, 30), (.85, 30), (1.02, 4), (1.1, 0), (4.2, 0)], t)) for k in 'LR'}
g.b.clip('Victory', D, o, fh, hands=dict(R=dict(at=at, w=lambda t: np.clip(ramp(t, .05, .4) - ramp(t, 2.15, 2.7), 0, 1), pole=(-1, -.4, .15))), sound='whoosh', soundAt=.7); src('Victory', MADE)
m.check(only=['Sad pose', 'Sneak pose', 'Crouch Walk', 'Duck and Weave', 'Victory', 'Walk', 'Run', 'Jump']); m.save(); report('xbot', ['clips only, mesh untouched'], ['Sad pose (breathes, shifts weight, sighs)', 'Sneak pose (breathes, looks round)', 'Crouch Walk', 'Duck and Weave', 'Victory', 'Walk and Run: ground now runs at the feet\'s own speed', 'kept: Jump, Agree, Head shake, Idle and all dances'], ['Run has a small loop step in the original clip'])
