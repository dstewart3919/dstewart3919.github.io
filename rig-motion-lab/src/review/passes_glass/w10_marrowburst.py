import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w10_marrowburst', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.78, 1, .32), alpha=.05)
for y, z, w, h, r, d in ((.381, .110, .046, .034, .006, (1, 0, 0)), (.380, .029, .060, .044, .008, (1, 0, 0)), (.399, -.080, .078, .050, .010, (1, .1, 0)), (.455, -.102, .042, .028, .006, (1, .9, 0)), (.372, .268, .085, .030, .006, (1, 0, 0))): sac(m, y, z, w, h, r, g, dir=d)
for x in (-.037, .037):
    for y in (.335, .41): eyeglass(m, [x, y, .4755], .0275, .010, g, segs=20)
m.glow_from_paint(hue=(58, 110), sat=.52, val=.42, strength=2.2, add=True, light=dict(mode='breathe', rate=.4, amt=.45))
boost(m, 1.9)
m.save()
