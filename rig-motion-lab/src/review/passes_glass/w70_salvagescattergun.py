import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w70_salvagescattergun')
q = m.hit([0, .6, .452], [0, -1, 0]); m.bead(q, .0042, m.glassmat('glass.amber', tint=[.80, .14, .01], solid=1), base=BRASS * .7)
m.done()
