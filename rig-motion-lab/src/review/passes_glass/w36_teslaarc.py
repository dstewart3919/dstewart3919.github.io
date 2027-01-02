import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w36_teslaarc', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.62, .80, 1), alpha=.06); L = dict(mode='flicker', rate=2.2, amt=.35)
sac(m, .386, .160, .365, .100, .008, g, n=7, rings=7, segs=44)             # the arc tube
a = m.image('base').astype(np.float32); k = np.clip((a.min(2) - 165) / 70, 0, 1) * (a[..., 0] >= a[..., 2] + 2); k = cv2.GaussianBlur(k, (0, 0), 1.5)
m.glow_from_paint(mask=k, s=m.sel(prim=0, box=[[-1, .33, .05], [1, .47, .35]]), strength=1.5, gain=.75, light=L); m.J['materials'][0]['emissiveFactor'] = [.22, .42, 1]
cells(m, .383, -.165, .050, .013, 4, (.8, .9, 1), (.25, .52, 1), 1.3)
eyeglass(m, [0, .385, .5185], .0300, .010, g)
m.save()
