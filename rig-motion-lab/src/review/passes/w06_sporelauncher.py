import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from propsA_org import *
m = Model('w06_sporelauncher'); s = Reskin(m); s.drop(); s.close()
s.smooth(7); push(s, .42, .29, .44); s.round(.8, ylow=.26); s.smooth(5); s.repair(pale=(150, 14)); s.uv()
hide_flash(m, .05, .38, (.365, .66)); B = dict(color=lin(188, 176, 152), rough=.5, metal=0.)
bore(m, .365, .505, .076, .075, col=lin(150, 136, 118), rough=.6, metal=0., bands=0, lip=.25, glow=[1.3, .12, .75], inner=lin(56, 20, 50))
for y, dy in ((.43, .035), (.365, 0.), (.30, -.035)): spike(m, [.075, y, .42], [.045, .365 + dy, .572], .02, [.045, dy * .5, .01], mirror=True, **B)
from propsA_tuck import tuck
tuck(m)
m.save()
