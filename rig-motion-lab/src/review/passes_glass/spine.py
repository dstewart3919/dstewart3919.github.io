"""Spine rifle: an amber eye behind a wet cornea on each flank, amber glass over the ring beads, a lens on the muzzle core."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('spine', base=GLASSBASE); AMB = (1, .44, .06); K = lin(26, 20, 26); m.tag(bead=[30, 31, 32, 34, 35, 36], core=[33]); g = m.glassmat('gem.amber', name='Amber bead', tint=(1, .66, .22), solid=0, alpha=.08, depth=1); shell(m, m.t('bead'), .0020, g); shell(m, m.t('core'), .0024, g)
m.reassign(m.t('bead'), m.lightmat(AMB, 1.8)); m.reassign(m.t('core'), m.lightmat(AMB, 2.0, dict(mode='breathe', rate=.4, amt=.4)))
a, b, c = (m.ray([1, y, z], [-1, 0, 0]) for y, z in ((.062, -.075), (.062, -.060), (.074, -.075))); d = unit(np.cross(b - a, c - a)); d = d * np.sign(d[0]); d = unit(d * .6 + [.8, 0, 0]); r = .0150
for f in (np.array([1, 1, 1]), np.array([-1, 1, 1])): m.lathe((a - d * .006) * f, (a + d * .0042) * f, [(0, r * 1.12), (.6, r * 1.28), (.9, r * 1.18), (1, r * 1.0), (.75, r * .92)], segs=28, bone='body', color=K, rough=.4, metal=.5)
eye(m, a - d * .0088, d, r, 'body', lin(255, 150, 30), lin(70, 24, 6), lin(40, 22, 24), ia=48, pup=.66, slit=.26, mirror=False, seg=22); eye(m, (a - d * .0088) * [-1, 1, 1], d * [-1, 1, 1], r, 'body', lin(255, 150, 30), lin(70, 24, 6), lin(40, 22, 24), ia=48, pup=.66, slit=.26, mirror=False, seg=22)
m.save()
