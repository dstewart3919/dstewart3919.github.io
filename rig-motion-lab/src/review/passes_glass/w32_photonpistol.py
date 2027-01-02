import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w32_photonpistol', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.55, 1, .60), alpha=.04); C = (.10, 1, .18); L = dict(mode='breathe', rate=.4, amt=.35)
eyeglass(m, [0, .353, .1355], .0108, .0045, g, segs=28)                    # lens in the emitter
m.box([.0158, .353, .059], [.0024, .0052, .080], bev=.0008, mat=g, color=(1, 1, 1), wear=0, bone='weapon', mirror=True)
cells(m, .3685, -.010, .022, .0050, 4, (.55, 1, .6), C, 1.4, L)
c = at(m, .290, -.092); m.lens(c, (1, 0, 0), .0032, bone='weapon', light=(C, 1.8), tint=(.55, 1, .6), mirror=True, segs=16)
m.save()
