import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v033_nightglidebomber')
m.gone([156, 157])
m.canopy([21], seats=-2, tint=(.6, .5, .32), helmet=(.05, .05, .055), rail=0, skirt=0)
m.navs()
m.beacon(1)
m.landing(1.1)
m.save()
