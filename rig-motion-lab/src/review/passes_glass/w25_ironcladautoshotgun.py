import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w25_ironcladautoshotgun')
m.rear(-.16, .4555, .0085, col=AMBER); m.front(.38, .4565, col=AMBER)
m.done()
