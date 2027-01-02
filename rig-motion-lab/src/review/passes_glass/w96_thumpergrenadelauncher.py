import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w96_thumpergrenadelauncher')
m.rear(-.12, .4215, .0072, r=.0018); m.front(.13, .4460, r=.0019)
m.done()
