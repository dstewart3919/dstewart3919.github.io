import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes_glass")
from _propsB_kit import *
m = Model('w42_chitinsting', base=GLASSBASE); g = m.glassmat('glass.window', tint=[.66, 1, .42], alpha=.015); 
def pick(q):
    h, S_, V_ = vhsv(m); P = m.P[0]['A']['POSITION']; gr = (h > 62) & (h < 150) & (S_ > .35) & (V_ > .16); X, Y, Z = P.T
    return skin(m, gr & [(np.abs(X) > .045) & (Z > -.1) & (Z < .09) & (Y > .33) & (Y < .43), (Y > .43) & (np.abs(X) < .04) & (Z < .05), (Z > .27) & (Y < .36)][q], 3)
for q, t in enumerate((.0085,)): cover(m, pick(q), t, g)       # clear membrane over the venom sacs
for x, y, z, r in ((0, .374, .020, .0150), (0, .390, -.024, .0105)): p, n = side(m, y, z, r); bead(m, p, n, r, (.72, 1, .12), 3.5, tint=[.75, 1, .4], mirror=True, light=dict(mode='breathe', rate=.35, amt=.5), h=.5, sink=-.05)     # nuclei drifting in the gel
H_, S_, V_ = hsv(m); g2 = (H_ > 62) & (H_ < 150) & (S_ > .35); k = field(m, V_.shape, lambda P: (((np.abs(P[:, 0]) > .045) & (np.abs(P[:, 2]) < .1) & (P[:, 1] > .33)) | ((P[:, 1] > .43) & (np.abs(P[:, 0]) < .04)) | (P[:, 2] > .27)).astype(float)) * g2 * np.clip((V_ - .18) / .5, 0, 1) ** 1.4
paint_glow(m, k, (96, 235, 24), 0.5, add=False, light=dict(mode='breathe', rate=.35, amt=.4))       # the gel itself glows where it is thin
m.save()
