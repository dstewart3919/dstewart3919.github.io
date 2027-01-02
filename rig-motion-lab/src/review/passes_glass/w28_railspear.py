import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w28_railspear', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.70, .97, 1), alpha=.02); C = (.08, .80, 1); L = dict(mode='breathe', rate=.4, amt=.35)
m.box([.0175, .392, .293], [.0022, .040, .425], bev=.0008, mat=g, color=(1, 1, 1), wear=0, bone='weapon', mirror=True)          # glass wall over the charged rail
for z in (.0795, .5065): m.box([.0165, .392, z], [.0050, .043, .006], bev=.001, color=(.35, .37, .40), rough=.35, metal=.85, bone='weapon', mirror=True)
m.box([.0292, .401, -.297], [.0030, .015, .094], bev=.001, mat=g, color=(1, 1, 1), wear=0, bone='weapon', mirror=True)
cells(m, .441, -.095, .060, .012, 5, (.7, .97, 1), C, 1.3, L)  # charge read-out on the receiver
c = at(m, .384, -.125); m.lens(c, (1, 0, 0), .0085, bone='weapon', light=(C, 1.8), tint=(.7, .97, 1), mirror=True, segs=20)
boost(m, 1.3)
m.save()
