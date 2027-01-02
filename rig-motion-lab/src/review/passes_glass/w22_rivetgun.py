import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w22_rivetgun')
for s in (1, -1):
    p = m.hit([s * .3, .447, -.128], [-s, 0, 0]); p[2] = -.112; print(p); m.gauge(p + [s * .002, 0, 0], [s, 0, 0], .0245, needle=55 * s, glow=((1, .55, .20), .30))
    p = m.hit([s * .3, .383, -.221], [-s, 0, 0]); print(p); m.turn(p, [s, 0, 0], [(-.004, .0150), (.004, .0165), (.005, .0145), (.005, .0125), (.0015, .012)], 26, color=BRASS * .7, rough=.45, metal=.8, angle=30)
    m.turn(p, [s, 0, 0], [(.0012, .0122), (.0035, .0118), (.0055, .008), (.0062, .0006)], 26, mat=m.glassmat('glass.amber', solid=1), color=(1, 1, 1), wear=0, angle=80)
m.done()
