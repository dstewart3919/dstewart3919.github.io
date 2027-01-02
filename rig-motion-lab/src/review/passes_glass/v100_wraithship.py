"""Wraith Ship: eyes and belly pods become wet glass over breathing light, brighter veins in the blue membranes, lit bells."""
from _ships_lib import *

s = Ship('v100_wraithship'); m = s.m; BL = (.16, .5, 1.)
s.engines((.10, .36, 1.), hot=(.45, .74, 1.)); s.strips(BL, 1.7, dict(mode='breathe', rate=.25, amt=.4))
pods = s.cells('Engine glow', (100, 1e9)); skin = m.glassmat('glass.window', name='Wet membrane', tint=[.6, .82, 1.], alpha=.08, rough=.03); lt = m.lightmat((.2, .55, 1.), 1.3, dict(mode='breathe', rate=.25, amt=.4)); ey = m.lightmat((.3, .7, 1.), 2.2); print(len(pods))
for c in pods:
    front = c['c'][2] > 20; s.copy(c, .74, ey if front else lt, kn=.5); s.copy(c, 1.05, skin, kn=1.15, drop=True)
    if front: n, r = c['n'], c['r']; p = c['b'] + n * c['h'] * .56; f = unit(A([0, 0, 1.]) - n * n[2]); m.lathe(p - n * .02, p + n * r * .12, [(0, r * .30), (.6, r * .22), (1, r * .03)], segs=10, color=(.003, .004, .008), rough=.05, metal=0, angle=80, wear=0)
s.maps = {}
for z, y, r in ((30., 12.55, .95), (26.2, 14.0, .62)):                       # slanted eyes between the brow and the shoulder strake
    h = s.hit('+x', (0, y, z))
    if h: p, n = h; t = unit(A([-.25, .42, -1.]) - n * (A([-.25, .42, -1.]) @ n)); R = np.stack([t, np.cross(n, t), n], 1); k = dict(mirror=True); s.blob(p - n * r * .12, R, (r * 1.75, r * .86, r * .34), color=(.03, .04, .06), rough=.35, metal=0, **k); s.blob(p + n * r * .02, R, (r * 1.45, r * .60, r * .30), mat=ey, **k); s.blob(p + n * r * .24, R, (r * .22, r * .5, r * .12), color=(.003, .004, .008), rough=.05, metal=0, **k); s.blob(p + n * r * .06, R, (r * 1.55, r * .70, r * .46), mat=skin, **k)
M = m.J['materials'][1]; M['extensions']['KHR_materials_emissive_strength']['emissiveStrength'] = 2.6; M.setdefault('extras', {})['light'] = dict(mode='breathe', rate=.18, amt=.4)
s.done()
