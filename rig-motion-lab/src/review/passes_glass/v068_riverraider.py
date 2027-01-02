import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v068_riverraider')
G = m.tri([36]); LP = [m.tri([q]) for q in (134, 135)]; TL = [m.tri([q]) for q in (165, 166)]; print('band', G.reshape(-1, 3).min(0), G.reshape(-1, 3).max(0))
# the solid black band becomes a ring of glass round a fitted cabin
im = m.cabin(-2.42, -.12, 2.02, n=9, m=10, off=.05, col=(.07, .075, .05), ceil=(.2, .21, .17), floor=(.03, .03, .025), ymax=3.2, wmax=1.06, glow=(.06, .06, .04))
s = [np.full(len(p['A']['POSITION']), p['mat'] == im) for p in m.P]; m.cut(s, [lambda P: 2.66 - P[:, 1], lambda P: P[:, 1] - 3.17])
N = unit(np.cross(G[:, 1] - G[:, 0], G[:, 2] - G[:, 0])); side = np.abs(N[:, 1]) < .9; t = cKDTree(G[~side].mean(1))
for p, k in zip(m.P, m.sel(parts=m._find(G))):
    f = k[p['F']].all(1)
    if f.any(): d, _ = t.query(p['A']['POSITION'][p['F']].mean(1)); p['F'] = p['F'][~(f & (d < 1e-6))]
m._lab(); m.last.append((G[side], m.glassmat('car.windscreen', tint=(.62, .72, .62), alpha=.05)))
OL = (.05, .06, .03); m.box([0, 2.42, -.62], [1.9, .5, .5], bev=.04, bone='body', color=OL, rough=.7, metal=.1); D, U = unit([0, .5, -1]), unit([0, 1, .5]); m.box([0, 2.72, -.6], [1.8, .18, .3], bev=.03, rot=rotm('x', 26), bone='body', color=COAL, rough=.6, metal=.2)
for x, c in ((-.6, (.1, .8, .3)), (-.2, (1, .5, .1)), (.2, (.1, .8, .3)), (.6, (.1, .8, .3))): m.screen(np.array([x, 2.74, -.6]) + D * .165, [.3, .17], D, U, c, strength=.95)
m.wheel_([.4, 2.76, -.98], .2, 35)
for x in (-.45, .4): m.chair([x, 2.42, -1.42], .9, (.03, .035, .02)); m.cyl([x, 2.02, -1.42], [x, 2.44, -1.42], .07, bone='body', color=(.12, .12, .11), rough=.4, metal=.7)
m.chair([0, 2.3, -2.05], .75, (.03, .035, .02), wide=2.2); m.box([0, 3.165, -1.3], [.22, .03, .8], bev=.01, bone='body', mat=m.lightmat((1, .8, .5), 1.4), color=(1, 1, 1), wear=0)
for T in LP: c = (T.reshape(-1, 3).min(0) + T.reshape(-1, 3).max(0)) / 2; m.reassign(m.sel(parts=m._find(T)), m.lightmat((1, .92, .75), .9)); m.box(c + [0, 0, .02], [.29, .18, .03], bev=.01, bone='body', mat=m.glassmat('car.headlight', alpha=.07), color=(1, 1, 1), wear=0)
for T in TL: c = (T.reshape(-1, 3).min(0) + T.reshape(-1, 3).max(0)) / 2; m.reassign(m.sel(parts=m._find(T)), m.lightmat(RED, 1.6)); m.box(c + [0, 0, -.045], [.36, .16, .03], bev=.01, bone='body', mat=m.glassmat('glass.window', tint=(.75, .06, .05), alpha=.1), color=(1, 1, 1), wear=0)
# roof searchlights (their open bowls were empty), side and mast lamps
for sx in (1, -1): c = np.array([sx * .7, 3.54, 0]); h = m.ray(c + [0, 0, 3], [0, 0, -1]); print('bowl', h); m.lens(np.array([sx * .7, 3.54, h[2] + .0]) , [0, 0, 1], .085, bone='body', light=((1, .92, .75), 2.6), ring=False, segs=20)
for sx, cl in ((1, RED), (-1, GREEN)): h = m.on([sx * 30, 3.33, -.6], [-sx, 0, 0]); m.box(h + [sx * .02, 0, -.09], [.12, .17, .04], bev=.01, bone='body', color=COAL, rough=.6, metal=.2); m.nav(h + [sx * .045, 0, .02], .055, cl, axis=(0, 1, 0), long=2.4)
h = m.on([-.5, 60, -2.3], [0, -1, 0]); m.cyl(h, h + [0, .5, 0], .025, bone='body', color=COAL); m.nav(h + [0, .55, 0], .055, WHITE, axis=(0, 1, 0), long=2.2, strength=3)
m.save(views=[([0, 3., -1.2], 4.0, .7, .15), ([0, 3., -1.3], 3.6, 1.57, .1), ([0, 3., -1.8], 3.8, 3.6, .25), ([0, 2.4, 3], 3.6, .4, .15)])
