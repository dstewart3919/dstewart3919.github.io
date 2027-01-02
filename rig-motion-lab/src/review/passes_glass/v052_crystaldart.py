import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v052_crystaldart')
# every crystal is solid amethyst with a slow light breathing inside it
VI = (.42, .14, 1); lt = m.lightmat(VI, 2.8, dict(mode='breathe', rate=.35, amt=.35)); T = [m.tri([q]) for q in np.unique(np.concatenate([m.L[i][k] for i, k in enumerate(m.sel(mat='MAT_V02_glass'))]))]; gem = m.glassmat('gem.amethyst', tint=(.40, .13, .78), solid=.5, depth=.8)
for t in T:
    q = t.reshape(-1, 3); c = q.mean(0); a = np.linalg.svd(q - c, full_matrices=False)[2]; u = (q - c) @ a.T; big = np.ptp(u[:, 0]); V = c + (u * [.6, .3, .3]) @ a; m.last.append((t, gem))
    if big > 1.2: m.add(V, np.arange(len(V)).reshape(-1, 3), bone='body', mat=lt, color=(1, 1, 1), wear=0, angle=10)
m.crease = 12
m.look(); m.eye = [([0, 6.8, 2.8], 7, .75, .3), ([0, 6, -3], 9, 1.4, .1), ([0, 6, -4], 9, 2.7, .25)]
m.save()
