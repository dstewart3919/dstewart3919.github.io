import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w12_silkneedle', base=GLASSBASE)
d = m.glassmat('glass.window', tint=(.72, .70, 1), alpha=.12); o = m.glassmat('glass.obsidian', solid=1); L = dict(mode='breathe', rate=.3, amt=.5); C = (.42, .40, 1)
for y, z, w, h, t in ((.387, -.017, .024, .017, 10), (.360, .012, .026, .015, -10), (.352, -.045, .030, .010, 0), (.346, .100, .050, .011, 4), (.357, -.240, .022, .013, 0)): sac(m, y, z, w, h, .0035, d, up=tilt(t), core=(C, 1.4, .66, L), sink=.0006, gap=.0006, reach=.02)
for y, z, r in ((.402, .040, .0042), (.396, .054, .0034), (.404, .026, .0030), (.391, .043, .0026)): c = at(m, y, z, (1, 1.3, 0)); dome(m, c, (1, 1.3, 0), (r * 2, r * 2), r * .8, o, rings=4, segs=14, sink=.0004, gap=.0004, reach=.015, mirror=True)   # spider eyes
m.save()
