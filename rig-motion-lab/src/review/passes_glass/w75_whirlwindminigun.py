import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w75_whirlwindminigun')
m.side(-.311, .413, .0040, GREEN, 1.8); m.side(-.311, .387, .0040, AMBER, 1.8, dict(mode='breathe', rate=.4, amt=.5))
m.done()
