"""Aegis Command Ship: the command dome turns, four dishes nod, ten rim guns fire round the ring, a shield wave runs out, four legs fold."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v093_aegiscommandship'); SX = 35 / 39.6; pt = lambda r, y, t: A([r * np.sin(t) * SX, y, r * np.cos(t)]); N = np.linalg.norm
s.free('dome', lambda P: (N(P[:, [0, 2]], axis=1) < 10.3) & (P[:, 1] > 31.1), (0, 32, 0))
DS = []
for i, t in enumerate((.9, 2.2, 4.1, 5.4)):
    p = pt(19, 28, t); d = unit(A([p[0], 30, p[2]])); s.free(f'dish{i}', lambda P: (N(P - p - d * 1.2, axis=1) < 2.9) & ((P - p) @ d > -.45), p + d * .4, both=False, lo=lambda c: (c - p) @ d > .35); DS.append((f'dish{i}', unit(np.cross(Y, d)), t))
LG = []
for i, t in enumerate(np.pi / 4 * A([1, 3, 5, 7])):
    p = pt(24, 0, t); e = unit(p); s.free(f'leg{i}', lambda P: (N(P[:, [0, 2]] - (p + e * 1.6)[[0, 2]], axis=1) < 5.6) & (P[:, 1] < 8.6), p + [0, 7, 0], both=False, lo=lambda c: (c[:, 1] < 5.9) & (N(c[:, [0, 2]] - p[[0, 2]], axis=1) < 4), ext=lambda q: (q[:, 1] > .3) & (q[:, 0] < 6.3)); LG.append(f'leg{i}')
RG = []
for i in range(12):
    t = (i + .5) * np.pi / 6
    if abs(t - np.pi) < .4: continue
    p = pt(37.2, 15.4, t); e = unit(A([p[0] / SX ** 2, 0, p[2]])); f = A([e[2], 0, -e[0]]); s.free(f'rim{i}', lambda P: ((P - p) @ e > 2.45) & ((P - p) @ e < 6.5) & (np.abs((P - p) @ f) < 1.6) & (np.abs(P[:, 1] - p[1]) < .75), p + e * 2.2, both=False, ext=lambda q: q.max(1) > 1.5); RG.append((f'rim{i}', p, e, f))
s.flash(); s.bolts(5, (.15, 1., .7), L=2.6, r=.22, at=(0, 14, 0))
s.bone('wave', 'body', [0, 14.6, 0]); th = np.linspace(0, 2 * np.pi, 97)[:-1]; ring = lambda r, y: np.c_[r * np.sin(th) * SX, y + 0 * th, r * np.cos(th)]; V = np.vstack([ring(7.9, 14.6), ring(8, 14.75), ring(8.1, 14.6), ring(8, 14.45)]); n = 96; q = np.arange(n); F = []
for a in range(4): b = (a + 1) % 4; F += [np.c_[a * n + q, b * n + q, b * n + (q + 1) % n], np.c_[a * n + q, b * n + (q + 1) % n, a * n + (q + 1) % n]]
F = np.vstack(F)[:, ::-1]; s.add(V, F, bone='wave', mat=s.J['materials'].index(next(m for m in s.J['materials'] if m['name'] == 'Bolt')), color=(.08, .5, .35), wear=0)
dish = lambda f: {n: dict(rot=lambda t, i=i, ax=ax: eul(Rot.from_rotvec(np.radians(f(t, i)[:, 1:2]) * Y) * Rot.from_rotvec(np.radians(f(t, i)[:, :1]) * ax))) for i, (n, ax, _) in enumerate(DS)}
s.play('Idle', 18, {'dome': dict(rot=spin(1, 'y')), **dish(lambda t, i: np.c_[wave(t, 9, 9, i * .27)[:, 0], wave(t, 18, 30, i * .23)[:, 0]])}, power=[(0, .3), (9, .4), (18, .3)], glow=[(0, 1), (4.5, 1.1), (9, .95), (13.5, 1.08), (18, 1)])
step = [(0, 0), (.6, 0), (1.5, 58, 'back'), (2.6, 58), (3.6, 130, 'back'), (5, 130), (6, 250, 'back'), (7.4, 250), (8.8, 360, 'back')]
s.play('Command Scan', 10, {'dome': dict(rot=lambda t: val(step, t) * Y), **dish(lambda t, i: np.c_[(22 * pulse(t, .4 + .3 * i, 9.2, 1.2, 1.6) + pulse(t, 2, 8, 1, 1) * wave(t, 1.25, 1.2, i * .2))[:, 0], (pulse(t, 1, 9, 1.4, 1.4) * wave(t, 5, 40, i * .25))[:, 0]])}, loop=False, sound='servo', soundAt=.7, power=.4, glow=[(0, 1), (1.4, 1.5), (2.4, .9), (3.5, 1.6), (4.8, .9), (6, 1.7), (7.2, .9), (8.8, 1.3), (10, 1)])
tr, ev = {}, []
for i, (n, p, e, f) in enumerate(RG):
    fs = [1.6 + i * .16, 4. + (9 - i) * .16, 6.4 + (i % 2) * .16]; ax = unit(np.cross(Y, e)); tr[n] = dict(move=lambda t, fs=fs, e=e: -e * 1.1 * np.clip(sum(kick(t, v, .05, .7) for v in fs), 0, 1), rot=lambda t, ax=ax, i=i: aa(ax, -9 * pulse(t, .3 + .08 * i, 8 - .06 * i, .9, 1)[:, 0] + 3 * noise(t, 9, 1, i, 3)[:, 0] * pulse(t, .5, 8, 1, 1)[:, 0]))
    d = rotm(ax, -9) @ e; ev += [(v, p + e * 2.2 + d * 4.2 + f * (.85 if k % 2 else -.85), d, .4) for k, v in enumerate(fs)]
s.play('Ring Of Fire', 9, {**tr, **s.shots(ev), 'dome': dict(rot=[(1, O), (4, (0, 150, 0)), (4.2, (0, 150, 0)), (6.6, (0, 0, 0)), (9, O)]), 'body': dict(rot=lambda t: sum(aa(np.cross(e, Y), spring(t, v, .1, .7, 2)[:, 0]) for (n, p, e, f), i in zip(RG, range(10)) for v in (1.6 + i * .16, 4 + (9 - i) * .16)))}, loop=False, sound='zap', soundAt=1.6, power=.45, glow=[(0, 1), (1.4, 1.4), (6.8, 1.4), (9, 1)])
wv = lambda a: [(a, (1, 1, 1)), (a + .01, (3.2, 1, 3.2), 'hold'), (a + 1.1, (6.4, 1.6, 6.4), 'out'), (a + 1.4, (6.9, .02, 6.9), 'in'), (a + 1.41, (1, 1, 1), 'hold')]
s.play('Shield Pulse', 9, {'wave': dict(scale=wv(3.2) + wv(4.9) + wv(6.3)), 'dome': dict(move=[(.4, O), (2.6, (0, -1.1, 0)), (3.1, (0, -1.25, 0)), (3.3, (0, .7, 0), 'out'), (4, O), (4.8, (0, -.4, 0)), (4.95, (0, .3, 0), 'out'), (5.6, O)], rot=[(.4, O), (3.2, (0, 200, 0), 'in'), (8.4, (0, 360, 0), 'out')]), **dish(lambda t, i: np.c_[-14 * pulse(t, 1, 7.6, 1.4, 1.6)[:, 0], 0 * t]), 'body': dict(move=lambda t: (np.maximum(spring(t, 3.2, .5, .8, 1.6), 0) + np.maximum(spring(t, 4.9, .3, .8, 1.6), 0)) * Y)}, loop=False, sound='charge', soundAt=.6, power=[(0, .4), (3, .1), (3.3, 1.2), (5, .6), (9, .4)], glow=[(0, 1), (1, .5), (3, 1.9), (3.3, 2.6), (4.2, .9), (4.9, 2.2), (5.6, .9), (6.3, 1.9), (7.4, 1), (9, 1)])
H = [(0, 0), (2, 0), (3, .8), (6.6, 13), (9.6, 14), (13.4, 1.2), (14.6, .06, 'out'), (15.2, .3), (16, 0)]
tr = s.fly(16.5, H, lean=.15, roll=.3); tr.update(s.legs(LG, 16.5, H, [(0, 0), (3.8, 0), (5.6, 4.6), (9.8, 4.6), (11.8, 0)], .8)); b = tr['body']['rot']; w = lambda t: pulse(t, 3, 14.2, 3, 3); tr['body']['rot'] = lambda t: b(t) + w(t) * (wave(t, 4.4, 2.6) * X + wave(t, 4.4, 2.6, .25) * Z); tr['dome'] = dict(rot=lambda t: 720 * ramp(t, 1.4, 15.6) * Y)
s.play('Take Off And Landing', 16.5, tr, loop=False, sound='whoosh', soundAt=1.4, power=[(0, .3), (1.4, .9), (2.6, 1.8), (6, 1.8), (8.6, 1), (10.6, .8), (12.8, 1.5), (14.6, 1), (15.6, .3), (16.5, .3)], glow=[(0, 1), (2, 1.8), (4, 1.4), (9, 1.2), (13, 1.7), (16.5, 1)])
s.play('Cruise', 12, {'dome': dict(rot=spin(1, 'y')), **{n: dict(move=hold(Y * 4.6)) for n in LG}, 'root': dict(move=lambda t: (8 + wave(t, 6, .5)) * Y), 'body': dict(rot=lambda t: 2 * X + wave(t, 12, 1.8) * X + wave(t, 12, 1.8, .25) * Z), **dish(lambda t, i: np.c_[wave(t, 6, 6, i * .27)[:, 0], wave(t, 12, 20, i * .23)[:, 0]])}, power=[(0, 1.3), (6, 1.5), (12, 1.3)], glow=1.15)
s.order('Display', 'Idle', 'Command Scan', 'Ring Of Fire', 'Shield Pulse', 'Take Off And Landing', 'Cruise'); s.done()
