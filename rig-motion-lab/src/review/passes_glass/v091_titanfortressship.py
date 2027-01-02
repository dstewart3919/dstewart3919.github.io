"""Titan Fortress Ship: glazed citadel deck, lit decks in the waist trenches and terraces, a lit bow gate, lift and drive bells with depth, belly lamps."""
from _ships_lib import *

s = Ship('v091_titanfortressship'); m = s.m; AM = (1., .46, .16)
s.beacons(); s.clear(); s.engines((1., .24, .045), hot=(1., .66, .45)); s.strips((1., .7, .44), 2.)
s.gallery((0, -6.6), 34.8, 36.2, (9.4, 9.4), (9.2, 9.2), .2, col=(.12, .11, .1), accent=AM, pane=1.2); s.gallery((0, -6.75), 38.8, 40, (6.6, 5.6), (6.4, 5.4), .2, col=(.26, .15, .045), accent=AM, pane=1.2)
s.paint(lambda C, N: np.where((np.abs(C[:, 0]) < 4.7) & (C[:, 2] > 38) & (C[:, 1] > 2.8) & (C[:, 1] < 15), .045, 0), (1., .7, .4))
s.windows([('+x -x', [[-24, 21.4, -36], [24, 42, 26]], .9), ('+z -z', [[-16, 21.4, -36], [16, 42, 26]], .9), ('+x -x', [[-24, 8.2, -38], [24, 9.7, 38]], 1, dict(minrun=1)), ('+x -x', [[-24, 14.7, -38], [24, 16.1, 38]], 1, dict(minrun=1)), ('+x -x +z', [[-24, 4.6, -38], [24, 20, 42]], .3)], deck=1., clear=False)
s.slots([('+x -x', [[-24, 5, -38], [24, 20, 38]], .16), ('+z', [[-20, 5, 34], [20, 20, 42]], .3)], AM, 2.2, deck=1.7)
s.navs(12, 0, r=.55, stern=(0, 13, 0), strobe=('+y', (0, 0, 34)))
s.flood([(6.4, 14), (6.4, 0), (6.4, -14), (15.5, 7), (15.5, -7), (4, 31), (4, -31)], warm=(1., .7, .4), k=.10)
s.done()
