import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w83_alleysmg')
m.rear(-.15, .4130, .0046, r=.0014); m.front(.17, .4115, r=.0015)
m.done()
