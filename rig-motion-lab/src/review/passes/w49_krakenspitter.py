import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w49_krakenspitter')
only_flash(m)
body(m, holes=[(-.12, .29)], n=2.1, lum=.2, wk=.85, top=(.5, 1.13), topz=(-9, .42), nrm=.4, wmin=.01, tris=42000)
m.save()
