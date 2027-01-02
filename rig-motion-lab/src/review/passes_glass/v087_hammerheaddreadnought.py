"""Hammerhead Dreadnought: glazed conning deck, amber windows on castle and galleries, red channels, a glass lens on the spinal gun, lit bells."""
from _ships_lib import *

s = Ship('v087_hammerheaddreadnought'); m = s.m; RD = (1., .10, .04); AM = (1., .66, .42)
s.beacons(); s.clear(); s.engines((1., .22, .045), hot=(1., .62, .42)); s.strips(RD, 1.7)
s.gallery((0, -9.2), 34.6, 35.9, (7.4, 6.8), (7.2, 6.6), .22, col=(.12, .115, .1), accent=RD, warm=AM)
m.lathe((0, 11.2, 41.3), (0, 11.2, 42.), [(0, 1.95), (.35, 1.8), (.7, 1.3), (1, .1)], mat=m.glassmat('glass.window', tint=[1., .55, .45], alpha=.07), wear=0, angle=80, segs=24)
s.windows([('+x -x', [[-22, 23, -24], [22, 44, 6]], 1), ('+z -z', [[-12, 23, -34], [12, 44, 6]], 1), ('+x -x', [[-22, 9.6, -24], [22, 14.6, 12]], .8), ('+x -x', [[-22, 6.6, 27], [22, 15.4, 40]], .8), ('+x -x', [[-22, 5, -32], [22, 21, 27]], .3)], color=AM, clear=False)
s.slots([('+x -x', [[-22, 6, -30], [22, 21, 38]], .35), ('+z', [[-18, 7, 30], [18, 15, 42]], .5)], RD, 2., deck=1.6)
s.navs(12, -19, stern=(0, 23, 0), strobe=('+y', (0, 0, 30)))
s.flood([(4.9, 25), (5.6, 8), (4.6, -13), (12, -25), (13, 33)], warm=(1., .45, .22), k=.10)
s.done()
