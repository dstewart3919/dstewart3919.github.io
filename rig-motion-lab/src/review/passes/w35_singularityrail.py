import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w35_singularityrail')
only_flash(m)
body(m, holes=[(.25, .335, 110)], fold=.525, sub=[rect(.545, 0, .7, .7)], W=[(rect(-.66, .2, -.45, .46), .036, .02), (rect(-.43, .15, -.28, .3), .022, .016)], n=2.6, top=topv(127, 94, .10), nrm=.3, lum=.06, rear=endv(art(113, 118, 82, 95, True), .036, .33, .115, .03))
Y = .375
drum(m, Y, [(.52, .040, 'side'), (.54, .060, 'side'), (.575, .064, 'side'), (.58, .080, 'side'), (.63, .083, 'side'), (.648, .076, 'side'), (.651, .070, 'face'), (.640, .052, 'face'), (.62, .048, 'face'), (.60, .034, 'face'), (.60, 0, 'face')], face=art(112, 96, 85, 66), face_r=.083, band=(.40, .52))
for i in range(4):
    a = np.radians(45 + i * 90); R = rotm('z', 45 + i * 90); m.box([.082 * np.cos(a), Y + .082 * np.sin(a), .606], [.012, .026, .056], bev=.003, rot=R, bone='weapon', color=(.05, .05, .055), rough=.4, metal=.7); m.box([.0885 * np.cos(a), Y + .0885 * np.sin(a), .606], [.003, .008, .034], bev=.001, rot=R, bone='weapon', color=(.6, .2, .9), glow=(1.3, .3, 1.9))
m.save()
