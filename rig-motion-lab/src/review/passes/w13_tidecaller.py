import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w13_tidecaller'); s = Reskin(m); s.drop(); s.close()
s.smooth(8); push(s, .42); k = s.X[:, 2] > .4; d = s.X[k, :2] - [0, .387]; l = np.hypot(*d.T); s.X[k, :2] = [0, .387] + d * np.minimum(1, .06 / np.maximum(l, 1e-6))[:, None]; s.round(.85, ylow=.28); s.smooth(6); s.repair(inset=6, pale=(140, 14)); s.uv(top=2, bottom=2)
hide_flash(m, -.1, .42, (.387, .66)); J = lin(120, 150, 128); C = [.12, 1.2, 1.05]; Y = .387
f = rev(m, [0, Y, .4], [0, Y, .578], [(-.1, .072), (0, .077), (.12, .07), (.35, .066), (.6, .078), (.86, .118), (.9, .139), (.97, .143), (1, .138), (1, .13), (.93, .112), (.75, .078), (.5, .055), (.2, .043), (.05, .04), (.04, .0005)], 48, color=J, rough=.28, metal=.3, wear=.3)
for q, r in ((.52, .1005), (.485, .077), (.45, .0635)): m.lathe([0, Y, q - .003], [0, Y, q + .003], [(0, r), (.3, r - .004), (.7, r - .004), (1, r)], 40, color=np.clip(C, 0, 1), glow=C, wear=0) if 0 else None
m.lathe([0, Y, .424], [0, Y, .442], [(0, .036), (.6, .03), (1, .01)], 28, color=np.clip(C, 0, 1), glow=C, wear=0)
for t in np.arange(16) * np.pi / 8: d = np.array([np.cos(t), np.sin(t), 0]); m.tube([[0, Y, .568] + d * .122, [0, Y, .535] + d * .0835, [0, Y, .49] + d * .0565, [0, Y, .45] + d * .0465], [.004, .0035, .003, .002], 7, color=lin(150, 178, 150), rough=.3, metal=.3)
from propsA_tuck import tuck
tuck(m)
m.save()
