import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w45_wraithfang', base=GLASSBASE); C = (.25, .75, 1)
H_, S_, V_ = hsv(m); d = V_ - cv2.GaussianBlur(V_, (0, 0), 14); print(np.percentile(V_, [50, 90, 97]), np.percentile(d, [50, 90, 97, 99])); k = np.clip((d - .10) / .12, 0, 1) * np.clip((V_ - .5) / .12, 0, 1) * (S_ < .25) * (1 - region(m, V_.shape, m.sel(mat=0, box=[[-1, .30, -.066], [1, .336, -.040]])))
paint_glow(m, k, (70, 185, 255), 1.5, light=dict(mode='breathe', rate=.25, amt=.45), soft=.8)       # the pale veins carry ghost light
p, n = front(m, .0118, .3305, .004, (.1, 0, .8)); eye(m, p, n, .0042, C, 2.0, lid=(.09, .085, .08), dark=(.01, .02, .03), sink=.2)
m.save()
