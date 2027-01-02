import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w03_crimsonthorn', base=GLASSBASE)
r = m.glassmat('gem.ruby', solid=1); m.reassign(m.sel(mat=2), r)          # thorns are ruby glass
g = m.glassmat('glass.window', tint=(1, .16, .12), alpha=.12); L = dict(mode='breathe', rate=.35, amt=.5)
sac(m, .337, -.255, .085, .036, .009, g, core=((1, .05, .03), 1.6, .62, L))
sac(m, .338, -.160, .060, .028, .007, g, core=((1, .05, .03), 1.6, .62, L))
sac(m, .340, -.085, .044, .022, .006, g, core=((1, .05, .03), 1.6, .62, L))
m.save()
