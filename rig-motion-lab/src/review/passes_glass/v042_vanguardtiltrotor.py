import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from _vehicles_kit import *
m = Veh('v042_vanguardtiltrotor')
W = [m.tri([q]) for q in (16, 17, 18, 19, 20, 21, 29, 30, 31, 32, 33, 34)]; C = [m.tri([q]) for q in range(22, 29)]; m.gone([213, 214])
# passenger cabin behind the row of windows
im = m.cabin(-2.95, 7.75, 2.55, n=8, m=5, off=.06, col=(.07, .08, .05), ceil=(.2, .21, .18), floor=(.03, .03, .025), ymax=4.2, wmax=2.12, glow=(.11, .085, .05))
for T in W: m.hole(m._find(T), 0, im, inset=.02, depth=.35, k=1.6)
for T in W: m.pane(m._find(T), 'car.windscreen', alpha=.05)
for x in (-1.75, 1.75): m.box([x, 3.12, .9], [.5, .1, 7.2], bev=.03, bone='body', color=(.16, .05, .02), rough=.85, metal=0); m.box([x * 1.14, 3.6, .9], [.08, .5, 7.2], bev=.03, bone='body', color=(.16, .05, .02), rough=.85, metal=0)
m.box([0, 4.18, .9], [.18, .03, 6.6], bev=.01, bone='body', mat=m.lightmat(WARM, 1.6), color=(1, 1, 1), wear=0)
# flight deck in the same shell, behind a bulkhead
for i, T in enumerate(C): m.hole(m._find(T), 0 if i in (0, 6) else 2, im, inset=.03, depth=1.2 if i in (1, 5) else .6, k=1.3)
for T in C: m.pane(m._find(T), 'car.windscreen', tint=(.84, .92, .86), alpha=.05)
for x in (-1.35, 1.35): m.box([x, 3.4, 5.3], [1.45, 1.8, .1], bev=.03, bone='body', color=(.06, .07, .045), rough=.8, metal=.1)
for x in (-.8, .8): m.seat([x, 2.9, 6.35], 1.12, 2.9 + .93 * 1.12, True, (.028, .032, .022), (.05, .06, .03), (.12, .07, .02), eject=False)
m.panel([0, 3.33, 7.2], 2.3, 1.7, (.1, .9, .45), (1, .5, .08), 2.55, hud=False); m.box([0, 2.85, 6.6], [.4, .6, 1.2], bev=.05, bone='body', color=TUB, rough=.7, metal=.2); m.dots([0, 3.16, 6.6], .3, 1.0, 1.4, (.1, .9, .45), (1, .5, .08), 5)
for x in (-1, 1): m.box([x * .98, 2.95, 7.1], [.95, .95, .12], bev=.03, bone='body', color=TUB, rough=.8, metal=.1); m.box([x * .98, 2.62, 7.35], [.8, .1, .5], bev=.03, bone='body', color=TUB, rough=.8, metal=.1)
m.eye = [([1.3, 3.2, 7.7], 3, .8, .1), ([0, 3.6, 7], 4.6, .7, .2), ([1.8, 3.7, 6], 5.5, 1.3, .1), ([0, 3.7, 1], 7, 1.57, .05)]
m.nav([9.13, 6.24, .5], .13, RED, axis=(0, 1, 0), long=2.4); m.nav([-9.13, 6.24, .5], .13, GREEN, axis=(0, 1, 0), long=2.4)
m.fintip(); m.chin(5.6, r=.15)
m.save()
