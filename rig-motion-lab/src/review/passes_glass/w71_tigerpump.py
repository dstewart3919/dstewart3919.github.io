import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w71_tigerpump')
m.rear(-.17, .4315, .0040); m.front(.38, .4235)
m.done()
