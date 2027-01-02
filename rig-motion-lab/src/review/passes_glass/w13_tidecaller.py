import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w13_tidecaller', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.45, 1, .95), alpha=.10); L = dict(mode='breathe', rate=.3, amt=.5)
sac(m, .385, -.151, .034, .034, .008, g, core=((.08, .85, .8), 1.4, .6, L))                                 # heart of the shell
sac(m, .265, .027, .036, .016, .003, g, n=4, core=((.08, .85, .8), 1.7, .8, L))
for i, k in enumerate((.36, .29, .22, .15, .08)): sac(m, .381, k, .013, .013, .0045, g, core=((.08, .85, .8), 1.4, .6, L), rings=3, segs=14)
for q in (20, 47, 74, 101, 128, 155): t = np.radians(q); y, z = .385 + .135 * np.sin(t), -.151 + .118 * np.cos(t); n = np.array([1, .75 * np.sin(t), .5 * np.cos(t)]); sac(m, y, z, .030, .030, .007, g, dir=n, core=((.08, .85, .8), 1.4, .55, L), rings=3, segs=16)
eyeglass(m, [0, .387, .4425], .044, .018, g)
breathe(m)
m.save()
