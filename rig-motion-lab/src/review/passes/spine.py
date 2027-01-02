"""Spine rifle: flat faces with a smeared picture at the receiver front and the muzzle are covered with a machined collar and a real muzzle; clean rims in the grip and stock openings; fins get thickness."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('spine'); k = Kit(m); S = m.sel(parts=[1]); V = m.pts(S)
GM = k.mat('Dark alloy', 'mech', rough=.35, wear=.4, bare=1, scale=10); PL = k.mat('Violet alloy', 'mech', rough=.3, wear=.35, bare=1, scale=10); GL = k.mat('Amber light', 'mech', wear=0, glow=.55)
g = dict(mat=GM, color=lin(48, 44, 48), wear=.1, bone='body'); p = dict(mat=PL, color=lin(128, 110, 124), wear=.1, bone='body'); l = dict(mat=GL, color=(1, .5, .1), wear=0, bone='body')
# fins: the thin plates get real thickness, more at the root
for q, ax in ((3, 0), (4, 0), (5, 1), (0, 1)): s = m.sel(parts=[q]); m.warp(s, lambda P, ax=ax: np.stack([P[:, i] * (1.55 if i == ax else 1) for i in range(3)], 1), normals=40)
# receiver front: where does the body step in?
zz = np.arange(-.10, .12, .006); w = np.array([V[np.abs(V[:, 2] - z) < .004][:, 0].max(initial=0) for z in zz]); hgt = np.array([V[np.abs(V[:, 2] - z) < .004][:, 1].max(initial=0) for z in zz]); z0 = -.002; print('step', z0, list(zip(zz.round(3), w.round(3), hgt.round(3)))[::3])
q = V[(V[:, 2] > z0 - .03) & (V[:, 2] < z0 + .002)]; lo, hi = q.min(0), q.max(0); cy, rx, ry = (lo[1] + hi[1]) / 2, hi[0], (hi[1] - lo[1]) / 2
k.loft([(z0 - .024, 0, cy, rx + .001, ry + .001, 2.3), (z0 - .019, 0, cy, rx + .0065, ry + .0065, 2.3), (z0 + .004, 0, cy, rx + .006, ry + .006, 2.3), (z0 + .013, 0, cy, rx - .004, ry - .004, 2.3), (z0 + .016, 0, cy, rx * .72, ry * .72, 2.2), (z0 + .024, 0, cy * .6, rx * .60, ry * .55, 2.1), (z0 + .034, 0, cy * .4, rx * .5, ry * .42, 2)], 52, axis='z', angle=30, **g)
for a in np.arange(10) * np.pi / 5 + np.pi / 10: c, s_ = np.cos(a), np.sin(a); n = unit([c / rx, s_ / ry, 0]); m.box([c * (rx + .005), cy + s_ * (ry + .005), z0 - .008], [.009, .017, .020], .002, rot=np.stack([n, np.cross([0, 0, 1], n), [0, 0, 1]], 1), **p)
for a in np.arange(6) * np.pi / 3 + .3: c, s_ = np.cos(a), np.sin(a); m.cyl([c * rx * .86, cy + s_ * ry * .86, z0 + .009], [c * rx * .86, cy + s_ * ry * .86, z0 + .0175], .0042, segs=10, **l)
# muzzle
zf = V[:, 2].max(); m.delete(m.sel(parts=[7, 9])); q = V[V[:, 2] > zf - .03]; lo, hi = q.min(0), q.max(0); my, mr = (lo[1] + hi[1]) / 2, max(hi[0], (hi[1] - lo[1]) / 2); c = np.array([0, my, zf]); print('muzzle', c, mr)
m.lathe(c - [0, 0, .05], c + [0, 0, .03], [(0, mr + .001), (.08, mr + .006), (.5, mr + .006), (.62, mr + .002), (.9, mr + .001), (1, mr - .005), (1, mr - .012), (.55, mr - .016)], 44, angle=30, **g)
for z in (-.036, -.022): m.lathe(c + [0, 0, z], c + [0, 0, z + .007], [(0, mr + .006), (.25, mr + .0095), (.75, mr + .0095), (1, mr + .006)], 44, **p)
for a in np.arange(3) * 2 * np.pi / 3 + np.pi / 2: d = np.array([np.cos(a), np.sin(a), 0]); m.plate([c + d * (mr + .004) - [0, 0, .044], c + d * (mr + .019) - [0, 0, .030], c + d * (mr + .017) + [0, 0, .022], c + d * (mr - .001) + [0, 0, .040], c + d * (mr - .003) + [0, 0, .01]], .008, **p)
m.lathe(c + [0, 0, -.012], c + [0, 0, .012], [(0, mr - .014), (.5, mr - .015), (.9, mr - .021), (1, .003)], 32, angle=60, **l)
# openings in the grip and stock
print(k.line_holes(m.sel(parts=[2]), .0042, amin=4e-4, inset=.015, lip=dict(mat=PL, color=lin(128, 110, 124), wear=.1), wall=dict(mat=GM, color=lin(48, 44, 48), wear=.1)))
k.finish(ao=True, grid=130); m.save()
