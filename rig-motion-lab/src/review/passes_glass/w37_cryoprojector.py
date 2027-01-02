import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w37_cryoprojector', base=GLASSBASE)
i = m.glassmat('gem.aquamarine', solid=0, tint=(.70, .93, 1), alpha=.55); m.material(i, color=[.42, .68, .85]); m.reassign(m.sel(mat=2), i)                 # icicles of clear ice
g = m.glassmat('glass.window', tint=(.66, .93, 1), alpha=.08)
sac(m, .460, -.135, .215, .105, .010, g, dir=(1, .45, 0), n=4, rings=7, segs=40)      # cryo tank
sac(m, .468, .010, .050, .092, .007, g, dir=(1, .45, 0), n=4)
sac(m, .215, -.032, .112, .052, .006, g, dir=(1, -.75, 0), n=4, rings=5, segs=36)
breathe(m, rate=.25, amt=.3)
m.save()
