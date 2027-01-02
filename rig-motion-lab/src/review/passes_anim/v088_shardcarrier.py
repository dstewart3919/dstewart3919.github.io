"""Shard Carrier: four craft leave the lit pods, fly a circuit and come home; blast shutters drop over the bays; dishes and point defence turrets track."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v088_shardcarrier')
for i, z in enumerate((-11.5, -19.4)): s.free(f'craft{i}', [[17.9, 7.6, z - 2.3], [23.8, 10.5, z + 2.3]], (21.3, 9, z))
s.free('dish', [[1.2, 24.9, -6], [5.2, 27.6, -2]], (3.2, 25.4, -4))
for n, (x, z, y) in zip(('mid', 'aft', 'bow'), ((9.4, -1, 21.2), (10.2, -30, 21.6), (5.4, 21, 18.6))): s.turret(n, (x, y, z), .95, fwd=(0, 0, 1 if z > -20 else -1))
SK = s.free('skidF', [[5, -.05, .4], [8.2, 2.9, 7.6]], (6.6, 2.8, 4)) + s.free('skidR', [[5, -.05, -27.6], [8.2, 2.9, -20.4]], (6.6, 2.8, -24))
DN = (1.25, 2.7, 4.15, 5.6, 7.05)
for i in range(5):                                                                  # shutter slats stacked over the pod ceiling
    x = 23.7 - i * .32
    for sf, g in (('.L', 1), ('.R', -1)): s.bone(f'slat{i}{sf}', 'body', [g * x, 15.5, -15.5])
    s.box([x, 15.54, -15.5], [.24, 1.48, 15.7], bev=.05, bone=f'slat{i}.L', mirror=True, color=(.05, .09, .22) if i % 2 else (.42, .415, .4), rough=.5, metal=.4)
    for q in (-5.2, 0, 5.2): s.box([x + .1, 15.54, -15.5 + q], [.16, 1., .5], bev=.03, bone=f'slat{i}.L', mirror=True, color=(.12, .12, .13), rough=.5, metal=.6)
s.flash(); s.bolts(4, (.1, .4, 1.), L=2.4, r=.18)
dish = lambda dur, a=30, tl=24: {'dish.L': dict(rot=lambda t: np.c_[tl * np.ones(len(t)), 0 * t, 0 * t] * np.clip(ramp(t, 0, 1.5) - ramp(t, dur - 1.5, dur), 0, 1) + wave(t, dur, a) * Y), 'dish.R': dict(rot=lambda t: np.c_[tl * .8 * np.ones(len(t)), 0 * t, 0 * t] * np.clip(ramp(t, .4, 2.2) - ramp(t, dur - 1.9, dur - .2), 0, 1) + wave(t, dur, -a) * Y)}
s.play('Idle', 14, {**dish(14, 50), **{f'craft{i}{sf}': dict(move=lambda t, i=i: wave(t, 3.5, .06, i * .3) * Y) for i in (0, 1) for sf in ('.L', '.R')}, **s.gunnery(14, {'mid.L': dict(aim=[(2, 0, 0), (4, 46, 5), (7, 46, 5), (9.6, 0, 0)]), 'bow.R': dict(aim=[(6, 0, 0), (8.4, -40, 4), (10.6, -40, 4), (13.4, 0, 0)])})}, power=[(0, .3), (7, .4), (14, .3)], glow=[(0, 1), (5, 1.08), (10, .94), (14, 1)])
# launch: each craft rises off the deck, slides out, turns with the ship, climbs in a wide turn and backs in again
from scipy.interpolate import PchipInterpolator as PI
W = [(0, 0, 0, 0, 0, 0), (.7, 0, .5, 0, 0, 0), (2., 9, .6, 0, 0, 0), (3.2, 14, 1.6, 6, -70, -16), (4.8, 14.6, 5, 21, -92, -4), (6.4, 9, 9, 26, -140, 24), (8, 15, 9, 14, -210, 26), (9.6, 17, 5, 1, -186, 8), (11, 13, 1.2, -1, -60, 6), (12.2, 9.4, .6, 0, 0, 0), (13.8, 0, .45, 0, 0, 0), (14.4, 0, 0, 0, 0, 0)]
Wt = A([w[0] for w in W]); Wp = PI(Wt, A([w[1:4] for w in W])); Wy = PI(Wt, A([w[4:] for w in W])); tr = {}
for i, sf, g, d in ((0, '.L', 1, .3), (0, '.R', -1, .9), (1, '.L', 1, 1.5), (1, '.R', -1, 2.1)):
    k = 1. if i == 0 else .8; tr[f'craft{i}{sf}'] = dict(move=lambda t, d=d, g=g, k=k, i=i: Wp(np.clip(t - d, 0, 14.4)) * [g * (1 if i == 0 else 1.), 1 + .3 * i, k], rot=lambda t, d=d, g=g: aa(Y, g * Wy(np.clip(t - d, 0, 14.4))[:, 0]) + 0)
    f = tr[f'craft{i}{sf}']; f['rot'] = lambda t, d=d, g=g: eul(Rot.from_euler('YX', np.c_[g * Wy(np.clip(t - d, 0, 14.4))[:, 0], g * Wy(np.clip(t - d, 0, 14.4))[:, 1]], degrees=True))
s.play('Launch Fighters', 17, {**tr, **dish(17, 40)}, loop=False, sound='whoosh', soundAt=1.4, power=.35, glow=[(0, 1), (.6, 1.6), (2, .9), (2.6, 1.5), (5, 1.05), (17, 1)])
tr = {}
for i in range(5):
    for sf, e in (('.L', 0), ('.R', .25)): v = 2.2; q = DN[4 - i]; a = .8 + e; tr[f'slat{i}{sf}'] = dict(move=[(a, O), (a + .35 + q / v, (0, -q, 0), 'in'), (a + .5 + q / v, (0, -q + .12, 0), 'out'), (a + .62 + q / v, (0, -q, 0)), (7.4 + e, (0, -q, 0)), (7.7 + e + q / 1.7, O)])
s.play('Blast Shutters', 13, {**tr, **s.gunnery(13, {'mid.L': dict(aim=[(.4, 0, 0), (2.4, 70, 8), (8, 70, 8), (10, 0, 0)]), 'mid.R': dict(aim=[(.6, 0, 0), (2.6, -70, 8), (8.2, -70, 8), (10.4, 0, 0)])})}, loop=False, sound='servo', soundAt=.8, power=.35, glow=[(0, 1), (.4, .5), (1, 1.4), (4, .7), (7.4, .7), (9.5, 1.2), (13, 1)])
# point defence: fast light bursts at crossing targets
P = {}
for n, q, a0, b0, d in (('bow.L', 1, 12, 74, 0), ('bow.R', -1, 20, 60, .5), ('mid.L', 1, 40, 104, .25), ('mid.R', -1, 34, 96, .8), ('aft.L', 1, 164, 104, .4), ('aft.R', -1, 160, 112, 1.)):
    f = [2 + d + j * .27 for j in range(6)] + [5.4 + d * .6 + j * .24 for j in range(5)]; P[n] = dict(aim=[(.1 + d * .2, q * (0 if n[:3] != 'aft' else 180), 0), (1.5 + d * .3, q * a0, 14), (3.9 + d, q * b0, 20), (5.2 + d * .5, q * (a0 + b0) / 2, 9), (7, q * a0, 24)], fire=f, rec=.25)
s.play('Point Defence', 9.5, s.gunnery(9.5, P, ret=.2), loop=False, sound='zap', soundAt=2, power=.4, glow=[(0, 1), (2, 1.3), (7, 1.3), (9.5, 1)])
H = [(0, 0), (2.4, 0), (3.4, .6), (8, 14), (10, 14.6), (14.4, .8), (15.4, .05, 'out'), (16, .22), (17, 0)]
tr = s.fly(17.5, H, lean=.6, roll=.7); tr.update(s.legs(SK, 17.5, H, [(0, 0), (4.2, 0), (5.8, 1.9), (10.4, 1.9), (12.2, 0)], .6)); tr.update(dish(17.5, 20))
s.play('Take Off And Landing', 17.5, tr, loop=False, sound='engine', soundAt=.4, power=[(0, .3), (1.4, .8), (2.8, 1.8), (6, 2), (8.6, 1), (11, .8), (13.6, 1.6), (15.4, 1.1), (16.6, .3), (17.5, .3)], glow=[(0, 1), (2.6, 1.4), (8, 1.1), (17.5, 1)])
s.play('Cruise', 12, {**dish(12, 26), **{n: dict(move=hold(Y * 1.9)) for n in SK}, 'root': dict(move=lambda t: (8 + wave(t, 12, .6)) * Y), 'body': dict(rot=lambda t: wave(t, 12, 1.1) * Z + wave(t, 6, .4, .2) * X + wave(t, 12, .5, .3) * Y)}, power=[(0, 1.4), (6, 1.6), (12, 1.4)])
s.order('Display', 'Idle', 'Launch Fighters', 'Blast Shutters', 'Point Defence', 'Take Off And Landing', 'Cruise'); s.done()
