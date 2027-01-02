import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w34_novalauncher', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.60, .97, 1), alpha=.03)
sac(m, .416, .182, .235, .108, .009, g, n=5, rings=5, segs=40)             # reactor side window
sac(m, 0, .122, .125, .275, .010, g, dir=(0, 1, 0), up=(0, 0, 1), n=5, rings=5, segs=40, mirror=False)
c = at(m, .398, -.110); m.lens(c, (1, 0, 0), .0165, bone='weapon', light=((.08, .85, 1), 1.7, dict(mode='pulse', rate=.5, amt=.5)), tint=(.6, .97, 1), mirror=True, segs=26)     # hub lamp
sac(m, .404, -.200, .055, .024, .003, g, n=4); sac(m, .416, -.389, .034, .016, .003, g, n=4)
breathe(m, amt=.25, gain=1.35)
m.save()
