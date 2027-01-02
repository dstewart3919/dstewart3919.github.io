import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w76_vulcancompact')
m.side(.130, .4265, .0036, GREEN, 1.8); m.side(.130, .4105, .0036, AMBER, 1.8, dict(mode='breathe', rate=.4, amt=.5))
m.rear(-.30, .4905, .0080)
m.done()
