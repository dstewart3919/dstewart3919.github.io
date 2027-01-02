"""Pylon Wasp: clear canopy over a cockpit with a panel, screens and side consoles; navigation lights on the wing pods, fin strobes, landing lamps, formation strips, lit bells."""
from _ships_lib import *

s = Ship('v049_pylonwasp', .015); m = s.m; AM = (1., .5, .18)
s.engines((1., .24, .045), hot=(1., .66, .45)); m.reassign(m.sel(mat='Glass'), m.glassmat('glass.window', tint=[.80, .88, .90], alpha=.05))
DK = (.035, .036, .04); q = lambda c, w, h, R: [A(c) + R @ A(v) for v in ([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0])]; R = rotm('y', 180) @ rotm('x', -24)
m.box((0, 3.80, 2.86), (.92, .30, .16), bev=.02, rot=rotm('x', 24), color=DK, rough=.7, metal=.1); m.box((0, 3.97, 2.98), (.8, .05, .34), bev=.015, color=(.02, .02, .022), rough=.9, metal=0)
s.quads([q((x, 3.83, 2.765), .2, .15, R) for x in (-.27, 0, .27)], mat=m.lightmat((.25, .9, .55), 1.0, name='Cockpit screens')); s.quads([q((x, 3.715, 2.725), .05, .03, R) for x in (-.36, -.28, -.2, .2, .28, .36)], mat=m.lightmat(AM, 1.6, name='Cockpit switches'))
for x in (.44, -.44): m.box((x, 3.80, 2.35), (.12, .10, .6), bev=.015, color=DK, rough=.7, metal=.1); s.quads([[A([x + a, 3.853, z]) for a, z in ((-.02, d + .02), (.02, d + .02), (.02, d - .02), (-.02, d - .02))] for d in (2.2, 2.32, 2.44, 2.56)], mat=m.lightmat(AM, 1.6, name='Cockpit switches'))
m.box((0, 3.86, 2.5), (.04, .2, .04), bev=.008, color=DK, rough=.6, metal=.2)
for c in s.cells('Lights', (8, 10)): b = c['bone']; p = c['b']; s.strips((1, 1, 1), 1, keep=lambda z, k: False); s.copy(c, .01, m.lightmat(AM, 1.), drop=True); s.lamp(p, (0, 0, -1), .075, RED if p[0] > 0 else GREEN, 2.4, bone=b, segs=12)
s.strips(AM, 2.); s.maps = {}
s.lamp((1.27, 4.97, -4.25), (0, 1, -.1), .05, WHITE, 3.2, dict(mode='strobe', rate=.8), mirror=True, segs=10)
m.lens((0, 1.18, 3.76), (0, -.05, 1), .10, bone='gear', light=((1., .92, .78), 2.4), segs=20, color=(.06, .06, .065)); m.box((0, 1.18, 3.69), (.09, .09, .12), bev=.01, bone='gear', color=(.06, .06, .065), rough=.5, metal=.7)
s.slots([('+x -x', [[-1.4, 2, -2.2], [1.4, 3.6, 5]], .5), ('+x -x', [[-1.4, 4, -5], [1.4, 5, -2]], 1.)], (.75, 1., .55), 1.1, w=.42, h=.035, pitch=.5, deck=.33, z=.006, margin=.02, tol=.012)
s.done()
