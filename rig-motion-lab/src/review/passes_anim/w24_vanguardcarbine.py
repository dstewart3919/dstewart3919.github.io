from _propsC_kit import *
g = Gun('w24_vanguardcarbine'); g.trigger(49); g.mv('bolt', [13, 19, 44], [0, .405, -.085]); g.inw = 1.; g.pl = .044; g.box([0, .398, -.075], [.017, .012, .08], bone='weapon', **DARK)
g.hinge(g.ids(z=(-.6, -.1335))); U = unit([0, .135, .042]); R = rotm('x', np.degrees(np.arctan2(U[2], U[1]))); g.bone('mag', 'weapon', [0, .182, -.095]); g.U = U
g.box(v(0, .182, -.094) + U * .04, [.021, .1, .036], bev=.002, rot=R, bone='mag', **BLACK); c = v(0, .182, -.094) + U * .092; g.lathe(c - v(0, 0, .014), c + v(0, 0, .015), [(0, .0045), (.6, .0045), (.8, .003), (1, .0005)], segs=12, bone='mag', **BRASS)
n = U; g.slice([0, .184, -.09], n, g.sel(parts=[9, 17, 46])); s = g.sel(bone='weapon', fn=lambda P: ((P - v(0, .184, -.09)) @ n < 1e-6) & (P[:, 1] < .25) & (P[:, 2] < .03)); g.part('mag', s, None, inside=.0004); g.cuttail()
g.fire('Fire', [.06, .14, .22], 1.05, kick=3.2, back=.011, f=4.6, d=10, climb=2, yaw=.8, cyc=.065, auto=True, glow=[(0, 1), (.22, 2.5), (.8, 1)])
s = [.06 + .1 * i for i in range(10)]
g.fire('Long Burst', s, 1.9, kick=2.2, back=.009, f=5.6, d=11, climb=4, yaw=1.4, roll=.6, cyc=.08, auto=True, glow=[(0, 1), (.9, 3), (1.1, 3), (1.8, 1)])
g.swap('Reload', 'drop', 2.3, .12, (-18, 14, 10), .1)
g.fold('Fold Stock', 2.5, rot=(-3, -18, -4))
bl = [(0, 1), (.7, 1)] + sum([[(.75 + .28 * i, 3.2), (.87 + .28 * i, .15)] for i in range(6)], []) + [(2.5, 1.5), (3.2, 1)]
g.play('Target Lock', 3.2, {'weapon': dict(rot=lambda t: pulse(t, 0, 3.2, .5, .5) * (Y * (18 * np.sin(np.minimum(np.asarray(t), 2.2) * 2.3)[:, None]) + X * (-3 + 0 * _c(t))) + pulse(t, 0, 3.2, .5, .5) * np.hstack([noise(t, 3.2, .8, 1), noise(t, 3.2, .8, 2), noise(t, 3.2, 1.6, 3)]), move=lambda t: Y * .05 * pulse(t, 0, 3.2, .5, .5))}, loop=False, sound='servo', soundAt=.7, glow=bl)
g.rack('Charge', 1.6, (-6, 22, 8))
g.done('Fire', 'Long Burst', 'Reload', 'Fold Stock', 'Target Lock', 'Charge')
