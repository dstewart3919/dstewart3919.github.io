"""Spear of Orion: the spear tip splits like a beak, an emitter glows in it and one long lance leaves; six radiator blocks slide out to cool."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v090_spearoforion')
s.free('tip.up', lambda P: (P[:, 2] > 31.9) & (P[:, 1] > 13.97), (0, 14.9, 32), lo=lambda c: c[:, 1] > 14.0); s.free('tip.low', lambda P: (P[:, 2] > 31.9) & (P[:, 1] < 14.03), (0, 13., 32))
s.split('tip.up', lambda P: (P[:, 2] > 31.9) & (P[:, 1] > 13.95), lambda c: c[:, 2] > 32.1); s.split('tip.low', lambda P: P[:, 2] > 31.9, lambda c: c[:, 2] > 32.1)
RD = []
for i, z in enumerate((-14, -20, -26)): RD += s.free(f'rad{i}', [[7.8, 11.4, z - 2.5], [11, 16.6, z + 2.5]], (9.2, 13.8, z))
for i, (x, z, y) in enumerate(((4.4, 4, 17.1), (5.4, -7, 17.6))): s.turret(f'gun{i}', (x, y, z), .7)
SK = s.free('skid', [[-2.3, -.1, -28.1], [2.3, 1.6, -18.9]], (0, 1.4, -23.5))
sec = [(0, 15.2), (.37, 15.1), (1.2, 14.6), (1.65, 14.2), (1.5, 13.9), (1.0, 13.2), (.3, 12.45)]; k = lambda x, y: [x * .93, 13.95 + (y - 13.95) * .93, 31.9]
s.plate([k(x, y) for x, y in sec] + [k(-x, y) for x, y in sec[:0:-1]], .2, bone='body', color=(.04, .042, .05), rough=.4, metal=.8)
s.lathe([0, 14, 31.9], [0, 14, 36.6], [(0, .34), (.3, .3), (.34, .2), (.8, .12), (1, .02)], segs=12, bone='body', color=(.1, .3, .7), rough=.3, metal=0, glow=(.3, .7, 1.), wear=0)
for i, z in enumerate((-14, -20, -26)): 
    s.box([8.95, 13.8, z], [.9, 2.6, 3.], bev=.05, bone='body', mirror=True, color=(.08, .3, .6), rough=.5, metal=0, glow=(.2, .6, 1.), wear=0)
    for q in (-1.2, 1.2): s.cyl([6.6, 13.8, z + q], [9., 13.8, z + q], .22, segs=10, bone=f'rad{i}.L', mirror=True, color=(.4, .4, .42), rough=.3, metal=.9)
s.flash(); s.bolts(3, (.08, .4, 1.), L=2.4, r=.16); s.beam((0, 14, -8), 30, .42, (.1, .45, 1.), 2.8)
s.play('Idle', 12, {**s.gunnery(12, {'gun0.L': dict(aim=[(1, 0, 0), (3.4, 50, 5), (5, 50, 5), (8, 0, 0)]), 'gun1.R': dict(aim=[(5, 0, 0), (7.4, -64, 6), (9, -64, 6), (11.6, 0, 0)])}), **{n: dict(move=lambda t, i=i, g=(1 if n[-1] == 'L' else -1): g * .22 * (1 - np.cos(2 * np.pi * (t / 6 + i * .13)))[:, None] * X - g * .22 * (1 - np.cos(2 * np.pi * i * .13)) * X * 0) for i, n in enumerate(RD)}}, power=[(0, .3), (6, .4), (12, .3)], glow=[(0, 1), (3, 1.12), (6, 1), (9, 1.12), (12, 1)])
F = 4.2; J = lambda a: [(.6, O), (2.2, (a, 0, 0), 'back'), (F, (a, 0, 0)), (F + .06, (a * 1.35, 0, 0), 'out'), (F + .5, (a, 0, 0)), (6.6, (a, 0, 0)), (7.8, (a * .08, 0, 0), 'in'), (8.0, O, 'out')]
hit = lambda t: spring(t, F, 1, .7, 1.8)
s.play('Orion Lance', 9.5, {'tip.up': dict(rot=J(-19)), 'tip.low': dict(rot=J(16)), **s.beamed(F, 34, .6), **s.shots([(F, A([0, 14, 37.4]), Z, 1.1)]), **{n: dict(move=[(F + .5 + .07 * i, O), (F + 1. + .07 * i, ((1.9 if n[-1] == 'L' else -1.9), 0, 0), 'snap'), (7.6, ((1.9 if n[-1] == 'L' else -1.9), 0, 0)), (9, O)]) for i, n in enumerate(RD)}, 'body': dict(move=lambda t: -Z * hit(t) * 1.6 + noise(t, 9.5, .05, 3, 9) * pulse(t, 2, F, 2, .05) * Y, rot=lambda t: -X * np.maximum(hit(t), 0) * .4)}, loop=False, sound='zap', soundAt=F, glow=[(0, 1), (1, .5), (2.4, .9), (4, 2.8), (4.3, 3), (5, .5), (6, 1.5), (8, 1.1), (9.5, 1)], power=[(0, .4), (2, .15), (4.1, .05), (4.6, 1.2), (6, .5), (9.5, .4)])
s.play('Vent Heat', 9, {n: dict(move=[(.3 + .28 * i, O), (1.1 + .28 * i, ((2.2 if n[-1] == 'L' else -2.2), 0, 0), 'back'), (6 + .2 * i, ((2.2 if n[-1] == 'L' else -2.2), 0, 0)), (7.4 + .2 * i, O)], rot=[(1 + .28 * i, O), (2 + .28 * i, (0, 0, 7 if n[-1] == 'L' else -7)), (5.6 + .2 * i, (0, 0, 7 if n[-1] == 'L' else -7)), (6.2 + .2 * i, O)]) for i, n in enumerate(RD)}, loop=False, sound='hiss', soundAt=.6, glow=[(0, 1), (1.5, 2.1), (3, 1.9), (5.6, 1.1), (6.4, .7), (9, 1)], power=[(0, .4), (1, .15), (6, .15), (9, .4)])
P = {}
for i, n in enumerate(('gun0', 'gun1')):
    for sf, q in (('.L', 1), ('.R', -1)): P[n + sf] = dict(aim=[(.2 + i * .2, 0, 0), (1.6 + i * .2, q * (58 + 20 * i), 9), (3.4, q * (58 + 20 * i), 9), (4.6, q * (16 + 12 * i), 12), (6.4, q * (16 + 12 * i), 12)], fire=[2 + i * .3 + (.15 if q < 0 else 0) + j * .62 for j in range(2)] + [4.9 + i * .24 + (.12 if q < 0 else 0) + j * .5 for j in range(3)])
s.play('Deck Guns', 8, s.gunnery(8, P, ret=.35), loop=False, sound='zap', soundAt=2, power=.5)
# the tail sits on one skid: the nose comes up first, then the whole spear goes
H = [(0, 0), (2.2, 0), (3, .6), (6.4, 16), (8, 18), (9.6, 18), (14, .8), (15, .05, 'out'), (15.6, .2), (16.4, 0)]
tr = s.fly(17, H, lean=0, roll=1.2); b = tr['body']['rot']; tr['body']['rot'] = lambda t: b(t) + keys([(3.6, O), (5.4, (-10, 0, 0)), (6.6, (-13, 0, 0)), (8.4, (-2, 0, 0)), (10.6, (2.5, 0, 0)), (12.4, (-2.4, 0, 0)), (14, O)], t); tr['skid'] = dict(move=lambda t: (val([(0, 0), (3.6, 0), (5, 1.3), (9.8, 1.3), (11.6, 0)], t) - np.minimum(val(H, t), .6) * (1 - ramp(t, 3, 3.8) + ramp(t, 13, 14))) * Y)
s.play('Take Off And Landing', 17, tr, loop=False, sound='jet', soundAt=.8, power=[(0, .35), (1.4, .8), (2.6, 1.9), (5.6, 2), (7.6, 1), (10, .7), (13, 1.6), (15, 1.1), (16, .35), (17, .3)], glow=[(0, 1), (2.6, 1.5), (7, 1.1), (17, 1)])
s.play('Cruise', 10, {'skid': dict(move=hold(Y * 1.3)), 'root': dict(move=lambda t: (8 + wave(t, 10, .6)) * Y), 'body': dict(rot=lambda t: wave(t, 10, 1.6) * Z + wave(t, 5, .5, .2) * X - X + wave(t, 10, .7, .3) * Y), **{n: dict(move=lambda t, i=i, g=(1 if n[-1] == 'L' else -1): g * (.5 + wave(t, 5, .2, i / 6)) * X) for i, n in enumerate(RD)}}, power=[(0, 1.5), (5, 1.75), (10, 1.5)], glow=1.15)
s.order('Display', 'Idle', 'Orion Lance', 'Vent Heat', 'Deck Guns', 'Take Off And Landing', 'Cruise'); s.done()
