from _propsc import *
from _propsc_cuts import CUTS
g = Prop('w79_scrapchaingun'); C = CUTS[g.id]
RU = np.array([.13, .085, .055])
g.rebuild(C, [
    ([(195, 240), (292, 240), (296, 300), (278, 480), (165, 490)], .0185, dict(bev=.010, dome=.2)),
    ((0, 80, 196, 350), .023, dict(bev=.005)), ((196, 40, 352, 262), .033, dict(bev=.005)), ([(352, 130), (415, 30), (478, 84), (408, 208)], .053, dict(bev=.003)), ((365, 268, 535, 500), .042, dict(bev=.006))], .049, bev=.007, keep=604, soft=2.4,
    trims=[[(294, 262), (358, 262), (358, 345), (294, 345)], [(-5, -5), (355, -5), (350, 52), (300, 60), (230, 66), (120, 98), (90, 96), (-5, 80)], [(478, -5), (640, -5), (640, 56), (478, 62)]])
g.strap([(294, 262), (296, 300), (310, 328), (342, 330), (354, 304), (357, 262)], .015, .006, col=RU, rough=.7, metal=.4); g.strap([(322, 260), (311, 282), (318, 312)], .009, .006, col=RU)
z, h = g.yz(606, 186); g.box([0, h, z - .006], [.092, .118, .014], bev=.005, color=RU * .9, bone='weapon', rough=.7, metal=.4)
for s in (1, -1):
    for t in (1, -1): g.screw([[z - .02, h + t * .04]], .006, col=RU, both=True)
g.butt((14, 95), (26, 340), .022, n=6, col=(.03, .022, .016))
_, y = g.yz(700, 186)
for q in (655, 690, 885, 940):                                                   # riveted clamp plates round the four barrels
    g.box([0, y, g.yz(q, 0)[0]], [.118, .124, .014], bev=.005, rot=rotm('z', (q % 7) - 3), color=RU * (.8 + (q % 3) * .15), bone='weapon', rough=.7, metal=.45, wear=.6)

g.finish(normal=.25, gain=.85, smetal=.25, srough=.7)
g.seat_flash()
g.save(*sys.argv[1:])
