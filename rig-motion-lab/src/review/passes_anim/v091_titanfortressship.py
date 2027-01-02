"""Titan Fortress Ship: nineteen turrets, a bow gate of five slats that rides up into its header, a lit hall behind it and a lander that comes out."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v091_titanfortressship')
# the hull behind the gate is opened: cut the skin, take the panel out, build the hall
fr = lambda n: s.sel(fn=lambda P: (P[:, 2] > 36) & (np.abs(P[:, 0]) < (40 if n[0] else 4.42)) & (P[:, 1] < 17) & (P[:, 1] > 2.3))
for p, n in (([4.4, 0, 0], X), ([-4.4, 0, 0], X), ([0, 3., 0], Y), ([0, 15, 0], Y), *(([0, 5.575 + 2.35 * i, 0], Y) for i in range(4))): s.slice(p, n, fr(n))
SL = []
for i in range(5): SL += s.free(f'gate{i}', [[-4.45, 3.5 + 2.35 * i, 38.4], [4.45, 5.3 + 2.35 * i, 39.4]], (0, 4.4 + 2.35 * i, 38.6))
s.delete(s.comp([[-4.9, 2.7, 37.6], [4.9, 15.3, 38.8]]))
def cut(z0, z1, y0=3., y1=15.):
    """Triangles of the hull skin in the gate opening, as face masks."""
    out = []
    for i, p in enumerate(s.P):
        V, k = p['A']['POSITION'], p['F']; c = V[k].mean(1) if len(k) else np.zeros((0, 3)); b = s.bone_of(i)[k[:, 0]] == s.bones.index('body') if len(k) else np.zeros(0, bool); out.append(b & (np.abs(c[:, 0]) < 4.39) & (c[:, 1] > y0) & (c[:, 1] < y1) & (c[:, 2] > z0) & (c[:, 2] < z1))
    return out
for p, f in zip(s.P, cut(36, 38.6)): p['F'] = p['F'][~f]
for i in range(5):                                          # armour standing in front of the gate rides up with its slat
    for p, f in zip(s.P, cut(38.6, 41, 3 if i == 0 else 3.225 + 2.35 * i, 15 if i == 4 else 5.575 + 2.35 * i)):
        if not f.any(): continue
        u, F2 = np.unique(p['F'][f], return_inverse=True); n = len(p['A']['POSITION']); p['A'] = {a: np.vstack([x, x[u]]) for a, x in p['A'].items()}; p['F'][f] = F2.reshape(-1, 3) + n; p['A']['JOINTS_0'][n:] = 0; p['A']['JOINTS_0'][n:, 0] = s.bones.index(SL[i]); p['A']['WEIGHTS_0'][n:] = [1, 0, 0, 0]
s._lab()
for i in range(5): s.box([0, 4.4 + 2.35 * i + (.1 if i == 4 else -.1 if i == 0 else 0), 38.25], [9.3, 2.5, .4], bev=.02, bone=SL[i], color=(.03, .03, .032), rough=.6, metal=.4)
W = dict(bone='body', color=(.16, .15, .13), rough=.7, metal=.4, bev=.05)
s.box([0, 2.85, 31], [9.6, .4, 15.2], **{**W, 'color': (.1, .095, .085)}); s.box([0, 15.2, 31], [9.6, .4, 15.2], **W); s.box([4.7, 9, 31], [.4, 12.4, 15.2], mirror=True, **W); s.box([0, 9, 23.6], [9.6, 12.4, .4], **{**W, 'color': (.3, .17, .045)})
for z in (26, 30, 34): s.box([4.35, 9, z], [.5, 12, .6], mirror=True, bone='body', color=(.3, .17, .045), rough=.6, metal=.4); s.box([0, 14.9, z + 1.6], [6, .2, .5], bone='body', color=(1, .7, .4), glow=(1., .62, .26), rough=.5, metal=0, wear=0)
s.box([0, 8, 23.9], [3.4, .6, .2], bone='body', color=(1, .4, .1), glow=(1., .3, .05), rough=.5, metal=0, wear=0)
s.bone('lander', 'body', [0, 4.6, 29]); Lk = dict(bone='lander', rough=.5, metal=.4)
s.box([0, 5, 29], [3.4, 1.8, 6.4], bev=.5, color=(.33, .19, .05), **Lk); s.box([0, 6.1, 30.2], [2.2, 1., 2.4], bev=.3, color=(.03, .05, .07), bone='lander', rough=.1, metal=.3); s.box([2.4, 4.5, 28], [1.4, 1.1, 4.4], bev=.25, mirror=True, color=(.12, .115, .1), **Lk); s.box([0, 5, 25.75], [2.6, .9, .3], bone='lander', color=(1, .5, .2), glow=(1., .45, .12), rough=.5, metal=0, wear=0); s.box([1.1, 5, 32.25], [.5, .3, .15], mirror=True, bone='lander', color=(1, 1, .9), glow=(1., .9, .7), rough=.5, metal=0, wear=0)
B = ((13.6, 21.5, 24, 1.35), (13.6, 21.5, 15.5, 1.35), (13.8, 21.5, -24, 1.35), (13.8, 21.5, -31.5, 1.35), (10, 24.3, 14, 1.1), (10, 24.3, -21.5, 1.1), (8.6, 27.1, 6, .9), (8.6, 27.1, -17, .9))
for i, (x, y, z, k) in enumerate(B): s.turret(f't{i}', (x, y, z), k, fwd=(0, 0, 1 if z > 0 else -1))
for i, (y, z, d) in enumerate(((21.6, 26, 1), (24.4, 11, 1), (21.6, -32, -1))): s.turret(f'big{i}', (0, y, z), 1.6, fwd=(0, 0, d), barrels=3)
s.flash(); s.bolts(5, (1., .2, .02), L=3.4, r=.26, at=(0, 16, -14))
fw = [z > 0 for _, _, z, _ in B]; hd = lambda i, q: 0 if fw[i] else q * 180
g = s.gunnery(16, {'big0': dict(aim=[(1, 0, 0), (5, 34, 3), (7, 34, 3), (12, -20, 2), (15.4, 0, 0)]), 't4.L': dict(aim=[(3, 0, 0), (6, 60, 6), (9, 60, 6), (13, 0, 0)]), 't6.R': dict(aim=[(6, 0, 0), (9, -70, 8), (11, -70, 8), (15, 0, 0)])})
s.play('Idle', 16, g, power=[(0, .2), (8, .3), (16, .2)], glow=[(0, 1), (5, .9), (11, 1.06), (16, 1)])
tr = {n: dict(move=[(.6, O), (.8, (0, .12, 0)), (1.5 + .5 * (4 - i) * .2 + (12.2 - 2.2 * i) / 4.4, (0, 12.1 - 2.05 * i, 0)), (11.6, (0, 12.1 - 2.05 * i, 0)), (11.8 + (12.2 - 2.2 * i) / 4., (0, .1, 0), 'in'), (12 + (12.2 - 2.2 * i) / 4., O, 'out')]) for i, n in enumerate(SL)}
tr['lander'] = dict(move=[(1.6, O), (2.8, (0, 1, 0)), (3.8, (0, 1.1, 0)), (6.6, (0, 1.3, 21)), (8, (0, 1.6, 21.6)), (11, (0, 1, 0)), (12, O)], rot=[(3.6, O), (4.6, (3, 0, 0)), (5.8, (2, 0, 0)), (6.8, (-4, 0, 0)), (7.6, (0, 0, 2)), (8.6, (-2.5, 0, 0)), (10.6, (2.5, 0, 0)), (11.6, O)])
s.play('Main Gate', 16, tr, loop=False, sound='servo', soundAt=.7, power=.2, glow=[(0, 1), (.4, .7), (1, 1.25), (11, 1.2), (15.5, 1), (16, 1)])
P, T = {}, []
O3 = [('big0', 0), ('t0.L', 0), ('t1.L', 0), ('big1', 0), ('t4.L', 0), ('t6.L', 0), ('t7.L', 180), ('t5.L', 180), ('t2.L', 180), ('t3.L', 180), ('big2', 180)]
for i, (n, a) in enumerate(O3): f = [3 + i * .21, 6.3 + i * .16]; T += f; P[n] = dict(aim=[(.3 + i * .08, a, 0), (2.7 + i * .06, 90 + (4 if a else -4), 6), (8.2 + i * .06, 90 + (4 if a else -4), 7)], fire=f)
push = lambda t: sum(spring(t, f, .1, .45, 1.3) for f in T)
s.play('Broadside', 11.5, {**s.gunnery(11.5, P), 'body': dict(rot=lambda t: push(t) * Z, move=lambda t: np.maximum(push(t), 0) * .3 * Y)}, loop=False, sound='boom', soundAt=3, power=.25, glow=[(0, 1), (2.6, 1.3), (8, 1.3), (11.5, 1)])
P = {}
for i in range(8):
    for sf, q in (('.L', 1), ('.R', -1)): a0 = q * (38 + 9 * (i % 4)) if fw[i] else q * (180 - 38 - 9 * (i % 4)); f = 3 + (i * 5 % 8) * .42 + (.21 if q < 0 else 0); P[f't{i}{sf}'] = dict(aim=[(.2, hd(i, q), 0), (2.4 + .1 * i, a0, 16 + 2 * (i % 3)), (7.6, a0 + q * 14, 20)], fire=[f, f + 3.36])
for i, a in enumerate((0, 0, 180)): P[f'big{i}'] = dict(aim=[(.2, a, 0), (2.4, a + (-14, 18, 12)[i], 22), (8, a + (-14, 18, 12)[i], 22)], fire=[2.8 + i * .5, 6.1 + i * .4])
s.play('Fortress Barrage', 11, s.gunnery(11, P), loop=False, sound='boom', soundAt=2.8, power=.25, glow=[(0, 1), (2.4, 1.35), (7.6, 1.35), (11, 1)])
# four belly thrusters lift it: no hurry, a slow sway on the way up, a hard brake just above the ground
H = [(0, 0), (3.4, 0), (5, .5), (11, 13), (13.4, 13.6), (19.4, 1.), (20.8, .06, 'out'), (21.6, .2), (22.6, 0)]
s.play('Lift Off And Landing', 23, s.fly(23, H, lean=.22, roll=.45), loop=False, sound='engine', soundAt=.8, power=[(0, .2), (2, .9), (3.8, 2), (9, 1.9), (12, 1.2), (15, .9), (18, 1.8), (20.6, 1.4), (22, .3), (23, .2)], glow=[(0, 1), (3, 1.4), (12, 1), (20, 1.3), (23, 1)])
s.play('Cruise', 16, {**s.gunnery(16, {'big1': dict(aim=[(2, 0, 0), (6, -26, 4), (10, -26, 4), (14, 0, 0)])}), 'root': dict(move=lambda t: (8 + wave(t, 16, .5)) * Y), 'body': dict(rot=lambda t: wave(t, 16, .6) * Z + wave(t, 8, .25, .2) * X)}, power=[(0, 1.3), (8, 1.5), (16, 1.3)])
s.order('Display', 'Idle', 'Main Gate', 'Broadside', 'Fortress Barrage', 'Lift Off And Landing', 'Cruise'); s.drop('Lift Off'); s.done(runs=True)
