import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from _propsb import *
m = Model('w37_cryoprojector')
only_flash(m)
body(m, sub=[rect(.49, 0, .7, .7)], add=[rect(.38, .25, .49, .43)], open_=.006, fold=.47, W=[(rect(-.68, .1, -.45, .45), .045, .02), (rect(-.45, .05, -.28, .24), .032, .022)], n=2.3, wk=.8, top=topv(118, 88, .165), nrm=.3, lum=.12, rear=endv(art(113, 102, 62, 88, True), .045, .29, .12, .03))
Y = .335
drum(m, Y, [(.38, .118, 'side'), (.44, .128, 'side'), (.48, .150, 'side'), (.53, .176, 'side'), (.60, .196, 'side'), (.645, .200, 'side'), (.665, .188, 'side'), (.668, .176, 'face'), (.640, .150, 'face'), (.60, .140, 'face'), (.585, .06, 'face'), (.575, 0, 'face')], face=art(113, 104, 90, 86), face_r=.2, band=(.40, .485))
spikes(m, Y, .60, .186, 26, .075, .013, out=.3, jitter=.45, color=(.62, .75, .85), rough=.22, metal=0)
spikes(m, Y, .50, .150, 18, .06, .012, out=.75, jitter=.5, seed=4, color=(.62, .75, .85), rough=.22, metal=0)
m.save()
