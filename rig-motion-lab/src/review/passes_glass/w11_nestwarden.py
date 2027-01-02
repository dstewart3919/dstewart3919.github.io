import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w11_nestwarden', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(1, .34, .16), alpha=.07); L = dict(mode='breathe', rate=.45, amt=.5)
sac(m, .402, .068, .150, .080, .016, g, core=((1, .09, .03), 1.0, .42, L), rings=7, segs=32)       # the egg
sac(m, .284, .112, .060, .036, .009, g, core=((1, .09, .03), 1.0, .45, L)); sac(m, .490, -.140, .070, .036, .009, g, dir=(1, .3, 0), core=((1, .09, .03), 1.0, .45, L))
breathe(m, rate=.45)
m.save()
