import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w55_burstmachinepistol')
body(m, prims=[0, 1], sub=[[(-.0255, .3335), (.0085, .3335), (.0135, .326), (.0125, .3105), (-.012, .3105), (-.0245, .324)], rect(-.1435, .3435, -.117, .3515), rect(.1325, .2, .3, .5), rect(-.2, .3655, -.105, .5), rect(-.105, .3735, .14, .5)], add=[[(-.030, .336), (.0185, .336), (.0178, .3062), (-.0145, .3062), (-.030, .320)], rect(-.09, .345, .1325, .3735)], open_=.0014, n=3, W=[(None, .0130, .004), (rect(-.18, .28, -.105, .38), .0135, .005), (rect(-.105, .24, -.045, .337), .0125, .008), (rect(-.0305, .3, .018, .3345), .0055, .0025), (rect(-.098, .337, .016, .40), .0145, .004), (rect(.016, .335, .0755, .40), .0190, .006), (rect(.0755, .325, .15, .40), .0165, .006), (rect(.045, .25, .083, .3335), .0118, .006)], top=(.443, 4.4), topmin=.355, rear=endv(art(113, 112, 82, 93, True), .0135, .334, .034, .02), nrm=.4, lum=.05, rough=.55, metal=.25, tris=20000, soft=2)
only_flash(m)
G = dict(color=(.04, .041, .044), rough=.38, metal=.85)
# vented barrel shroud end, dark slots and a real bore
barrel(m, .3530, .125, .1700, .0092, bore=.58, depth=.02, **G); m.lathe([0, .353, .131], [0, .353, .137], [(0, .0118), (.3, .0126), (.7, .0126), (1, .0112)], segs=32, bone='weapon', **G)
for z in (.143, .1515, .160):
    for i in range(8): a = np.radians(i * 45); m.box([.0091 * np.cos(a), .353 + .0091 * np.sin(a), z], [.0012, .0032, .0058], bev=.0003, rot=rotm('z', i * 45), bone='weapon', color=DARK, rough=.9, metal=0)
m.box([0, .3745, .020], [.0105, .0036, .215], bev=.0009, bone='weapon', **G)
for i in range(25): m.box([0, .3772, -.083 + i * .0086], [.0115, .0026, .0045], bev=.0005, bone='weapon', **G)
sights(m, -.072, .118, h=.006, hx=.0052, **G)
for z in (.0885, .1025, .1165): m.box([.0164, .3560, z], [.0016, .0050, .0088], bev=.0008, mirror=True, bone='weapon', color=DARK, rough=.9, metal=0); m.box([.0164, .3655, z], [.0016, .0046, .0088], bev=.0008, mirror=True, bone='weapon', color=DARK, rough=.9, metal=0); m.box([.0164, .3465, z], [.0016, .0046, .0088], bev=.0008, mirror=True, bone='weapon', color=DARK, rough=.9, metal=0)
trigger(m, [(-.014, .3355), (-.0175, .327), (-.012, .3185), (-.006, .3145)], r=.0015, **G)
for z, y in ((-.0865, .345), (.023, .344), (.064, .364), (.022, .363)): screw(m, y, z, .0021, **G)
flash_at(m, .355, .0, .6)
m.save()
