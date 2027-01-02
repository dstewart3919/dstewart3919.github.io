import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w53_dustdevilrevolver', base=GLASSBASE)
cabochon(m, [0, .3805, .1335], [0, 0, -1], .0013, 'glass.amber', rim=None, segs=14, h=.9)       # bead of brown bottle glass in the front blade
m.save()
