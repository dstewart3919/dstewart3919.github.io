"""Rune sword: the pommel and guard lights become cut aquamarines over a soft breathing light. The runes stay."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('runesword', base=GLASSBASE); CYA = (.10, .72, 1); m.tag(disc=[47], guard=[l for i, p in enumerate(m.P) if p['mat'] == 4 for l in np.unique(m.L[i]) if (lambda b: .30 < b[0][1] and b[1][1] < .44)(pbox(m, l))])
g = m.glassmat('gem.aquamarine', name='Aquamarine', tint=(.42, .88, .96), solid=0, alpha=.05, depth=1); br = dict(mode='breathe', rate=.3, amt=.4)
m.reassign(m.t('disc'), m.lightmat(CYA, .75, br)); shell(m, m.t('guard'), .0018, g); m.reassign(m.t('guard'), m.lightmat(CYA, 1.4, br))
for s in (1, -1): m.lathe([0, .085, s * .0125], [0, .085, s * .0195], [(0, .0200), (.30, .0205), (.75, .0140), (1, .0105)], segs=12, bone='weapon', mat=g, color=W, wear=0, angle=8)
m.save()
