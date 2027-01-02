import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w09_frostsiren'); s = Reskin(m); s.drop(); s.close()
s.smooth(3); s.round(.55, ylow=.33, zr=(-.35, 9)); s.smooth(2); s.repair(inset=4, holes=[(-.535, .3, .04, .075)]); s.uv(top=.7, bottom=2, crease=28)
a = m.image('base').astype(np.float32); m.set_image('base', a * [.84, .72, .56], q=88); m.material(0, rough=.34, metal=.0)
hide_flash(m, -.05, .4, (.397, .72)); I = dict(color=lin(120, 176, 204), rough=.12, metal=0., angle=12)
for i, (z, y, l) in enumerate(((.33, .40, .07), (.24, .41, .05), (.1, .41, .075), (0., .425, .09), (-.1, .43, .11), (-.17, .405, .085), (-.25, .42, .07), (-.12, .385, .06), (.17, .39, .05))):
    q = seat(m, 1, y, z, [-1, 0, 0], .008); r = l * .16; m.tube([q, q + np.array([.3, .1, -.35]) * l, q + np.array([.55, .22, -.95]) * l], [r, r * .85, r * .04], 6, True, **I)
for z, y in ((.30, .455),): spike(m, [0, .425, .34], [0, .452, .27], .009, n=3, segs=6, **I)
from propsA_tuck import tuck
tuck(m)
m.save()
