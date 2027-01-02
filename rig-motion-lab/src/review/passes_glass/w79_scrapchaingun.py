import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w79_scrapchaingun')
m.pane(-.2385, -.2770, .3800, .4050, frame=np.array([.10, .06, .04]), rough=.8, metal=.4)
m.side(-.3225, .3905, .0050, RED, 1.7, dict(mode='breathe', rate=.5, amt=.6), frame=np.array([.12, .07, .045]))
m.done()
