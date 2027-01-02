import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v017_thunderhawk')
# a real cabin: the body is hollowed between the screens, lined, and the six panes become glass over true openings
P = {k: m.tri([k]) for k in (15, 16, 17, 18, 19, 20)}
im = m.cabin(-1.42, .62, .33, n=20, m=15, off=.025, col=(.035, .03, .03), ceil=(.16, .15, .14))
for q, ax in ((17, 1), (18, 1), (15, 0), (16, 0), (19, 0), (20, 0)): m.hole(m._find(P[q]), ax, im, inset=.006, depth=.16)
for q in P: m.pane(m._find(P[q]), 'car.windscreen')
SK = (.028, .022, .02); WH = (.42, .4, .36)
for x in (-.36, .36): m.chair([x, .42, -.22], .92, SK, stripe=WH)
m.chair([0, .46, -.92], .8, SK, wide=1.35)
m.box([0, .82, .52], [1.36, .15, .3], bev=.04, bone='body', color=(.018, .018, .019), rough=.7, metal=0); m.box([0, .52, .0], [.17, .22, .95], bev=.03, bone='body', color=(.02, .02, .021), rough=.6, metal=.1); m.cyl([0, .62, .12], [0, .75, .06], .012, bone='body', color=(.4, .4, .42), rough=.2, metal=.9); m.lathe([0, .74, .065], [0, .79, .045], [(0, .012), (.5, .024), (1, .008)], 10, bone='body', color=WH, rough=.3, metal=0)
m.wheel_([.36, .84, .23], .17, 68)
D, U = unit([0, .25, -1]), unit([0, 1, .25])
for o in (-.1, .1): m.lens([.36 + o, .845, .368], D, .062, bone='body', light=((1, .72, .4), .8), ring=True, segs=16)
m.screen([0, .82, .365], [.2, .08], D, U, (1, .6, .25), strength=.9)
# lamps: glass headlamp domes over a chrome bowl and a lit bulb, lit indicators, red lenses over the tail lamps
B = [m.tri([q]) for q in (160, 161)]; L = [m.tri([q]) for q in (164, 165, 166, 167)]; T = [m.tri([q]) for q in range(172, 178)]; m.gone([162, 163])
for x in (-1, 1): m.lathe([x * .768, .63, 2.150], [x * .768, .63, 2.185], [(0, .02), (.05, .03), (.9, .093), (1, .096), (.98, .09)], 24, bone='body', color=(.6, .61, .62), rough=.12, metal=.95); m.lathe([x * .768, .63, 2.162], [x * .768, .63, 2.192], [(0, .018), (.6, .030), (1, .008)], 14, bone='body', mat=m.lightmat((1, .9, .7), 4.5), color=(1, 1, 1), wear=0)
for q in B: m.pane(m._find(q), 'car.headlight', alpha=.06)
for q in L: m.reassign(m.sel(parts=m._find(q)), m.lightmat(AMBER, 1.5))
for q in T: m.reassign(m.sel(parts=m._find(q)), m.lightmat((1, .03, .015), 1.3))
for x in (-.72, -.55, -.38, .38, .55, .72): m.box([x, .66, -2.240], [.152, .10, .012], bev=.004, bone='body', mat=m.glassmat('glass.window', tint=(.75, .05, .04), alpha=.12), color=(1, 1, 1), wear=0)
m.save(views=[([0, 1.0, 0], 2.7, .8, .25), ([0, 1.0, 0], 2.2, 1.57, .12), ([0, 1., 0], 2.7, 3.6, .35), ([0, .7, 2.1], 1.9, .4, .1), ([0, .7, -2.1], 1.9, 2.9, .1)])
