import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v047_voidneedle')
m.canopy([12], tint=(.55, .3, .28), helmet=(.03, .03, .03), suit=(.02, .02, .022), glow=(1, .06, .03), accent=(1, .3, .05))
m.navs()
m.fintip(col=RED)
m.beacon(-1)
m.chin(3.2, r=.05)
m.save()
