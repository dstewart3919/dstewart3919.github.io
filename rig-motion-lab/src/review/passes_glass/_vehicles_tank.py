"""Tank optics for the vehicles glass pass: coated periscopes, sights, headlamps, tail lamps."""
from _vehicles_kit import *
VIO, GRN_, AMB = [.10, .04, .34], [.04, .28, .12], [.45, .17, .02]
def scopes(m, x, z, r, th, n, coat=VIO):
    """Coated blocks on the outer faces of the periscope heads round a hatch."""
    g = m.glassmat('tank.optic', coat=coat)
    for a in np.linspace(0, 2 * np.pi, n, endpoint=False):
        d = np.array([np.cos(a), 0, np.sin(a)]); p = np.array([x, 0, z]) + d * r * .98; h = m.ray(p + [0, 30, 0], [0, -1, 0]); c = np.array([p[0], h[1] - th * .5, p[2]]) + d * (r * .1 + .004); m.box(c, [r * .2, th * .62, .014], bev=.004, rot=rotm('y', -np.degrees(a) + 90), bone='body', mat=g, color=(1, 1, 1), wear=0)
def swap(m, T, coat, proud=.012, pad=.92):
    """A flat black fake lens becomes a coated optic of the same outline."""
    q = T.reshape(-1, 3); lo, hi = q.min(0), q.max(0); m.last.append((T, m.glassmat('tank.optic', coat=coat)))
def head(m, T, strength=.8, col=(1, .9, .68)):
    """Lit bowl with a clear dome in front of it."""
    q = T.reshape(-1, 3); lo, hi = q.min(0), q.max(0); c = (lo + hi) / 2; r = (hi - lo)[0] / 2; m.reassign(m.sel(parts=m._find(T)), m.lightmat((.9, .75, .5), .30)); f = [c[0], c[1], hi[2]]; f = np.array(f); m.lathe(f, f + [0, 0, r * .22], [(0, r * .42), (.6, r * .34), (1, r * .06)], 16, bone='body', mat=m.lightmat(col, 4), color=(1, 1, 1), wear=0); m.lathe(f + [0, 0, .003], f + [0, 0, r * .5], [(0, r * .98), (.4, r * .86), (.8, r * .5), (1, r * .05)], 24, bone='body', mat=m.glassmat('car.headlight', alpha=.07), color=(1, 1, 1), wear=0, angle=80)
def tail(m, x, y, r=.05):
    for s in (1, -1):
        h = m.on([s * x, y, -30], [0, 0, 1]); m.box(h - [0, 0, .015], [r * 5, r * 2.9, .06], bev=.012, bone='body', color=(.03, .03, .03), rough=.6, metal=.3); m.lens(h + [s * r * 1.15, 0, -.045], [0, 0, -1], r, bone='body', light=(RED, 2.2), tint=(.8, .06, .05), ring=False, segs=18); m.lens(h - [s * r * 1.15, 0, .045], [0, 0, -1], r * .8, bone='body', light=(AMBER, 1.0), tint=(.9, .4, .05), ring=False, segs=18)
