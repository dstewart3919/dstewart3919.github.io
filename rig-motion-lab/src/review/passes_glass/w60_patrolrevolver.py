import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w60_patrolrevolver', base=GLASSBASE)
sights(m, (1, .10, .05), rear=False, fk=.00115, ring=(.35, .02, .015))       # red insert in the front blade
m.save()
