import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v043_cobragunshipjet', 17.93, side=dict(n=372, t=918, g=290), top=dict(n=202, t=452, c=539)); m = k.m
# fuselage, canopy, spine
k.loft([(372, 151, 153, .3), (380, 146, 159, 2.2), (400, 137, 167, 5.6), (430, 122, 180, 10), (470, 105, 189, 14.5), (520, 92, 195, 14.5), (580, 78, 203, 14.5), (650, 74, 207, 17), (720, 79, 207, 20), (790, 88, 203, 21), (850, 97, 192, 18), (884, 106, 176, 12)], n=56, seg=48, ex=2.25, mid=.45); body = k.last
k.loft([(470, 107, 112, 1.5), (485, 97, 113, 6.5), (505, 83, 112, 9.2), (535, 68, 108, 10.4), (565, 64, 104, 10.2), (595, 65, 104, 9.2), (640, 68, 100, 7), (700, 74, 98, 4.5), (760, 82, 98, 3)], n=30, seg=36, ex=2.1, mid=.2, use=('side', 'top'), up=.75); can = k.last
k.loft([(486, 99, 114, 6.3), (505, 84.5, 112, 9.4), (535, 66.5, 108, 10.8), (562, 63, 104, 10.6), (578, 64, 104, 10)], n=20, seg=36, ex=2.1, mid=.2, mat=1, view='side'); g = k.last
for u in (488, 507, 543, 577): k.frame(float(k.z(u)), g, .045, (0, 180), GUN)
k.loft([(596, 62, 70, 2), (604, 59, 70, 4), (618, 59, 70, 4), (628, 63, 72, 2)], n=8, seg=16, view='side')
# engine trunks from the intakes to the nozzles
T = [(577, 100, 181, 13, 3.0, .5, 26.5), (600, 99, 182, 14, 2.9, .5, 26.5), (660, 98, 183, 14.6, 2.7, .5, 25.5), (740, 100, 181, 14.4, 2.5, .5, 22.5), (820, 104, 179, 14.4, 2.2, .5, 18.5), (880, 110, 177, 14, 2.0, .5, 16.5)]
k.loft(T, n=26, seg=40, caps=(False, True), mirror=True, use=('side', 'top'), up=.72); s = k.V['top']['k']
k.intake(26.5 / s, float(k.y(140.5)), float(k.z(576)), 13.4 / s, 41 / k.V['side']['k'], e=2.9, depth=1.5, lip=.1, col=(.16, .012, .01), mirror=True, fan=True, rake=.18)
k.tail(np.array(k.last), mirror=True)
k.nozzle(16.5 / s, float(k.y(143.5)), float(k.z(876)), float(k.z(920)), 1.06, .84, 22, mirror=True, glow=(1.3, .42, .1))
# wings, tailplanes, fin
yr = float(k.y(150)); k.wing([(30, 292), (39, 300), (60, 316), (110, 345), (150, 374), (160, 388)], [(30, 388), (39, 387), (100, 384), (150, 402), (160, 407)], [(30, yr), (160, yr - 1.55)], (.62, .16), use=('top',), nseg=9)
k.wing([(14, 378), (24, 386), (62, 431)], [(14, 424), (24, 424), (62, 451)], [(14, float(k.y(112))), (62, float(k.y(118)))], (.3, .1), use=('top',))
k.fin([(98, 748), (82, 768), (27, 848)], [(98, 892), (27, 909)], 0, 0, (.36, .12))
m.tube([[0, float(k.y(26)), float(k.z(858))], [0, float(k.y(26)), float(k.z(925))]], [.07, .03], 8, color=GUN)
# drop tanks and small stores on pylons
xt = 4.7; yw = lambda x: yr - 1.55 * (x * s - 30) / 130
R = [(k.z(u), r / 30.45, k.y(230 - r), k.y(230 + r), 2, .5, xt) for u, r in ((588, .6), (600, 8), (620, 16), (650, 23), (690, 26.5), (740, 26), (780, 22), (808, 14), (826, 5))]
k.loft(R, px=False, seg=30, view='side', mirror=True, shift=(0, 22)); yt = float(k.y(230))
for q in range(4): a = np.pi / 4 + q * np.pi / 2; d = np.array([np.cos(a), np.sin(a), 0]); o = np.array([xt, yt, float(k.z(800))]); m.plate([o + d * .3 + [0, 0, .5], o + d * 1.05 + [0, 0, -.35], o + d * 1.05 + [0, 0, -.8], o + d * .2 + [0, 0, -.75]], .06, mirror=True, color=GUN)
k.pylon(xt, yt + .75, yw(xt) - .02, float(k.z(690)), float(k.z(775)), .16, GUN)
xm = 7.0; ym = yw(xm) - .62; k.store(xm, ym, float(k.z(780)), 3.4, .16, 'missile', col=(.1, .1, .105), band=(.3, .02, .015)); k.pylon(xm, ym + .12, yw(xm) - .02, float(k.z(765)), float(k.z(812)), .1, GUN)
# chin gun: six barrels, clamps, drum, feed; belly fairing with bays
gz = lambda u: float(k.z(u)); gy = float(k.y(211))
for i in range(6): a = i * np.pi / 3; o = np.array([.15 * np.cos(a), gy + .15 * np.sin(a), 0]); m.cyl(o + [0, 0, gz(455)], o + [0, 0, gz(396)], .055, segs=12, color=GUN, metal=.85, rough=.35)
for u, w, r in ((402, 3, .24), (424, 3, .24), (446, 4, .25)): m.cyl([0, gy, gz(u + w)], [0, gy, gz(u)], r, color=STEEL, metal=.8, rough=.4)
m.lathe([0, gy, gz(535)], [0, gy, gz(452)], [(0, .2), (.05, .34), (.5, .4), (.55, .46), (.85, .46), (.9, .3), (1, .26)], 28, color=GUN, metal=.7, rough=.45); m.box([0, gy + .5, gz(500)], [.5, .9, 1.5], color=GUN); m.tube([[.42, gy + .1, gz(505)], [.62, gy + .5, gz(520)], [.5, gy + .95, gz(535)]], .1, 10, color=STEEL, mirror=True)
m.box([0, float(k.y(205)), gz(640)], [1.5, .55, 5.2], bev=.18, color=GUN, rough=.6, metal=.4)
for u in (585, 625, 665, 700): m.box([0, float(k.y(205)) - .28, gz(u)], [1.1, .06, .85], color=(.07, .07, .075), rough=.6, metal=.5)
k.vent([.95, float(k.y(207)) + .16, gz(745)], .5, 1.6, 6, rotm('z', 28) @ rotm('x', 180), mirror=True)
for u, r in ((640, 73), (672, 76)): m.box([0, float(k.y(r)) + .02, gz(u)], [.35, .12, .7], color=GUN)
m.tube([[0, float(k.y(151.5)), gz(374)], [0, float(k.y(151.5)), gz(352)]], [.05, .02], 8, color=STEEL)
k.texture(gain=.85, nk=.4); m.material(0, rough=.58, metal=.3, normal=1); m.material(1, rough=.05, metal=.1, color=[.22, .25, .28]); k.save()
