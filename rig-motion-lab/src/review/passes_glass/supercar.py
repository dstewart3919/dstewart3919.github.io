"""Super car: a see-through canopy over a dark cabin with two seats, wheel and lit cluster; the four headlamps and the tail lamps are lit bowls behind glass."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('supercar', base=GLASSBASE); K = lin(22, 22, 25); m.tag(can=[57], body=[62], lamp=[131, 135, 145, 150], red=[127, 133, 148, 138], brow=[129, 143]); up = lambda x, z: m.ray([x, 9, z], [0, -1, 0], m.t('body'))[1]; B = 'body'; LIME = (.45, 1, .06)
cabin(m, 'can', 'body', -.56, 1.26, B, .58)
for x in (-.235, .235): seat(m, x, up(x, .05), .08, .86, B, lin(40, 41, 44), lin(104, 150, 20), .08)
y = up(0, .78); m.box([0, y + .022, .80], [.92, .045, .17], bev=.018, color=lin(30, 31, 34), rough=.7, metal=0, bone=B); m.box([.235, y + .050, .73], [.15, .036, .010], bev=.004, rot=rotm('x', 25), mat=m.lightmat(LIME, .9), color=W, wear=0, bone=B); m.box([0, y + .046, .73], [.10, .028, .010], bev=.003, rot=rotm('x', 25), mat=m.lightmat((.8, .9, 1), .7), color=W, wear=0, bone=B)
torus(m, [.235, y + .070, .58], [0, .5, -1], .080, .009, B, color=lin(26, 26, 28), rough=.7, metal=0); m.box([.235, y + .070, .58], [.15, .02, .014], rot=rotm('x', 26), color=K, bone=B); m.cyl([.235, y + .07, .58], [.235, y + .035, .72], .011, color=K, bone=B, segs=12)
m.box([0, y + .02, .32], [.12, .05, .70], bev=.015, color=lin(24, 24, 27), rough=.7, metal=0, bone=B)
m.reassign(m.t('can'), m.glassmat('car.windscreen', name='Cockpit glass', tint=(.50, .58, .60), alpha=.07, rough=.03))
C = [(p['A']['POSITION'][k]) for l in ('lamp',) for p, k in zip(m.P, m.t(l)) if k.any()]; P = np.vstack(C); m.delete(m.t('lamp'))
for c in ((.60, .462, 1.974), (.70, .516, 1.884)):
    q = P[np.linalg.norm(P - c, axis=1) < .05]; u, s, vt = np.linalg.svd(q - q.mean(0)); d = vt[2] * np.sign(vt[2] @ [.2, .5, 1]); m.lens(q.mean(0) - d * .004, unit(d + [0, 0, .35]), .0265, bone=B, light=((.80, .92, 1), 2.6), color=K, segs=28, mirror=True)
cov = m.glassmat('car.headlight', name='Lamp cover', alpha=.04, solid=0); shell(m, m.t('brow'), .004, cov); shell(m, m.t('red'), .006, m.glassmat('glass.window', name='Red lamp cover', tint=lin(255, 70, 50), alpha=.05)); m.reassign(m.t('red'), m.lightmat((1, .05, .02), 2.2))
m.save()
