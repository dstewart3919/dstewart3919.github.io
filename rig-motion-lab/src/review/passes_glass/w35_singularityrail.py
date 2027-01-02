import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w35_singularityrail', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.88, .60, 1), alpha=.04)
for y, z, w, h in ((.376, .355, .180, .036), (.376, .203, .086, .036), (.376, .070, .096, .036), (.411, -.035, .160, .032), (.420, .245, .190, .018)): sac(m, y, z, w, h, .005, g, n=5, segs=36, rings=4)       # coils in glass tubes
c = at(m, .369, -.375); m.lens(c, (1, 0, 0), .0075, bone='weapon', light=((.65, .12, 1), 1.8, dict(mode='pulse', rate=.5, amt=.5)), tint=(.88, .6, 1), mirror=True, segs=18)
breathe(m, amt=.35, gain=1.5)
m.save()
