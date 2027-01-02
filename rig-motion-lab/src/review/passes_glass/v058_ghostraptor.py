import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v058_ghostraptor')
m.canopy([23], tint=(.5, .75, .78), helmet=(.08, .09, .1), suit=(.02, .022, .024), glow=(.1, .9, 1), accent=(1, .4, .1), rail=0, skirt=0)
m.navs()
m.save()
