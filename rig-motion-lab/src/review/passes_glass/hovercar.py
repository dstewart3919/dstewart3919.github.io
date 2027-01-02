"""Hover car: laminated canopy glass, head, tail and brake lamps with clear covers, twin thruster cores behind lenses."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('hovercar', base=GLASSBASE); K = lin(22, 22, 25)
m.tag(glass=m.sel(mat='Glass'), head=[268, 269, 270, 273, 274, 275], park=[271, 272], drl=[276, 280], screen=[278, 279], belly=[277], tail=[281, 283, 282], bar=[75], core=[103, 104, 107, 108], slash=[60, 61, 144, 150])
m.delete(m.t('core')); cov = m.glassmat('car.headlight', name='Lamp cover', alpha=.04, solid=0); red = m.glassmat('glass.window', name='Red lamp cover', tint=lin(255, 70, 50), alpha=.05); shell(m, m.t('head'), .008, cover := cov); shell(m, m.t('tail', 'bar'), .006, red)
m.reassign(m.t('glass'), m.glassmat('car.windscreen', name='Canopy glass', tint=(.62, .72, .76), alpha=.06, rough=.03))
for n, c, k in (('head', (.80, .92, 1), 2.2), ('park', (.80, .92, 1), 1.6), ('drl', (.12, .5, 1), 2.0), ('screen', (.12, .55, 1), 1.0), ('tail', (1, .05, .02), 2.2), ('bar', (1, .05, .02), 1.6), ('slash', (.80, .92, 1), 1.3)): m.reassign(m.t(n), m.lightmat(c, k))
for x in (-.11, .11): m.lens([x, .88, -2.421], [0, 0, -1], .050, bone='body', light=((.30, .30, 1), 2.6, dict(mode='breathe', rate=.5, amt=.3)), color=K, segs=28)
m.save()
