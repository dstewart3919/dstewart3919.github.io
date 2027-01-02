import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v050_marauderbrute')
C = [m.tri([q]) for q in (201, 202, 203)]
m.canopy([201, 202, 203], consoles=False, e=1.6, seats=-2, s=.85, inset=.01, lip=-.8, depth=1.0, tint=(.9, .84, .66), helmet=(.3, .1, .03), glow=(1, .6, .15), accent=(.2, 1, .4), rail=0, skirt=0)
for T, ax in zip(C, (0, 1, 0)): m.cut(m.hullsel(), [m.polyfield(m.outline(m._find(T), ax)[0], [i for i in range(3) if i != ax], -.02), (lambda P: P[:, 1] - 4.6) if ax == 1 else (lambda P: .35 - np.abs(P[:, 0])), lambda P: 3.0 - P[:, 1]])
# crew cabin windows on the shoulders, headlamps under the brow, engine cores
for z in (-.31, .26, .83): m.window([2.815, 4.2, z], [.2, .36], [1, 0, 0], bone='body', light=(WARM, 1.2), color=(.05, .05, .047), mirror=True)
for x in (.75, 1.15): m.lamp([x, 2.2, 30], [0, 0, -1], .13, col=(1, .85, .6), strength=3, out=(0, 0, 1)); m.lamp([-x, 2.2, 30], [0, 0, -1], .13, col=(1, .85, .6), strength=3, out=(0, 0, 1))
m.navs(r=.09); m.beacon(-1.5, col=AMBER, x=.8)
m.eye += [([0, 3, 5], 6, .4, .15), ([2.7, 4, .3], 3, 1.4, .2)]
m.save()
