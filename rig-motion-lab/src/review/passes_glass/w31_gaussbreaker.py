import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w31_gaussbreaker', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.55, .80, 1), alpha=.07)
sac(m, .392, .325, .300, .160, .010, g, n=7, rings=7, segs=44)            # arc coils behind one long glass
sac(m, .500, -.197, .185, .074, .007, g, dir=(1, .72, 0), n=6, segs=36)   # reactor window
a = [(.0780, .673), (.0785, .6835), (.0665, .6865), (.0545, .6835), (.0550, .673)]; th = np.arange(44) * np.pi / 22; V = [[np.cos(t) * r, .388 + np.sin(t) * r, z] for r, z in a for t in th]; F = []
for k in range(4):
    for i in range(44): j = (i + 1) % 44; F += [[k * 44 + i, k * 44 + j, k * 44 + 44 + j], [k * 44 + i, k * 44 + 44 + j, k * 44 + 44 + i]]
m.add(V, F, bone='weapon', mat=g, color=(1, 1, 1), wear=0, angle=80)      # glass ring on the muzzle light
c = at(m, .404, -.27); m.lens(c, (1, 0, 0), .010, bone='weapon', light=((.08, .45, 1), 1.8, dict(mode='pulse', rate=.6, amt=.5)), tint=(.55, .8, 1), mirror=True, segs=20)
breathe(m, amt=.25)
m.save()
