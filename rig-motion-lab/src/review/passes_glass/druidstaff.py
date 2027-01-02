"""Druid staff: drops of real amber with a warm heart, a big one held in the curl and small ones in the twisted wood. The runes stay."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('druidstaff', base=GLASSBASE); AMB = (1, .48, .06); g = m.glassmat('gem.amber', name='Amber drop', tint=(.96, .46, .06), solid=0, alpha=.26, depth=1.5); m.tag(big=[98], small=[96, 97])
l = m.lightmat(AMB, 1.5, dict(mode='breathe', rate=.25, amt=.45)); lo, hi = pbox(m, 98); c = (lo + hi) / 2; m.scale(m.t('big'), .62); shell(m, m.t('small'), .0022, g)
m.reassign(m.t('big', 'small'), l); dome(m, c, [0, 1, 0], .0128, 1, 179, 14, W, 24, scale=(1, 1, 1.18), bone='weapon', mat=g)
m.save()
