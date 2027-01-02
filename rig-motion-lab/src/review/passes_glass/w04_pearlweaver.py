import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w04_pearlweaver', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(1, .78, .30), alpha=.03); H = ((1, .55, .10), 1.3, .62, dict(mode='breathe', rate=.35, amt=.4))
sac(m, .366, .024, .105, .021, .0035, g, n=4, up=tilt(4))                # amber glass over the light channel
sac(m, .365, .1325, .015, .068, .003, g)
sac(m, .3685, -.058, .036, .020, .005, g, core=H)                                # citrine cabochon
sac(m, .249, -.100, .020, .034, .004, g, up=tilt(-25), core=H)                   # grip inlay
breathe(m)

m.save()
