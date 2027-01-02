"""Ark of Helios: the bow collector turns and drinks light, dishes follow the sun, cargo ramps drop and crates come out, six feet fold."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v086_arkofhelios'); C = 17.2
s.free('collector', [[-4.2, 12.9, 29.4], [4.2, 21.5, 40.5]], (0, C, 34))
for i, z in enumerate((6, -16)): s.free(f'dish{i}', lambda P, z=z: (P[:, 0] > 8.2) & (P[:, 1] > 25.7) & (np.linalg.norm(P - [11, 28.6, z], axis=1) < 3.6), (9.9, C + 10.2, z), lo=lambda c: c[:, 0] + c[:, 1] > 37.2)
rs = np.random.RandomState(8); D = []
for i, z in enumerate((14, 6.4, -1.4, -9.4, -17.4)):
    w, h = 6 + rs.uniform(-.6, .8), 6.6 + rs.uniform(-1, 1); x, y = 9.8 + w * .53, 2.8 + h * .5; s.free(f'ramp{i}', [[x - .25, y - h * .25, z - 1.7], [x + .25, y + h * .25, z + 1.7]], (x, y - h * .25, z)); D.append((x, y, z, h))
    s.box([x - .03, y, z], [.36, h * .46, 3.1], bev=.02, bone='body', mirror=True, color=(.5, .27, .08), rough=.7, metal=0, glow=(.42, .2, .06), wear=0)
    for q in (-1, 0, 1): s.box([x - .02, y, z + q * 1.05], [.4, h * .47, .1], bev=.01, bone='body', mirror=True, color=(.05, .05, .05))
    if i % 2 == 0: s.bone(f'crate{i}.L', 'body', [x - 3, y - h * .25 + .9, z]); s.bone(f'crate{i}.R', 'body', [3 - x, y - h * .25 + .9, z]); s.box([x - 3, y - h * .25 + .95, z], [2., 1.6, 2.3], bev=.12, bone=f'crate{i}.L', mirror=True, color=(.42, .25, .06), rough=.5, metal=.3); s.box([x - 3, y - h * .25 + .95, z], [2.06, .3, 2.36], bev=.03, bone=f'crate{i}.L', mirror=True, color=(.1, .1, .1))
FT = []
for i, z in enumerate((11, -1.4, -14.6)): FT += s.free(f'foot{i}', [[4.9, -.05, z - 3], [10.7, 3.05, z + 3]], (7.8, 2.6, z))
mast = s.free('mast', [[-.5, 34.8, -14], [.5, 41, -12]], (0, 34.9, -13))
dish = lambda f: {n: dict(rot=f(i, 1 if n[-1] == 'L' else -1)) for i, n in enumerate(('dish0.L', 'dish0.R', 'dish1.L', 'dish1.R'))}
s.play('Idle', 14, {'collector': dict(rot=spin(1, 'z')), **dish(lambda i, g: lambda t: wave(t, 14, 24 * g, i * .21) * Y + wave(t, 7, 7, i * .3) * X)}, power=[(0, .25), (4, .36), (9, .24), (14, .25)], glow=[(0, 1), (3.5, 1.12), (7, .95), (10.5, 1.1), (14, 1)])
# the collector winds up, overshoots and drinks; the light goes up with it, then the engines take what it stored
u = lambda t: 3 * ramp(t, .6, 9.4)[:, 0] + .02 * np.sin(6 * t) * 0
s.play('Solar Harvest', 12, {'collector': dict(rot=spin(u, 'z'), move=[(0, O), (1.6, (0, 0, 1.3), 'back'), (8.6, (0, 0, 1.3)), (10.6, O)]), **dish(lambda i, g: lambda t: pulse(t, .3 + i * .25, 11 - i * .2, 2, 2.4) * (A([26., 0, 0]) + 34 * g * Y) + pulse(t, 3, 9, 2, 2) * wave(t, 3, 2, i * .2) * Y), 'mast': dict(scale=[(0, (1, 1, 1)), (1.2, (1, 1.35, 1), 'back'), (9.6, (1, 1.35, 1)), (11.4, (1, 1, 1))])}, loop=False, sound='charge', soundAt=1.2, glow=[(0, 1), (1.5, .55), (4, 1.3), (5, 1.1), (7.6, 2.3), (8.4, 2.4), (10, 1.2), (12, 1)], power=[(0, .25), (6, .2), (8.6, 1.5), (10, .7), (12, .25)])
# ramps fall open one after the other, crates ride out, and all goes back in
tr = {}
for i, (x, y, z, h) in enumerate(D):
    for sf, g in (('.L', 1), ('.R', -1)):
        a = .5 + i * .45 + (0 if g > 0 else .2); tr[f'ramp{i}{sf}'] = dict(rot=[(a, O), (a + .5, (0, 0, -8 * g)), (a + 1.9, (0, 0, -104 * g), 'in'), (a + 2.05, (0, 0, -98 * g), 'out'), (a + 2.25, (0, 0, -102 * g)), (9.4 + i * .22, (0, 0, -102 * g)), (11.4 + i * .22, (0, 0, -3 * g)), (11.7 + i * .22, O, 'out')])
        if i % 2 == 0: tr[f'crate{i}{sf}'] = dict(move=[(a + 2.4, O), (a + 4.4, (4.6 * g, .02, 0)), (7.6 + i * .2, (4.6 * g, .02, 0)), (9.3 + i * .2, O)])
s.play('Cargo Doors', 13.5, tr, loop=False, sound='servo', soundAt=.6, power=.15, glow=[(0, 1), (3, 1.25), (10, 1.25), (13.5, 1)])
H = [(0, 0), (3, 0), (4.2, .5), (9.6, 13), (12, 13.6), (17, .8), (18, .05, 'out'), (18.6, .2), (19.5, 0)]
tr = s.fly(20, H, lean=.35, roll=.8); tr.update(s.legs(FT, 20, H, [(0, 0), (5.4, 0), (7.4, 2), (12.6, 2), (14.8, 0)], .5)); tr['collector'] = dict(rot=spin(1, 'z'))
s.play('Take Off And Landing', 20, tr, loop=False, sound='engine', soundAt=.5, power=[(0, .25), (1.8, .9), (3.2, 1.9), (7, 2), (10.4, 1.1), (13, .8), (16, 1.6), (18, 1.1), (19.2, .3), (20, .25)], glow=[(0, 1), (3, 1.4), (10, 1.1), (20, 1)])
s.play('Cruise', 14, {'collector': dict(rot=spin(1, 'z')), **dish(lambda i, g: lambda t: wave(t, 14, 10 * g, i * .2) * Y + 14 * X), **{n: dict(move=hold(Y * 2)) for n in FT}, 'root': dict(move=lambda t: (8 + wave(t, 14, .6)) * Y), 'body': dict(rot=lambda t: wave(t, 14, 1.1) * Z + wave(t, 7, .4, .2) * X)}, power=[(0, 1.4), (7, 1.6), (14, 1.4)], glow=1.1)
s.order('Display', 'Idle', 'Solar Harvest', 'Cargo Doors', 'Take Off And Landing', 'Cruise'); s.done()
