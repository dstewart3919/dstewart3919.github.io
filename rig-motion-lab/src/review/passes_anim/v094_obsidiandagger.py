"""Obsidian Dagger: hovers. Wings hinge twice (flex, fold), rudders steer, six turrets strafe; the roll is flown with folded wings."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v094_obsidiandagger')
h1, h2 = A([22, 1.5, -17]), A([30.5, 1.9, -23]); a1, a2 = unit([-2., 0, 17]), unit([-1., 0, 12])
s.free('wing', lambda P: P[:, 0] > 20.4, h1, both=True); s.free('tip', lambda P: P[:, 0] > 29.4, h2, parent='wing')
for q, sf in ((1, '.L'), (-1, '.R')):
    s.split('tip' + sf, lambda P: P[:, 0] * q > 29.9); s.split('wing' + sf, lambda P: P[:, 0] * q > 20.9)
ZZ = ((39, (.2, .9, .6)), (28, (3.6, 3.6, .8)), (14, (8, 6, 1)), (13.9, (8.4, 6.5, 1)), (0, (13, 8, 1.1)), (-12, (16, 8.6, 1.2)), (-12.1, (15, 7.9, 1.2)), (-24, (15.4, 7.2, 1.2)), (-30, (12.6, 6, 1.2)))
def top(x, z): zs = [q[0] for q in ZZ][::-1]; w, yt, ye = [np.interp(z, zs, [q[1][i] for q in ZZ][::-1]) for i in range(3)]; return np.interp(x / w, [0, .16, .42, 1], [yt, yt - .25, ye + (yt - ye) * .52, ye + .5])
for i, z in enumerate((22, 9)): s.turret(f'nose{i}', (0, np.interp(z, [9, 22], [6.9, 4.9]), z), .9)
for i, (x, z) in enumerate(((8.6, -1), (9.6, -14))): s.turret(f'side{i}', (x, top(x, z) + .3, z), 1.)
s.flash(); s.bolts(5, (.35, .06, 1.), L=3.2, r=.2, k=2.6)
def wings(f, lag=.12):
    """f(t): degrees up for both wings, or a pair of functions; the tips follow late and a little further."""
    fl, fr = f if isinstance(f, tuple) else (f, f)
    return {n + sf: dict(rot=lambda t, g=g, a=a, k=k, d=d, q=q: aa(a * [q, 1, 1], q * k * np.asarray(g(np.maximum(t - d, 0) if not callable(getattr(g, 'wrap', None)) else g.wrap(t - d))).ravel())) for n, a, k, d in (('wing', a1, 1, 0), ('tip', a2, .8, lag)) for sf, g, q in (('.L', fl, 1), ('.R', fr, -1))}
def loop(g, D): f = lambda t: g(np.mod(t, D)); f.wrap = f; return f
rud = lambda f: {'rudder.L': dict(rot=lambda t: f(t) * Y), 'rudder.R': dict(rot=lambda t: f(t) * Y)}
B = 4.; up = lambda K: dict(move=lambda t: (B + val(K, t)) * Y)
hov = lambda t, D: (B + wave(t, D, .45) + wave(t, D / 2, .12, .2)) * Y
s.play('Idle', 8, {'root': dict(move=lambda t: hov(t, 8)), 'body': dict(rot=lambda t: wave(t, 8, .7, .3) * X + wave(t, 8, 1.1, .1) * Z), **wings(loop(lambda t: wave(t, 8, 1.6, .55), 8), .5), **rud(lambda t: wave(t, 4, 2) + wave(t, 8, 3, .2)), **s.gunnery(8, {'nose1': dict(aim=[(1, 0, 0), (2.6, 32, 3), (4, 32, 3), (6, -20, 2), (7.6, 0, 0)])})}, power=[(0, .4), (4, .55), (8, .4)], glow=[(0, 1), (2.4, 1.25), (4.8, .9), (8, 1)])
s.play('Cruise', 6, {'root': dict(move=lambda t: (B + 3 + wave(t, 6, .5)) * Y), 'body': dict(rot=lambda t: X * 1.5 + wave(t, 6, .6, .2) * X + wave(t, 6, 1.8) * Z), **wings(loop(lambda t: 2.5 + wave(t, 3, 1.1, .2) + wave(t, 6, 1, .5), 6), .25), **rud(lambda t: wave(t, 6, -4, .06))}, power=[(0, 1.4), (3, 1.65), (6, 1.4)], glow=1.1)
# into the turn: rudders first, then the roll, the nose, the outer wing loads up; then the other way
bk = lambda t, d=0: np.sin(2 * np.pi * (t - d) / 9)[:, None] * (1 + .25 * np.cos(4 * np.pi * (t - d) / 9)[:, None])
s.play('Bank Turn', 9, {'root': dict(move=lambda t: (B + 9 + 2 * np.abs(bk(t)) ** 2 * 1.) * Y + bk(t) * 4 * X), 'body': dict(rot=lambda t: -bk(t) * 27 * Z + bk(t, .25) * 13 * Y - np.abs(bk(t)) ** 2 * 5 * X), **wings((loop(lambda t: 3 - 6 * bk(t)[:, 0], 9), loop(lambda t: 3 + 6 * bk(t)[:, 0], 9)), .3), **rud(lambda t: -bk(t, -.35) * 15)}, power=[(0, 1.3), (2.2, 1.8), (4.5, 1.3), (6.7, 1.8), (9, 1.3)], glow=1.15)
z0 = [(0, 0), (1, -2.4), (1.5, -3), (2.5, 14, 'in'), (3.4, 17, 'out'), (6.4, 0)]
s.play('Boost', 7, {'root': dict(move=lambda t: (B + val([(0, 0), (1.4, .6), (3, 3), (6.6, 0)], t)) * Y + val(z0, t) * Z), 'body': dict(rot=lambda t: keys([(0, O), (1.3, (2.2, 0, 0)), (2.1, (-5, 0, 0)), (3.4, (-2, 0, 0)), (4.4, (2.4, 0, 0)), (6.6, O)], t) + noise(t, 7, .35, 2, 20) * pulse(t, 1.2, 3.4, .5, .6) * A([1, .3, 1.])), **wings(lambda t: keys([(0, O), (1.2, (4, 0, 0)), (1.8, (-9, 0, 0), 'out'), (3.4, (-6, 0, 0)), (4.4, (5, 0, 0)), (6.6, O)], t)[:, 0], .15), **rud(lambda t: noise(t, 7, 2, 4, 9) * pulse(t, 1.4, 5, .5, 1))}, loop=False, sound='jet', soundAt=1.5, power=[(0, .5), (1.2, .9), (1.45, .4), (1.7, 2), (3.2, 2), (4.2, .7), (7, .5)], glow=[(0, 1), (1.4, .6), (1.7, 2.6), (3.2, 1.8), (4.6, .9), (7, 1)])
s.play('Barrel Roll', 6.5, {'root': dict(move=lambda t: (B + val([(0, 0), (.5, -.6), (2., 20.5), (3.8, 21), (6.1, 0)], t)) * Y), 'body': dict(rot=lambda t: val([(1.3, 0), (1.8, -10), (3.7, 372), (4.3, 357, 'out'), (4.9, 360)], t) * Z + keys([(0, O), (1.2, (-6, 0, 0)), (2.4, (-1, 0, 0)), (4.4, (4, 0, 0)), (6, O)], t)), **wings(lambda t: val([(.2, 0), (1.7, 84), (3.7, 84), (5.2, -3), (6, 0)], t)[:, 0], .08), **rud(lambda t: keys([(1.2, O), (1.7, (16, 0, 0)), (3.4, (16, 0, 0)), (4, (-10, 0, 0)), (4.8, O)], t)[:, :1])}, loop=False, sound='whoosh', soundAt=1.8, power=[(0, .5), (1.2, 1.6), (3.6, 1.8), (5, .8), (6.5, .5)], glow=[(0, 1), (2, 1.6), (4, 1.4), (6.5, 1)])
s.play('Wings Fold', 9, {'root': dict(move=lambda t: hov(t, 9) - val([(0, 0), (1.6, .5), (2.4, 0), (6, 0), (7, -.4), (8, 0)], t) * Y), 'body': dict(rot=lambda t: spring(t, 2.7, .8, .8, 1.5) * X + spring(t, 7.6, .7, .8, 1.5) * X), **wings(lambda t: val([(.3, 0), (.7, -4), (2.6, 82, 'back'), (5.4, 82), (7.5, -3), (8.2, 0)], t)[:, 0], .45), **rud(lambda t: keys([(1, O), (2, (22, 0, 0)), (6, (22, 0, 0)), (7.4, O)], t)[:, :1] * 0)}, loop=False, sound='servo', soundAt=.5, power=[(0, .5), (2, .25), (6, .25), (7.4, .7), (9, .5)], glow=[(0, 1), (2.6, .35), (5.4, .35), (7.6, 1.5), (9, 1)])
P = {'nose0': dict(aim=[(.2, 0, 0), (1.1, -18, -2), (3.4, 20, -3), (5.4, -14, -2)], fire=[1.3 + .3 * i for i in range(7)] + [4.1 + .28 * i for i in range(4)], rec=.3), 'nose1': dict(aim=[(.3, 0, 0), (1.3, 14, 2), (3.4, -22, 1), (5.4, 12, 1)], fire=[1.45 + .3 * i for i in range(7)] + [4.24 + .28 * i for i in range(4)], rec=.3)}
for i in range(2):
    for sf, q in (('.L', 1), ('.R', -1)): P[f'side{i}{sf}'] = dict(aim=[(.2, 0, 0), (1.4, q * (40 + 30 * i), 1), (3.4, q * (62 + 30 * i), -1), (5.4, q * (30 + 30 * i), 2)], fire=[1.6 + .5 * j + .25 * i + (.12 if q < 0 else 0) for j in range(7)], rec=.3)
s.play('Strafing Run', 7, {**s.gunnery(7, P, ret=.18), 'root': dict(move=lambda t: (B + val([(0, 0), (1.4, 3.4), (3.8, .6), (6.4, 0)], t)) * Y), 'body': dict(rot=lambda t: keys([(0, O), (.9, (-2.5, 0, 0)), (2, (5, 0, 5)), (3.4, (5, 0, -6)), (4.8, (-3, 0, 2)), (6.4, O)], t)), **wings(lambda t: noise(t, 7, 1.4, 6, 5)[:, 0] * ramp(t, 0, .6)[:, 0] * (1 - ramp(t, 6, 7))[:, 0]), **rud(lambda t: keys([(1, O), (2, (-9, 0, 0)), (3.4, (10, 0, 0)), (4.8, (-4, 0, 0)), (6.4, O)], t)[:, :1])}, loop=False, sound='zap', soundAt=1.3, power=[(0, .5), (1, 1.4), (4, 1.5), (7, .5)], glow=[(0, 1), (1.3, 1.5), (5, 1.5), (7, 1)])
s.order('Display', 'Idle', 'Cruise', 'Bank Turn', 'Boost', 'Barrel Roll', 'Wings Fold', 'Strafing Run'); s.done(runs=True)
