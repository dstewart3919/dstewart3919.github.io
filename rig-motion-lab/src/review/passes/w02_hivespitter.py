import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w02_hivespitter'); s = Reskin(m); s.drop(); s.close()
s.smooth(6); push(s, .385, .295, .415); flare(s, .36, .3, .47, 3); s.round(.8, ylow=.24); s.smooth(4); s.repair(pale=(120, 26)); s.uv()
hide_flash(m, .06, .36, (.355, .6)); G = [.35, 1.6, .08]; B = dict(color=lin(196, 188, 150), rough=.45, metal=0.)
bore(m, .355, .458, .06, .06, col=lin(82, 86, 42), glow=G, rough=.62, metal=0., bands=0, wall=.26, lip=.3, inner=lin(40, 46, 14))
for x, y, dx, dy in ((.03, .455, .3, -.5), (.055, .42, .1, -.25), (.03, .25, .3, .5), (.055, .29, .1, .25)): spike(m, [x, y, .435], [x * .7, y + dy * .05, .5], .009, [.006, dy * -.01, 0], mirror=True, **B)
for z, y in ((.3, .33), (.2, .4), (.02, .37), (-.1, .38)):
    q = seat(m, 1, y, z, [-1, 0, 0], .005); spike(m, q, q + [.024, .016, -.03], .009, [.008, 0, 0], mirror=True, color=lin(108, 108, 56), rough=.5, metal=.05)
from propsA_tuck import tuck
tuck(m)
m.save()
