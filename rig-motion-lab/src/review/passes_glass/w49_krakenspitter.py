import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w49_krakenspitter', base=GLASSBASE); C = (.22, 1, .16); BR = dict(mode='breathe', rate=.35, amt=.45)
p, n = side(m, .421, .347, .016, (0, .15, .4)); eye(m, p, n, .0185, (.45, 1, .10), 2.0, lid=(.07, .025, .085), dark=(.01, .03, .01), sink=.2, slit=.16, roll=90, segs=18)
R = spots(m, lambda h, s, v: (h > 85) & (h < 150) & (s > .22) & (v > .62), .004, least=60, box=[[.012, 0, -1], [1, 1, 1]]); used = [np.asarray(p)]
for c, nn, r, q in R:
    print(np.round(c, 3), round(r, 4), q)
    if len(used) >= 10 or any(np.linalg.norm(c - u) < .02 + .012 * (u is used[0]) for u in used): continue
    v, _ = m.surface([c], m.sel(mat=0)); used.append(c); bead(m, v[0], near_normal(m, v[0], .01, m.sel(mat=0)), float(np.clip(r * .95, .0055, .013)), C, 1.5, tint=[.55, 1, .5], mirror=True, sink=.2, h=.8, light=BR, segs=8)      # glowing pustules
organ(m, [0, .389, .468], [.031, .0105, .018], C, 2.0, flesh=(.02, .06, .015), light=BR, face=(0, 0, 1), veins=5, segs=14, rows=7)      # throat
m.save()
