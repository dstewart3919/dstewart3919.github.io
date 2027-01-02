from _propsc import *
from _propsc_cuts import CUTS
g = Prop('w78_tripodgatling'); C = CUTS[g.id]
BR = np.array([.42, .28, .10]); IR = np.array([.03, .03, .031]); WD = np.array([.12, .055, .028])
g.rebuild(C, [
    ([(228, 145), (306, 148), (290, 200), (262, 262), (210, 258)], .017, dict(bev=.009, dome=.2)),
    ((0, 72, 214, 205), .021, dict(bev=.011, dome=.2)), ((370, 62, 455, 220), .037, dict(bev=.008)), ((450, 100, 600, 215), .028), ((288, 0, 335, 30), .010), ((530, 0, 568, 26), .012)], .030, bev=.006,
    trims=[[(-5, 208), (222, 270), (290, 262), (300, 205), (362, 224), (420, 200), (470, 205), (1040, 205), (1040, 520), (-5, 520)], [(299, 148), (362, 148), (362, 215), (299, 215)], [(592, -5), (1040, -5), (1040, 220), (592, 220)]],
    rounds=[[(318, 34, 92), (537, 34, 92)], [(302, 26, 98), (320, 26, 98)], [(535, 26, 134), (572, 26, 134), (573, 32, 130), (604, 32, 130)], [(890, 37, 131), (907, 37, 131)], [(944, 38, 130), (1012, 38, 130)]])
g.cluster(600, 1016, 41, 127, 8, col=BR, plate=True, xp=1008); g.disc(604, 32, 130, col=IR * 2, prof=[(0, .98), (.7, .98), (1, .9), (1, .3)])
for x, f in ((890, 0), (907, 1), (944, 0)): g.disc(x, 37, 131, front=bool(f), col=IR * 2, prof=[(0, .98), (.6, .98), (.8, .9), (.8, .2)])
g.post(520, [(196, 34), (205, 46), (212, 48), (226, 48), (230, 32), (255, 26), (262, 20), (330, 20), (333, 27), (345, 27), (348, 20), (372, 20), (378, 14)], col=IR * 1.6, metal=.7)
zh, yh = g.yz(520, 246); yf = .036
for fx, fz in ((0, -.235), (.15, .165), (-.15, .165)):                           # a real tripod: one leg back, two splayed forward
    a = np.array([0, yh, zh]); f = np.array([fx, yf, zh + fz]); d = unit(np.array([fx, 0, fz])); s = a + d * .034; v = unit(f - s); L = np.linalg.norm(f - s); q = lambda t: s + v * L * t
    g.cyl(q(-.04), q(.16), .017, color=IR * 2, bone='weapon', rough=.45, metal=.7); g.cyl(q(.14), q(.82), .0155, .0135, color=WD, bone='weapon', rough=.6, metal=0); g.cyl(q(.80), q(.90), .0165, color=BR * .7, bone='weapon', rough=.35, metal=.85); g.cyl(q(.88), q(.985), .0105, color=IR * 2, bone='weapon', rough=.45, metal=.7)
    g.lathe([f[0], .0275, f[2]], [f[0], .043, f[2]], [(0, .033), (.4, .035), (.7, .026), (1, .012)], 24, color=BR * .55, bone='weapon', rough=.45, metal=.8)
    g.cyl(s + np.cross(v, [0, 1, 0]) / np.linalg.norm(np.cross(v, [0, 1, 0])) * .024, s - np.cross(v, [0, 1, 0]) / np.linalg.norm(np.cross(v, [0, 1, 0])) * .024, .013, color=BR * .8, bone='weapon', rough=.35, metal=.85)
    m = q(.45); c = np.array([0, g.yz(520, 340)[1], zh]); g.cyl(c, m, .0055, color=IR * 2.5, bone='weapon', rough=.4, metal=.8)
g.strap([(300, 152), (303, 182), (318, 198), (340, 196), (354, 178), (358, 146)], .014, .0055, col=IR * 2); g.strap([(324, 144), (315, 162), (322, 184)], .008, .006, col=BR)
zc, yc = g.yz(410, 128)
for s in (1, -1): g.lathe([s * .034, yc, zc], [s * .046, yc, zc], [(0, .036), (.5, .036), (.7, .032), (.7, .014), (1, .012), (1, .001)], 40, color=IR * 2.5, bone='weapon', rough=.35, metal=.85); g.tube([[s * .044, yc, zc], [s * .05, yc - .028, zc - .012], [s * .05, yc - .055, zc - .02]], .0045, color=IR * 2.5, bone='weapon', rough=.35, metal=.85); g.cyl([s * .048, yc - .055, zc - .02], [s * .078, yc - .055, zc - .02], .008, color=WD, bone='weapon', rough=.55, metal=0)
g.butt((10, 80), (28, 200), .020, n=1, th=.008, col=BR * .4)
g.finish(rough=.5, normal=.25, smetal=.35)
g.seat_flash()
g.save(*sys.argv[1:])
