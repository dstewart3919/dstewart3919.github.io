import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w47_widowkiss', base=GLASSBASE); C = (1, .05, .06)
R = spots(m, lambda h, s, v: ((h < 16) | (h > 340)) & (s > .45) & (v > .33), .0022, least=14, box=[[.004, .33, .26], [1, 1, .47]]); used = []
for c, n, r, q in R:
    print(np.round(c, 3), round(r, 4), q)
    if len(used) >= 11 or any(np.linalg.norm(c - u) < .011 for u in used): continue
    v, _ = m.surface([c], m.sel(mat=0)); used.append(c); bead(m, v[0], near_normal(m, v[0], .006, m.sel(mat=0)), float(np.clip(r * 1.7, .0036, .0075)), C, 1.9, tint=[1, .3, .3], mirror=True, sink=.15, h=.85, core=.55)       # spider eyes
for a, sg in ((-.105, 1), (-.131, -1)): p, n = seat(m, [0, 2, a], [0, -1, 0], .02); cabochon(m, p, n, .0145, 'glass.window', tint=[1, .16, .16], up=[0, 0, sg], segs=3, squash=(1.0, 1.0), roll=-90, rim=(.015, .012, .012), glow=(C, 1.6, dict(mode='breathe', rate=.3, amt=.4)), sink=.1, h=.4)      # the widow's hourglass
m.save()
