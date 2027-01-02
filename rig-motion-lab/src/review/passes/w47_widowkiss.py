import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w47_widowkiss')
only_flash(m)
body(m, holes=[(-.38, .35), (-.15, .315)], n=2.1, lum=.12, wk=.8, top=(.499, 1.2), topz=(-9, .40), nrm=.3, rough=.5, wmin=.008, tris=42000)
m.save()
