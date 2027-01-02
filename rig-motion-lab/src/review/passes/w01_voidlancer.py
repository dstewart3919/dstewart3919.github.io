import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w01_voidlancer'); s = Reskin(m); s.drop(); s.close()
s.smooth(8); push(s, .39, .325, .395); s.round(.85, ylow=.27); s.smooth(4); s.repair(pale=(100, 24), band=400); s.uv()
hide_flash(m, -.02, .36, (.36, .56)); K = dict(color=lin(26, 28, 30), rough=.3, metal=.75); C = [.15, 1.5, 1.7]
bore(m, .36, .462, .043, .06, col=lin(34, 36, 38), glow=C)
for y, dy in ((.40, .05), (.315, -.05)): spike(m, [.045, y, .37], [.03, .36 + dy * .75, .497], .017, [.03, dy * .3, 0], mirror=True, **K)
for z, y in ((.27, .37), (.17, .385), (.06, .39)):          # side ribs and barbs
    q = seat(m, 1, y, z, [-1, 0, 0], .006)
    spike(m, q, q + [.028, .012, -.055], .0095, [.012, 0, 0], mirror=True, **K)
from propsA_tuck import tuck
tuck(m)
m.save()
