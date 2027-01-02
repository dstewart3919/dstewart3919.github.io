import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w68_swatauto12')
f = m.old_glass()[0]; m.torch(f[0], f[1])
m.done()
