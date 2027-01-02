import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w07_emberfang'); s = Reskin(m); s.drop(); s.close()
s.smooth(8); s.round(.8, ylow=.318, fade=.008); s.smooth(5); s.repair(pale=(105, 20), holes=[(-.003, .32, .011, .0085)]); s.uv(top=.85, bottom=2)
hide_flash(m, .01, .345, (.336, .16)); K = dict(color=lin(44, 38, 36), rough=.55, metal=.2); L = [1.7, .6, .08]
m.material(0, rough=.5)
for z, y in ((.075, .352), (.045, .356), (.012, .358), (-.02, .356)):
    q = seat(m, 1, y, z, [-1, 0, 0], .002); spike(m, q, q + [.008, .004, -.011], .0042, [.002, 0, 0], mirror=True, **K)
for y, z in ((.322, .1),): spike(m, [.007, y + .006, z - .02], [.004, y - .012, z + .012], .0045, [.004, 0, .003], mirror=True, **K)
from propsA_tuck import tuck
tuck(m)
m.save()
