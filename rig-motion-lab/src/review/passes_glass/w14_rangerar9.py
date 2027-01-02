import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w14_rangerar9')
f, b = m.old_glass(); m.objective(f[0], f[1], coat=COATA); m.eyepiece(b[0], b[1], cross=False, big=.10, ring=True)
m.front(.30, .4265)
m.done()
