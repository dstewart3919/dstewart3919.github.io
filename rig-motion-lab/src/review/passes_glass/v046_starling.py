import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v046_starling')
m.canopy([87], tint=(.62, .82, .95), helmet=(.4, .42, .45), suit=(.04, .06, .12), glow=(.1, .55, 1), accent=(.1, .9, 1), inset=.1)
m.navs()
m.fintip(col=(.4, .8, 1))
m.beacon(-1, col=(.1, .5, 1))
m.chin(4.2)
m.save()
