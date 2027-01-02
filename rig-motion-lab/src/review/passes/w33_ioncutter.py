import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w33_ioncutter'); s = Reskin(m); s.drop(); s.close()
s.smooth(7); push(s, .39, .3, .405); s.round(.6, ylow=.27); s.smooth(4); s.repair(pale=(150, 10)); s.uv(crease=42)
hide_flash(m, .05, .37, (.352, .58)); R = [1.9, .12, .08]; O = dict(color=lin(184, 86, 26), rough=.45, metal=.25); D = dict(color=lin(58, 58, 60), rough=.4, metal=.75)
bore(m, .352, .468, .05, .06, col=lin(62, 62, 64), rough=.4, metal=.7, glow=R, wall=.25)
for i in range(4):
    t = np.pi / 4 + i * np.pi / 2; d = np.array([np.cos(t), np.sin(t), 0]); T = rotm('z', np.degrees(t) - 90); m.box([0, .352, .43] + d * .062, [.026, .018, .09], .004, rot=T, **D); m.box([0, .352, .452] + d * .072, [.03, .014, .07], .004, rot=T, **O); m.box([0, .352, .486] + d * .06, [.018, .022, .034], .004, rot=T, **O); m.cyl([0, .352, .44] + d * .078, [0, .352, .44] + d * .0815, .006, segs=14, **D)
from propsA_tuck import tuck
tuck(m)
m.save()
