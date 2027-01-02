from _propsC_kit import *
g = Gun('w79_scrapchaingun'); g.trigger(46); print('spin c', g.cluster(g.ids(z=(.1135, .7)))); lo, hi = g.mag([6, 17, 30], neck=.03, up=[0, 1, 0], wide=.6); g.mv('hatch', [18], [.052, .43, -.039])
g.box([.0475, .43, -.115], [.0055, .075, .075], bev=.0004, rot=rotm('x', 38), bone='weapon', **DARK)
for y, z, r in ((.45, -.112, .024), (.413, -.125, .015), (.425, -.088, .011)): 
    n = 'gear' + str(int(r * 1000)); g.bone(n, 'weapon', [.05, y, z]); g.cyl([.049, y, z], [.0514, y, z], r * .86, bone=n, segs=20, **BRASS)
    for k in range(10): a = k * 36; g.box(v(.0503, y, z) + rotm('x', a) @ v(0, r * .9, 0), [.002, r * .22, r * .22], rot=rotm('x', a), bone=n, **BRASS)
    g.cyl([.051, y, z], [.0518, y, z], r * .3, bone=n, segs=12, **STEEL)
g.case([0, .44, -.0], r=.006, L=.045)
gears = lambda fn: {'gear24': dict(rot=spin(lambda t: fn(t), 'x')), 'gear15': dict(rot=spin(lambda t: -2 * fn(t), 'x')), 'gear11': dict(rot=spin(lambda t: -3 * fn(t), 'x'))}
rng = np.random.RandomState(4); s = list(np.cumsum(np.r_[.8, rng.choice([.07, .08, .15, .07], 17)]))
fn = g.turns(.1, .9, s[-1], 3.6, 8)
g.gat('Fire', s, 3.8, 8, (.1, .9), coast=3.6, ex=gears(fn), climb=3, kick=1.6, back=.01, shake=1.1, out=.16)
T = np.array([0, .1, .5, .9, 1.05, 1.12, 1.25, 1.75, 1.8, 1.86, 2.3, 2.36, 2.42, 2.9, 3.4, 4.2]); C = np.array([0, 0, .5, 1.6, 1.95, 1.92, 1.95, 1.95, 2.0, 1.95, 1.95, 2.02, 1.98, 3.2, 5.2, 7.]); 
from scipy.interpolate import PchipInterpolator
J = PchipInterpolator(T, C); jf = lambda t: J(np.clip(np.asarray(t), 0, 4.2))
g.play('Jam and Clear', 4.5, {'spin': dict(rot=spin(jf, 'z')), **gears(jf), 'weapon': dict(rot=lambda t: Z * -9 * spring(t, 1.04, 1, 3, 5) + X * 4 * spring(t, 1.05, 1, 4, 6) + Z * 4 * spring(t, 1.78, 1, 5, 8) + (Z * -7 + X * 5) * spring(t, 2.32, 1, 4, 6) + pulse(t, 2.5, 4.2, .4, .9) * .9 * np.hstack([noise(t, 4.5, 1, 1, 50), noise(t, 4.5, 1, 2, 50), noise(t, 4.5, 1, 3, 50)]), move=lambda t: Y * .02 * pulse(t, .1, 4.4, .5, .6)), 'hatch': dict(rot=lambda t: Y * -9 * (np.abs(spring(t, 1.04, 1, 4, 5)) + np.abs(spring(t, 2.32, 1, 4, 6))))}, loop=False, sound='clack', soundAt=1.04, glow=[(0, 1), (1.0, 2), (1.05, .1), (1.3, .5), (1.4, .1), (2.3, .1), (2.4, 2), (4.5, 1)])
sl = lambda t: 1. * ramp(t, 1.1, 2.6)[:, 0]
g.play('Open Hatch', 3.8, {'hatch': dict(rot=[(0, O), (.5, O), (.9, (0, -128, 0), 'in'), (.98, (0, -118, 0)), (1.06, (0, -123, 0)), (2.7, (0, -123, 0)), (3.05, O, 'in')]), **gears(sl), 'spin': dict(rot=spin(sl, 'z')), 'weapon': g.carry(3.8, (-4, -6, -4), (0, .04, 0), .45, .5, [(.9, (0, -3, -1), 3, 6), (3.05, (0, 4, 1), 4, 7)])}, loop=False, sound='clack', soundAt=3.05)
g.swap('Swap Ammo Box', 'slap', 3.3, .16, (-4, 16, 8), .15, ex={'hatch': dict(rot=lambda t: Y * -7 * np.abs(spring(t, 3.3 * .55, 1, 5, 7)))})
g.look('Inspect', [(.9, (-8, 34, 10), (0, .05, 0)), (1.9, (-6, 28, 8), (0, .05, 0)), (2.7, (5, -30, -8), (0, .06, 0)), (3.4, (4, -26, -8), (0, .06, 0))])
g.done('Fire', 'Jam and Clear', 'Open Hatch', 'Swap Ammo Box', 'Inspect')
