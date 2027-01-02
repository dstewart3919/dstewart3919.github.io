import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_tank import *
m = Veh('v002_ridgeback')
T = {q: m.tri([q]) for q in (1728, 1732, 1733, 1734, 1735, 1736)}
scopes(m, -.85, .197, .36, .09, 7); scopes(m, .9, -.221, .3, .09, 5)
swap(m, T[1732], GRN_); swap(m, T[1728], VIO); m.lens([-.3, 4.22, .22], [0, 0, 1], .078, bone='body', segs=24)
for q in (1733, 1734, 1735, 1736): head(m, T[q])
tail(m, 1.7, 1.75)
m.save(views=[([0, 3.6, .6], 4, .5, .3), ([0, 1.8, 4.6], 4.4, .35, .15), ([0, 1.8, -4.8], 5, 2.9, .1)])
