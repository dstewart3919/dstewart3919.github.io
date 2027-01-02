"""Walker: the painted eyes get real eyeballs, clouded, with a wet cornea."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _heroes_kit import *
m = Model('walker', base=GLASSBASE)
h = m.ray([.0315, 1.7325, 1], [0, 0, -1]); print(h)
eye(m, h - np.array([0, 0, .0131]), [.10, -.06, 1], .0148, 'head', lin(120, 126, 118), lin(92, 88, 80), lin(158, 132, 112), ia=25, pup=.34, bulge=.08)
m.save()
