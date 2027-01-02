import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w19_hammerfall')
L = m.old_glass(); f, b = L[0], L[-1]; m.objective(f[0], f[1], coat=COATA); m.eyepiece(b[0], b[1])
m.side(-.0935, .3725, .0045, GREEN, 1.8, dict(mode='breathe', rate=.4, amt=.5))
m.done()
