import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w18_anvilcannon')
m.rear(-.36, .487, .0095, r=.0021)
m.pane(-.190, -.236, .377, .410)
m.side(-.333, .405, .0036, GREEN, 1.8); m.side(-.333, .388, .0036, AMBER, 1.8)
m.done()
