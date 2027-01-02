import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w64_coachgun', base=GLASSBASE)
p = m.ray([0, .4235, .3], [0, 0, 1]); print(p); cabochon(m, p, [0, 0, -1], .0022, 'glass.milk', rim=None, segs=16, h=.8, sink=.2)       # milk glass pearl in the brass bead
m.save()
