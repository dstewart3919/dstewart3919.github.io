import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w73_rotaryshellslinger')
m.rear(-.02, .4535, .0065, r=.0016)
for s in (1, -1):                                                        # amber glass boss in the brass medallion of the drum
    p = m.hit([s * .3, .374, .137], [-s, 0, 0]); print(p); m.turn(p, [s, 0, 0], [(-.003, .0092), (.0012, .0092), (.002, .0082), (.002, .0074), (.0005, .007)], 24, color=BRASS, rough=.35, metal=.85, angle=30)
    m.turn(p, [s, 0, 0], [(.0004, .0072), (.0026, .0068), (.0046, .0045), (.0052, .0004)], 24, mat=m.glassmat('glass.amber', tint=[.80, .14, .01], solid=1), color=(1, 1, 1), wear=0, angle=80)
m.done()
