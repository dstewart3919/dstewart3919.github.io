import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w80_supportsquadgun')
m.rear(-.25, .4650, .0062, r=.0016); m.front(.30, .4385, r=.0018)
m.done()
