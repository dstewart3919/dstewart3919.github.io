import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w11_nestwarden'); s = Reskin(m); s.drop(); s.close()
s.smooth(8); push(s, .58); flare(s, .45, .95, .57); s.round(.85, ylow=.24); s.smooth(6); s.repair(pale=(120, 20)); s.uv()
hide_flash(m, .05, .38, (.375, .8)); Bz = lin(98, 74, 50); R = [1.6, .18, .06]
for i in range(6):
    t = np.pi / 6 + i * np.pi / 3; bore(m, .375 + .083 * np.sin(t), .674, .038, .07, x=.083 * np.cos(t), back=.09, col=Bz, rough=.35, metal=.7, glow=R)
bore(m, .375, .688, .04, .07, back=.1, col=Bz, rough=.35, metal=.7, glow=R)
for j, (y, z0, z1, b) in enumerate(((.45, .42, -.05, .05), (.36, .46, .05, .055), (.30, .38, -.02, .045))):
    P = []
    for z in np.linspace(z0, z1, 21): q = seat(m, 1, y, z, [-1, 0, 0], 0.); P.append(q + [.0015, .014 * np.sin(z * 26 + j * 2), 0])
    P[0] = P[0] - [.02, 0, 0]; P[-1] = P[-1] - [.02, 0, 0]; m.tube(P, .0085, 10, True, color=lin(74, 18, 15), rough=.3, metal=.2)
from propsA_tuck import tuck
tuck(m)
m.save()
