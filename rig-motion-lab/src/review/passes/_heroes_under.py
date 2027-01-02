"""Undertray shared by the two road cars."""
from heroes_kit import *
def undertray(m, accent):
    k = Kit(m); S = m.sel(bone='body'); G = k.mat('Tray grey', 'mech', rough=.5, wear=.3, scale=3); A = k.mat('Tray alloy', 'mech', rough=.35, wear=.3, bare=1, scale=3); W = k.mat('Skid plank', 'mech', rough=.7, wear=.5, scale=3); L = k.mat('Under light', 'mech', wear=0, glow=.45); B = dict(bone='body')
    g = dict(mat=G, color=lin(70, 73, 78), wear=.1, **B); a = dict(mat=A, color=lin(140, 143, 148), wear=.1, **B); w = dict(mat=W, color=lin(120, 92, 60), wear=.2, **B); l = dict(mat=L, color=accent, wear=0, **B); wc = {n: m.pivot('wheel.' + n) for n in ('FL', 'FR', 'RL', 'RR')}
    zf, zr = wc['FL'][2], wc['RL'][2]; y0 = min(q[1] for q in (m.ray([x, -1, z], [0, 1, 0], S) for x in (0, .3, -.3) for z in (0, .4, -.4)) if q is not None); print('floor', y0, 'wheels', zf, zr); e = .004
    under = lambda x0, x1, z0, z1: k.quad([[x0, -1, z0], [x1, -1, z0], [x0, -1, z1], [x1, -1, z1]], max(4, int((z1 - z0) / .12)), max(3, int(abs(x1 - x0) / .10)))
    k.drape(under(-.14, .14, zr + .30, zf + .25), [0, 1, 0], .001, .014, S, **w)                                          # plank
    for x in (.24, .47, .70): k.drape(under(x - .012, x + .012, zr + .42, zf - .38), [0, 1, 0], .001, .020, S, mirror=True, **g)   # strakes
    k.drape(under(.27, .44, -.30, .55), [0, 1, 0], .001, .008, S, mirror=True, **g); k.drape(under(.50, .67, -.55, .25), [0, 1, 0], .001, .008, S, mirror=True, **a)
    for i in range(7): z = .32 + i * .035; k.drape(under(.52, .66, z, z + .014), [0, 1, 0], .001, .012, S, mirror=True, **a)
    for z in np.linspace(zr + .36, zf + .18, 9):
        for x in (.115,): q = m.ray([x, -1, z], [0, 1, 0]); m.cyl(q + [0, .003, 0], q - [0, .0035, 0], .011, .009, segs=8, mirror=True, **a)
    for x, z in ((.29, -.26), (.42, -.26), (.29, .5), (.42, .5), (.52, -.5), (.65, -.5), (.52, .2), (.65, .2)): q = m.ray([x, -1, z], [0, 1, 0]); m.cyl(q + [0, .003, 0], q - [0, .003, 0], .010, .008, segs=8, mirror=True, **g)
    for z in (zf - .46, zr + .50): q = m.ray([.78, -1, z], [0, 1, 0]); q is not None and m.lathe(q + [0, .004, 0], q - [0, .012, 0], [(0, .045), (.7, .045), (1, .038), (1, .02), (.6, .018)], 22, mirror=True, **a)
    k.drape(under(-.055, .055, zf + .32, zf + .50), [0, 1, 0], .001, .012, S, **a); k.drape(under(.02, .5, zf - .40, zf - .385), [0, 1, 0], .001, .008, S, mirror=True, **l)
    y = y0 + .035                                                                                                   # driveline and exhaust in the rear tunnel, arms to the wheels
    for z, s in ((zr, 1), (zf, 1)):
        c = m.ray([.02, -1, z], [0, 1, 0], S); yy = min(c[1] if c is not None else y, .20) - .012; m.box([0, yy, z], [.30, .05, .26], .016, **a); m.lathe([0, yy - .02, z], [0, yy - .034, z], [(0, .07), (1, .055)], 24, **g)
        for i in range(5): m.box([0, yy - .026, z - .10 + i * .05], [.22, .012, .010], .003, **g) if abs(i - 2) > 0 else None
        for d in (-.13, .13): m.tube([[.14, yy, z + d], [.34, yy + .01, z + d * .8], [.60, max(yy + .03, .15), z + d * .18]], .016, 10, mirror=True, **a)
        m.cyl([.14, yy + .02, z], [.62, .22, z], .017, segs=12, mirror=True, **g)
    k.finish(ao=True, grid=130)
