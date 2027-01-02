import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w43_demoncannon')
only_flash(m)
body(m, n=2.1, lum=.22, top=(.521, .583), topz=(-9, .22), nrm=.4, wmin=.016, tris=44000)
teeth(m, [(.52, .27), (.57, .27), (.63, .28)], 7, .05, .010, xmax=.17, inset=.02, color=(.16, .12, .09))
m.save()
