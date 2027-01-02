"""Glass and light parts of the propsC group (display props w14 to w100): optics, torches, sight dots, status lamps, gauges, beads.
Everything is seated by a ray on the real surface; the hidden muzzle flash is never hit."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
BK = np.array([.028, .028, .030]); BRASS = np.array([.42, .27, .09]); W = dict(bone='weapon')
GREEN, AMBER, RED, CYAN, WARM = (.12, 1, .22), (1, .42, .04), (1, .035, .015), (.05, .7, 1), (1, .80, .52)
VIOLET, COATG, COATA, COATB = [.13, .05, .42], [.05, .32, .15], [.42, .17, .03], [.04, .14, .42]
class Prop(Model):
    def __init__(g, mid): super().__init__(mid, base=GLASSBASE); g.n0 = sum(len(p['F']) for p in g.P)
    def body(g): return [~k for k in g.sel(bone='flash')]
    def hit(g, o, d):
        p = g.ray(o, d, g.body())
        if p is None: print('  !! nothing hit from', o, d)
        return p
    def turn(g, p, d, rows, segs=20, **kw):
        """Lathe with rows in metres along d from p."""
        z0, z1 = rows[0][0], rows[-1][0]; lo, hi = min(r[0] for r in rows), max(r[0] for r in rows); p = np.asarray(p, float); d = unit(d); return g.lathe(p + d * lo, p + d * hi, [((z - lo) / (hi - lo), r) for z, r in rows], segs, **W, **kw)
    def lamp(g, p, d, r, col, k=2.0, light=None, frame=BK, segs=14, proud=.5):
        """Small round lamp: bezel, lit core, clear dome."""
        g.turn(p, d, [(-r * .8, r * 1.25), (r * proud * .7, r * 1.35), (r * proud, r * 1.15), (r * proud, r * .95), (r * proud * .4, r * .9)], segs, color=frame, rough=.4, metal=.7, angle=30)
        g.turn(p, d, [(r * proud * .3, r * .88), (r * proud * .75, r * .8), (r * proud * 1.05, r * .35)], segs, mat=g.lightmat(col, k, light), color=(1, 1, 1), wear=0, angle=60)
        g.turn(p, d, [(r * proud * .5, r * .95), (r * proud * 1.1, r * .8), (r * proud * 1.5, r * .3)], segs, mat=g.glassmat('glass.window', tint=[.35 + .65 * v / max(col) for v in col]), color=(1, 1, 1), wear=0, angle=80)
    def rear(g, z, y, dx, col=GREEN, r=.0017, k=2.0):
        """Two sight dots on the rear face of the back sight."""
        for s in (1, -1):
            p = g.hit([s * dx, y, z], [0, 0, 1])
            if p is not None: print('  rear dot', p.round(4)); g.lamp(p, [0, 0, -1], r, col, k)
    def front(g, z, y, col=GREEN, r=.0019, k=2.2, x=0):
        p = g.hit([x, y, z], [0, 0, 1])
        if p is not None: print('  front dot', p.round(4)); g.lamp(p, [0, 0, -1], r, col, k)
    def side(g, z, y, r, col, k=2.0, light=None, sides=(1, -1), **kw):
        for s in sides:
            p = g.hit([s * .3, y, z], [-s, 0, 0])
            if p is not None: print('  side lamp', p.round(4)); g.lamp(p, [s, 0, 0], r, col, k, light, **kw)
    def slot(g, z0, z1, y, w, col, k=2.0, light=None, sides=(1, -1)):
        for s in sides:
            q = [g.hit([s * .3, y, z], [-s, 0, 0]) for z in (z0, z1)]
            if q[0] is None or q[1] is None: continue
            print('  slot light', q[0].round(4), q[1].round(4)); g.lightbar(q[0], q[1], w, col, k, dir=[s, 0, 0], light=light, **W)
    def old_glass(g):
        """Centres and radii of the opaque lens discs of the first pass; the discs go."""
        out = []; ids = []
        for i, p in enumerate(g.P):
            n = g.J['materials'][p['mat']].get('name', '')
            if not n.startswith(('Sculpt r0.06', 'Sculpt r0.05')): continue
            for l in np.unique(g.L[i]):
                V = p['A']['POSITION'][g.L[i] == l]; lo, hi = V.min(0), V.max(0); c = (lo + hi) / 2
                if abs(c[0]) < .004 and hi[2] - lo[2] < .008 and hi[0] - lo[0] > .012: ids.append(l); out.append((c, (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2))
        g.delete(g.sel(parts=ids)); out.sort(key=lambda q: -q[0][2]); print('  lenses', [(q[0].round(4).tolist(), round(q[1], 4)) for q in out]); return out
    def hood(g, a, s, R, L, col=BK, segs=36): g.turn(a, [0, 0, s], [(-.003, R * .99), (.001, R * 1.045), (L * .9, R * 1.045), (L, R * 1.01), (L, R * .92), (L * .9, R * .885), (L * .12, R * .86)], segs, color=col, rough=.45, metal=.6, angle=30)
    def objective(g, c, r, s=1, coat=VIOLET, L=None, R=None):
        """Front glass: short sunshade and a deep coated lens."""
        R = R or r / .8; L = L or np.clip(R * .5, .005, .012); a = np.array([c[0], c[1], c[2] + s * .0015]); g.hood(a, s, R, L)
        g.turn(a, [0, 0, s], [(L * .14, R * .87), (L * .42, R * .87), (L * .62, R * .66), (L * .74, R * .36), (L * .78, R * .04)], 36, mat=g.glassmat('tank.optic', coat=coat), color=(1, 1, 1), wear=0, angle=80)
    def eyepiece(g, c, r, s=-1, dot=RED, cross=True, big=.07, coat=None, L=None, k=2.4, view=(.075, .105, .125), ring=False):
        """Rear glass: a dim picture, fine cross hairs, a lit dot, a clear coated pane in front."""
        R = r / .8; L = L or np.clip(R * .5, .005, .011); a = np.array([c[0], c[1], c[2] + s * .0015]); d = np.array([0, 0, s]); g.hood(a, s, R, L); q = R * .86
        g.turn(a, d, [(L * .13, q), (L * .2, q * .97), (L * .2, q * .02)], 32, color=view, rough=.35, metal=0, wear=0)
        z = a + d * L * .3
        if cross:
            for u, sz in (([1, 0, 0], [q * .62, q * .03, .0004]), ([0, 1, 0], [q * .03, q * .62, .0004])):
                for t in (1, -1): g.box(z + np.array(u) * t * q * .62, sz, 1e-4, color=(.003, .003, .003), rough=.8, metal=0, wear=0, **W)
        m_ = g.lightmat(dot, k); g.turn(z, d, [(0, R * big), (.0005, R * big), (.0009, R * big * .5)], 14, mat=m_, color=(1, 1, 1), wear=0)
        if ring:
            n = 40; t = np.arange(n) * 2 * np.pi / n; g.tube([z + [np.cos(v) * q * .5, np.sin(v) * q * .5, 0] for v in np.r_[t, 0]], R * .022, 6, mat=m_, color=(1, 1, 1), wear=0, **W)
        g.turn(a, d, [(L * .5, q), (L * .62, q * .97), (L * .74, q * .6), (L * .78, q * .05)], 36, mat=g.glassmat('glass.window', alpha=.10, coat=coat or [.05, .03, .12]), color=(1, 1, 1), wear=0, angle=80)
    def torch(g, c, r, s=1, k=3.0, L=None, col=WARM, R=None):
        """Weapon light: mirror bowl, small bright emitter, clear glass."""
        R = R or r / .8; L = L or np.clip(R * .6, .006, .014); a = np.array([c[0], c[1], c[2] + s * .0015]); d = [0, 0, s]; g.hood(a, s, R, L, segs=32); q = R * .86
        g.turn(a, d, [(L * .13, q), (L * .72, q * .98), (L * .72, q * .92), (L * .5, q * .74), (L * .3, q * .5), (L * .2, q * .3)], 32, color=(.62, .62, .60), rough=.16, metal=.95, wear=0, angle=60)
        g.turn(a, d, [(L * .2, q * .30), (L * .3, q * .30), (L * .42, q * .16), (L * .44, q * .02)], 20, mat=g.lightmat(col, k), color=(1, 1, 1), wear=0, angle=70)
        g.turn(a, d, [(L * .74, q), (L * .82, q * .97), (L * .92, q * .55), (L * .95, q * .05)], 32, mat=g.glassmat('car.headlight' if False else 'glass.window', alpha=.06), color=(1, 1, 1), wear=0, angle=80)
    def gauge(g, p, d, r, needle=40, rim=BRASS, face=(.62, .55, .40), up=(0, 1, 0), glow=None, segs=30):
        """Pressure gauge: rim, dial with ticks, red needle, domed glass."""
        d = unit(d); p = np.asarray(p, float); u = unit(np.asarray(up, float) - d * (np.asarray(up, float) @ d)); v = np.cross(u, d)
        g.turn(p, d, [(-r * .5, r * .95), (0, r * 1.12), (r * .32, r * 1.12), (r * .40, r * 1.04), (r * .40, r * .93), (r * .16, r * .90)], segs, color=rim, rough=.35, metal=.85, angle=30)
        kw = dict(mat=g.lightmat(glow[0], glow[1]), color=(1, 1, 1)) if glow else dict(color=face, rough=.6, metal=0); g.turn(p, d, [(r * .15, r * .91), (r * .18, r * .90), (r * .18, r * .02)], segs, wear=0, **kw)
        z = p + d * r * .2
        for t in np.linspace(-130, 130, 9): a = np.radians(t); e = u * np.cos(a) + v * np.sin(a); g.box(z + e * r * .72, [r * .045, r * .2, r * .03], r * .005, rot=np.stack([np.cross(e, d), e, d], 1), color=(.01, .01, .01), rough=.7, metal=0, wear=0, **W)
        a = np.radians(needle); e = u * np.cos(a) + v * np.sin(a); g.box(z + d * r * .04 + e * r * .26, [r * .06, r * .85, r * .04], r * .01, rot=np.stack([np.cross(e, d), e, d], 1), color=(.45, .02, .01), rough=.5, metal=0, wear=0, **W); g.turn(z, d, [(0, r * .1), (r * .09, r * .09), (r * .1, r * .02)], 12, color=BK, rough=.4, metal=.7)
        g.turn(p, d, [(r * .30, r * .93), (r * .38, r * .88), (r * .48, r * .5), (r * .5, r * .05)], segs, mat=g.glassmat('glass.window', alpha=.07), color=(1, 1, 1), wear=0, angle=80)
    def pane(g, z0, z1, y0, y1, frame=BK, th=.0022, sides=(1, -1), tint=None, rough=.45, metal=.7, fw=.0028):
        """Clear cover with a slim frame over an opening of the side."""
        for s in sides:
            q = g.hit([s * .3, (y0 + y1) / 2, (z0 + z1) / 2], [-s, 0, 0]); e = [g.hit([s * .3, y, z], [-s, 0, 0]) for z in (z0, z1) for y in (y0, y1)]; x = max(abs(v[0]) for v in [q] + e if v is not None); c = np.array([s * (x + th * .4), (y0 + y1) / 2, (z0 + z1) / 2]); print('  pane', c.round(4)); w, h = abs(z1 - z0), y1 - y0
            for t in (1, -1): g.box(c + [0, t * h / 2, 0], [th * 2.2, fw, w + fw], fw * .25, color=frame, rough=rough, metal=metal, **W); g.box(c + [0, 0, t * w / 2], [th * 2.2, h - fw, fw], fw * .25, color=frame, rough=rough, metal=metal, **W)
            g.box(c, [th * .8, h - fw * .6, w - fw * .6], th * .1, mat=g.glassmat('glass.window', alpha=.09, tint=tint), color=(1, 1, 1), wear=0, **W)
    def bead(g, p, r, mat, up=(0, 1, 0), base=BRASS, h=1.0):
        """Glass bead on a small turned foot."""
        g.turn(p, up, [(-r, r * .9), (r * .2, r * .9), (r * .5 * h, r * .55), (r * h, r * .6)], 14, color=base, rough=.35, metal=.85, angle=30); c = np.asarray(p, float) + unit(up) * r * (h + .75)
        t = np.linspace(-.96, .96, 9); g.turn(c, up, [(r * np.sin(a * np.pi / 2), max(r * np.cos(a * np.pi / 2), r * .03)) for a in t], 18, mat=mat, color=(1, 1, 1), wear=0, angle=80)
    def done(g): n = sum(len(p['F']) for p in g.P); print(g.id, 'triangles +%d' % (n - g.n0)); g.save()
