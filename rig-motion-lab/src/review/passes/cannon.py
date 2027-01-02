"""Magenta cannon: the muzzle was a flat plate with a picture on it. It gets an armoured collar, a recessed bore with coils and a lens, a rear cap, clean handle rims, and top and side fittings."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('cannon'); k = Kit(m); S = m.sel(parts=[0])
GM = k.mat('Dark alloy', 'mech', rough=.35, wear=.4, bare=1, scale=9); PL = k.mat('Pale alloy', 'mech', rough=.28, wear=.35, bare=1, scale=9); GL = k.mat('Magenta light', 'mech', wear=0, glow=.55)
g = dict(mat=GM, color=lin(50, 50, 54), wear=.1, bone='body'); p = dict(mat=PL, color=lin(150, 150, 152), wear=.1, bone='body'); l = dict(mat=GL, color=(.85, .22, 1), wear=0, bone='body')
m.delete(m.sel(parts=[5, 6])); V = m.pts(S)
def sec(z, gr=0.): q = V[np.abs(V[:, 2] - z) < .012]; lo, hi = q.min(0), q.max(0); return (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (hi[0] - lo[0]) / 2 + gr, (hi[1] - lo[1]) / 2 + gr
zf = V[:, 2].max(); cx, cy, rx, ry = sec(zf - .045); print('muzzle', zf, cx, cy, rx, ry); ryi, rxi = ry - .032, rx - .022
m.delete([q_ & (p_['A']['POSITION'][:, 2] > zf - .012) for p_, q_ in zip(m.P, S)])      # the painted front plate
S = m.sel(parts=[0], fn=lambda P: np.ones(len(P), bool))
k.loft([(zf - .075, 0, cy, rx + .004, ry + .004, 2.6), (zf - .065, 0, cy, rx + .013, ry + .013, 2.6), (zf - .012, 0, cy, rx + .012, ry + .012, 2.6), (zf + .012, 0, cy, rx + .002, ry + .002, 2.6), (zf + .014, 0, cy, rx - .008, ry - .008, 2.6), (zf + .003, 0, cy, rxi, ryi, 2.6), (zf - .058, 0, cy, rxi - .004, ryi - .004, 2.5)], 56, axis='z', angle=32, **g)
for z in (zf - .045, zf - .028): k.loft([(z - .004, 0, cy, rx + .0135, ry + .0135, 2.6), (z - .002, 0, cy, rx + .017, ry + .017, 2.6), (z + .002, 0, cy, rx + .017, ry + .017, 2.6), (z + .004, 0, cy, rx + .0135, ry + .0135, 2.6)], 56, axis='z', **p)
for a in np.arange(8) * np.pi / 4 + np.pi / 8: d = np.array([np.cos(a) * (rx + .012), np.sin(a) * (ry + .012), 0]); n = unit(np.array([np.cos(a) / rx, np.sin(a) / ry, 0])); m.box(np.array([0, cy, zf - .036]) + d, [.012, .026, .05], .003, rot=np.stack([n, np.cross([0, 0, 1], n), [0, 0, 1]], 1), **p)
# inside the bore: the emitter moved back behind two coils
b = np.array([0, cy, zf - .055]); m.lathe(b - [0, 0, .01], b + [0, 0, .035], [(0, .042), (.5, .04), (.8, .03), (1, .012)], 36, **p); m.lathe(b + [0, 0, .02], b + [0, 0, .042], [(0, .022), (.6, .02), (1, .008)], 28, angle=60, **l)
for z, s in ((zf - .045, .93), (zf - .022, .98)): t = np.linspace(0, 2 * np.pi, 41); r_ = (np.abs(np.cos(t)) ** 2.6 + np.abs(np.sin(t)) ** 2.6) ** (-1 / 2.6); m.tube(np.stack([(rxi - .004) * s * r_ * np.cos(t), cy + (ryi - .006) * s * r_ * np.sin(t), 0 * t + z], 1), .0052, 10, **(l if s < .95 else p))
for a in np.arange(4) * np.pi / 2 + np.pi / 4: d = np.array([np.cos(a) * rxi, np.sin(a) * ryi, 0]); m.tube([b + d * .35 + [0, 0, .005], b + d * .75 + [0, 0, .004], b + d * .96 + [0, 0, .022]], .006, 8, **g)
# rear cap with exhaust
zr = V[:, 2].min(); _, cy2, rx2, ry2 = sec(zr + .03); k.loft([(zr - .012, 0, cy2, rx2 * .60, ry2 * .62, 2.4), (zr - .012, 0, cy2, rx2 * .84, ry2 * .84, 2.4), (zr + .006, 0, cy2, rx2 * 1.03, ry2 * 1.03, 2.4), (zr + .035, 0, cy2, rx2 + .006, ry2 + .006, 2.4), (zr + .042, 0, cy2, rx2 + .001, ry2 + .001, 2.4)], 48, axis='z', **g)
for i in range(4): m.box([0, cy2 - .036 + i * .024, zr - .014], [.055 - .006 * abs(i - 1.5), .010, .012], .003, **(l if i in (1, 2) else p))
# handle rims, sight rail, cable, bolts
print(k.line_holes([a_ | b_ for a_, b_ in zip(m.sel(bone='body', mat=0), m.sel(mat=99))], .0052, amin=6e-4, inset=.02, lip=dict(mat=PL, color=lin(150, 150, 152), wear=.1), wall=dict(mat=GM, color=lin(50, 50, 54), wear=.1)))
y = lambda x, z: m.ray([x, 1, z], [0, -1, 0], S)[1]
for z0, z1 in ((.30, .45),): zz = np.linspace(z0, z1, 7); k.loft([(z, 0, y(0, z) + .004, .017, .012, 4) for z in zz], 24, axis='z', **g); [m.box([0, y(0, z) + .017, z], [.030, .009, .010], .002, **p) for z in np.linspace(z0 + .012, z1 - .012, 7)]
m.box([0, y(0, .44) + .040, .435], [.007, .045, .016], .002, **g); m.cyl([0, y(0, .44) + .058, .428], [0, y(0, .44) + .058, .4265], .003, segs=12, **l)
for sx in (-1, 1):
    P = [];
    for z, yy in ((-.30, .045), (-.24, .055), (-.17, .055), (-.10, .04)): h = m.ray([sx * .5, yy, z], [-sx, 0, 0], S); P.append(h + [sx * .004, 0, 0])
    f = np.linspace(0, 3, 16); P = np.array(P); m.tube(np.stack([np.interp(f, range(4), P[:, a]) for a in range(3)], 1), .0085, 10, **g)
    for z, yy in ((.42, -.03), (.42, .05), (.30, -.03), (-.36, -.04), (-.44, -.02)): h = m.ray([sx * .5, yy, z], [-sx, 0, 0], S); q = m.ray([sx * .5, yy, z + .01], [-sx, 0, 0], S); n = unit([sx, 0, -(q[0] - h[0]) * sx / .01 * 0 - 0.]); m.lathe(h - n * .006, h + n * .0035, [(0, .0105), (.6, .0105), (1, .008)], 18, **p)
k.finish(ao=True, grid=130); m.save()
