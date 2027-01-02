import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w07_emberfang', base=GLASSBASE)
o = m.glassmat('glass.obsidian', solid=1); m.reassign(m.sel(mat=2), o)      # obsidian teeth and spines
g = m.glassmat('glass.window', tint=(1, .55, .14), alpha=.05)
sac(m, .3435, .0165, .0180, .0150, .0030, g, sink=.0004, gap=.0004, reach=.012)       # wet glass eye
sac(m, .345, -.027, .020, .008, .0016, g, up=tilt(-32), sink=.0003, gap=.0003, reach=.012)
breathe(m, rate=1.4, amt=.28, mode='flicker')
m.save()
