import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from kit_va import *
k = Kit('v047_voidneedle', 13.98, side=dict(n=280, t=935, g=305), top=dict(n=22, t=620, c=515), bottom=dict(n=668, t=1240, c=517)); m = k.m; s = k.V['top']['k']; z = lambda u: float(k.z(u)); y = lambda r: float(k.y(r)); zt = lambda u: float(k.z(u, 'top')); RED = (1.7, .035, .012); k.fxcol = [1.0, .16, .08]
k.loft([(281, 204, 206, .4), (300, 199, 210, 5), (340, 191, 217, 13), (390, 183, 224, 20), (440, 175, 230, 28), (490, 166, 235, 37), (540, 154, 240, 45), (590, 149, 245, 52), (640, 149, 251, 60), (690, 152, 254, 66), (740, 157, 249, 63), (800, 165, 241, 55), (850, 171, 234, 50), (884, 177, 229, 46)], n=66, seg=60, ex=1.55, mid=.44, up=.42, use=('top', 'bottom', 'side')); k.tail(col=(.03, .03, .032))
k.loft([(478, 169, 180, 5), (492, 165, 180, 13), (515, 154, 178, 17.5), (545, 147, 174, 19.5), (575, 145.5, 172, 19), (620, 147, 170, 14), (680, 151, 168, 7)], n=30, seg=44, ex=2.0, mid=.2, use=('top',))
k.loft([(486, 165.5, 180, 11), (500, 158, 178, 16), (520, 150.5, 176, 19.2), (545, 145, 174, 20.6), (566, 144, 172, 20.2)], n=22, seg=44, ex=2.0, mid=.2, mat=1, view='top'); g = k.last
for u in (489, 528, 564): k.frame(z(u), g, .03, (0, 180), GUN)
# three red engines, two of them inside long spiked pods
yc = y(204); k.nozzle(0, yc, z(878), z(918), .43, .35, 20, col=(.06, .055, .055), glow=RED, depth=.5); xp = 37 / s
m.lathe([0, yc, z(938)], [0, yc, z(900)], [(0, .015), (.3, .05), (.6, .07), (.62, .13), (1, .15)], 16, color=GUN, metal=.8)
k.loft([(700, 204, 212, 2, 2, .5, 40), (740, 196, 222, 9, 2, .5, 40), (790, 190, 226, 12.5, 2, .5, 39), (850, 190, 224, 13, 2, .5, 38), (872, 192, 222, 12, 2, .5, 37)], n=22, seg=36, mirror=True, use=('side', 'top', 'bottom'), up=.6)
yp = y(207); k.nozzle(xp, yp, z(870), z(890), .285, .25, 16, mirror=True, col=(.06, .055, .055), glow=RED, depth=.25); m.lathe([xp, yp, z(938)], [xp, yp, z(876)], [(0, .01), (.35, .07), (.7, .13), (1, .12)], 24, mirror=True, color=(.035, .035, .037), metal=.5, rough=.45)
for u in (893, 899, 905): m.cyl([0, yc, z(u)], [0, yc, z(u - 2)], .42, bev=0, segs=36, color=(1, .3, .2), glow=RED, wear=0)
# swept fins
k.fin([(176, 785), (165, 802), (102, 898)], [(178, 872), (165, 878), (102, 930)], 0, 0, (.26, .08))
k.wing([(44, 470), (54, 485), (90, 535), (117, 573)], [(44, 545), (54, 553), (90, 578), (117, 598)], [(44, y(222)), (54, y(226)), (117, y(226) - 1.1)], (.3, .08), nseg=8)
m.box([xp + .28, y(240), z(775)], [.16, .2, 1.4], bev=.05, mirror=True, color=GUN)
# chines, slots with a dull red light, belly bays, probe, nose skid
for u in (560, 700): m.box([np.interp(u, [540, 590, 690], [45, 52, 66]) / s * .985, y(209), z(u)], [.07, .05, .9], bev=.02, mirror=True, color=(1, .3, .2), glow=(1.3, .03, .01), wear=0)
for u, w in ((520, .7), (590, .9), (660, 1.0), (740, 1.0)): m.box([0, y(np.interp(u, [490, 590, 640, 690, 740], [235, 245, 251, 254, 249])) - .005, z(u)], [w, .05, 1.0], bev=.02, color=(.03, .03, .032), rough=.55, metal=.5)
k.vent([.62, y(238), z(640)], .34, 1.1, 6, rotm('z', 32) @ rotm('x', 180), mirror=True); k.vent([.62, y(238), z(720)], .34, 1.1, 6, rotm('z', 32) @ rotm('x', 180), mirror=True)
m.tube([[0, y(205), z(284)], [0, y(205), z(262)]], [.035, .01], 8, color=STEEL); m.cyl([0, .1, z(500)], [0, y(236), z(510)], .07, color=STEEL, metal=.7); m.box([0, .07, z(500)], [.32, .12, .95], bev=.05, color=GUN); m.tube([[0, .25, z(500)], [0, y(232), z(540)]], .045, 8, color=STEEL)
m.tube([[0, y(151), z(660)], [0, y(141), z(676)]], [.02, .008], 6, color=STEEL, mirror=False)
k.texture(gain=1.1, nk=.4, flat=.5); m.material(0, rough=.42, metal=.5, normal=1); m.material(1, rough=.04, metal=.2, color=[.3, .3, .32]); k.save()
