import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w44_tusklauncher', base=GLASSBASE); C = (1, .50, .06)
p, n = side(m, .368, -.056, .012, (2, 0, .4)); eye(m, p, n, .0150, C, 1.8, lid=(.10, .06, .035), sink=.1, squash=(1.1, 1))
for z, y, r in ((.004, .395, .0085), (.066, .390, .0065)): p, n = side(m, y, z, r, (1, 0, 0)); bead(m, p, n, r, C, 1.3, tint=[1, .7, .3], mirror=True, sink=.2)      # resin drops in the hollow
p, n = seat(m, [0, 2, -.042], [0, -1, 0], .015); cabochon(m, p, n, .0125, 'glass.amber', up=[0, 0, 1], squash=(1, 1.7), rim=(.13, .085, .045), sink=.15, h=.55)
m.save()
