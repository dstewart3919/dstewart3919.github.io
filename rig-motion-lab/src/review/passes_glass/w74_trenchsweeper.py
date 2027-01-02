import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w74_trenchsweeper')
q = m.hit([0, .6, .462], [0, -1, 0]); m.bead(q, .0036, m.glassmat('glass.amber', tint=[.80, .14, .01], solid=1))
m.done()
