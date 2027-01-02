"""Raider: the eyes are glass domes with an ember pupil behind, amber glass on the wing pods and the tail light. The painted light seams stay."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('raider', base=GLASSBASE); AMB = (1, .42, .05); m.tag(eyes=[45, 46, 47, 48, 49, 50], pods=[44, 51], tail=[119], tips=[61, 180])
B = [pbox(m, l) for l in (45, 46, 47, 48, 49, 50)]; cov = m.glassmat('glass.window', name='Amber cover', tint=lin(255, 180, 90), alpha=.06); shell(m, m.t('tail', 'tips'), .010, cov)
for lo, hi in B:
    c, s = (lo + hi) / 2, hi - lo; q = [c[0], lo[1] + s[1] * .42, c[2]]
    dome(m, q, [0, 1, 0], 1, .5, 92, 9, lambda a, th: np.tile(np.array([.085, .024, .004]) * (1 - .75 * np.clip(a / 90, 0, 1)), (len(th), 1)), 28, scale=(s[0] * .40, s[2] * .40, s[1] * .22), up=[0, 0, 1], bone='hull', rough=.35, metal=.2)
    dome(m, [q[0], q[1] + s[1] * .02, q[2]], [0, 1, 0], 1, .5, 90, 8, W, 24, scale=(s[0] * .10, s[2] * .36, s[1] * .33), up=[0, 0, 1], bone='hull', mat=m.lightmat(AMB, 2.6, dict(mode='breathe', rate=.3, amt=.45)))
m.reassign(m.t('eyes'), m.glassmat('glass.amber', name='Eye glass clear', tint=(.80, .52, .26), alpha=.05, solid=0, rough=.03)); m.reassign(m.t('pods'), m.glassmat('gem.amber', name='Pod glass', solid=1))
m.reassign(m.t('tail', 'tips'), m.lightmat(AMB, 2.2)); m.save()
