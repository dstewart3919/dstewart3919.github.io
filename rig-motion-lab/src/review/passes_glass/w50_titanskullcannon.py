import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w50_titanskullcannon', base=GLASSBASE); C = (1, .60, .10); FL = dict(mode='flicker', rate=2, amt=.2)
p, n = front(m, .040, .373, .008, (0, 0, 2)); eye(m, p, n, .0135, C, 3.2, lid=(.10, .05, .02), sink=.2, slit=0, light=FL)
p, n = side(m, .348, .541, .012, (.6, 0, .5)); eye(m, p, n, .0170, C, 3.2, lid=(.10, .05, .02), sink=.2, slit=0, light=FL)
H_, S_, V_ = hsv(m); a = region(m, V_.shape, m.sel(mat=0, box=[[-.034, .205, .6], [.034, .28, .7]])); b = region(m, V_.shape, m.sel(mat=0, box=[[-.2, .185, .485], [.2, .262, .59]])) * (1 - a); k = np.maximum(a, b) * np.clip((.24 - V_) / .1, 0, 1); paint_glow(m, k * (.10 + .90 * np.clip(V_ / .16, 0, 1) ** 1.6), (120, 26, 3), None)      # furnace throat behind the teeth
m.save()
