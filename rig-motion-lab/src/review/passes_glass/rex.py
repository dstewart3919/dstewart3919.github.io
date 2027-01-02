"""Rex: wet eyes. The bead eyes become an eyeball with a fibred amber iris, a slit pupil and a clear cornea."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _heroes_kit import *
m = Model('rex', base=GLASSBASE); m.delete(m.sel(mat='Eyes'))
eye(m, [.411, 4.411, 4.615], [.86, .06, .5], .068, 'head', lin(232, 140, 24), lin(60, 24, 6), lin(74, 46, 30), ia=40, pup=.62, slit=.34)
m.save()
