import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w36_teslaarc')
only_flash(m)
body(m, add=[rect(-.09, .34, -.02, .43), rect(.24, .34, .32, .43), rect(-.15, .40, -.07, .445), rect(.40, .36, .47, .44)], holes=[(-.41, .36), (-.10, .32)], fold=.455, sub=[rect(.47, 0, .6, .7)], open_=.004, W=[(rect(-.13, .28, .47, .48), .064), (rect(-.51, .2, -.24, .46), .032, .016), (rect(-.30, .1, -.15, .31), .024, .016)], n=2.4, wk=.95, top=topv(128, 90, .08), nrm=.3, lum=.08, rear=endv(art(113, 124, 88, 88, True), .032, .335, .1, .03))
Y = .385
drum(m, Y, [(.44, .050, 'side'), (.462, .062, 'side'), (.492, .064, 'side'), (.500, .058, 'side'), (.501, .054, 'face'), (.492, .046, 'face'), (.488, 0, 'face')], face=art(113, 102, 92, 78), face_r=.064, band=(.33, .45))
for i in range(6):
    a = np.radians(i * 60); m.lathe([.05 * np.cos(a), Y + .05 * np.sin(a), .485], [.036 * np.cos(a), Y + .036 * np.sin(a), .532], [(0, .007), (.5, .0055), (.8, .0025), (1, .0008)], segs=12, bone='weapon', color=(.55, .24, .1), rough=.35, metal=.9)
m.tube([[.02 * np.cos(t), Y + .02 * np.sin(t), .515] for t in np.linspace(0, 2 * np.pi, 33)], .0028, segs=8, bone='weapon', color=(.6, .8, 1), glow=(.9, 1.3, 2.2))
m.save()
