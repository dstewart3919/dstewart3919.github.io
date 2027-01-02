import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w12_silkneedle'); s = Reskin(m); s.drop(); s.close()
recolor(m, (.74, .74, .70), 225, 60, .6); a = m.image('base').astype(np.float32); m.set_image('base', a * .95, q=88); s.smooth(6); s.round(.6, ylow=.32); s.smooth(4); s.repair(pale=(95, 22), band=400); s.uv()
hide_flash(m, -.02, .365, (.365, .35)); S = dict(color=lin(176, 172, 160), rough=.35, metal=.15); D = dict(color=lin(40, 41, 44), rough=.35, metal=.6)
m.lathe([0, .3655, .2], [0, .3655, .312], [(0, .0085), (.08, .0085), (.1, .0065), (.5, .0042), (1, .0008)], 16, color=lin(200, 200, 205), rough=.15, metal=1.)
for z, r in ((.215, .0145), (.185, .0175), (.15, .022)): m.lathe([0, .3655 + (.2 - z) * .02, z - .004], [0, .3655 + (.2 - z) * .02, z + .004], [(0, r), (.3, r * 1.12), (.7, r * 1.12), (1, r)], 28, **S)
for k in range(3):                    # silk drawn back from the rings to the body
    t = .1 + k * .55; P = [[.017 * np.cos(t - .4), .366 + .017 * np.sin(t - .4),   .15], [.036 * np.cos(t - .4), .37 + .024 * np.sin(t - .4), .085]]; e = seat(m, 1, .362 + k * .012, .02, [-1, 0, 0], .001); m.tube([P[0], P[1], e], .0013, 6, True, **S)
for z, y in ((-.01, .37), (-.05, .38), (-.09, .37)): q = seat(m, 1, y, z, [-1, 0, 0], .003); spike(m, q, q + [.012, .006, -.026], .0045, [.004, 0, 0], mirror=True, **D)
from propsA_tuck import tuck
tuck(m)
m.save()
