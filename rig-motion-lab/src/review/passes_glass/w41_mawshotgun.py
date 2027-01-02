import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w41_mawshotgun', base=GLASSBASE); BR = dict(mode='breathe', rate=.35, amt=.4)
V = m.P[0]['A']['POSITION']; s = m.sel(mat=2, fn=lambda P: P[:, 1] > .378); s = [k & (np.abs(p['A']['POSITION'][:, 0]) > .08) for p, k in zip(m.P, s)]; L = {l for i, k in enumerate(s) for l in np.unique(m.L[i][k]) if m.pts(m.sel(parts=[l]))[:, 1].max() > .415}; print('sunk teeth', L); m.delete(m.sel(parts=list(L))); m._compact(); m._lab()     # teeth that stuck out of the brow
p, n = side(m, .418, .318, .016, (0, .35, .45)); eye(m, p, n, .0170, (1, .62, .08), 2.6, lid=(.16, .03, .03), sink=.25)
p, n = side(m, .437, .283, .010, (0, .3, .2)); eye(m, p, n, .0085, (1, .55, .05), 1.8, lid=(.16, .03, .03), sink=.25, slit=None, segs=16)
H_, S_, V_ = hsv(m); mouth = field(m, V_.shape, lambda P: np.clip(1.5 * (1 - (np.maximum(np.abs(P[:, 0]) - .03, 0) / .072) ** 2 - ((P[:, 1] - .354) / .044) ** 2) * np.clip((.405 - P[:, 2]) / .045, 0, 1) * (P[:, 2] > .24), 0, 1)) * np.clip(V_ / .30, .06, 1) ** 1.3
rib = region(m, V_.shape, m.sel(mat=0, box=[[-1, .40, -.16], [1, .5, .18]])) * np.clip((.24 - V_) / .1, 0, 1)
paint_glow(m, np.maximum(mouth * .75, rib * .7), (255, 34, 14), 1.0, light=BR)                   # gullet and the slits along the back
for z, y, r in ((-.115, .405, .0155), (-.075, .392, .009), (-.155, .398, .0075), (.10, .345, .010), (.062, .330, .007)): p, n = side(m, y, z, r); bead(m, p, n, r, (1, .5, .06), 1.2, tint=[1, .55, .35], mirror=True, light=BR, sink=.08)       # boils
m.save()
