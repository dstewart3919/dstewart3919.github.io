import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w33_ioncutter', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(1, .32, .22), alpha=.05); C = (1, .08, .04); L = dict(mode='breathe', rate=.5, amt=.4)
sac(m, .350, .362, .070, .028, .005, g, n=4)                               # hot slot behind red glass
eyeglass(m, [0, .352, .4415], .0355, .014, m.glassmat('glass.window', tint=(1, .42, .32), alpha=.03))
cells(m, .366, -.088, .040, .012, 4, (1, .6, .3), (1, .30, .05), 1.4)       # charge window
c = at(m, .383, -.215); m.lens(c, (1, 0, 0), .0095, bone='weapon', light=(C, 1.7, L), tint=(1, .4, .3), mirror=True, segs=20)
c = at(m, .318, .165); m.lens(c, (1, 0, 0), .0055, bone='weapon', light=((1, .30, .05), 1.6), tint=(1, .6, .3), mirror=True, segs=16)
boost(m, 1.9)
m.save()
