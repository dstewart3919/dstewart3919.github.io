import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w26_wardenrevolver', base=GLASSBASE)
m.lens([0, .3385, .1290], [0, 0, 1], .0040, bone='weapon', coat=[.5, .16, .03], ring=False, segs=24)       # coated lens in the small tube under the barrel
q = m.ray([.0045, .3790, -1], [0, 0, 1]); print(q); dot(m, q, near_normal(m, q, .002) * [0, 0, 1] + [0, 0, -1], .0012, (1, .10, .05), 1.6, mirror=True, ring=(.05, .05, .05))
m.save()
