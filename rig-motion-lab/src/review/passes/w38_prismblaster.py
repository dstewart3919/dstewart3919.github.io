import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w38_prismblaster')
only_flash(m)
G = (.10, .105, .115)
body(m, add=[rect(-.075, .336, .0, .362), rect(.045, .34, .118, .362)], sub=[rect(.118, .2, .2, .347), rect(.127, .2, .2, .5)], open_=.0012, W=[(None, .0125, .004), (rect(-.12, .345, .13, .40), .0145, .005), (rect(-.14, .2, -.05, .335), .0145, .008), (rect(-.055, .30, .002, .336), .0085, .004)], top=None, nrm=.2, color=(.5, .52, .56), rough=.38, metal=.15)
# prisms: a run of faceted crystals set in a dark channel on both flanks, and the lens in the muzzle
Hs = [(.9, .15, .2), (.9, .55, .1), (.35, .9, .25), (.1, .75, .9), (.3, .35, 1.), (.75, .25, .95)]
m.box([.0138, .3645, .046], [.006, .0125, .098], bev=.0015, mirror=True, bone='weapon', color=(.03, .032, .036), rough=.4, metal=.6)
for i, c in enumerate(Hs): m.lathe([.0160, .3595, .007 + i * .0156], [.0160, .3695, .007 + i * .0156], [(0, .0008), (.28, .0052), (.72, .0052), (1, .0008)], segs=6, mirror=True, bone='weapon', color=c, rough=.12, metal=0, glow=tuple(v * .75 for v in c), angle=10)
m.lathe([0, .366, .118], [0, .366, .1365], [(0, .0125), (.75, .0125), (1, .0108), (.98, .0085), (.6, .0075), (.55, 0)], segs=8, bone='weapon', color=G, rough=.35, metal=.7, angle=20)
m.lathe([0, .366, .1235], [0, .366, .1345], [(0, .0072), (.6, .0062), (1, .0008)], segs=6, bone='weapon', color=(.8, .9, 1), rough=.08, metal=0, glow=(.7, .85, 1.1), angle=10)
m.box([0, .3822, .04], [.009, .0032, .12], bev=.001, bone='weapon', color=G, rough=.4, metal=.6)
for i in range(7): m.box([0, .3842, -.01 + i * .0165], [.0085, .0022, .0085], bev=.0006, bone='weapon', color=(.04, .042, .046), rough=.4, metal=.6)
sights(m, -.095, .112, hx=.0042, h=.004)
m.box([.0148, .3585, -.079], [.0024, .008, .034], bev=.0008, mirror=True, bone='weapon', color=(.1, .7, .95), glow=(.08, .5, .75))
for z, y in ((-.045, .3435), (.012, .3435), (.1, .3435)): screw(m, y, z, .0024)
m.box([0, .2555, -.0915], [.0305, .005, .046], bev=.0015, rot=rotm('x', 22), bone='weapon', color=G, rough=.45, metal=.5)
m.save()
