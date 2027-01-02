import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w51_constableauto', base=GLASSBASE)
sights(m)
m.save()
