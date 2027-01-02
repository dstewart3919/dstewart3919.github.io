import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w39_boneripper')
only_flash(m)
body(m, n=2., lum=.3, top=(.498, 1.324), topz=(-9, .40), nrm=.5, wmin=.008, tris=44000, soft=2)
teeth(m, [(.36, .305), (.42, .305), (.475, .315)], 7, .024, .0055, inset=.008)
m.save()
