import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w09_frostsiren', base=GLASSBASE)
a = m.glassmat('gem.aquamarine', solid=0, tint=(.62, .92, 1), alpha=.55); m.material(a, color=[.22, .55, .80]); m.reassign(m.sel(mat=2), a)     # the shards are ice crystal
g = m.glassmat('glass.window', tint=(.62, .95, 1), alpha=.10)
sac(m, .387, .180, .340, .030, .005, g, n=4, rings=5, segs=40)
sac(m, .384, -.250, .090, .034, .006, g, up=tilt(-16))
for y, z, L, k in ((.300, -.115, .050, .011), (.292, -.135, .036, .008), (.318, -.095, .040, .009)):
    c = at(m, y, z); d = unit([.75, -.45, .5]); m.lathe(c - d * .008, c + d * L, [(0, k * .8), (.25, k), (.72, k * .75), (1, k * .05)], segs=6, mat=a, color=(1, 1, 1), wear=0, bone='weapon', angle=15, mirror=True)
breathe(m)
m.save()
