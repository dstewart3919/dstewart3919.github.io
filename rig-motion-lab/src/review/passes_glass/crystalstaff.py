"""Crystal staff: a clear faceted crystal with the lightning as a core inside it, and cut stones over the small lights."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('crystalstaff', base=GLASSBASE); CYA = (.10, .72, 1); br = dict(mode='breathe', rate=.3, amt=.4); m.tag(core=[26], disc=[55], dia=[l for i, p in enumerate(m.P) if p['mat'] == 6 for l in np.unique(m.L[i]) if pbox(m, l)[0][1] > 1.3])
c = np.array([0, 1.515, 0]); m.scale(m.t('core'), [.50, .72, .50], pivot=c); g = m.glassmat('gem.topaz', name='Staff crystal', tint=(.52, .74, .98), solid=0, alpha=.07, depth=1.0)
a = m.glassmat('gem.aquamarine', name='Aquamarine', tint=(.42, .88, .96), solid=0, alpha=.05, depth=1)
m.lathe([0, 1.393, 0], [0, 1.640, 0], [(0, .006), (.17, .031), (.42, .042), (.62, .041), (.86, .019), (1, .0015)], segs=6, bone='weapon', mat=g, color=W, wear=0, angle=6)
m.reassign(m.t('disc'), m.lightmat(CYA, .75, br)); shell(m, m.t('dia'), .0018, a); m.reassign(m.t('dia'), m.lightmat(CYA, 1.4, br))
for s in (1, -1): m.lathe([0, .085, s * .0125], [0, .085, s * .0195], [(0, .0200), (.30, .0205), (.75, .0140), (1, .0105)], segs=12, bone='weapon', mat=a, color=W, wear=0, angle=8)
m.save()
