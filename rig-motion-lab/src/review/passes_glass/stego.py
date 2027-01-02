"""Stegosaurus: wet eyes with a dark brown iris, a round pupil and a clear cornea in place of the plain bead."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _heroes_kit import *
m = Model('stego', base=GLASSBASE); m.delete(m.sel(mat='eye'))
eye(m, [.148, 1.07, 3.86], [.93, .10, .34], .0465, 'head', lin(122, 72, 26), lin(34, 18, 8), lin(58, 42, 28), ia=46, pup=.46, slit=.75)
m.save()
