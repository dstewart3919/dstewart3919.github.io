import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w08_gloamscythe'); s = Reskin(m); s.drop(); s.close()
s.smooth(5); push(s, .3, .365, .415); s.round(.8, ylow=.335, zr=(-.3, .36)); s.smooth(4); s.repair(inset=7, pale=(110, 24)); s.uv(top=2, bottom=2)
hide_flash(m, .1, .39, (.39, .57)); Br = dict(color=lin(150, 112, 66), rough=.35, metal=.7); G = [1.7, .75, .15]
bore(m, .39, .375, .027, .05, col=lin(140, 104, 60), metal=.75, glow=G)
for y in (.418, .362): spike(m, [.02, y, .3], [.007, .39 + (y - .39) * .5, .47], .0095, [.022, (y - .39) * .3, 0], mirror=True, **Br)
m.tube([[.036, .394, z] for z in np.linspace(-.04, .32, 9)], .0042, mirror=True, color=np.clip(G, 0, 1), glow=[1.2, .5, .1], wear=0)
for z in (-.05, .07, .19, .31): q = seat(m, 1, .394, z, [-1, 0, 0], .006); m.box([.032, .394, z], [.02, .02, .012], .003, mirror=True, **Br)
from propsA_tuck import tuck
tuck(m)
m.save()
