import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w02_hivespitter', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.62, 1, .25), alpha=.06)
sac(m, .288, .147, .212, .122, .012, g, dir=(1, -.15, 0), rings=8, segs=36)   # the brood sac under a glass membrane
eyeglass(m, [0, .355, .4315], .043, .016, g)
breathe(m, rate=.3, amt=.3)
m.save()
