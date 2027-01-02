import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w48_ribcageauto', base=GLASSBASE); BR = dict(mode='breathe', rate=.45, amt=.5); C = (1, .16, .04)
for z in (.088, .062, .037, .011): print('wall', z, [np.round(m.ray([2, y, z], [-1, 0, 0])[0], 4) for y in (.312, .322, .332, .342)])
H_, S_, V_ = hsv(m); k = region(m, V_.shape, m.sel(mat=0, box=[[-1, .302, -.01], [1, .35, .115]])) * np.clip((.26 - V_) / .12, 0, 1); paint_glow(m, k, (48, 6, 2), 1.0, light=BR)      # firelight on the dark between the ribs
organ(m, [0, .331, .050], [.0478, .0165, .050], C, 2.8, flesh=(.075, .004, .003), tint=[.85, .42, .34], light=BR, veins=26, r=.0013, noise=.07)      # a living heart in the cage
bead(m, [0, .362, .2905], [0, 0, 1], .0072, C, 1.8, tint=[1, .6, .4], h=.3, sink=0)
m.save()
