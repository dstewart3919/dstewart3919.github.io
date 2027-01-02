"""Crystal Cathedral: every crystal cluster breathes on its own bone, the heart rises in the nave, the prow blades open for the beam, legs draw in."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_anim")
from _ships_anim import *
s = Ship('v096_crystalcathedral'); N = np.linalg.norm
C = [('prow', (0, 14.4, 33), (0, -.06, 1)), ('chin', (3, 11, 29), (.6, -.5, .8)), ('brow', (5.6, 20, 25), (.55, .8, .35)), ('flank', (10.4, 17, 9), (1, .5, .15)), ('hip', (11.6, 15, -20), (1, .25, -.4)), ('stern', (5, 20.4, -25), (.35, .9, -.5)), ('crown', (0, 20.6, -29), (0, .75, -.7)), ('gill', (7, 6.4, 4), (.7, -.7, .2)), ('lectern', (0, 20.4, 23), (0, .9, .45)), ('keel0', (0, 5, 6), (0, -1, 0)), ('keel1', (0, 5, -2.4), (0, -1, 0)), ('keel2', (0, 5, -10.8), (0, -1, 0))]
L = []
for n, c, d in C:
    for sf, q in ((('.L', 1), ('.R', -1)) if c[0] else (('', 1),)): L.append((n + sf, A(c) * [q, 1, 1], unit(A(d, float) * [q, 1, 1])))
cen = A([c + d * 2.5 for _, c, d in L]); isc = s.sel(mat='Crystal*'); nave = lambda c: (np.abs(c[:, 0]) < 7) & (c[:, 1] > 21) & (c[:, 2] > -13.5) & (c[:, 2] < 3); near = lambda c: np.argmin(N(c[:, None] - cen[None], axis=2), 1)
s.bone('heart', 'body', [0, 19, -5]); ok = lambda k: [a & b for a, b in zip(k, isc)]; al = lambda P: np.ones(len(P), bool)
s.rig(ok(s.comp(al, nave)), 'heart')
for i, (n, c, d) in enumerate(L): s.bone(n, 'body', c - d * .6); k = ok(s.comp(al, lambda q: ~nave(q) & (near(q) == i))); s.rig(k, n); print('  ', n, s.nt(k))
Q = A([(4.4, 18, 30), (6.6, 16.4, 14), (5.4, 22.4, 25), (3, 22.8, 38)]); nb = unit(np.cross(Q[1] - Q[0], Q[3] - Q[0])); BX = unit(Q[0] - Q[1])
s.free('blade', lambda P: (np.abs((P - Q[0]) @ nb) < 1.9) & (P[:, 2] > 13) & (P[:, 1] > 16), Q[:2].mean(0), lo=lambda c: c[:, 1] > 17.6, ext=lambda q: q.max(1) > .9)
LG = []
for i, z in enumerate((6, -14)): LG += s.free(f'leg{i}', lambda P, z=z: (P[:, 0] > 5.2) & (P[:, 1] < 7.6) & (np.abs(P[:, 2] - z) < 5.5) & (np.abs(P[:, 0] - 6.6 - (6.6 - P[:, 1]) * .157) < 2.2), (6.8, 6.6, z), lo=lambda c: c[:, 1] < 5.2)
s.flash(); s.beam((0, 14.2, -2), 30, .6, (.05, .6, 1.), 2.4); FR = {n: i for i, (n, _, _) in enumerate(L)}
def cl(f):
    """f(t, i, along) -> swell of cluster i; along 0 bow .. 1 stern."""
    return {n: dict(scale=lambda t, i=i, n=n, u=(33 - c[2]) / 62: 1 + np.asarray(f(t, i, u)).reshape(-1, 1) * np.ones(3) * (-.4 if n[:4] == 'keel' else 1), rot=lambda t, i=i, n=n, u=(33 - c[2]) / 62, d=d: aa(np.cross(d, X) if abs(d[0]) < .7 else np.cross(d, Y), 40 * np.asarray(f(t, i, u)).ravel() * (.4 if n[:4] == 'keel' else 1) * .5)) for i, (n, c, d) in enumerate(L)}
def cs(f): return {n: dict(scale=v['scale']) for n, v in cl(f).items()}
bl = lambda f: {'blade.L': dict(rot=lambda t: aa(BX, -f(t).ravel())), 'blade.R': dict(rot=lambda t: aa(BX * [-1, 1, 1], f(t).ravel()))}
s.play('Idle', 12, fps=8, tracks={**cs(lambda t, i, u: .045 * (wave(t, 6, 1, i * .37) + wave(t, 12, .7, i * .19))), 'heart': dict(scale=lambda t: 1 + wave(t, 6, 1) * [.012, .03, .012]), **bl(lambda t: 1.4 * (1 - np.cos(2 * np.pi * t / 12)))}, power=[(0, .35), (6, .45), (12, .35)], glow=[(0, 1), (3, 1.18), (6, 1), (9, 1.18), (12, 1)])
# choir: a swell of light walks from the bow to the stern and back, the heart answers
W = lambda t, u: np.exp(-((t - 1.6 - u * 2.4) / .55) ** 2) + np.exp(-((t - 7 + u * 2.2) / .6) ** 2)
s.play('Crystal Choir', 11, fps=15, tracks={**cl(lambda t, i, u: .26 * W(t, u)), 'heart': dict(move=lambda t: pulse(t, 2.4, 9.6, 2, 2.4) * 2.4 * Y, scale=lambda t: 1 + pulse(t, 2.4, 9.6, 2, 2.4) * [.05, .06, .05] + pulse(t, 3, 9, 1, 1) * wave(t, 1.8, .012)), 'body': dict(move=lambda t: pulse(t, 2, 9.6, 2, 2.4) * .5 * Y * 0)}, loop=False, sound='charge', soundAt=1, power=.35, glow=[(0, 1), (1.4, 1.5), (2.4, 1.1), (4, 1.9), (5.4, 1.3), (6.6, 2.1), (8, 1.2), (11, 1)])
F = 4.4; hit = lambda t: spring(t, F, 1, .7, 1.8)
s.play('Prism Beam', 9.5, fps=20, tracks={**bl(lambda t: val([(.5, 0), (2.2, 30, 'back'), (F, 30), (F + .1, 38, 'out'), (F + .7, 30), (6.8, 30), (8.4, 0)], t)), **{**cl(lambda t, i, u: .12 * np.exp(-((t - 1 - (1 - u) * 3) / .5) ** 2)), 'prow': dict(scale=[(1, (1, 1, 1)), (4, (1.18, 1.18, 1.25), 'in'), (F + .05, (.8, .8, .8), 'out'), (F + .6, (.92, .92, .92)), (8, (1, 1, 1))])}, 'heart': dict(move=[(.6, O), (3.6, (0, 2, 0)), (F, (0, 2.2, 0)), (F + .1, (0, -.3, 0), 'out'), (F + 1, O)]), **s.beamed(F, 41, .75), **s.shots([(F, A([0, 14.2, 42]), Z, 1.1)]), 'body': dict(move=lambda t: -Z * hit(t) * 1.2 + noise(t, 9.5, .04, 3, 9) * pulse(t, 2, F, 2, .05) * Y, rot=lambda t: -X * np.maximum(hit(t), 0) * .5)}, loop=False, sound='zap', soundAt=F, power=[(0, .4), (4, .1), (4.8, 1), (9.5, .4)], glow=[(0, 1), (1, .55), (3, 1.4), (4.3, 2.8), (4.6, 3), (5.4, .6), (7, .9), (9.5, 1)])
# bloom: all clusters open wide like flowers, hold in the light, and close from the outside in
s.play('Crystal Bloom', 10, fps=15, tracks={**cl(lambda t, i, u: .42 * val([(.4 + (i * 7 % 17) * .07, 0), (2.4 + (i * 7 % 17) * .07, 1, 'back'), (6.4 + (i * 5 % 17) * .06, .92), (8.4 + (i * 5 % 17) * .06, 0)], t)), 'heart': dict(rot=lambda t: 360 * ramp(t, 1, 9) * Y * 0, scale=lambda t: 1 + pulse(t, 1.4, 8.6, 2, 2) * [.1, .1, .1]), **bl(lambda t: 12 * pulse(t, 1, 8.6, 1.6, 2))}, loop=False, sound='whoosh', soundAt=.8, power=.35, glow=[(0, 1), (2.6, 1.9), (6.4, 1.6), (8.4, .9), (10, 1)])
H = [(0, 0), (2.6, 0), (3.6, .6), (8.6, 14), (11, 14.8), (15.4, .9), (16.4, .05, 'out'), (17, .22), (18, 0)]
tr = s.fly(18.5, H, lean=.35, roll=.8); tr.update(s.legs(LG, 18.5, H, [(0, 0), (4.6, 0), (6.6, 6), (11, 6), (13.2, 0)], .6)); tr.update(cs(lambda t, i, u: .07 * pulse(t, 1, 17, 2, 2)[:, 0] * np.sin(2 * np.pi * (t / 2.2 - u))))
s.play('Take Off And Landing', 18.5, tr, fps=15, loop=False, sound='engine', soundAt=.6, power=[(0, .35), (1.4, .8), (3, 1.8), (7, 1.9), (9.6, 1), (12, .8), (14.6, 1.5), (16.4, 1), (17.6, .35), (18.5, .35)], glow=[(0, 1), (2.8, 1.7), (9, 1.3), (14, 1.6), (18.5, 1)])
s.play('Cruise', 12, fps=10, tracks={**cs(lambda t, i, u: .06 * wave(t, 3, 1, u)), **{n: dict(move=hold(Y * 6)) for n in LG}, 'heart': dict(move=lambda t: (1 + wave(t, 6, .3)) * Y), 'root': dict(move=lambda t: (8 + wave(t, 12, .7)) * Y), 'body': dict(rot=lambda t: wave(t, 12, 1.3) * Z + wave(t, 6, .4, .2) * X)}, power=[(0, 1.3), (6, 1.55), (12, 1.3)], glow=[(0, 1.1), (3, 1.3), (6, 1.1), (9, 1.3), (12, 1.1)])
s.order('Display', 'Idle', 'Crystal Choir', 'Prism Beam', 'Crystal Bloom', 'Take Off And Landing', 'Cruise'); s.done()
