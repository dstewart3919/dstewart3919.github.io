import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w45_wraithfang')
only_flash(m)
body(m, n=2.1, lum=.2, nrm=.4, rough=.62, metal=0., wmin=.003, tris=36000, color=(.6, .6, .62))
# the sheet's backdrop bled into the pale top edge and bloomed: pull the flat near-white areas down to bone, keep the thin veins bright
a = m.image('base', 0).astype(np.float32); L = a.mean(2); lo = cv2.GaussianBlur(L, (0, 0), 9); vein = np.clip((L - lo - 25) / 40, 0, 1)[..., None]; k = np.minimum(1, 118 / np.maximum(lo, 1))[..., None]; m.set_image('base', a * (k * (1 - vein) + .95 * vein) * np.array([.93, .97, 1.]), 0)
f = m.sel(bone='flash'); m.scale(f, [.45, .45, .6]); m.move(f, [0, -.007, 0])
m.save()
