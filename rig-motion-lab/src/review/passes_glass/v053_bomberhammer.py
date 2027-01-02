import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v053_bomberhammer')
m.canopy([14], tint=(.9, .86, .7), helmet=(.4, .25, .03), suit=(.05, .05, .055), glow=(1, .6, .15), accent=(.2, 1, .4))
m.navs()
m.beacon(0, col=AMBER)
m.chin(4.6, x=.7, r=.12, mirror=True)
m.save()
