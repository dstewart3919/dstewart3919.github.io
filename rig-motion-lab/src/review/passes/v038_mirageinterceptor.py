import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v038_mirageinterceptor', 17.97, side=dict(n=293, t=910, g=284), top=dict(n=38, t=610, c=490), bottom=dict(n=667, t=1248, c=490)); m = k.m; s = k.V['top']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); zt = lambda u: float(k.z(u, 'top')); TAN = (.34, .25, .15)
k.loft([(293, 200, 202, .4), (320, 194, 206, 6), (370, 183, 213, 12), (420, 175, 221, 18), (480, 168, 229, 22), (540, 164, 234, 26), (620, 161, 238, 28), (700, 160, 238, 29), (780, 162, 236, 29), (850, 166, 229, 27), (886, 171, 226, 24.5)], n=44, seg=40, ex=2.1, mid=.48, up=.62); k.tail(col=(.05, .045, .04))
# cockpit: the sheet has only painted panels here, so a real canopy blends into the long nose
k.loft([(418, 178, 190, 3), (440, 170, 188, 9), (470, 158, 186, 13), (505, 153, 182, 14), (560, 154, 178, 12), (640, 157, 174, 7), (700, 159, 172, 3)], n=32, seg=40, ex=2.1, mid=.2, use=('top', 'side'), up=.75)
k.loft([(424, 175.5, 190, 7), (440, 168, 188, 11), (465, 157.5, 186, 14.2), (490, 152, 184, 15.2), (515, 151.5, 182, 14.8)], n=22, seg=44, ex=2.1, mid=.2, mat=1, view='top', mark=False); g = k.last
for u in (427, 458, 513): k.frame(z(u), g, .05, (0, 180), TAN)
kn = k.V['side']['k']
k.loft([(494, 190, 230, 8, 2.3, .5, 32), (540, 188, 232, 10, 2.3, .5, 32), (640, 186, 234, 12, 2.3, .5, 30), (760, 186, 232, 11, 2.3, .5, 27), (850, 192, 226, 7, 2.3, .5, 22)], n=26, seg=40, mirror=True, caps=(False, True), use=('side', 'top', 'bottom'), up=.62)
k.intake(32 / s, y(210), z(493), 8.2 / s, 20.5 / kn, e=2.3, depth=1.5, lip=.05, col=TAN, mirror=True, rake=.12); m.lathe([31 / s, y(210), z(520)], [31 / s, y(210), z(484)], [(0, .16), (.4, .15), (1, .01)], 24, mirror=True, color=TAN, rough=.5, metal=.2)
k.nozzle(0, y(199), z(882), z(912), .82, .68, 20, col=(.06, .055, .05), glow=(1.3, .45, .12)); m.lathe([0, y(199), z(889)], [0, y(199), z(872)], [(0, .82), (.2, .86), (.8, .86), (1, .8)], 44, color=(.05, .045, .04), metal=.6)
yw = y(211); k.wing([(22, 285), (42, 312), (90, 372), (130, 428), (147, 452)], [(22, 505), (42, 500), (90, 496), (130, 491), (147, 488)], [(22, yw), (147, yw - .4)], (.6, .13), nseg=8)
k.wing([(24, 500), (32, 512), (52, 541)], [(24, 570), (32, 569), (52, 565)], [(24, y(216)), (52, y(219))], (.2, .08), nseg=4)
k.fin([(166, 655), (155, 700), (141, 760), (56, 847)], [(166, 862), (56, 880)], 0, 0, (.42, .12)); m.lathe([0, y(164), z(878)], [0, y(164), z(800)], [(0, .05), (.15, .16), (.7, .16), (1, .04)], 18, color=TAN, metal=.2)
for xp, kd, L, r in ((66, 'tank', 4.6, .3), (100, 'missile', 3.6, .12), (143, 'missile', 3.0, .1)):
    yu = yw - .4 * max(xp - 42, 0) / 105; u0 = np.interp(xp, [42, 147], [415, 470]); q = .62 if xp < 140 else .2; k.store(xp / s, yu - q, zt(u0 - 10), L, r, kd, col=TAN if kd == 'tank' else (.3, .29, .26), band=(.35, .06, .02) if kd != 'tank' else None); k.pylon(xp / s, yu - q + r * .8, yu, zt(u0 - 24), zt(u0 + 18), .08, TAN)
k.door = TAN; k.gear(0, y(222), z(452), .42, .26); k.gear(28 / s, y(230), z(735), .5, .36, mirror=True, lean=.8)
for u in (540, 600, 660, 720): m.box([0, y(np.interp(u, [540, 620, 720], [234, 238, 237.5])) - .01, z(u)], [.8, .06, 1.0], bev=.02, color=(.24, .18, .11), rough=.6, metal=.2)
for sx in (1, -1): m.plate([[sx * .75, y(230), z(790)], [sx * 1.0, y(245), z(815)], [sx * 1.0, y(245), z(850)], [sx * .75, y(229), z(862)]], .06, color=TAN)
m.tube([[0, y(201), z(296)], [0, y(201), z(266)]], [.05, .015], 8, color=STEEL); m.plate([[0, y(159), z(600)], [0, y(149), z(606)], [0, y(149), z(613)], [0, y(159), z(622)]], .05, color=(.1, .08, .06)); k.vent([.62, y(168), z(800)], .4, 1.0, 5, rotm('z', -28), mirror=True)
k.texture(gain=.95, nk=.4, scale=1.15, q=48); m.material(0, rough=.58, metal=.15, normal=1); m.material(1, rough=.04, metal=.2, color=[.05, .06, .07]); k.save()
