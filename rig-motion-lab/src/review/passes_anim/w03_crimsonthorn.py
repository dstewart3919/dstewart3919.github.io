import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_anim')
from _propsA_kit import *
m = Prop('w03_crimsonthorn'); m.keep('Display')
LOW = [(34, 2), (33, 3), (31, 4), (32, 5), (28, 7), (26, 8), (27, 9), (24, 12), (21, 15), (23, 14), (19, 18)]; TOP = [(35, 6), (29, 11), (30, 10), (25, 13), (22, 16), (20, 17)]
Zc = {p: m.mid([p])[2] for q in LOW + TOP for p in q}
hard = m.sel(parts=[0, 42, 47, 44, 45, 43, 46, 36, 41, 37, 39, 38, 40]); skin = m.sel(parts=[0])
for i, z in enumerate((-.255, -.16, -.085)): m.blob(f'heart{i}', [0, .345, z], [.13, .1, .075], s=hard)
m.bend('snout', 'weapon', [0, .37, 0], Z, .26, None, skin); m.bend('snout2', 'snout', [0, .37, .3], Z, .25, None, skin)
m.bend('tail', 'weapon', [0, .36, -.42], -Z, .16, None, skin)
TH = {}
for k, Q in (('low', LOW), ('top', TOP)):
    for i, (a, b) in enumerate(Q):
        for s, p in (('L', a), ('R', b)): n = f'{k}{i}.{s}'; m.loose(n, [p], parent='snout' if Zc[p] > .14 else 'weapon'); TH[n] = (1 if s == 'L' else -1, .9 if k == 'top' else 0, Zc[p])
def thorns(f, speed=1.6, top=1.): return {n: dict(rot=lambda t, x=x, y=y, z=z: -out((x, y), 1) * (top if y else 1) * f(np.asarray(t) - (z + .33) / speed)) for n, (x, y, z) in TH.items()}   # the wave runs from the grip to the tip
def heart(ph, T, a): return {f'heart{i}': dict(scale=lambda t, i=i: 1 + a * v3(1, .8, .2) * (pbump(t, T, ph + i * .07, .11) + .6 * pbump(t, T, ph + .24 + i * .07, .12))) for i in range(3)}
def sway(a, T): return {'snout': dict(rot=lambda t: np.hstack([wave(t, T, a * .7, .25), wave(t, T, a), 0 * wave(t, T)])), 'snout2': dict(rot=lambda t: np.hstack([wave(np.asarray(t) - T * .12, T, a * .9, .25), wave(np.asarray(t) - T * .12, T, a * 1.3), 0 * wave(t, T)]))}
hb = lambda T, n, a, b: [x for i in range(n) for x in ((i * T, a), (i * T + .12, b), (i * T + .24, a * 1.1), (i * T + .36, b * .85), (i * T + .7, a))] + [(n * T, a)]
m.play('Idle', 7, {'weapon': m.hover(7, .8, 11), **heart(.12, 1.4, .1), **sway(1.3, 7), **thorns(lambda t: 4 * breath(t, 3.5) + 9 * pbump(t, 7, 5.0, .22)), 'tail': dict(rot=lambda t: np.hstack([wave(t, 3.5, 1.2), wave(t, 7, 1.5, .3), 0 * wave(t, 7)]))}, glow=hb(1.4, 5, .75, 1.35))
k = m.shot([.6], .035, 5, 2.6, 6)
m.play('Fire', 1.7, {'weapon': dict(rot=k['rot'], move=plus(k['move'], [(0, O), (.5, (0, 0, -.02)), (.6, (0, 0, .015), 'in'), (.9, O)])), 'snout': dict(move=[(0, O), (.5, (0, 0, -.05)), (.6, (0, 0, .05), 'in'), (.8, (0, 0, -.015)), (1.1, O)]), 'snout2': dict(rot=lambda t: -X * spring(t, .64, 5, 3, 4), scale=lambda t: 1 + v3(.35, .35, 0) * bump(t, .54, .14)), **thorns(curve([(0, 0), (.4, -9), (.58, 30, 'snap'), (.9, 8), (1.5, 0)]), 6), **{f'heart{i}': dict(scale=lambda t, i=i: 1 + v3(.3, .24, .05) * bump(t, .22 + i * .1, .16)) for i in range(3)}, 'tail': dict(rot=lambda t: X * spring(t, .66, 6, 2.5, 5)), 'flash': m.flash([.6], [0, .368, .7])}, loop=False, sound='whoosh', soundAt=.55, glow=[(0, 1), (.5, 2.2), (.6, 2.8), (.8, .5), (1.7, 1)])
bz = lambda t: pulse(t, .1, 1.9, .16, .5)
m.play('Bristle', 2.6, {'weapon': dict(rot=lambda t: v3(-5, 0, 0) * bz(t) + noise(t, .4, 1, 3) * bz(t) * v3(.6, .9, 1.4), move=lambda t: v3(0, .02, -.02) * bz(t)), **thorns(lambda t: 34 * bz(t) + 5 * wave(t, .12) * bz(t), 2.2, .8), 'snout': dict(rot=lambda t: Y * wave(t, .5, 1.6) * bz(t)), 'snout2': dict(rot=lambda t: Y * wave(np.asarray(t) - .06, .5, 2.6) * bz(t)), 'tail': dict(rot=lambda t: -X * 7 * bz(t)), **{f'heart{i}': dict(scale=lambda t: 1 + v3(.12, .1, 0) * bz(t)) for i in range(3)}}, loop=False, sound='clack', soundAt=.15, glow=[(0, 1), (.4, 1.9), (1.8, 1.7), (2.6, 1)])
m.play('Scent', 6, {'weapon': dict(rot=lambda t: np.hstack([-3 + 0 * wave(t, 3) + 3 * np.cos(2 * np.pi * _c(np.asarray(t)) / 6), wave(t, 6, 7), wave(t, 6, 4, .2)]), move=lambda t: Y * .02 * (1 - np.cos(2 * np.pi * _c(np.asarray(t)) / 6)) / 2), **sway(6, 3), **thorns(lambda t: 7 * breath(t, 1.5), 1), **heart(.1, 1.5, .08)}, glow=hb(1.5, 4, .7, 1.2))
m.play('Heartbeat', 3.6, {**heart(.12, .9, .24), 'weapon': dict(move=lambda t: -Z * .006 * (pbump(t, .9, .16, .12) + .6 * pbump(t, .9, .4, .12)) + Y * .003 * wave(t, 3.6), rot=lambda t: -X * .8 * pbump(t, .9, .2, .15)), **thorns(lambda t: 8 * pbump(t, .9, .2, .2), 1.2), 'snout2': dict(scale=lambda t: 1 + v3(.12, .12, 0) * pbump(t, .9, .55, .2))}, sound='thud', soundAt=.1, glow=hb(.9, 4, .6, 2.2))
m.done(['Idle', 'Fire', 'Bristle', 'Scent', 'Heartbeat'], ['34 thorns, each on its own root', 'three ruby hearts with their glass', 'long snout in two bending sections', 'tail end of the stock'])
