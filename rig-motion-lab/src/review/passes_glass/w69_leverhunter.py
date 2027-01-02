import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w69_leverhunter')
q = m.hit([0, .6, .5085], [0, -1, 0]); m.bead(q, .0032, h=.5, mat= m.glassmat('gem.ruby', solid=1))
m.done()
