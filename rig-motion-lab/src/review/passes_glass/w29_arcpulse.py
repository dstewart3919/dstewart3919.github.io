import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w29_arcpulse', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.62, .92, 1), alpha=.08); C = (.09, .62, 1); L = dict(mode='breathe', rate=.5, amt=.3)
a, b = np.array([0, .3525, .1555]), np.array([0, .3525, .1785]); th = np.arange(40) * np.pi / 20; V = []                         # glass ring round the coil
for z, r in ((a[2], .0535), (.1585, .0578), (.1670, .0590), (.1755, .0578), (b[2], .0535)): V += [[np.cos(t) * r, .3525 + np.sin(t) * r, z] for t in th]
F = [[k * 40 + i, k * 40 + (i + 1) % 40, k * 40 + 40 + (i + 1) % 40] for k in range(4) for i in range(40)] + [[k * 40 + i, k * 40 + 40 + (i + 1) % 40, k * 40 + 40 + i] for k in range(4) for i in range(40)]
m.add(V, F, bone='weapon', mat=g, color=(1, 1, 1), wear=0, angle=80)
m.box([0, .354, .3178], [.058, .040, .0022], bev=.0008, mat=g, color=(1, 1, 1), wear=0, bone='weapon')                          # pane over the emitter slots
cells(m, .380, .055, .056, .011, 6, (.62, .92, 1), C, 1.4, L)
cells(m, .318, .085, .030, .009, 3, (.62, .92, 1), C, 1.1)
c = at(m, .378, -.105); m.lens(c, (1, 0, 0), .0048, bone='weapon', light=(C, 1.8, L), tint=(.62, .92, 1), mirror=True, segs=18)
m.save()
