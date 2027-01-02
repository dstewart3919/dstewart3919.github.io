import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w23_grenadiergl')
m.rear(-.18, .519, .0085); m.front(.36, .521)
m.slot(.264, .304, .4830, .0042, AMBER, 1.6)
m.done()
