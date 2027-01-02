import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w72_quadbarrelhammer')
m.front(.36, .4460, r=.0020); m.rear(-.13, .4445, .0085)
m.done()
