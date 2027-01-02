import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w86_ravensuppressedsmg')
f, b = m.old_glass(); m.objective(f[0], f[1], coat=[.40, .05, .05]); m.eyepiece(b[0], b[1], cross=False, big=.12, k=3)
m.done()
