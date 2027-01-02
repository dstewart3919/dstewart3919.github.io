import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w40_hornspike')
only_flash(m)
body(m, holes=[(-.255, .31)], n=2.1, lum=.2, wk=.8, top=(.5, 1.25), nrm=.4, wmin=.01, tris=40000)
for i, (z, L, w, t) in enumerate([(-.30, .07, .016, 40), (-.22, .085, .018, 34), (-.13, .075, .016, 30), (-.04, .06, .013, 26), (.05, .045, .010, 22)]):
    p = m.ray([.30 * np.sin(np.radians(t + 15)), .40 + .30 * np.cos(np.radians(t + 15)), z], [-np.sin(np.radians(t + 15)), -np.cos(np.radians(t + 15)), 0]); n = np.array([np.sin(np.radians(t + 15)), np.cos(np.radians(t + 15)), 0]); m.tube([p - n * .012, p + n * L * .4 - [0, 0, L * .15], p + n * L * .75 - [0, 0, L * .55], p + n * L * .85 - [0, 0, L * 1.1]], [w, w * .75, w * .4, w * .05], segs=10, mirror=True, bone='weapon', color=(.13, .085, .05), rough=.5, metal=0)
barrel(m, .401, .62, .655, .012, bore=.6, color=(.2, .13, .07), rough=.55, metal=0)
m.save()
