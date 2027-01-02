import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w61_wastelandzippistol', base=GLASSBASE)
q = m.sel(mat='Sculpt r0.50 m0.00 glow*'); c = m.pts(q).mean(0); m.delete(q); cabochon(m, c, [0, 0, -1], .0011, 'glass.bottle', rim=None, segs=14, h=.9)       # chip of bottle glass for a bead
m.save()
