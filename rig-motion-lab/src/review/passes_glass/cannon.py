"""Cannon: domed glass over the two dials, a lens on the focus core deep in the muzzle, covers on the rear bars; steady magenta instead of white glare."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('cannon', base=GLASSBASE); MAG = (.78, .16, 1); m.tag(dial=[2, 9], oval=[56], core=[59], bars=[57, 58]); g = m.glassmat('glass.window', name='Dial glass', tint=(.94, .84, 1), alpha=.05); shell(m, m.t('bars'), .0018, g); shell(m, m.t('core'), .0024, g)
m.reassign(m.t('dial', 'bars'), m.lightmat(MAG, 2.0)); m.reassign(m.t('oval'), m.lightmat(MAG, 1.3)); m.reassign(m.t('core'), m.lightmat(MAG, 2.2, dict(mode='breathe', rate=.4, amt=.4)))
for s in (1, -1): m.lathe([s * .1345, -.023, -.07], [s * .1475, -.023, -.07], [(0, .0365), (.25, .0350), (.6, .0265), (.88, .0135), (1, .002)], segs=36, bone='dial', mat=g, color=W, wear=0, angle=80)
m.save()
