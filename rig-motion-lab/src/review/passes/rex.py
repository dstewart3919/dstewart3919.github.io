"""Tyrannosaurus rex: the wrinkle coordinate jumps where the arms and legs join the body, which drew dashed black cuts on the hips and shoulders.
The wrinkles fade out before the jump, and the crease of sliver triangles over the hip is smoothed. Nothing else is changed."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('rex'); p = m.P[0]; V, F, fo, D = p['A']['POSITION'], p['F'], p['A']['_FOLD'][:, 0], p['A']['_DETAIL']
j = fo[F].max(1) - fo[F].min(1) > .16; q = np.unique(F[j]); d = cKDTree(V[q]).query(V)[0]; f = np.clip((d - .05) / .22, 0, 1); D[:, 0] *= f * f * (3 - 2 * f); print('jump triangles', j.sum())
# where the thigh meets the hip the surface has a crease full of slivers: that is the dashed black line. Smooth it away locally
N = p['A']['NORMAL']; T = V[F].mean(1); r = (N[F].max(1) - N[F].min(1)).max(1); c = (r > .30) & (np.abs(T[:, 0]) > .85) & (T[:, 1] > 2.7) & (T[:, 1] < 4.6) & (T[:, 2] > -.4) & (T[:, 2] < 1.5); q = V[np.unique(F[c])]; t = cKDTree(q); print('crease', c.sum(), q.min(0).round(2), q.max(0).round(2))
sel = [np.zeros(len(x['A']['POSITION']), bool) for x in m.P]; sel[0] = t.query(V)[0] < .17; m.smooth(sel, 30, .6, weight=lambda P: np.clip(1.3 - t.query(P)[0] / .13, 0, 1), normals=None)
X = m.P[0]['A']['POSITION']; w = m.P[0]['w']; n = np.zeros((w.max() + 1, 3)); np.add.at(n, w[F].ravel(), np.repeat(np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]), 3, 0)); f = np.clip(1.3 - t.query(X)[0] / .13, 0, 1)[:, None]; m.P[0]['A']['NORMAL'] = unit(m.P[0]['A']['NORMAL'] * (1 - f) + unit(n)[w] * f)
m.save()
