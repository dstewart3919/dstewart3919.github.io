import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w06_sporelauncher', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(1, .45, .92), alpha=.10)
for y, z, w, h, r in ((.418, .220, .118, .078, .010), (.328, .216, .118, .072, .010), (.392, .083, .128, .106, .013), (.371, -.064, .066, .056, .010), (.386, -.177, .052, .044, .008), (.374, -.258, .034, .030, .006)): sac(m, y, z, w, h, r, g, up=tilt(-8))
for y, z, w, h in ((.516, .022, .055, .026), (.485, -.085, .052, .032), (.459, -.180, .042, .022)): sac(m, y, z, w, h, .006, g, dir=(1, .75, 0))
eyeglass(m, [0, .365, .4725], .056, .020, g)
m.glow_from_paint(hue=(295, 345), sat=.50, val=.58, s=m.sel(prim=0, box=[[-1, .29, -.29], [1, 1, .29]]), strength=2.0, add=True, light=dict(mode='breathe', rate=.3, amt=.45))
m.save()
