import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v054_scoutpebble')
G = m.tri([3]); DM = m.tri([21]); m.gone([27])
im = m.cabin(1.2, 6.2, 3.7, n=12, m=12, off=.12, col=(.13, .12, .10), ceil=(.25, .22, .18), floor=(.04, .035, .03), wmax=3.4, ymax=9.6, glow=(.05, .035, .02))
m.hole(m._find(G), 2, im, inset=.1, depth=2.6); m.last.append((G, m.glassmat('car.windscreen', tint=(.86, .92, .92), alpha=.05)))
S = 2.7; m.seat([0, 4.7, 2.7], S, 4.7 + .93 * S, True, (.22, .07, .015), (.5, .46, .38), (.12, .07, .02)); m.panel([0, 5.55, 4.75], 3.6, S, (.15, .8, 1), (1, .5, .08), 3.75, hud=False)
for x in (-1, 1): m.box([x * 1.75, 4.5, 3.4], [.7, 1.5, 2.2], bev=.08, bone='body', color=(.10, .09, .08), rough=.7, metal=.1); m.dots([x * 1.75, 5.26, 3.4], .5, 1.6, S, (.15, .8, 1), (1, .5, .08), 8)
for x in (-1.3, 0, 1.3): m.screen([x, 7.2, 1.42], [.9, .7], [0, 0, 1], [0, 1, 0], (.15, .8, 1) if x else (1, .5, .1), strength=.8)
m.box([0, 9.0, 3.2], [1.6, .08, .5], bev=.02, bone='body', mat=m.lightmat(WARM, 1.5), color=(1, 1, 1), wear=0)
# the sensor dome: clear, with a scanner head turning up an amber light
m.last.append((DM, m.glassmat('glass.window', tint=(.72, .9, .95), alpha=.06))); m.cyl([0, 11.5, .18], [0, 11.66, .18], 1.0, bone='body', color=(.05, .05, .055), rough=.5, metal=.6); m.cyl([0, 11.6, .18], [0, 12.05, .18], .16, bone='body', color=(.2, .2, .2), rough=.4, metal=.7); m.lens([0, 12.15, .3], [0, .1, 1], .3, bone='body', light=((1, .5, .08), 2.6, dict(mode='breathe', rate=.35, amt=.5)), segs=20); m.box([0, 12.15, .05], [.62, .5, .4], bev=.08, bone='body', color=(.08, .08, .085), rough=.5, metal=.5)
for x, c in ((5.85, RED), (-5.85, GREEN)): h = m.on([x * 3, 6.9, 1.6], [-np.sign(x), 0, 0], s=m.hullsel()); m.nav(h, .17, c, long=2.6)
m.eye = [([0, 6.6, 4], 13, .5, .1), ([0, 6.6, 4], 9, .1, .1), ([0, 12, .2], 6, .7, .3)]
m.save()
