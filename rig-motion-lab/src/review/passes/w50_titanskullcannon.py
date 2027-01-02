import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w50_titanskullcannon')
only_flash(m)
body(m, n=2.2, lum=.2, top=(.505, .592), topz=(-9, .55), nrm=.4, wmin=.016, tris=44000, front=endv(art(113, 122, 60, 92), .10, .325, .17, .16), rear=endv(art(113, 122, 78, 85, True), .11, .29, .17, .04))
m.save()
