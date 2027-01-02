import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w78_tripodgatling')
for s in (1, -1):                                                        # oil sight glass in the brass jacket
    p = m.hit([s * .3, .5445, -.217], [-s, 0, 0]); print(p); m.turn(p, [s, 0, 0], [(-.004, .0098), (.002, .0098), (.003, .0088), (.003, .0076), (.001, .0072)], 24, color=BRASS, rough=.3, metal=.9, angle=30)
    m.turn(p, [s, 0, 0], [(.0008, .0074), (.0028, .0071), (.0042, .0045), (.0047, .0004)], 24, mat=m.glassmat('glass.amber', tint=[.80, .14, .01], solid=1), color=(1, 1, 1), wear=0, angle=80)
m.done()
