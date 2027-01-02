import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w57_marshalsingleaction', base=GLASSBASE)
q = m.sel(mat='Sculpt r0.50 m0.00 glow*'); c = m.pts(q).mean(0); m.delete(q); cabochon(m, c, [0, 0, -1], .0011, 'glass.milk', rim=None, segs=14)       # unlit pearl of milk glass in the front blade
m.save()
