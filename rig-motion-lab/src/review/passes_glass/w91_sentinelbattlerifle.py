import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w91_sentinelbattlerifle')
f, b = m.old_glass(); m.objective(f[0], f[1], coat=VIOLET); m.eyepiece(b[0], b[1])
m.front(.27, .4165, r=.0017)
m.done()
