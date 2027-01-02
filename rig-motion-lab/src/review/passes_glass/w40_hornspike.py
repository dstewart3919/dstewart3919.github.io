import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w40_hornspike', base=GLASSBASE); AM = (1, .42, .05)
for z, y, r, q in ((-.055, .402, .017, 1.35), (.035, .356, .010, 1.2), (-.178, .392, .010, 1.4)):      # amber sap in the sinew between the plates
    p, n = side(m, y, z, r); cabochon(m, p, n, r, 'glass.window', tint=[1, .62, .22], squash=(q, 1), mirror=True, rim=(.06, .028, .016), glow=(AM, 1.5, dict(mode='breathe', rate=.3, amt=.35)), sink=.2, h=.7, roll=20)
H_, S_, V_ = hsv(m); h = m.image('height', 0).astype(np.float32).mean(2); h = cv2.resize(h, V_.shape[::-1]); low = cv2.GaussianBlur(h, (0, 0), 14) - h                   # warm sap deep in the horn's spiral
print('height', h.min(), h.max(), np.percentile(low, [50, 80, 90, 95, 99]))
k = np.clip((low - np.percentile(low, 88)) / (np.percentile(low, 97) - np.percentile(low, 88)), 0, 1) * region(m, V_.shape, m.sel(box=[[-1, .3, .14], [1, .5, .62]])); paint_glow(m, k, (255, 110, 20), 1.6)
bead(m, [0, .401, .6275], [0, 0, 1], .0068, AM, 2.0, tint=[1, .7, .35], h=.3, sink=0)          # ember down the horn's bore
m.save()
