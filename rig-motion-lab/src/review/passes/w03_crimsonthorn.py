import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w03_crimsonthorn'); s = Reskin(m); s.drop(); s.close()
s.smooth(5); s.round(.8, ylow=.31, zr=(-.42, 9)); s.smooth(4); s.repair(inset=4, pale=(105, 30)); s.uv(top=2, bottom=2); m.material(0, rough=.5)
hide_flash(m, -.2, .36, (.368, .72)); K = dict(color=lin(84, 22, 24), rough=.35, metal=.15)
for i in range(11):
    z = -.3 + i * .066; q = seat(m, 1, .366, z, [-1, 0, 0], .006); r = .016 - .0009 * i; spike(m, q, q + [r * 3, .004, -r * 3.6], r * .72, [r * .5, 0, r * .4], mirror=True, **K)
for i in range(6):
    z = -.27 + i * .1; q = seat(m, 1, .39 if i < 3 else .378, z, [-1, 0, 0], .005); spike(m, q, q + [.016, .022, -.034], .0075, mirror=True, **K)
from propsA_tuck import tuck
tuck(m)
m.save()
