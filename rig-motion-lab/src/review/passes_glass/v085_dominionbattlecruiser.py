"""Dominion Battlecruiser: glazed command deck, deck rows of small windows, amber channels, lit bells, navigation lights, belly lamps."""
from _ships_lib import *
s = Ship('v085_dominionbattlecruiser'); AM = (1., .42, .14)
s.beacons(); s.clear(); s.engines((1., .24, .045), hot=(1., .66, .45))
s.gallery((0, -18.6), 28.2, 30.2, (8.2, 7.6), (7.9, 7.3), .35, col=(.1, .1, .11), accent=(1., .5, .14))
s.windows([('+x -x', [[-40, 21, -30], [40, 36, -4]], .85), ('+z -z', [[-9, 21, -40], [9, 36, 0]], 1), ('+x -x', [[-40, 8.6, -34], [40, 13.2, 32]], .95, dict(minrun=1)), ('+x -x', [[-40, 13.2, -30], [40, 20, 24]], .5)], clear=False)
s.slots([('+x -x', [[-40, 10, -30], [40, 12.4, 34]], .5)], AM, 2.1, deck=1.3)
s.navs(13.3, -28.5, stern=(0, 17, 0), strobe=('+y', (0, 0, -30)))
s.flood([(4.5, 14), (6.6, 2), (11.5, -9), (11.5, -21), (2.4, 27)])
s.done()
