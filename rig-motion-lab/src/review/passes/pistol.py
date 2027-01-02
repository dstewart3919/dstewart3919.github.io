"""Bio pistol: ragged edge inside the trigger guard lined with a clean rim, a proper muzzle collar and lens, an under-barrel rail over the smeared pale belly, and a butt plate."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('pistol'); k = Kit(m); S, b, tg = m.sel(parts=[0]), m.sel(parts=[1]), m.sel(parts=[1])
GM = k.mat('Dark alloy', 'mech', rough=.35, wear=.35, bare=1, scale=30); PL = k.mat('Pale alloy', 'mech', rough=.3, wear=.3, bare=1, scale=30); GL = k.mat('Green light', 'mech', wear=0, glow=.55)
g = dict(mat=GM, color=lin(52, 54, 56), wear=.1, bone='body'); p = dict(mat=PL, color=lin(140, 142, 140), wear=.1, bone='body'); l = dict(mat=GL, color=(.25, 1, .45), wear=0, bone='body')
print(k.line_holes(tg, .0021, amin=6e-5, inset=.02, lip=dict(mat=PL, color=lin(140, 142, 140), wear=.1), wall=dict(mat=GM, color=lin(52, 54, 56), wear=.1)))
# muzzle collar round the emitter
c = np.array([0, .013, 0.]); m.lathe(c + [0, 0, .128], c + [0, 0, .1535], [(0, .0215), (.25, .0225), (.7, .0205), (1, .0165), (1, .0125), (.72, .0115), (.6, .0112)], 40, **g)
for a in range(6): t = a * np.pi / 3 + .52; d = np.array([np.cos(t), np.sin(t), 0]); m.box(c + d * .0208 + [0, 0, .1425], [.0065, .0042, .014], .0012, rot=rotm('z', np.degrees(t)), **p)
q = np.array([0, -.013, .1355]); m.lathe(q - [0, 0, .004], q + [0, 0, .0045], [(0, .0085), (.6, .0085), (1, .007), (1, .005), (.6, .0046)], 28, **g)
# rail under the barrel, seated on the belly, with a power cell
y = lambda z: m.ray([0, -.3, z], [0, 1, 0], S)[1]
zz = np.linspace(.012, .112, 14); ys = np.array([y(z) for z in zz]); k.loft([(z, 0, a + .001, .0125, .0075 * (.55 if i in (0, 13) else 1), 4) for i, (z, a) in enumerate(zip(zz, ys))], 28, axis='z', **g)
for i in range(7): z = .022 + i * .0135; m.box([0, y(z) - .0078, z], [.0215, .0045, .0072], .001, **p)
for sx in (-1, 1):
    for i in range(5):
        z = .03 + i * .0165; h = m.ray([sx * .2, y(z) + .013, z], [-sx, 0, 0], S); m.lathe(h - [sx * .003, 0, 0], h + [sx * .0018, 0, 0], [(0, .0036), (.6, .0036), (1, .0026)], 18, **p)
    m.tube([[sx * .0125, y(.02) + .001, .02], [sx * .0135, y(.05) + .001, .05], [sx * .0135, y(.08) + .001, .08], [sx * .0125, y(.105) + .001, .105]], .0011, 8, **l)
# butt plate and grip screws
z0 = -.108; yb = m.ray([0, -.3, z0], [0, 1, 0], b)[1]; m.box([0, yb + .002, z0], [.034, .007, .040], .0025, rot=rotm('x', 14), **g)
for sx in (-1, 1):
    for yy, z in ((-.075, -.088), (-.125, -.105)):
        h = m.ray([sx * .2, yy, z], [-sx, 0, 0], b)
        if h is not None: m.lathe(h - [sx * .003, 0, 0], h + [sx * .0014, 0, 0], [(0, .0044), (.7, .0044), (1, .0034)], 18, **p)
k.finish(ao=True, grid=110); m.save()
