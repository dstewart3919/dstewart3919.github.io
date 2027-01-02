import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w15_breacher12')
q = m.hit([0, .6, .318], [0, -1, 0])                                   # fibre bead at the front of the rail
m.box(q + [0, .0015, 0], [.010, .005, .026], .001, color=BK, rough=.5, metal=.6, **W)
for z in (-.009, .009): m.box(q + [0, .0055, z], [.0055, .0065, .004], .0008, color=BK, rough=.5, metal=.6, **W)
m.cyl(q + [0, .0068, -.0125], q + [0, .0068, .0125], .0016, bev=.0003, segs=14, mat=m.lightmat(GREEN, 1.8), color=(1, 1, 1), wear=0, **W); m.cyl(q + [0, .0068, -.007], q + [0, .0068, .007], .0022, bev=.0003, segs=14, mat=m.glassmat('glass.window', tint=[.4, 1, .5]), color=(1, 1, 1), wear=0, **W)
m.done()
