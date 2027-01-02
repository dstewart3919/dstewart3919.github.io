import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _propsC_kit import *
m = Prop('w93_tankhunteratlauncher')
p = m.hit([0, .4665, -.30], [0, 0, 1]); print('sight rear', p); m.eyepiece(p, .0064, k=2.6)
p = m.hit([0, .4665, .10], [0, 0, -1]); print('sight front', p); m.objective(p, .0064, coat=COATA)
for s in (1, -1): d = unit([s * .0571, .0320, 0]); m.lamp(np.array([0, .3925, -.3215]) + d * .0655, d, .0050, GREEN, 1.8, dict(mode='breathe', rate=.4, amt=.5))
m.done()
