import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w89_urbancobrapdw')
f = m.old_glass()[0]; m.torch(f[0], f[1])
m.rear(-.20, .4925, .0062, r=.0017)
for s in (1, -1): p = m.hit([s * .3, .4185, .3815], [-s, 0, 0]); print(p); m.lens(p, [s, 0, 0], .0092, bone='weapon', coat=VIOLET, segs=28)
m.done()
