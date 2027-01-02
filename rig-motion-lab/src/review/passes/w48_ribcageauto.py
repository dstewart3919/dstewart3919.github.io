import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w48_ribcageauto')
only_flash(m)
body(m, n=2.1, lum=.35, top=(.492, 2.433), nrm=.45, wmin=.006, tris=44000)
barrel(m, .362, .285, .312, .0125, bore=.62, color=(.35, .3, .22), rough=.6, metal=0)
m.save()
