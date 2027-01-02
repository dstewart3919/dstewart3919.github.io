import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w10_marrowburst'); s = Reskin(m); s.drop(); s.close()
s.smooth(8); push(s, .43); flare(s, .33, .95, .47); s.round(.75, ylow=.29); s.smooth(6); s.repair(inset=6, holes=[(-.09, .29, .047, .044)]); s.uv()
hide_flash(m, .05, .38, (.375, .58)); B = lin(196, 184, 156)
for y in (.41, .335): bore(m, y, .503, .036, .06, x=.0365, back=.08, col=B, rough=.55, metal=0., glow=[.2, .55, .04], inner=lin(70, 26, 18), wall=.2, mirror=True, lip=.16, bands=1)
from propsA_tuck import tuck
tuck(m)
m.save()
