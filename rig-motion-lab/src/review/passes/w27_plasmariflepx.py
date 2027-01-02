import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w27_plasmariflepx'); s = Reskin(m); s.drop(); s.close()
s.smooth(7); push(s, .43); flare(s, .3, .92, .42); s.round(.6, ylow=.27); s.smooth(4); s.repair(pale=(150, 10)); s.uv(crease=42)
hide_flash(m, .05, .37, (.362, .58)); P = [.9, .13, .62]; G = lin(58, 58, 62)
bore(m, .362, .502, .084, .055, back=.05, col=G, rough=.45, metal=.5, glow=P, wall=.42, core=.5, lip=.06)
for i in range(14): t = i * np.pi / 7; q = np.array([.0665 * np.cos(t), .362 + .0665 * np.sin(t), .5055]); m.cyl(q - [0, 0, .004], q + [0, 0, .0022], .0052, segs=12, color=np.clip(P, 0, 1), glow=[.7, .1, .5], wear=0)
for i in range(6): t = i * np.pi / 3; d = np.array([np.cos(t), np.sin(t), 0]); m.box([0, .362, .475] + d * .084, [.02, .014, .04], .003, rot=rotm('z', np.degrees(t) - 90), color=lin(64, 64, 68), rough=.4, metal=.7)
from propsA_tuck import tuck
tuck(m)
m.save()
