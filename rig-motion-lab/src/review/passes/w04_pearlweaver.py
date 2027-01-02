import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w04_pearlweaver'); s = Reskin(m); s.drop(); s.close()
s.smooth(14); push(s, .225); s.round(.75, ylow=.3); s.smooth(6); s.repair(inset=6); s.uv(crease=70)
hide_flash(m, .05, .39, (.36, .36)); W = lin(206, 202, 194); Au = dict(color=lin(200, 146, 52), rough=.25, metal=.95)
for x, y in ((.021, .386), (.021, .341)):
    m.lathe([x, y, .16], [x, y, .268], [(0, .0165), (.55, .0165), (.56, .0185), (.62, .0185), (.63, .0165), (.86, .0165), (.87, .0195), (1, .0195)], 28, True, color=lin(120, 112, 98), rough=.28, metal=.9)
    bore(m, y, .308, .0195, .035, x=x, back=.03, col=lin(214, 170, 92), rough=.3, metal=.8, glow=[1.5, .85, .2], mirror=True)
m.cyl([0, .364, .2], [0, .364, .29], .008, color=lin(214, 170, 92), rough=.3, metal=.8)
from propsA_tuck import tuck
tuck(m)
m.save()
