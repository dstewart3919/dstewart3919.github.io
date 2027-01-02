"""Megalodon: a wet black eye with a dark slate iris behind a clear cornea."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _heroes_kit import *
m = Model('meg', base=GLASSBASE); m.delete(m.sel(mat='eye'))
eye(m, [.936, .3, 6.45], [.94, .02, .34], .119, 'head', lin(30, 34, 42), lin(12, 13, 17), lin(22, 24, 29), ia=52, pup=.60, slit=.85, bulge=.05)
m.save()
