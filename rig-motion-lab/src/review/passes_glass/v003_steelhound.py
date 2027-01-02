import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_tank import *
m = Veh('v003_steelhound')
T = {q: m.tri([q]) for q in (1897, 1898, 1899, 1900)}
G = [.03, .2, .16]
scopes(m, -.52, -.825, .42, .2, 8, G); scopes(m, .6, -.793, .38, .07, 3, G)
for q in T: head(m, T[q], col=(1, .85, .55))
# driver's visor slit
h = m.on([.55, 2.27, 30], [0, 0, -1]); print('visor', h)
tail(m, .95, 1.6, .045)
m.save(views=[([0, 3.6, -.5], 4, .5, .3), ([0, 2.1, 3.2], 4, .35, .15), ([0, 1.8, -4.6], 5, 2.9, .1)])
