"""Hyper car: a see-through canopy over a dark cabin with a seat, wheel and lit cluster; round headlamps with lenses beside the light blades; a covered rear lamp."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('hypercar', base=GLASSBASE); K = lin(22, 22, 25); m.tag(can=[73], body=[8], red=[137], blade=[122, 161]); up = lambda x, z: m.ray([x, 9, z], [0, -1, 0], m.t('body'))[1]; B = 'body'; CYA = (.10, .55, 1)
cabin(m, 'can', 'body', -.52, 1.18, B, .43)
seat(m, 0, up(0, .05), .06, .95, B, lin(44, 46, 50), lin(20, 60, 120), .07)
y = up(0, .78); m.box([0, y + .030, .80], [.52, .055, .16], bev=.02, color=lin(30, 31, 34), rough=.7, metal=0, bone=B); m.box([0, y + .068, .735], [.15, .045, .012], bev=.004, rot=rotm('x', 20), mat=m.lightmat(CYA, 1.0), color=W, wear=0, bone=B)
for x, c in ((-.17, CYA), (.17, CYA), (-.12, (1, .3, .05)), (.12, (1, .3, .05))): m.box([x, y + .060, .735], [.03, .012, .012], mat=m.lightmat(c, 1.4), color=W, wear=0, bone=B)
torus(m, [0, y + .075, .60], [0, .45, -1], .085, .010, B, color=lin(26, 26, 28), rough=.7, metal=0); m.box([0, y + .075, .60], [.16, .022, .016], rot=rotm('x', 24), color=K, bone=B); m.cyl([0, y + .075, .60], [0, y + .045, .72], .012, color=K, bone=B, segs=12)
m.reassign(m.t('can'), m.glassmat('car.windscreen', name='Cockpit glass', tint=(.46, .55, .62), alpha=.07, rough=.03))
cov = m.glassmat('car.headlight', name='Lamp cover', alpha=.04, solid=0); shell(m, m.t('blade'), .005, cov); shell(m, m.t('red'), .006, m.glassmat('glass.window', name='Red lamp cover', tint=lin(255, 70, 50), alpha=.05)); m.reassign(m.t('red'), m.lightmat((1, .05, .02), 2.4))
for yy in (.40, .505):
    a, b, c = (m.ray([x, y1, 5], [0, 0, -1], m.t('body')) for x, y1 in ((.80, yy), (.83, yy), (.80, yy + .03))); d = unit(np.cross(b - a, c - a)); d = d if d[2] > 0 else -d; m.lens(a - d * .004, unit(d * .6 + [0, 0, .8]), .036, bone=B, light=((.80, .92, 1), 2.4), color=K, segs=28, mirror=True)
m.save()
