import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w31_gaussbreaker'); s = Reskin(m); s.drop(); s.close()
s.smooth(7); push(s, .58); flare(s, .42, .95, .57); s.round(.6, ylow=.25); s.smooth(4); s.repair(pale=None); s.uv(crease=42)
hide_flash(m, .05, .38, (.388, .8)); C = [.07, .42, 1.2]; N = lin(66, 82, 108)
bore(m, .388, .676, .1, .08, back=.08, col=N, rough=.4, metal=.6, glow=C, wall=.42, core=.55, lip=.06)
rev(m, [0, .388, .67], [0, .388, .681], [(0, .076), (.9, .076), (1, .073), (1, .0665), (.9, .064), (0, .064)], 44, color=np.clip(C, 0, 1), glow=[.05, .3, .9], wear=0)
for i in range(8): t = np.pi / 8 + i * np.pi / 4; d = np.array([np.cos(t), np.sin(t), 0]); m.box([0, .388, .645] + d * .1, [.03, .02, .055], .004, rot=rotm('z', np.degrees(t) - 90), color=lin(46, 56, 74), rough=.4, metal=.7)
from propsA_tuck import tuck
tuck(m)
m.save()
