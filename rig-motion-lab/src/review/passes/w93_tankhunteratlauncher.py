from _propsc import *
from _propsc_cuts import CUTS
g = Prop('w93_tankhunteratlauncher'); g.carve(**CUTS[g.id]); g.ends(.05, .03)
OLIVE, BLK = g.tone(g.zy([[700, 130]]))[0], np.array([.022, .022, .023]); yc = .3925
# the boxy tube goes; a true round one wears the same side picture. Grip housing and sights stay and are closed off where they sat on it
g.cut([[(-20, -30), (318, -30), (318, 69), (458, 69), (460, -30), (760, -30), (763, 63), (870, 63), (872, -30), (1040, -30), (1040, 262), (640, 262), (500, 262), (430, 250), (428, 234), (386, 197), (243, 197), (243, 262), (110, 262), (64, 320), (-20, 320)]])
z = lambda px: float(g.zy([px, 0])[0, 0]); R = .0655
g.turned([(z(20), .1), (z(45), .097), (z(62), .0905), (z(80), .083), (z(100), .0765), (z(125), .0705), (z(150), .0672), (z(178), R), (z(300), R), (z(500), R), (z(700), R), (z(912), R)], yc)
# front: turned collar with a deep bore and a hinged cover ring
g.muzzle(.575, yc, .080, .058, L=.128, col=BLK * 1.5, rings=[(.12, .004, .10), (.42, .0025, .05), (.55, .0025, .05), (.86, .0055, .2)], rough=.5, metal=.4, segs=56, depth=.1)
for a in np.arange(8) * 45 + 22.5:
    t = np.radians(a); d = np.array([np.cos(t), np.sin(t), 0]); R = rotm('z', a); g.box(d * .0825 + [0, yc, .545], [.008, .024, .03], bev=.002, rot=R, color=BLK * 2, bone='weapon', rough=.45, metal=.5)
# rear: flared venturi, open all the way in
g.lathe([0, yc, -.538], [0, yc, -.575], [(-.35, .098), (0, .1), (.15, .1045), (.85, .1045), (1, .101), (1, .092), (.8, .089), (-.9, .080), (-.9, .05), (-.5, .047), (-.5, .040), (-.95, .036)], 56, color=BLK * 1.4, bone='weapon', rough=.6, metal=.35, wear=.1)
g.cyl([0, yc, -.504], [0, yc, -.500], .04, color=(.003, .003, .003), bone='weapon', rough=.9, metal=0, wear=0)
for a in range(0, 360, 60):
    t = np.radians(a + 30); d = np.array([np.cos(t), np.sin(t), 0]); g.box(d * .066 + [0, yc, -.517], [.036, .004, .026], bev=.001, rot=rotm('z', a + 30), color=BLK * 1.6, bone='weapon', rough=.5, metal=.6)
for z, r, w in ((-.385, .0685, .016), (-.045, .0685, .012), (.33, .0685, .014)):
    g.lathe([0, yc, z - w / 2], [0, yc, z + w / 2], [(0, r - .006), (.15, r + .001), (.85, r + .001), (1, r - .006)], 56, color=OLIVE * .8, bone='weapon', rough=.55, metal=.2)
# cable conduit under the tube, sling loops, rivets
g.tube([[.045, yc - .052, z] for z in np.linspace(-.02, .30, 6)], .006, color=BLK * 1.6, bone='weapon', rough=.6, metal=.3, mirror=True)
for z in (.02, .14, .26): g.box([.045, yc - .052, z], [.02, .016, .012], bev=.002, color=OLIVE * .7, bone='weapon', rough=.55, metal=.3, mirror=True)
for z in (-.35, .40): g.box([0, yc - .067, z], [.018, .016, .022], bev=.003, color=BLK * 1.6, bone='weapon', rough=.5, metal=.6); g.tube([[-.018, yc - .071, z], [-.02, yc - .088, z], [-.012, yc - .095, z], [.012, yc - .095, z], [.02, yc - .088, z], [.018, yc - .071, z]], .0022, 10, color=BLK * 2.5, bone='weapon', rough=.35, metal=.9)
g.thin((222, 250, 420, 505), .5, .02, round_=.25)
g.finish(normal=.22, steel=1.6); g.seat_flash(); g.save(*sys.argv[1:])
