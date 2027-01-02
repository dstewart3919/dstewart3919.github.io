"""Hangar mech: the mesh is good; two real lamps on the shoulder pods stop the automatic glow from lighting the whole body white."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('mech')
for x in (-1, 1):
    p, n = m.surface([[x * 1.12, 8.75, 1.6]]); q = m.ray([x * 3.49, 9.2, 5], [0, 0, -1]); q2 = m.ray([x * 3.49, 9.2, -5], [0, 0, 1])
    for c, d in ((q, 1), (q2, -1)):
        b = 'upperarm.L' if x > 0 else 'upperarm.R'
        m.cyl(c - np.array([0, 0, d * .03]), c + np.array([0, 0, d * .07]), .16, .14, bone=b, color=lin(40, 42, 45), rough=.5, metal=.7)
        m.cyl(c + np.array([0, 0, d * .05]), c + np.array([0, 0, d * .1]), .105, .095, bone=b, color=(1, .55, .1) if d > 0 else (1, .06, .03), glow=(1.4, .7, .12) if d > 0 else (1.5, .08, .04), wear=0)
m.save()
