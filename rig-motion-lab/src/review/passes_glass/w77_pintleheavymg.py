import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w77_pintleheavymg')
m.rear(-.27, .4935, .0052, r=.0016); m.front(.34, .4815, r=.0018)
m.done()
