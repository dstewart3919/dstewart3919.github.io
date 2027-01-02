"""Gunboat: real tinted panes over the painted cabin windows with small lit screens behind, coated sensor glass, red and green side lights, a masthead and a stern light, a searchlight."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _heroes_kit import *
m = Model('gunboat', base=GLASSBASE); K = lin(24, 26, 28); m.tag(cab=[1], hull=[0], port=[194], stbd=[196], red=[192, 193], roof=[197, 198, 199, 200], eye=[13], stern=[195, 201]); CYA = (.10, .72, 1)
cov = m.glassmat('plastic.polycarbonate', name='Lamp cover', alpha=.05); shell(m, m.t('port', 'stbd', 'red', 'stern'), .006, cov); m.delete(m.t('roof', 'eye'))
pane = m.glassmat('glass.tinted', name='Cabin glass', tint=(.40, .52, .56), alpha=.08, rough=.03); F0, S1, S2 = (0, .35, 1.8, (0, 2.15, 1.2)), (90, 0, 2, (1, 2, -1)), (90, 0, 2, (1, 2, .3))
def pw(cam, px, out, scr=()):
    P = np.array([pick(m, cam, q, s=m.t('cab')) for q in px]); out = unit(out)
    for sg in (1, -1):
        f = np.array([sg, 1, 1]); O = skin(m, P * f, out * f, .004, base=m.t('cab'), bone='hull', color=(.006, .008, .010), rough=.8, metal=0); skin(m, P * f, out * f, .018, base=m.t('cab'), bone='hull', mat=pane, color=W, wear=0); m.tube(np.vstack([O, O[:1]]) + out * f * .006, .011, segs=6, bone='hull', color=K, rough=.45, metal=.7)
        for u, v, w, h, c in scr: q = (P[0] * (1 - u) + P[1] * u) * (1 - v) + (P[3] * (1 - u) + P[2] * u) * v; h0 = m.ray(q * f + out * f * .5, -out * f, m.t('cab')); sd = unit(np.cross([0, 1, 0], out * f)); upv = np.cross(out * f, sd); m.box(h0 + out * f * .009, [w, h, .006], rot=np.stack([sd, upv, out * f], 1), bone='hull', mat=m.lightmat(c, 1.1), color=W, wear=0)
pw(F0, [(246, 92), (308, 122), (328, 190), (246, 148)], [.25, .6, .8], [(.3, .66, .10, .05, CYA), (.62, .72, .08, .04, CYA), (.85, .80, .04, .04, (1, .45, .05))])
pw(S2, [(72, 205), (150, 148), (222, 142), (226, 222), (140, 228)], [1, .35, .15], [(.75, 1.0, .10, .05, CYA), (.45, .95, .05, .03, (1, .45, .05))])
pw(S1, [(114, 206), (182, 158), (375, 146), (395, 190), (340, 222), (150, 222)], [1, .3, 0], [(.6, .9, .10, .05, CYA)])
for n, c, k in (('port', (1, .05, .03), 2.4), ('stbd', (.05, 1, .25), 2.2), ('red', (1, .05, .03), 2.0), ('stern', CYA, 2.0)): m.reassign(m.t(n), m.lightmat(c, k))
for x in (-.3, -.1, .1, .3): m.lens([x, 2.425, -.204], [0, 0, 1], .027, bone='hull', light=((.55, .88, 1), 2.4), color=K, segs=20)
m.lens([0, 2.96, -1.742], [0, 0, 1], .055, bone='sensor', coat=[.12, .05, .4], color=K, segs=28)
m.lens([0, 2.765, .592], [0, -.05, 1], .042, bone='hull', light=((1, .92, .76), 2.6), color=K, segs=28)
for p, c in (([0, 3.13, -2.104], (1, .95, .85)),): m.cyl(p, [0, 3.18, -2.104], .022, bone='sensor', color=K, segs=16); m.cyl([0, 3.18, -2.104], [0, 3.215, -2.104], .017, bone='sensor', mat=m.lightmat(c, 2.4), color=W, wear=0, segs=16); m.cyl([0, 3.178, -2.104], [0, 3.225, -2.104], .023, bone='sensor', mat=cov, color=W, wear=0, segs=16)
m.save()
