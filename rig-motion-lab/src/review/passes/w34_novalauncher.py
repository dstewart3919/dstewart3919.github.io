import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w34_novalauncher')
droppart(m, lambda c, b: b == 'weapon')
body(m, holes=[(-.015, .30), (-.43, .335)], fold=.38, sub=[rect(.42, 0, .7, .7)], W=[(rect(-.6, .15, -.25, .5), .062, .03), (rect(-.27, .08, -.1, .33), .032, .02), (ell(-.103, .40, .042), .118)], n=2.4, top=topv(126, 95, .13), nrm=.3, lum=.06)
Y = .397
drum(m, Y, [(.395, .10, 'side'), (.40, .122, 'side'), (.43, .122, 'side'), (.434, .114, 'side'), (.444, .114, 'side'), (.450, .134, 'side'), (.545, .142, 'side'), (.566, .134, 'side'), (.572, .124, 'face'), (.566, .092, 'face'), (.548, .088, 'face'), (.548, .060, 'face'), (.556, .056, 'face'), (.556, .040, 'face'), (.50, .036, 'face'), (.50, .0, 'face')], face=art(113, 103, 99, 75), face_r=.142, band=(.30, .38))
for i in range(8):
    a = np.radians(22.5 + i * 45); R = rotm('z', 22.5 + i * 45); m.box([.140 * np.cos(a), Y + .140 * np.sin(a), .497], [.014, .034, .062], bev=.004, rot=R, bone='weapon', color=(.05, .055, .06), rough=.45, metal=.6); m.box([.1465 * np.cos(a), Y + .1465 * np.sin(a), .497], [.004, .012, .036], bev=.001, rot=R, bone='weapon', color=(.1, .8, .9), glow=(.15, 1.6, 1.9))
m.save()
