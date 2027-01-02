"""Hawk: raptor eyes, yellow iris and a big round pupil behind a clear cornea."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _heroes_kit import *
m = Model('hawk', base=GLASSBASE); m.delete(m.sel(mat='Eyes'))
eye(m, [.0300, 1.136, .145], [.86, .06, .50], .0068, 'head', lin(240, 176, 30), lin(40, 22, 8), lin(24, 16, 10), ia=50, pup=.52, bulge=.06)
m.save()
