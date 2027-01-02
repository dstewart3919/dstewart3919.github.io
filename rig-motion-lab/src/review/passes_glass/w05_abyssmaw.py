import sys; sys.path[:0] = ['/home/claude/rig-motion-lab/src/review', '/home/claude/rig-motion-lab/src/review/passes_glass']
from _propsA_tools import *
m = Model('w05_abyssmaw', base=GLASSBASE)
g = m.glassmat('glass.window', tint=(.25, .85, .85), alpha=.12); L = lambda p: dict(mode='breathe', rate=.3, amt=.55, phase=p); C = (.06, .85, .8)
for y, z, r in ((.40, .27, .016), (.355, .235, .024), (.31, .275, .014), (.385, .185, .018), (.325, .165, .021), (.42, .215, .012), (.285, .215, .013)):
    c = at(m, y, z); dome(m, c, (1, 0, 0), (r * 2, r * 2), r * .55, m.lightmat(C, 1.1, L(.0 if r > .017 else .35)), rings=3, segs=14, mirror=True)
sac(m, .352, .205, .270, .215, .020, g, rings=5, segs=32)   # belly: a glass bell with light organs drifting inside
for i, (y, z) in enumerate(((.388, -.01), (.392, -.05), (.391, -.09), (.386, -.13))): sac(m, y, z, .024, .022, .016, g, core=(C, 1.8, .66, L(i * .12)), rings=3, segs=16)      # photophores along the rib
eyeglass(m, [0, .335, .634], .118, .03, g)
m.save()
