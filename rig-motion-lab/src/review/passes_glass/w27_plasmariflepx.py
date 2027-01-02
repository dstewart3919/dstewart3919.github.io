import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w27_plasmariflepx', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(1, .62, .95), alpha=.03)
sac(m, .368, .128, .275, .066, .008, g, n=6, segs=40)                    # plasma coil in a glass tube
for y, z, w, h in ((.375, -.170, .064, .017), (.381, -.247, .052, .017), (.369, -.035, .050, .026), (.432, .316, .064, .015), (.287, .316, .062, .015), (.361, .335, .054, .040)): sac(m, y, z, w, h, .003, g, n=5)
sac(m, 0, .115, .056, .300, .008, g, dir=(0, 1, 0), up=(0, 0, 1), n=6, segs=40, mirror=False)
eyeglass(m, [0, .362, .4785], .047, .017, g)
breathe(m, amt=.25, gain=1.45)
m.save()
