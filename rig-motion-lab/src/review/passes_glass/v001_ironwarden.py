import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_tank import *
m = Veh('v001_ironwarden')
T = {q: m.tri([q]) for q in (1622, 1625, 1668, 1669, 1670, 1671)}
scopes(m, -.62, -.829, .34, .09, 7); scopes(m, .66, -.878, .3, .09, 7)
swap(m, T[1622], GRN_); swap(m, T[1668], VIO); swap(m, T[1669], VIO); swap(m, T[1625], AMB)
m.lens([-.95, 3.67, -.425], [0, 0, 1], .072, bone='body', coat=AMB, segs=24)
for q in (1670, 1671): head(m, T[q])
tail(m, 1.5, 1.6)
m.save(views=[([0, 3.3, -.4], 3.4, .5, .3), ([0, 1.8, 3.2], 4, .35, .15), ([0, 1.8, -4.7], 5, 2.9, .1)])
