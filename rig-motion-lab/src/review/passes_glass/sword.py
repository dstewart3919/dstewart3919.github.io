"""Sword: a cut garnet in a gold bezel on both faces of the pommel. Nothing glows: a plain old weapon."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('sword', base=GLASSBASE); g = m.glassmat('gem.ruby', tint=(.42, .003, .012), depth=1.0); gold = m.sel(parts=[5]); m.delete(gold)
for s in (1, -1):
    h = m.ray([.0, .088, s], [0, 0, -s]); d = np.array([0, 0, s]); m.lathe(h - d * .003, h + d * .0032, [(0, .0165), (.7, .0165), (1, .0150), (1, .0118), (.6, .0112), (.55, .001)], segs=40, bone='weapon', color=(.72, .42, .07), rough=.3, metal=1.0, wear=.1)
    gem(m, h + d * .0015, d, .0114, .0048, 'weapon', g, seg=10)
m.save()
