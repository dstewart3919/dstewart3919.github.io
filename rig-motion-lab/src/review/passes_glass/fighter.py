"""Fighter: a see-through canopy over a dark cockpit with a seat and lit instruments, navigation lights, a landing light, a nose sensor and engine cores that keep their colour."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('fighter', base=GLASSBASE); K = lin(20, 21, 24); m.tag(hull=[95], can=[117], grn=[0], r=[288], b=[156], core=[78, 84, 222, 223], tail=[145], disc=[59, 201])
top = lambda x, z, s='hull': m.ray([x, 9, z], [0, -1, 0], m.t(s))
# cockpit floor: dark cover over the hull skin under the glass
Z = np.linspace(1.12, 5.62, 19); rows = []
for z in Z:
    w = max([x for x in np.linspace(0, .66, 34) if (h := top(x, z, 'can')) is not None and h[1] > top(x, z)[1] + .02] or [.05]); rows.append([[x, top(abs(x), z)[1] + .014, z] for x in np.linspace(-w, w, 9)])
V = np.array(rows).reshape(-1, 3); F = [t for r in range(len(Z) - 1) for c in range(8) for t in ([r * 9 + c, (r + 1) * 9 + c, (r + 1) * 9 + c + 1], [r * 9 + c, (r + 1) * 9 + c + 1, r * 9 + c + 1])]
blk = dict(bone='hull', color=lin(26, 27, 31), rough=.8, metal=0); m.add(V, F, **blk)
# seat, panel, consoles, avionics deck, stick
y = top(0, 2.75)[1]; sk = dict(bone='hull', color=lin(48, 50, 46), rough=.85, metal=0)
m.box([0, y + .07, 2.80], [.42, .14, .52], bev=.03, **sk); m.box([0, y + .30, 2.50], [.40, .50, .12], bev=.03, rot=rotm('x', -14), **sk); m.box([0, y + .53, 2.44], [.24, .13, .10], bev=.03, rot=rotm('x', -14), bone='hull', color=lin(30, 30, 32), rough=.8, metal=0)
for x in (-.11, .11): m.box([x, y + .31, 2.575], [.04, .46, .012], rot=rotm('x', -14), bone='hull', color=lin(120, 96, 40), rough=.9, metal=0)
m.box([0, y + .10, 1.75], [.62, .22, .80], bev=.04, **blk)
yp = top(0, 3.95)[1]; m.box([0, yp + .16, 4.02], [.72, .30, .34], bev=.05, rot=rotm('x', 8), **blk); m.box([0, yp + .33, 4.00], [.46, .08, .36], bev=.03, **blk)
for x in (-.40, .40): m.box([x, y + .035, 3.15], [.13, .09, 1.1], bev=.02, **blk)
m.cyl([0, y, 3.22], [0, y + .22, 3.26], .016, bone='hull', color=K, segs=12); m.cyl([0, y + .20, 3.255], [0, y + .30, 3.25], .028, bone='hull', color=K, segs=12)
R = rotm('x', 8); f = np.array([0, yp + .16, 4.02]); on = lambda x, yy: f + R @ np.array([x, yy, -.172]); GRN, CYA, AMB = (.25, 1, .45), (.12, .72, 1), (1, .5, .06)
for x, yy, w, h, c in ((-.19, .02, .17, .14, CYA), (.0, .02, .13, .14, GRN), (.19, .02, .17, .14, CYA)): m.box(on(x, yy), [w, h, .012], rot=R, bone='hull', mat=m.lightmat(c, .9), color=W, wear=0)
for x in (-.24, -.12, .12, .24): m.box(on(x, -.09), [.03, .025, .012], rot=R, bone='hull', mat=m.lightmat(AMB, 1.5), color=W, wear=0)
for x in (-.40, .40):
    for z in (2.9, 3.1, 3.3, 3.5): m.box([x, y + .082, z], [.05, .008, .05], bone='hull', mat=m.lightmat(CYA if z < 3.2 else AMB, 1.0), color=W, wear=0)
m.box([0, yp + .46, 3.92], [.18, .16, .012], rot=rotm('x', -25), bone='hull', mat=m.glassmat('glass.window', tint=(.6, 1, .75), alpha=.05), color=W, wear=0)      # head-up glass
# canopy glass, outer faces only
p = m.P[0]; k = m.t('can')[0][p['F']].all(1); T = p['A']['POSITION'][p['F']]; n = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); low = k & (n[:, 1] < -.5); print('under faces', low.sum(), k.sum()); p['F'] = p['F'][~low]
m.reassign(m.t('can'), m.glassmat('glass.tinted', name='Canopy', tint=(.30, .36, .43), alpha=.12, rough=.03))
# lights
for q, c, k, l in (('r', (1, .05, .03), 2.6, None), ("grn", (.05, 1, .25), 2.4, None), ('b', (1, .06, .03), 2.6, dict(mode='strobe', rate=.8)), ('core', (.25, .62, 1), 3.2, dict(mode='flicker', rate=6, amt=.12)), ('disc', (.10, .42, 1), 1.5, None), ('tail', (1, .95, .85), 1.8, None)): m.reassign(m.t(q), m.lightmat(c, k, l))
gl = m.glassmat('plastic.polycarbonate', name='Lamp cover', alpha=.05)
for x in (-6.262, 6.262): m.box([x, 3.032, -5.2], [.045, .10, .34], bev=.02, bone='hull', mat=gl, color=W, wear=0)
for z, r, k in ((5.55, .085, 1),):
    h = m.ray([0, 0, z], [0, 1, 0], m.t('hull')); m.lens(h, [0, -.8, .6], r, bone='hull', light=((1, .92, .76), 3), color=K, segs=28)
m.lens([0, 2.905, 6.952], [0, -.1, 1], .062, bone='hull', coat=[.12, .05, .4], color=K, segs=28)
m.save()
