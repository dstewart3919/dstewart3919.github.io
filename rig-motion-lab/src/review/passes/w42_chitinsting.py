import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w42_chitinsting')
only_flash(m)
body(m, n=2.1, lum=.18, top=(.498, 2.046), topz=(-9, .24), nrm=.4, wmin=.006, tris=40000, rear=endv(art(113, 118, 92, 95, True), .06, .345, .065, .02))
m.save()
