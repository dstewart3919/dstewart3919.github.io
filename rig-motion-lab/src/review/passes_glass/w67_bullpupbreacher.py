import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w67_bullpupbreacher', base=GLASSBASE)
sights(m)
p = m.ray([0, .356, 2], [0, 0, -1]); print('tube', p); lamp(m, p, 0.0088, ring=True)       # lamp in the tube under the barrel
m.save()
