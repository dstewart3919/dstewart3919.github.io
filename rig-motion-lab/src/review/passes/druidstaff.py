"""Druid staff: joins the loose twig over the crook to the branch, gives the foot an iron ferrule, and one real light stops the automatic glow
from turning the wood and leather white."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('druidstaff')
s = m.sel(parts=[7]); m.move(s, [.003, -.012, .002]); WOOD = (.075, .045, .023)
m.tube([[.026, 1.541, .003], [.0235, 1.549, .0035], [.0212, 1.557, .0035], [.02, 1.564, .003]], [.0085, .0076, .0068, .0055], segs=12, bone='weapon', color=WOOD, mat=1)   # knot under the twig
W = m.pts(m.sel(parts=[6])); lo = W.min(0); rr = lambda y: W[np.abs(W[:, 1] - y) < .012]; cx, cz = [np.mean([rr(lo[1] + h)[:, a].min() + rr(lo[1] + h)[:, a].max() for h in (.02, .04)]) / 2 for a in (0, 2)]
R = [(h, np.hypot(rr(lo[1] + h)[:, 0] - cx, rr(lo[1] + h)[:, 2] - cz).max() + .0022) for h in (.012, .024, .036, .048, .056)]; hi = .058        # iron shoe that follows the root foot
m.lathe([cx, lo[1], cz], [cx, lo[1] + hi, cz], [(0, R[0][1] * .8), (.05, R[0][1])] + [(h / hi, r) for h, r in R] + [(1, R[-1][1] - .003)], segs=36, bone='weapon', color=(.05, .05, .055), rough=.5, metal=1.)
for a in np.arange(6) * np.pi / 3: n = np.array([np.cos(a), 0, np.sin(a)]); p = np.array([cx, lo[1] + .046, cz]) + n * (R[3][1] - .001); m.cyl(p, p + n * .0035, .0034, .0024, segs=8, bone='weapon', color=(.12, .12, .13), rough=.4, metal=1.)
# amber seeds caught in the crook and the twist: real emissive parts
for p0, r0 in (([.052, 1.505, .0], .0085), ([-.001, 1.30, .021], .0055), ([-.004, 1.375, .02], .005)):
    p, n = m.surface([p0]); p = p[0]; n = n[0]; m.lathe(p - n * r0 * .5, p + n * r0 * 1.1, [(0, r0 * .5), (.3, r0), (.6, r0 * .85), (.85, r0 * .5), (1, r0 * .1)], segs=16, bone='weapon', color=(1, .55, .12), glow=(1.6, .8, .15), wear=0, angle=70)
m.save()
