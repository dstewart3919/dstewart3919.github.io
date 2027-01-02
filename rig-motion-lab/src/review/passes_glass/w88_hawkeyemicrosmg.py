import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w88_hawkeyemicrosmg')
m.rear(-.14, .4535, .0055, r=.0015, col=AMBER); m.front(.16, .4625, r=.0016, col=AMBER)
m.done()
