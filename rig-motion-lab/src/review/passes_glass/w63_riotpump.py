import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w63_riotpump', base=GLASSBASE)
sights(m, lift=.0155, back=.06)
m.save()
