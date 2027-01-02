import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w66_drumsweeper', base=GLASSBASE)
sights(m, rear=False)
lamp(m, [0, .335, .4700], 0.0118, ring=True)       # lamp in the tube under the barrel
m.save()
