import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v057_gravitylancer')
m.canopy([12], tint=(.85, .68, .36), helmet=(.35, .22, .05), suit=(.03, .02, .012), glow=(1, .62, .15), accent=(1, .3, .05))
m.navs()
m.fintip(col=WARM)
m.chin(2.4, r=.06)
m.save()
