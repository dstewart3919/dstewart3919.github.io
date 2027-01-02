from _vehB_kit import *
k = Kit('v052_crystaldart', L=13.5, top=(25, 610, 526), bot=(650, 1240, 528), side=(341, 902, 356), sharp=.4)
m = k.m; z, y = k.z, k.y; ROCK = (.13, .125, .12); IRON = (.04, .038, .042); BLK = dict(metal=.8, rough=.42); C = dict(bone='body'); GL = (1.1, .35, 2.6); zt = lambda p: k.z(p, 'top')
cr = k.glass(.12, .05, color=(.62, .4, .95)); m.material(cr, rough=.22, normal=.5, glow=1.); k.sheen(cr, .9); q = m.J['materials'][cr]; q['emissiveTexture'] = {'index': q['pbrMetallicRoughness']['baseColorTexture']['index']}; q['emissiveFactor'] = [.3, .08, .62]
# faceted stone-metal hull: hard planes, a ridge back, a keel
hull = k.body([(343, 242, 247, 1, .5, 1.5, 1.5), (380, 220, 256, 17, .45, 1.5, 1.4), (430, 196, 267, 38, .42, 1.5, 1.4), (508, 158, 282, 62, .4, 1.55, 1.45), (600, 128, 291, 77, .4, 1.6, 1.5), (680, 126, 286, 77, .42, 1.6, 1.5), (745, 142, 272, 60, .45, 1.6, 1.5), (800, 160, 254, 39, .48, 1.5, 1.5), (858, 182, 226, 18, .5, 1.5, 1.5), (901, 200, 205, 2, .5, 1.5, 1.5)], mode='arc', n=5, crisp=True, angle=9)
# overlapping armour plates that break the outline
for a, b, f0, f1, l in ((432, 520, .06, .3, .07), (512, 612, .04, .26, .1), (606, 690, .05, .27, .1), (684, 752, .06, .28, .09), (600, 676, .3, .44, .1), (682, 756, .3, .45, .09), (756, 832, .1, .42, .08)): k.pane(hull, z(a), z(b), f0, f1, lift=l, frame=.028, color=ROCK, nz=3, nf=3, mirror=True, f0b=f0 + .03, f1b=f1 - .02)
for a, b, f0, f1 in ((420, 520, .1, .36), (524, 620, .08, .3), (626, 716, .1, .32), (720, 790, .12, .36)): k.pane(hull, z(a), z(b), f0, f1, sheet=1, lift=.08, frame=.028, color=ROCK, nz=3, nf=3, mirror=True)
# great canopy crystal let into the back, held by claw rails
k.body([(392, 215, 224, 2, .3, 1.5, 2), (440, 180, 218, 17, .3, 1.5, 2), (500, 139, 206, 33, .3, 1.5, 2), (532, 124, 196, 35, .3, 1.5, 2), (570, 122, 180, 24, .3, 1.5, 2), (614, 130, 158, 3, .3, 1.5, 2)], mode='arc', mat=cr, n=3, crisp=True, angle=8, half='up', uvw=1)
for f, r in ((.26, .06), (.33, .035)): k.rail(hull, z(400), z(596), f, r, color=ROCK, n=9)
# crystal wings: a rock sheath over the root half, a strut to the hull
def pod(A, B, r, p0, p1, hp, root, flat=.55, up=(0, 1, 0), mirror=True, gl=False):
    A, B = np.array(A, float), np.array(B, float); k.shard(A, B, r, p0, p1, hp, mat=cr, flat=flat, up=up, mirror=mirror); d = B - A; q = np.array(p1, float) - np.array(p0, float); k.shard(A - d * .03, A + d * .47, r * 1.13, (566, 214), (690, 206), 13, flat=flat * 1.12, up=up, mirror=mirror, prof=[(0, .06), (.2, .5), (.62, .93), (.86, 1), (.9, .8), (1, .98)])
    if root is not None: R = np.array(root, float); M = A + d * .26; m.tube([R, (R + M) / 2 + [0, .06, 0], M], [r * .32, r * .24, r * .3], segs=7, color=IRON, mirror=mirror, angle=20, **BLK, **C); m.tube([R + [0, -.12, .2], M + d * .08], r * .1, segs=6, color=ROCK, mirror=mirror, **BLK, **C); m.lathe(R - unit(M - R) * .12, R + unit(M - R) * .16, [(0, r * .5), (.6, r * .5), (1, r * .3)], segs=7, color=ROCK, mirror=mirror, angle=15, **BLK, **C)
pod([0, y(126), z(622)], [0, y(24), z(856)], .82, (655, 116), (854, 27), 32, None, flat=.42, up=(0, 1, .4)); m.lathe([0, y(140), z(660)], [0, y(98), z(690)], [(0, .55), (.5, .42), (1, .2)], segs=6, color=ROCK, angle=12, **BLK, **C)
pod([1.0, y(166), z(792)], [2.0, y(104), z(918)], .52, (806, 160), (916, 107), 24, [.55, y(178), z(778)], flat=.5)
pod([1.75, y(226), zt(250)], [3.35, y(214), zt(372)], .62, (252, 438), (366, 391), 21, [1.35, y(222), zt(290)], flat=.6, up=(.6, 1, .5)); pod([1.65, y(212), zt(380)], [3.5, y(196), zt(506)], .68, (382, 440), (500, 383), 24, [1.2, y(214), zt(414)], flat=.6, up=(.6, 1, .5))
pod([.75, y(292), z(592)], [1.6, y(350), z(738)], .5, (602, 300), (732, 347), 22, [.45, y(276), z(620)], flat=.55); pod([1.25, y(268), z(696)], [2.55, y(351), z(896)], .66, (708, 278), (890, 346), 30, [.75, y(262), z(722)], flat=.55)
# engines under the tail: banded casings with crystal cores, tail shards
o = np.array([.98, y(244), 0]); k.ring(o + [0, 0, z(745)], [(.55, .2), (.35, .42), (0, .47), (-.03, .42), (-.2, .43), (-.23, .5), (-.42, .5), (-.45, .43), (-.7, .43), (-.73, .5), (-.9, .49), (-.92, .42), (-1.1, .4), (-1.1, .33), (-.6, .34)], segs=12, color=IRON, mirror=True, angle=14, **BLK); k.ring(o + [0, 0, z(745)], [(-.75, .36), (-.75, .001)], segs=12, color=(.7, .4, 1), glow=GL, mirror=True); k.shard(o + [0, 0, z(745) - .5], o + [.1, -.02, z(745) - 2.1], .34, (795, 244), (880, 241), 17, mat=cr, flat=.9)
for a in range(6): t = np.radians(60 * a + 30); d = np.array([np.cos(t), np.sin(t), 0]); m.box(o + d * .47 + [0, 0, z(745) - .55], [.13, .1, 1.05], bev=.025, rot=rotm('z', 60 * a - 60), color=ROCK, mirror=True, **BLK, **C)
k.shard([.55, y(196), z(812)], [.8, y(190), z(884)], .28, (715, 215), (790, 205), 18, mat=cr); k.shard([.95, y(196), z(690)], [1.35, y(200), z(800)], .42, (705, 218), (798, 205), 20, mat=cr, flat=.5)
# glowing seams, belly reactor, spine ribs, nose spike
for S in (((.42, z(470)), (.95, z(560)), (1.05, z(660))),): k.line(hull.bot, S, .035, lift=.02, side=-1, color=(.7, .4, 1), glow=GL, metal=0, rough=.3)
for p, r in ((560, .34), (640, .4)): b = hull.bot(0, z(p)); m.lathe([0, b + .12, z(p)], [0, b - .14, z(p)], [(0, r), (.6, r * .95), (1, r * .7)], segs=8, color=IRON, angle=12, **BLK, **C); m.lathe([0, b - .06, z(p)], [0, b - .24, z(p)], [(0, r * .62), (.6, r * .5), (1, .03)], segs=6, color=(.75, .45, 1), glow=GL, angle=12, metal=0, rough=.25, **C)
k.greeble(hull.bot, z(480), z(740), (.25, .8), 14, seed=7, h=.12)
for i, p in enumerate((770, 790, 810, 830, 850)): m.box([0, hull.top(0, z(p)) + .03, z(p)], [.3 - i * .04, .14, .2], bev=.04, rot=rotm('x', -14), color=ROCK if i % 2 else IRON, **BLK, **C)
m.lathe([0, y(244.5), z(352)], [0, y(244.5), z(341) + .25], [(0, .12), (.4, .08), (1, .006)], segs=6, color=ROCK, angle=12, **BLK, **C)
k.m.material(0, rough=.5, metal=.35, normal=.9, color=(.4, .39, .4), glow=2); k.save()
