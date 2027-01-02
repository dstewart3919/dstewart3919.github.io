import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w58_tigerstripeauto', base=GLASSBASE)
sights(m, lift=.0022, back=.03)
m.delete(m.sel(mat='Sculpt r0.06 m0.10')); lamp(m, [0, .3305, .1232], 0.0098, ring=False)       # the weapon light gets a reflector, a bulb and real glass
m.save()
