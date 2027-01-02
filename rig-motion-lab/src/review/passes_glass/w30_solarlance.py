import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w30_solarlance', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(1, .74, .28), alpha=.09); L = dict(mode='breathe', rate=.35, amt=.4); H = ((1, .55, .08), 1.3, .6, L)
m.lathe([.0425, .372, .36], [.0525, .372, .36], [(0, .0170), (.35, .0160), (.7, .0118), (.92, .006), (1, .001)], mat=g, color=(1, 1, 1), wear=0, bone='weapon', angle=80, mirror=True)   # glass over the sun lamps
sac(m, 0, .257, .040, .085, .007, g, dir=(0, 1, 0), up=(0, 0, 1), n=4, mirror=False)              # solar window on top
sac(m, .287, -.036, .034, .020, .004, g, n=4, up=tilt(40), core=((1, .55, .08), 1.5, .75, L))     # cell window low on the body
sac(m, .345, -.015, .030, .018, .005, g, core=H); sac(m, .340, .040, .022, .013, .004, g, core=H); sac(m, .336, .083, .016, .010, .003, g, core=H)
eyeglass(m, [0, .371, .4838], .0122, .005, g, segs=20)
breathe(m)
m.save()
