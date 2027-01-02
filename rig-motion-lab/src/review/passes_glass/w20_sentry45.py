import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_sights import *
m = Model('w20_sentry45', base=GLASSBASE)
m.delete(m.sel(mat='Sculpt r0.06 m0.30')); m.delete(m.sel(mat='Sculpt r0.40 m0.00 glow*')); lamp(m, [0, .3333, .1050], 0.0114, ring=False)       # weapon light: reflector, bulb, glass
G = (.2, 1, .16); p = m.ray([0, .3965, .05], [0, 0, 1]); dot(m, p, [0, 0, -1], .0013, G, 1.8, ring=(.62, .62, .58)); q = m.ray([.0034, .3965, -1], [0, 0, 1]); print(p, q); dot(m, q, [0, 0, -1], .0012, G, 1.6, mirror=True, ring=(.62, .62, .58))
m.save()
