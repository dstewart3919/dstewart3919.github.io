import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w46_gutterhound')
only_flash(m)
body(m, n=2.2, lum=.2, top=(.487, 1.406), topz=(-9, .42), nrm=.4, wmin=.009, tris=42000)
teeth(m, [(.30, .315), (.36, .305), (.43, .30)], 7, .026, .0055)
m.save()
