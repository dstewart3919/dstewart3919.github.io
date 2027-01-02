import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w01_voidlancer', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.35, .95, 1), alpha=.02)
sac(m, .358, .235, .165, .052, .007, g)                                  # ribbed gill behind glass
sac(m, .364, -.095, .165, .050, .007, g, up=tilt(14))                    # long curved gill
sac(m, .405, .255, .13, .022, .004, g, dir=(.85, .5, 0))                 # upper light slit
sac(m, .315, -.412, .042, .10, .005, g, up=tilt(18))                     # stock vents
eyeglass(m, [0, .36, .4365], .033, .014, g)                              # lens over the lit core
breathe(m, amt=.25, gain=1.6)
boost(m, 1.9)
m.save()
