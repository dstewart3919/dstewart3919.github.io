import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v056_twinhullcobra')
m.canopy([38, 39, 40, 41, 42, 43], seats=1, tint=(.75, .88, .95), helmet=(.1, .2, .4), glow=(.2, .8, 1), accent=(1, .5, .1), rail=0, skirt=0)
m.navs()
m.beacon(-1.5, col=(.2, .8, 1))
m.chin(3.6, x=2.42, r=.09, mirror=True)
m.save()
