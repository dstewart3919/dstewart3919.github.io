import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w38_prismblaster', base=GLASSBASE)
cols = {3: (.95, .10, .14), 4: (1, .55, .08), 5: (.25, 1, .18), 6: (.08, .80, 1), 7: (.25, .32, 1), 8: (.75, .20, 1)}
for k, c in cols.items():                                                  # six cut gems: a lit heart in coloured crystal
    s = m.sel(mat=k); lo, hi = m.bounds([q & (p['A']['POSITION'][:, 0] > 0) for p, q in zip(m.P, s)]); y, z = (lo + hi)[1:] / 2; m.delete(s)
    m.lathe([lo[0], y, z], [hi[0] - .0012, y, z], [(0, .0046), (.6, .0046), (1, .0030)], segs=6, mat=m.lightmat(c, 1.8, dict(mode='breathe', rate=.4, amt=.4, phase=k / 6)), color=(1, 1, 1), wear=0, bone='weapon', mirror=True, angle=20)
    m.lathe([lo[0], y, z], [hi[0] + .0006, y, z], [(0, .0054), (.55, .0056), (1, .0034)], segs=6, mat=m.glassmat('glass.window', tint=[.35 + .65 * v for v in c], alpha=.10), color=(1, 1, 1), wear=0, bone='weapon', mirror=True, angle=15)
g = m.glassmat('glass.window', tint=(.6, .95, 1), alpha=.08)
m.box([.0168, .359, -.079], [.0022, .0098, .0365], bev=.0007, mat=g, color=(1, 1, 1), wear=0, bone='weapon', mirror=True)
m.lathe([0, .366, .1335], [0, .366, .1375], [(0, .0068), (.5, .0060), (1, .0030)], segs=6, mat=m.glassmat('glass.crystal', tint=(.95, .92, 1), solid=0, alpha=.10), color=(1, 1, 1), wear=0, bone='weapon', angle=15)
m.save()
