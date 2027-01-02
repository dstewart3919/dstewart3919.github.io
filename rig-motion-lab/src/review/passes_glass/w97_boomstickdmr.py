import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w97_boomstickdmr')
f, b = m.old_glass(); m.objective(f[0], f[1], coat=COATB); m.eyepiece(b[0], b[1])
m.done()
