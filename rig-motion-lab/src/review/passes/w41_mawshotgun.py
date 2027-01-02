import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w41_mawshotgun')
only_flash(m)
body(m, n=2.1, lum=.2, top=(.505, 1.149), topz=(-9, .20), nrm=.4, wmin=.01, tris=42000)
teeth(m, [(.31, .345), (.36, .345), (.42, .35), (.475, .355)], 10, .034, .0068)
m.save()
