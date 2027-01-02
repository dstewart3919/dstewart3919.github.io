import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w92_skyfallcarbine')
m.old_glass()                                                          # holographic sight: the hood becomes an open window you look through
for i, p in enumerate(m.P):
    if m.J['materials'][p['mat']].get('name', '').startswith('Sculpt r0.05'): V = p['A']['POSITION']; k = [np.zeros(len(q['A']['POSITION']), bool) for q in m.P]; k[i] = (abs(V[:, 0]) < .013) & (V[:, 1] > .46) & (abs(V[:, 2] + .019) < .03); m.delete(k)
p = next(p for p in m.P if any((p['A']['POSITION'][m.L[i]] is not None) for i in [0]) and p['mat'] == 1); V = p['A']['POSITION']; F = p['F']; T = V[F]; c = T.mean(1); n = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]))
lo, hi = .4600, .4915; cut = (abs(n[:, 2]) > .5) & (T[:, :, 1].min(1) > .452) & (T[:, :, 1].max(1) < .4935) & (c[:, 2] > -.05) & (c[:, 2] < .012) & (abs(T[:, :, 0]).max(1) < .0135); print('  hood faces cut', cut.sum(), T[cut].min((0, 1)), T[cut].max((0, 1))); p['F'] = F[~cut]
GR = np.array([.10, .10, .10]); z0, z1 = -.0415, .0035; zc, L = (z0 + z1) / 2, z1 - z0
for s in (1, -1): m.box([s * .0128, .4745, zc], [.0026, .0350, L], .0004, color=GR, rough=.6, metal=.3, **W)      # inner walls
m.box([0, .4588, zc], [.0275, .0050, L + .004], .0006, color=GR, rough=.6, metal=.3, **W); m.box([0, .4905, zc], [.0275, .0022, L], .0004, color=GR, rough=.6, metal=.3, **W)
for z, ct in ((z1 - .003, COATG), (z0 + .003, [.05, .03, .12])): m.box([0, .4754, z], [.0232, .0284, .0011], .0002, mat=m.glassmat('glass.window', alpha=.10, coat=ct), color=(1, 1, 1), wear=0, **W)
lm = m.lightmat(RED, 3.2); q = np.array([0, .4760, zc]); t = np.arange(37) * np.pi / 18; m.tube([q + [np.cos(a) * .0062, np.sin(a) * .0062, 0] for a in t], .00032, 6, mat=lm, color=(1, 1, 1), wear=0, **W); m.turn(q, [0, 0, 1], [(-.0004, .0008), (.0004, .0008)], 10, mat=lm, color=(1, 1, 1), wear=0)
for a in range(4): e = np.array([np.cos(a * np.pi / 2), np.sin(a * np.pi / 2), 0]); m.tube([q + e * .0062, q + e * .0082], .00032, 6, mat=lm, color=(1, 1, 1), wear=0, **W)
m.done()
