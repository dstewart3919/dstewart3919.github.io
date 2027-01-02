import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v026_mammothvan')
P = {k: m.tri([k]) for k in (41, 42, 43, 44, 45)}; LA = {k: m.tri([k]) for k in (199, 200, 201, 202, 203, 204, 205, 206, 207, 208, 247, 248, 249, 250, 251, 252)}
# the quarter lights were wrapped over the mirrors: new flat ones behind them
m.gone([40, 46, 47, 57]); hs = m.hullsel; m.hullsel = lambda: [k | ('V02' in m.J['materials'][p['mat']]['name']) for p, k in zip(m.P, hs())]
S2 = np.array([(1.03, 1.45), (1.38, 1.45), (1.38, 1.54), (1.12, 1.97), (1.03, 2.0)]); Q = {}
for sx in (1, -1):
    h = np.array([m.ray([sx * .985, y, z], [-sx, 0, 0], m.hullsel()) for z, y in S2]); A = np.c_[np.ones(5), S2]; w = np.linalg.lstsq(A, np.abs(h[:, 0]), rcond=None)[0]; print('quarter light', np.round(h[:, 0], 3)); Q[sx] = np.c_[sx * (np.minimum(A @ w, .985) + .006), S2[:, 1], S2[:, 0]]
im = m.cabin(-2.05, 1.46, .62, n=22, m=14, off=.05, col=(.07, .068, .06), ceil=(.2, .19, .17), floor=(.03, .028, .025))
for q, ax in ((42, 2), (43, 2), (44, 2), (41, 0), (45, 0)): m.hole(m._find(P[q]), ax, im, inset=.008, depth=.3)
for q in P: m.pane(m._find(P[q]), 'car.windscreen')
for sx in (1, -1):
    o, f = [1, 2], None; f = m.polyfield(Q[sx][:, 1:], o, -.01); m.cut(m.shell(im), [f, lambda P: .6 - P[:, 0] * sx]); m.plate(Q[sx] if sx > 0 else Q[sx][::-1], .008, bev=.002, bone='body', mat=m.glassmat('car.windscreen', alpha=.05), color=(1, 1, 1), wear=0); m.tube(np.vstack([Q[sx], Q[sx][:2]]), .011, 8, bone='body', color=(.012, .012, .013), rough=.55, metal=.2)
SK = (.05, .045, .035)
for x in (-.45, .45): m.chair([x, .82, .72], 1.05, SK, stripe=(.12, .045, .02)); m.box([x, .72, .72], [.4, .2, .4], bev=.02, bone='body', color=(.02, .02, .02), rough=.8, metal=.2)
m.box([0, 1.18, 1.44], [1.62, .3, .34], bev=.07, bone='body', color=(.022, .022, .023), rough=.8, metal=0); m.wheel_([.45, 1.31, 1.17], .2, 40); D, U = unit([0, .5, -1]), unit([0, 1, .5]); m.screen([.45, 1.32, 1.29], [.26, .09], D, U, (.2, .9, .5), strength=.6); m.screen([0, 1.25, 1.265], [.2, .12], unit([0, .15, -1]), unit([0, 1, .15]), (1, .5, .12), strength=.7)
# load bay: bunk, shelves and crates, a small warm lamp
m.box([.52, .95, -1.1], [.62, .5, 1.5], bev=.03, bone='body', color=(.09, .055, .025), rough=.85, metal=0); m.box([.52, 1.24, -1.1], [.6, .1, 1.5], bev=.04, bone='body', color=(.12, .13, .10), rough=.95, metal=0)
for i, (y, h) in enumerate(((.8, .36), (1.17, .3), (1.5, .28))): m.box([-.6, y, -1.2 + i * .12], [.44, h, .62 - i * .08], bev=.02, bone='body', color=((.10, .07, .035), (.05, .07, .05), (.13, .10, .06))[i], rough=.85, metal=0)
m.box([0, 1.95, -.7], [.3, .035, .5], bev=.012, bone='body', mat=m.lightmat(WARM, 1.6), color=(1, 1, 1), wear=0)
# lamps
f = lambda k: m._find(LA[k])
for k in (199, 204): m.reassign(m.sel(parts=f(k)), m.lightmat((1, .86, .62), .42))
for k in (200, 201, 202, 203): m.reassign(m.sel(parts=f(k)), m.lightmat((1, .8, .5), 1.5)); q = LA[k].reshape(-1, 3); c = (q.min(0) + q.max(0)) / 2; m.lathe([c[0], c[1], .4535], [c[0], c[1], .459], [(0, .066), (1, .06)], 18, bone='body', mat=m.lightmat((1, .8, .5), 1.4), color=(1, 1, 1), wear=0)
for k in (205, 206): m.reassign(m.sel(parts=f(k)), m.lightmat(AMBER, .8))
for k in (207, 208): m.reassign(m.sel(parts=f(k)), m.lightmat((1, .75, .35), 1.6))
for k, c, s in ((249, RED, 1.9), (252, RED, 1.9), (248, AMBER, 1.2), (251, AMBER, 1.2), (247, (1, .95, .9), .7), (250, (1, .95, .9), .7)): m.reassign(m.sel(parts=f(k)), m.lightmat(c, s))
for x in (-.51, -.17, .17, .51): m.lathe([x, 2.55, .458], [x, 2.55, .484], [(0, .076), (.5, .06), (1, .01)], 18, bone='body', mat=m.glassmat('car.headlight', alpha=.06), color=(1, 1, 1), wear=0, angle=80)
m.save(views=[([0, 1.7, .9], 2.6, .7, .15), ([0, 1.7, .4], 2.6, 1.57, .1), ([0, 1.7, -1.4], 2.4, 3.6, .1), ([0, 1., 2.1], 2.4, .3, .1), ([.0, 1.9, .5], 2.6, .1, .3)])
