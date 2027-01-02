import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w59_handcannon600', base=GLASSBASE)
sights(m, front=(1, .45, .06))
m.save()
