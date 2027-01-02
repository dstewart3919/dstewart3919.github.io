import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w43_demoncannon', base=GLASSBASE); C = (1, .60, .10); FL = dict(mode='flicker', rate=2, amt=.2)
p, n = side(m, .397, .538, .02, (0, .15, .6)); eye(m, p, n, .0215, C, 3.4, lid=(.03, .018, .014), sink=.3, light=FL)
p, n = front(m, .057, .446, .02, (.1, 0, .6)); eye(m, p, n, .0190, C, 3.4, lid=(.03, .018, .014), sink=.3, light=FL, slit=.2, squash=(1.25, .9), roll=-12)
p, n = side(m, .252, -.103, .03); cabochon(m, p, n, .030, 'glass.window', tint=[1, .55, .2], mirror=True, segs=16, rim=(.025, .02, .018), rough=.6, glow=((1, .30, .03), 1.8, dict(mode='breathe', rate=.35, amt=.5)), sink=.15, h=.6)      # furnace eye in the flank boss
m.save()
