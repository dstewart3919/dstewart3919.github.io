import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w05_abyssmaw'); s = Reskin(m); s.drop(); s.close()
recolor(m, (.03, .2, .2), 170, 60); s.smooth(8); push(s, .585, k=.1); flare(s, .42, .95, .58); s.round(.85, ylow=.2); s.smooth(6); s.repair(pale=(150, 22)); s.uv()
hide_flash(m, .05, .36, (.335, .8)); C = [.1, 1.25, 1.1]; Y = .335
bore(m, Y, .672, .152, .085, back=.09, col=lin(58, 84, 84), rough=.35, metal=.15, glow=C, wall=.12, core=.5, lip=.1)
for ring, n, r, z, l in ((0, 22, .136, .668, .05), (1, 18, .122, .63, .045)):
    for i in range(n):
        t = 2 * np.pi * (i + .5 * ring) / n; d = np.array([np.cos(t), np.sin(t), 0]); spike(m, [0, Y, z] + d * r, [0, Y, z + .004] + d * (r - l), .0095, [0, 0, .012], n=6, segs=7, color=lin(206, 204, 184), rough=.35, metal=0.)
for y, z in ((.40, .47), (.27, .47), (.42, .3), (.25, .28), (.44, .1)):
    q = seat(m, 1, y, z, [-1, 0, 0], .01); spike(m, q, q + [.05, (y - .34) * .4, -.05], .017, [.012, 0, .01], mirror=True, color=lin(44, 66, 66), rough=.3, metal=.15)
from propsA_tuck import tuck
tuck(m)
m.save()
