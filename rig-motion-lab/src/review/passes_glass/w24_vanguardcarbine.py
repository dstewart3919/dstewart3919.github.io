import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w24_vanguardcarbine')
f, b = m.old_glass(); m.objective(f[0], f[1], coat=COATG); m.eyepiece(b[0] - [0, 0, .0095], b[1], cross=False, big=.12, ring=True, k=3)
p = m.hit([0, .2690, .5], [0, 0, -1]); print('torch', p); m.torch(p - [0, 0, .001], .0092)
m.done()
