import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v041_silverarrow')
m.canopy([84], tint=(.88, .93, .92), helmet=(.16, .08, .03), suit=(.06, .035, .015), glow=(1, .62, .2), accent=(.2, 1, .4), hud=False)
m.navs()
m.fintip()
m.beacon(-1)
m.landing(3.9)
m.save()
