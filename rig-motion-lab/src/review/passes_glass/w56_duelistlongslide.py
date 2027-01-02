import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w56_duelistlongslide', base=GLASSBASE)
sights(m, (1, .62, .12))
m.save()
