import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w100_pioneerlonggun')
for s in (1, -1):                                                        # garnet in the scroll of the lock plate
    p = m.hit([s * .3, .3730, -.1180], [-s, 0, 0]); print(p); m.turn(p, [s, 0, 0], [(-.003, .0062), (.0008, .0062), (.0014, .0054), (.0014, .0048), (.0003, .0046)], 20, color=(.45, .44, .42), rough=.35, metal=.9, angle=30)
    m.turn(p, [s, 0, 0], [(.0003, .0047), (.0018, .0044), (.0031, .0028), (.0035, .0003)], 20, mat=m.glassmat('gem.ruby', solid=1), color=(1, 1, 1), wear=0, angle=80)
m.done()
