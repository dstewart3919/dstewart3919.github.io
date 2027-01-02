"""Bounds, bones, materials and small parts of the propsB models at GLASSBASE."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
for i in sys.argv[1:]: m = Model(i, base=GLASSBASE); print('=====', *np.round(m.bounds(), 3).tolist()); m.info(rows=int(14))
