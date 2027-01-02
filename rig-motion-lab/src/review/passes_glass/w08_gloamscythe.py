import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w08_gloamscythe', base=GLASSBASE)
a = m.glassmat('glass.window', tint=(.62, .34, 1), alpha=.10); V = ((.42, .10, 1), 1.1, .66, dict(mode='breathe', rate=.35, amt=.45)); g = m.glassmat('glass.window', tint=(1, .70, .28), alpha=.03); L = dict(mode='breathe', rate=.35, amt=.4)
for z, w in ((.225, .026), (.165, .030), (.105, .034), (.045, .038)): sac(m, .366, z, w, w * .56, .0055, a, up=tilt(-20), core=V)   # amethyst drops down the forearm
sac(m, .391, -.160, .052, .013, .003, g, n=4, core=((1, .55, .12), 1.6, .8, L))
sac(m, .359, -.128, .046, .013, .003, g, n=4, core=((1, .55, .12), 1.6, .8, L))
breathe(m)

m.save()
