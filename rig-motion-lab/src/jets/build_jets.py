"""New F-22 and F-35 over the shapes of the Tripo templates v102 and v104: python3 src/jets/build_jets.py [f22|f35] [--out folder]
Skin: airframe.py (true openings, one 4096 picture painted by paint.py). Everything inside is built here by hand: cockpit and pilot, intakes, weapons bays, gear and wells, nozzles, gun.
Display model: looks only. Bones: canopy, bayI/bayO.L/R, rack.L/R, ngdoor.L/R, mgdoor.L/R, gear.N, gear.L/R, wheel.*, lef, flap, ail, rudder, stab .L/.R, noz..., gundoor, gun, flash."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plans import *; import paint
from _tripo_kit import Tripo, unit as un_, rotm
A4 = 4096
def pt_on(out, x=None, z=None, near=0):
    """a new corner of the outline where it passes x (or z); returns the point"""
    for i in range(len(out)):
        (a, b, k), (c, d, _) = out[i], out[(i + 1) % len(out)]; p, q, v = (a, c, x) if x is not None else (b, d, z)
        if (p - v) * (q - v) < 0 and (near == 0 or abs((b + d) / 2 - near) < 1.2): t = (v - p) / (q - p); n = (a + (c - a) * t, b + (d - b) * t, k); out.insert(i + 1, n); return n[:2]
    raise ValueError((x, z))
class Jet:
    def __init__(g, tpl, mid, key):
        import io, contextlib
        import subprocess, tempfile; d = tempfile.mkdtemp()                                         # the file frame (root and body bones) of the template as it was first imported
        for f, c in ((tpl + '.js', 'f62f8f4'), ('viewer.js', 'f62f8f4')): open(f'{d}/{f}', 'wb').write(subprocess.run(['git', '-C', ROOT, 'show', f'{c}:{f}'], capture_output=True, check=True).stdout)
        with contextlib.redirect_stdout(io.StringIO()): m = Tripo(tpl, folder=d)
        assert m.bones == ['root', 'body'], m.bones
        g.m = m; add0 = m.add; near = lambda v, L: min(L, key=lambda q: abs(q - v)); m.add = lambda V, F, bone=None, color=(.2, .2, .2), mat=None, metal=.6, rough=.5, **k: add0(V, F, bone=bone, color=np.asarray(color, float) * (1 if mat is not None else .62 if metal > .5 else .5), mat=mat, metal=near(metal, (.05, .25, .6, .9)), rough=rough if rough < .2 else near(rough, (.32, .42, .55, .8)), **k); g.sk = [];      # the Lab's light is strong: paint colours at half J = m.J; J['animations'] = []; J['images'] = []; J['textures'] = []; J['materials'] = [dict(name='Airframe', pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1]))]; J['asset']['extras'] = {}; J['asset'].pop('generator', None)
        m.id = mid; m.src = mid + '.js'; old = m.head; import re; m.head = re.sub(r'window\.\w+', 'window.' + key, old, count=1); m.tail = re.sub(r'window\.\w+', 'window.' + key, m.tail); g.bones = []; g.rows = {}
    def uv(g, P, row): z1, k = g.z1, g.k; row, du = row if isinstance(row, tuple) else (row, 0); return np.c_[((z1 - P[:, 1]) * k + du) / A4, (row + P[:, 0] * k) / A4]
    def put(g, bone, V, N, UV, F, both=True):
        """a piece of painted skin, left as given and mirrored to the right"""
        g.sk.append((bone, V, N, UV, F))
        if both: g.sk.append((bone[:-2] + '.R' if bone.endswith('.L') else bone, V * [-1, 1, 1], N * [-1, 1, 1], UV, F[:, ::-1]))
    def skin(g):
        """all painted pieces become the first primitive"""
        m = g.m; p = m.P[0]; V, N, T, F, B, o = [], [], [], [], [], 0
        for b, v, n, u, f in g.sk: V.append(v); N.append(n); T.append(u); F.append(f + o); B.append(np.full(len(v), m.bones.index(b))); o += len(v)
        V, F = np.vstack(V), np.vstack(F); q = V[F]; ok = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1) > 1e-9; F = F[ok]; B = np.concatenate(B); n = len(V); J = np.zeros((n, 4), np.uint8); J[:, 0] = B; W = np.zeros((n, 4)); W[:, 0] = 1
        p['A'] = dict(POSITION=V, NORMAL=un_(np.vstack(N)), TEXCOORD_0=np.vstack(T), JOINTS_0=J, WEIGHTS_0=W); p['T'] = {k: v for k, v in p['T'].items() if k in p['A']}; p['F'] = F; p['mat'] = 0; p['w'] = np.unique(np.round(V * 1e4).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); m.P[0] = p; m._lab(); print('  painted skin', len(F), 'triangles')
    # ---- pieces of an Air
    def closed(g, A, name, bone, rowt, rowl, T=None):
        """a region cut through both surfaces: flap, rudder, slat: skin on both sides and a wall along the cut; the hull gets the wall opposite"""
        for side, row in (('top', rowt), ('low', rowl)):
            V, N, P, F = A.patch(side, [name]); V, N = T(V, N) if T else (V, N); g.put(bone, V, N, g.uv(P, row), F)
        E = A.rim('top', [name]); g.walls(A, E, bone, rowt, T, 1, A.on_out(E, 'm')); cut = ~A.on_out(E, 'scom'); g.walls(A, E[cut][:, ::-1], None, rowt, T, 1)
    def walls(g, A, E, bone, row, T=None, out=1, skip=None):
        if skip is not None: E = E[~skip]
        if not len(E): return
        V, N, P, F = wall(E, lambda x, z: A.U(x, z), lambda x, z: A.L(x, z)); d = E[:, 1] - E[:, 0]; o = np.c_[d[:, 1], 0 * d[:, 0], -d[:, 0]]; N = np.repeat(un_(o), 4, 0); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); f = (c * N[F[:, 0]]).sum(1) < 0; F[f] = F[f][:, ::-1]; V, N = T(V, N) if T else (V, N); g.put(bone or g.host, V, N, g.uv(P, row), F)
    def door(g, A, side, name, bone, row, th=.03, color=None, ribs=True):
        """a panel of the skin with thickness: painted outside, primer inside"""
        s = -1 if side == 'top' else 1; V, N, P, F = A.patch(side, [name]); g.put(bone, V, N, g.uv(P, row), F); H = A.fld(side, name); E = A.rim(side, [name]); E = E[~A.on_out(E, 'm')] if name != 'ng' else E
        W, M, Q, G = wall(E, lambda x, z: H(x, z), lambda x, z: H(x, z) + s * th); d = E[:, 1] - E[:, 0]; o = np.repeat(un_(np.c_[d[:, 1], 0 * d[:, 0], -d[:, 0]]), 4, 0); c = np.cross(W[G[:, 1]] - W[G[:, 0]], W[G[:, 2]] - W[G[:, 0]]); f = (c * o[G[:, 0]]).sum(1) < 0; G[f] = G[f][:, ::-1]; g.put(bone, W, o, g.uv(Q, row), G); g.inner.append((bone, V + [0, s * th, 0], F[:, ::-1], color or getattr(g, 'inside', (.62, .64, .6))))
    def hole(g, A, side, names, y, color=(.66, .68, .64), lip=.05, rough=.45, floor=True):
        """the well behind an opening: walls from the skin to height y, and its ceiling (or floor)"""
        E = A.rim(side, names); E = E[~A.on_out(E, 'm')]; n0 = names[0]; H = A.fld(side, n0); W, M, Q, G = wall(E, lambda x, z: H(x, z), (lambda x, z: 0 * x + y) if not callable(y) else y); d = E[:, 1] - E[:, 0]; o = np.repeat(-un_(np.c_[d[:, 1], 0 * d[:, 0], -d[:, 0]]), 4, 0); c = np.cross(W[G[:, 1]] - W[G[:, 0]], W[G[:, 2]] - W[G[:, 0]]); f = (c * o[G[:, 0]]).sum(1) < 0; G[f] = G[f][:, ::-1]; g.inner.append(('body', W, G, color, rough))
        if floor: V, N, P, F = A.patch(side, names); V = V.copy(); V[:, 1] = y if not callable(y) else y(P[:, 0], P[:, 1]); g.inner.append(('body', V, F, color, rough))
    def flush(g):
        for b, V, F, c, *r in g.inner:
            g.m.add(V, F, bone=b, color=c, rough=r[0] if r else .45, metal=.05, wear=.1); g.m.add(V * [-1, 1, 1], F[:, ::-1], bone=b[:-2] + '.R' if b.endswith('.L') else b, color=c, rough=r[0] if r else .45, metal=.05, wear=.1)
    # ---- hand-built parts; mirror=True puts the twin on the right (.L -> .R)
    def loft(g, rings, bone='body', color=(.1, .1, .11), rough=.5, metal=.5, inward=False, cap=False, mirror=True, angle=40, mat=None):
        R = [np.asarray(r, float) for r in rings]; n = len(R[0]); V = np.vstack(R); F = []; i = np.arange(n); j = (i + 1) % n
        for k in range(len(R) - 1): p, q = k * n, (k + 1) * n; F += [np.stack([p + i, p + j, q + j], 1), np.stack([p + i, q + j, q + i], 1)]
        if cap: c = len(V); V = np.vstack([V, R[-1].mean(0)]); q = (len(R) - 1) * n; F.append(np.stack([0 * i + c, q + i, q + j], 1))
        F = np.vstack(F); T = V[F]; c = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); mid = np.array([r.mean(0) for r in R]); m = mid[np.clip(cKDTree(mid).query(T.mean(1))[1], 0, len(R) - 1)]; s = (c * (T.mean(1) - m)).sum() ; F = F[:, ::-1] if (s < 0) != inward else F; g.m._put(V, F, mirror, dict(bone=bone, color=color, rough=rough, metal=metal, angle=angle, **({'mat': mat} if mat is not None else {})))
def curve(P, n=26):
    """a half outline as a smooth line, symmetric over the middle"""
    from scipy.interpolate import splprep, splev
    P = np.array(P, float); Q = np.vstack([P * [-1, 1]][0:1])[::-1]; R = np.vstack([P, Q[1:-1]]); R = np.vstack([R, R[:1]]); t, _ = splprep(R.T, s=2e-4, per=True); x, z = splev(np.linspace(0, 1, 400), t); k = np.where(x > 0)[0]; k = k[np.argsort(-z[k])] if False else k; q = np.stack([x[k], z[k]], 1); q = q[np.argsort(np.unwrap(np.arctan2(q[:, 0], q[:, 1] - P[:, 1].mean())))]; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; o = np.stack([np.interp(np.linspace(0, l[-1], n), l, q[:, j]) for j in (0, 1)], 1); o[0, 0] = o[-1, 0] = 0; return [(round(float(a), 4), round(float(b), 4)) for a, b in o]
def ring(P, n):
    """a closed line in n even steps"""
    P = np.asarray(P, float); Q = np.vstack([P, P[:1]]); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; t = np.linspace(0, l[-1], n, endpoint=False); return np.stack([np.interp(t, l, Q[:, k]) for k in range(3)], 1)
def oval(cx, cy, z, a, b, n=40, e=2., t0=0.): t = np.arange(n) * 2 * np.pi / n + t0; c, s = np.cos(t), np.sin(t); return np.c_[cx + a * np.sign(c) * np.abs(c) ** (2 / e), cy + b * np.sign(s) * np.abs(s) ** (2 / e), np.full(n, float(z))]
STEEL, DARK, WHITE, TYRE = (.42, .43, .45), (.035, .036, .04), (.70, .71, .68), (.018, .018, .02)
def wheel(m, c, r, w, bone, mirror):
    c = np.asarray(c, float); a, b = c + [-w / 2, 0, 0], c + [w / 2, 0, 0]
    m.lathe(a, b, [(.10, r * .60), (.02, r * .72), (.0, r * .82), (.05, r * .93), (.16, r * .985), (.24, r), (.30, r), (.31, r * .978), (.35, r * .978), (.36, r), (.47, r), (.48, r * .978), (.52, r * .978), (.53, r), (.64, r), (.65, r * .978), (.69, r * .978), (.70, r), (.76, r), (.84, r * .985), (.95, r * .93), (1, r * .82), (.98, r * .72), (.90, r * .60)], 40, mirror, bone=bone, color=TYRE, rough=.86, metal=0, angle=28, wear=.1)
    m.lathe(a, b, [(.16, r * .10), (.05, r * .16), (.05, r * .22), (.2, r * .26), (.22, r * .46), (.08, r * .54), (.08, r * .62), (.92, r * .62), (.92, r * .54), (.78, r * .46), (.8, r * .26), (.95, r * .22), (.95, r * .16), (.84, r * .10)], 32, mirror, bone=bone, color=(.66, .67, .66), rough=.32, metal=.55, angle=30)
    for k in range(8): t = k * np.pi / 4; q = c + [0, np.sin(t) * r * .36, np.cos(t) * r * .36]; m.cyl(q - [w * .44, 0, 0], q + [w * .44, 0, 0], r * .045, segs=8, mirror=mirror, bone=bone, color=(.3, .3, .31), rough=.4, metal=.8)
def missile(m, c, L, r, bone, mirror=True):
    """a white practice shape: body, dome, four wings, four fins"""
    c = np.asarray(c, float); a, b = c - [0, 0, L / 2], c + [0, 0, L / 2]; m.lathe(a, b, [(0, r * .75), (.004, r), (.86, r), (.90, r * .96), (.94, r * .78), (.97, r * .55), (.99, r * .28), (1, r * .06)], 24, mirror, bone=bone, color=(.72, .73, .72), rough=.38, metal=.1, wear=.08); m.cyl(c - [0, 0, L / 2 + .012], c - [0, 0, L / 2 - .03], r * .62, segs=20, mirror=mirror, bone=bone, color=DARK, rough=.7, metal=.3)
    for z, col in ((.08, (.62, .5, .06)), (.30, (.35, .22, .1))): m.cyl(c + [0, 0, L * z], c + [0, 0, L * z + .035], r * 1.012, bev=.002, segs=24, mirror=mirror, bone=bone, color=col, rough=.5, metal=0)
    for k in range(4):
        t = np.pi / 4 + k * np.pi / 2; d = np.array([np.cos(t), np.sin(t), 0]); n = np.array([-np.sin(t), np.cos(t), 0])
        for z0, ch, h, sw in ((.02, .38, .15, .26), (-.44, .30, .16, .12)): z = z0 * L; q = [c + d * r * .9 + [0, 0, z + ch / 2], c + d * (r + h) + [0, 0, z + ch / 2 - sw], c + d * (r + h) + [0, 0, z - ch / 2], c + d * r * .9 + [0, 0, z - ch / 2]]; m.plate(q, .012, .004, mirror, bone=bone, color=(.6, .61, .6), rough=.4, metal=.15)
def pilot(m, at, k=1.):
    """seated, hands on stick and throttle: suit, vest, helmet with dark visor, mask and hose"""
    o = np.asarray(at, float); q = lambda *p: o + np.array(p) * k; su, ve, bl = (.10, .115, .07), (.06, .065, .045), (.02, .02, .022); K = dict(bone='body', rough=.85, metal=0, wear=.15)
    m.lathe(q(0, .0, -.02), q(0, .50, -.10), [(0, .13 * k), (.15, .165 * k), (.45, .16 * k), (.75, .19 * k), (.92, .17 * k), (1, .08 * k)], 20, color=su, **K); m.box(q(0, .30, .045), np.array([.30, .30, .12]) * k, .04 * k, color=ve, **K); m.box(q(0, .33, .10), np.array([.16, .16, .05]) * k, .02 * k, color=(.09, .09, .06), **K)
    for s in (1, -1): m.tube([q(.17 * s, .43, -.08), q(.25 * s, .30, .0), q(.27 * s, .16, .10)], [.062 * k, .055 * k, .05 * k], 12, color=su, **K); m.tube([q(.27 * s, .16, .10), q(.29 * s, .15, .24), q(.29 * s, .17, .36)], [.05 * k, .042 * k, .036 * k], 12, color=su, **K); m.tube([q(.29 * s, .17, .35), q(.285 * s, .185, .42), q(.28 * s, .16, .455)], [.034 * k, .042 * k, .03 * k], 10, color=bl, **K); m.tube([q(.09 * s, .04, .0), q(.13 * s, .13, .25), q(.13 * s, .10, .42)], [.085 * k, .078 * k, .065 * k], 12, color=su, **K); m.tube([q(.13 * s, .10, .42), q(.12 * s, -.12, .60), q(.11 * s, -.26, .68)], [.062 * k, .055 * k, .045 * k], 12, color=su, **K); m.box(q(.11 * s, -.28, .74), np.array([.09, .09, .26]) * k, .03 * k, color=bl, **K)
        # straps
    for s in (1, -1): m.tube([q(.10 * s, .47, -.05), q(.085 * s, .40, .085), q(.07 * s, .16, .115), q(.03 * s, .06, .10)], .014 * k, 6, color=(.16, .15, .11), **K)
    m.tube([q(0, .47, -.09), q(0, .58, -.07)], .06 * k, 14, color=su, **K); h = q(0, .665, -.05); T = np.linspace(0, 1, 9); m.lathe(h - [0, .115 * k, .012 * k], h + [0, .145 * k, -.004], [(t, .128 * k * np.sqrt(max(1 - (2 * t * .97 - .94) ** 2, .02))) for t in T], 28, bone='body', color=(.30, .32, .33), rough=.35, metal=.1, angle=60)
    m.lathe(h + [0, .012 * k, .015 * k], h + [0, .022 * k, .14 * k], [(0, .11 * k), (.45, .112 * k), (.72, .095 * k), (.9, .066 * k), (1, .03 * k)], 26, bone='body', color=(.012, .012, .016), rough=.06, metal=.35, angle=60); m.lathe(h + [0, -.055 * k, .07 * k], h + [0, -.085 * k, .165 * k], [(0, .062 * k), (.5, .056 * k), (.85, .04 * k), (1, .02 * k)], 18, bone='body', color=(.05, .055, .05), rough=.6, metal=0, angle=60); m.tube([h + np.array([0, -.10, .13]) * k, h + np.array([.03, -.2, .15]) * k, h + np.array([.09, -.33, .11]) * k, h + np.array([.16, -.42, .02]) * k], .021 * k, 10, color=(.05, .055, .05), **K)
def cockpit(g, s):
    """tub fittings: seat, consoles, coaming, panel with lit screens (one small picture), stick, throttle, head-up glass"""
    m = g.m; y, z = s['seat']; K = dict(bone='body', rough=.7, metal=.1); gr, bk = (.055, .058, .062), (.022, .023, .025)
    rk = rotm('x', -17); B = lambda p, q, c, **k: m.box(np.array([p[0], y + p[1], z + p[2]]), q, None, rk, color=c, **{**K, **k})
    B((0, .30, -.29), (.44, .78, .10), bk); B((0, .30, -.225), (.36, .62, .05), (.07, .075, .06)); B((0, .74, -.36), (.26, .20, .13), (.05, .05, .052)); B((0, .70, -.275), (.22, .15, .05), (.09, .03, .02)); m.box((0, y - .10, z + .02), (.44, .16, .52), color=bk, **K); m.box((0, y - .01, z + .03), (.36, .05, .46), color=(.07, .075, .06), **K)
    for q in (1, -1): m.box((.215 * q, y + .30, z - .33), (.035, .95, .05), None, rk, color=STEEL, bone='body', rough=.35, metal=.8); m.tube([(.06 * q, y + .05, z + .27), (.06 * q, y + .09, z + .30), (0, y + .095, z + .30)], .009, 8, color=(.75, .55, .02), bone='body', rough=.5, metal=0)
    w, zp, yp = s['tub'], s['panel'][1], s['panel'][0]
    for q in (1, -1):
        m.box(((w - .10) * q, y + .02, z + .22), (.19, .36, 1.05), .02, color=gr, **K)
        for k in range(5): m.box(((w - .10) * q, y + .205, z - .18 + k * .15), (.15, .012, .11), .003, color=bk, **K); [m.cyl(((w - .15 + j * .05) * q, y + .21, z - .18 + k * .15), ((w - .15 + j * .05) * q, y + .225, z - .18 + k * .15), .009, segs=8, color=(.3, .3, .3) if (j + k) % 3 else (.5, .35, .03), bone='body', rough=.5, metal=.2) for j in range(3)]
    m.tube([(-(w - .11), y + .20, z + .40), (-(w - .11), y + .28, z + .41), (-(w - .115), y + .33, z + .43)], [.02, .016, .022], 10, color=bk, **K); m.box(((w - .11), y + .25, z + .40), (.05, .09, .13), .02, color=bk, **K)
    # panel: a face toward the pilot, with a picture of screens
    P = np.array([(-w + .03, yp, zp), (w - .03, yp, zp), (w - .05, yp - .36, zp - .10), (-w + .05, yp - .36, zp - .10)]); m.plate(P + [0, 0, .035], .06, .01, color=gr, **K); g.loft([[( -w + .0, yp + .015, zp - .13), (w - .0, yp + .015, zp - .13), (w - .0, yp - .02, zp - .13), (-w + .0, yp - .02, zp - .13)], [(-w + .02, yp + .085, zp + .05), (w - .02, yp + .085, zp + .05), (w - .02, yp - .02, zp + .05), (-w + .02, yp - .02, zp + .05)], [(-w * .7, yp + .05, zp + s['cowl']), (w * .7, yp + .05, zp + s['cowl']), (w * .7, yp - .05, zp + s['cowl']), (-w * .7, yp - .05, zp + s['cowl'])]], color=bk, rough=.92, metal=0, mirror=False, cap=True, angle=30)
    g.screens(P + [0, 0, -.004], s['screens'])
    if s.get('hud'): t = m.glassmat('glass.window', 'Head-up glass', [.75, .95, .85], .05); a = np.array([(-.13, yp + .06, zp - .02), (.13, yp + .06, zp - .02), (.115, yp + .30, zp - .16), (-.115, yp + .30, zp - .16)]); m.plate(a, .008, .002, bone='body', mat=t); [m.tube([(.135 * q, yp + .03, zp + .0), (.13 * q, yp + .20, zp - .09)], .010, 8, color=bk, **K) for q in (1, -1)]
    pilot(m, (0, y + .03, z - .03), s.get('pk', 1.))
def _screens(g, P, kind):
    """the panel face with a lit picture"""
    m = g.m; J = m.J; im = paint.screens(kind); J['images'].append(dict(mimeType='image/webp', _new=cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 92])[1].tobytes())); J['textures'].append(dict(sampler=0, extensions={'EXT_texture_webp': dict(source=len(J['images']) - 1)})); m._ext('EXT_texture_webp'); t = len(J['textures']) - 1; J['samplers'] = J.get('samplers') or [{}]
    J['materials'].append(dict(name='Lit panels', pbrMetallicRoughness=dict(baseColorFactor=[.02, .02, .02, 1], metallicFactor=0, roughnessFactor=.12), emissiveTexture=dict(index=t), emissiveFactor=[1, 1, 1], extensions={'KHR_materials_emissive_strength': dict(emissiveStrength=1.5)})); m._ext('KHR_materials_emissive_strength')
    n = 4; j = np.zeros((n, 4), np.uint8); j[:, 0] = m.bones.index('body'); w = np.zeros((n, 4)); w[:, 0] = 1; q = P * [1, 1, 1]; F = np.array([(0, 1, 2), (0, 2, 3)]); nr = np.cross(q[1] - q[0], q[2] - q[0]); U = np.array([(1, 0), (0, 0), (0, 1), (1, 1)], float)
    if nr[2] > 0: F = F[:, ::-1]; nr = -nr
    m.P.append(dict(new=2, node=m.P[0]['node'], mesh=m.P[0]['mesh'], pi=None, mat=len(J['materials']) - 1, W=m.P[0]['W'], F=F, A=dict(POSITION=q, NORMAL=np.repeat(un_(nr)[None], n, 0), TEXCOORD_0=U, JOINTS_0=j, WEIGHTS_0=w), T=dict(POSITION=(5126, False), NORMAL=(5126, False), TEXCOORD_0=(5126, False), JOINTS_0=(5121, False), WEIGHTS_0=(5121, True)), w=np.arange(n))); m._lab()
Jet.screens = _screens
def slab(base, d, outline, thick, edge=.05):
    """a fin or tailplane: outline in (along, z); d: direction 'along' in the world; thick(along, z) half thickness. Returns Air and the transform"""
    x, z = np.meshgrid((np.arange(NX) + .5) * S + X0, (np.arange(NZ) + .5) * S + Z0); t = np.maximum(thick(np.abs(x), z), .006).astype(np.float32); A = Air(t, -t, outline, tol=.0025, edge=edge); d = un_(np.asarray(d, float)); q = np.cross([0, 0, 1.], d); b = np.asarray(base, float)
    def T(V, N): return b + V[:, :1] * d + V[:, 1:2] * q + V[:, 2:] * [0, 0, 1.], N[:, :1] * d + N[:, 1:2] * q + N[:, 2:] * [0, 0, 1.]
    return A, T
def lens(le, te, tc):
    """half thickness of a wing section: le(a), te(a) front and back edge at span a"""
    def f(a, z): c0, c1 = le(a), te(a); ch = np.maximum(c0 - c1, .05); u = np.clip((c0 - z) / ch, 0, 1); return tc(a) * ch / 2 * np.minimum(np.sqrt(np.clip(u / .42, 0, 1)) * .96 + .04, np.clip((1 - u) / .58, 0, 1) * .97 + .03)
    return f
ln_ = lambda p, q: (lambda a: p[1] + (q[1] - p[1]) * (a - p[0]) / (q[0] - p[0]))
def assemble(name, out_dir):
    s = SPEC[name]; U, Lt, Lf, out = s.get('plan', f22 if name == 'f22' else f35)(); g = Jet(s['tpl'], s['id'], s['key']); m = g.m; g.inner = []; g.host = 'body'; g.inside = s.get('inside', (.62, .64, .6)); K = {}
    # one triangle stands in for the old mesh while the new parts are made
    p = m.P[0]; p['A'] = {k: v[:3] for k, v in p['A'].items()}; p['F'] = np.array([[0, 1, 2]]); p['w'] = np.arange(3); p['mat'] = 0; m.P = [p]; m._lab()
    xf = s['lipx']; pt_on(out, x=xf, near=s['z_x']); lip = [tuple(q) for q in s['lip']]; pt = pt_on(out, z=lip[-1][1], near=s.get('lip_on', 3.0)) if name == 'f22' or s.get('lip_on') else lip[-1]; lip[-1] = pt
    front = lip + [(4, pt[1]), (4, 12), (xf, 12)]; te = s['te']; zt = ln_(*te); C = {}
    for n, (x0, x1, c) in s['flaps'].items(): a, b = pt_on(out, x=x0, near=s['te_z']), pt_on(out, x=x1, near=s['te_z']); C[n] = [a, b, (b[0], round(b[1] + c, 4)), (a[0], round(a[1] + c, 4))]
    x0, x1, c = s['lef']; a, b = pt_on(out, x=x0, near=s['le_z']), pt_on(out, x=x1, near=s['le_z']); a1, b1 = offset(a, b, -c); C['lef'] = [a, b, tuple(b1.round(4)), tuple(a1.round(4))]
    XZ = np.dstack(np.meshgrid(np.abs((np.arange(NX) + .5) * S + X0), (np.arange(NZ) + .5) * S + Z0)); inf = inside(XZ, front); Lc = np.where(inf, Lf, Lt); near = cv2.dilate(inf.astype(np.uint8), np.ones((51, 51))) > 0; back = cv2.dilate((~inf).astype(np.uint8), np.ones((51, 51))) > 0
    e = s.get('edge', .07); A = Air(U, Lc, out, edge=e); fT, fF = Air(U, np.where(back, Lt, Lc), out, edge=e).L, Air(U, np.where(near, Lf, Lc), out, edge=e).L
    A.region('both', 'lef', C['lef']); [A.region('both', n, C[n]) for n in s['flaps']]; cg = s['canopy'] = curve(s['canopy']); A.region('top', 'glass', [(x * .885, s['cz'] + (z - s['cz']) * .962) for x, z in cg]); A.region('top', 'frame', cg); A.region('top', 'gun', s['gun']['door'])
    A.region('low', 'front', front, fF); A.alt['skin'] = None; [A.line('low', q) for q in s.get('lines', [])]; bi, bo = s['bay']; z0, z1, xa, xb, xc = s['bays']; A.region('low', 'bayI', bi); A.region('low', 'bayO', bo); A.region('low', 'mg', s['mg']['door']); A.region('low', 'ng', s['ng']['door']); A.alt['bayI'] = A.alt['bayO'] = A.alt['mg'] = A.alt['ng'] = fT; A.build(); g.A = A
    fld = A.fld; A.fld = lambda side, n: (A.U if side == 'top' else fT) if n == 'skin' else fld(side, n)
    # ---- bones
    B = lambda n, pa, pv, both=True: ([m.bone(n + '.L', pa if '.L' not in pa else pa, pv), m.bone(n + '.R', pa.replace('.L', '.R'), np.asarray(pv, float) * [-1, 1, 1])] if both else m.bone(n, pa, pv)); at = lambda x, z, top=False: float((A.U if top else fT)(x, z)[0])
    mid = lambda L: np.mean(L, 0); hinge = {}
    for n in ['lef'] + list(s['flaps']): q = C[n]; h0, h1 = np.array(q[3]), np.array(q[2]); c = (h0 + h1) / 2; y = (at(*c) + at(*c, True)) / 2; d = un_(np.array([h1[0] - h0[0], (at(*h1) + at(*h1, True)) / 2 - (at(*h0) + at(*h0, True)) / 2, h1[1] - h0[1]])); B(n, 'body', (c[0], y, c[1])); hinge[n] = d
    hz = s['c_hinge']; m.bone('canopy', 'body', (0, at(.3, hz, True), hz)); B('bayI', 'body', (xa, at(xa, (z0 + z1) / 2), (z0 + z1) / 2)); B('bayO', 'body', (xc, at(xc, (z0 + z1) / 2), (z0 + z1) / 2)); B('rack', 'body', ((xa + xc) / 2, 1.8, (z0 + z1) / 2)); mg, ng = s['mg'], s['ng']; x2 = max(q[0] for q in mg['door']); zc = mid(mg['door'])[1]; B('mgdoor', 'body', (x2, at(x2 - .02, zc), zc)); x3 = max(q[0] for q in ng['door']); zc = mid(ng['door'])[1]; B('ngdoor', 'body', (x3, at(x3, zc), zc)); B('gear', 'body', mg['pivot']); B('wheel', 'gear.L', mg['axle']); m.bone('gear.N', 'body', ng['pivot']); m.bone('wheel.N', 'gear.N', ng['axle'])
    # ---- skin
    top, low, fin, tail = s['rows']; g.z1, g.k = s['z1'], s['k']
    V, N, P, F = A.patch('top', ['skin']); g.put('body', V, N, g.uv(P, top), F); V, N, P, F = A.patch('low', ['skin', 'front']); g.put('body', V, N, g.uv(P, low), F)
    E = A.rim('top', ['skin', 'glass', 'frame', 'gun']); g.walls(A, E[A.on_out(E, 'sco')], 'body', top)
    for n in ['lef'] + list(s['flaps']): g.closed(A, n, n + '.L', top, low)
    for n in ('bayI', 'bayO', 'mg', 'ng'): g.door(A, 'low', n, dict(mg='mgdoor', ng='ngdoor').get(n, n) + '.L', low)
    # canopy: frame in paint, glass between
    g.door(A, 'top', 'frame', 'canopy', top, .035, (.03, .03, .032)); V, N, P, F = A.patch('top', ['glass']); mat = m.glassmat('car.windscreen', 'Cockpit glass', s['tint'], .015, rough=.02); m.J['materials'][mat]['extras']['glass']['ior'] = 1.25; V = np.vstack([V, V * [-1, 1, 1]]); F = np.vstack([F, F[:, ::-1] + len(P)]); m.add(V, F, bone='canopy', mat=mat, color=(1, 1, 1), wear=0, angle=80); q = m.P[-1]; q['A']['NORMAL'] = np.vstack([N, N * [-1, 1, 1]]); q['A']['COLOR_0'][:] = 1
    if s.get('bow'): z = s['bow']; xs = np.linspace(-1, 1, 15) * (np.interp(z, [c_[1] for c_ in cg[::-1]], [c_[0] for c_ in cg[::-1]]) * .9); m.tube([(x, at(abs(x), z, True) - .035, z) for x in xs], .022, 8, bone='canopy', color=(.03, .03, .032), rough=.6, metal=.2)
    # wells
    zf = s['floor']; g.hole(A, 'top', ['frame', 'glass'], zf, (.045, .048, .052), rough=.8); g.hole(A, 'low', ['bayI', 'bayO'], s['bay_y']); g.hole(A, 'low', ['mg'], mg['roof']); g.hole(A, 'low', ['ng'], ng['roof'])
    # gun well on its own side only: the other side keeps the panel shut
    gs = s['gun']; sg = 1 if gs['side'] == 'L' else -1; V, N, P, F = A.patch('top', ['gun']); g.put('body', V * [-sg, 1, 1], N * [-sg, 1, 1], g.uv(P, top), F[:, ::-1] if sg > 0 else F, both=False); gx0, gx1 = min(q[0] for q in gs['door']), max(q[0] for q in gs['door']); gz0, gz1 = min(q[1] for q in gs['door']), max(q[1] for q in gs['door']); hx = gx0 if gs['hinge'] == 'in' else gx1; m.bone('gundoor', 'body', (hx * sg, at(hx, (gz0 + gz1) / 2, True), (gz0 + gz1) / 2)); V2 = V * [sg, 1, 1]; F2 = F if sg > 0 else F[:, ::-1]; g.put('gundoor', V2, N * [sg, 1, 1], g.uv(P, top), F2, both=False); m.add(V2 - [0, .02, 0], F2[:, ::-1], bone='gundoor', color=(.6, .62, .58), rough=.5, metal=.05)
    yy = at((gx0 + gx1) / 2, (gz0 + gz1) / 2, True) - .30; E = A.rim('top', ['gun']); W, M, Q, G = wall(E, lambda x, z: A.U(x, z), lambda x, z: 0 * x + yy); d = E[:, 1] - E[:, 0]; o = np.repeat(-un_(np.c_[d[:, 1], 0 * d[:, 0], -d[:, 0]]), 4, 0); c = np.cross(W[G[:, 1]] - W[G[:, 0]], W[G[:, 2]] - W[G[:, 0]]); f = (c * o[G[:, 0]]).sum(1) < 0; G[f] = G[f][:, ::-1]; W = W * [sg, 1, 1]; G = G if sg > 0 else G[:, ::-1]; m.add(W, G, color=(.5, .52, .48), rough=.6, metal=.1); V3 = V2.copy(); V3[:, 1] = yy; m.add(V3, F2, color=(.4, .42, .38), rough=.6, metal=.1)
    gc = np.array([(gx0 + gx1) / 2 * sg, yy + .15, gz0]); m.bone('gun', 'body', gc); r = gs['r']
    for k in range(gs['n']): t = 2 * np.pi * k / gs['n']; o = np.array([np.cos(t), np.sin(t), 0]) * r; m.cyl(gc + o + [0, 0, .04], gc + o + [0, 0, gz1 - gz0 - .05], r * .36, segs=10, bone='gun', color=(.22, .22, .23), rough=.35, metal=.95)
    for q in (.10, .5, .92): m.cyl(gc + [0, 0, (gz1 - gz0) * q], gc + [0, 0, (gz1 - gz0) * q + .03], r * 1.55, segs=20, bone='gun', color=(.3, .3, .31), rough=.4, metal=.9)
    muz = np.array([gc[0], at(abs(gc[0]), gz1 - .02, True) + .03, gz1 + .12]); m.bone('flash', 'body', muz - [0, 0, .5]); m.reach = np.array([0, 0, .5])
    # ---- intakes
    lp = []
    for a, b in zip(lip, lip[1:]): lp += [tuple(q) for q in A.split(a, b)][::(1 if a <= b else -1)][:-1]
    lp = np.array(lp + [lip[-1]]); lowr = np.c_[lp[:, 0], fT(lp[:, 0], lp[:, 1]), lp[:, 1]]; up_ = np.c_[lp[:, 0], np.minimum(fF(lp[:, 0], lp[:, 1]), A.U(lp[:, 0], lp[:, 1]) - .02), lp[:, 1]][::-1]; R0 = ring(np.vstack([lowr, up_[1:-1]]), 64); c = R0.mean(0); R1 = R0 + un_((c - R0) * [1, 1, 0]) * .028 + [0, 0, -.01]; cx, cy, cz, ca, cb = s['duct']; O = oval(cx, cy, cz, ca, cb, 64, 3., np.pi * 1.25); mix = lambda t: (R1 * (1 - t) + O * t) * [1, 1, 0] + np.c_[0 * O[:, 0], 0 * O[:, 0], R1[:, 2] * (1 - t) ** 1.4 + cz * (1 - (1 - t) ** 1.4)]
    q = len(R0); i = np.arange(q); j = (i + 1) % q; V = np.vstack([R0, R1]); F = np.vstack([np.stack([i, j, q + j], 1), np.stack([i, q + j, q + i], 1)]); T = V[F]; nn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])[:, 2].sum(); m._put(V, F if nn > 0 else F[:, ::-1], True, dict(color=(.10, .105, .11), rough=.5, metal=.3, angle=30))
    g.loft([mix(t) for t in (0, .12, .3, .5, .75, 1)], color=(.30, .31, .32), rough=.45, metal=.2, inward=True, angle=60); m.cyl((cx, cy, cz - .02), (cx, cy, cz + .01), max(ca, cb) * 1.05, segs=28, mirror=True, color=(.012, .012, .014), rough=.8, metal=.2); m.lathe((cx, cy, cz), (cx, cy, cz + .22), [(0, .12), (.5, .09), (.85, .045), (1, .01)], 20, True, color=(.3, .31, .33), rough=.3, metal=.9)
    for k in range(18): t = k * np.pi / 9; d = np.array([np.cos(t), np.sin(t), 0]); e = np.array([-np.sin(t), np.cos(t), 0]); m.plate([np.array((cx, cy, cz + .05)) + d * .1 - e * .015, np.array((cx, cy, cz + .05)) + d * .1 + e * .015, np.array((cx, cy, cz + .02)) + d * min(ca, cb) + e * .05, np.array((cx, cy, cz + .08)) + d * min(ca, cb) - e * .03], .008, .002, True, color=(.25, .26, .28), rough=.3, metal=.95)
    # ---- bays: frames, pipes, racks, stores
    y = s['bay_y']; zs = np.linspace(z0 + .25, z1 - .25, 7)
    for z in zs: m.box(((xa + xc) / 2, y - .03, z), (xc - xa - .03, .06, .05), .01, mirror=True, bone='body', color=(.60, .62, .58), rough=.45, metal=.1); m.box((xc - .02, (y + 1.35) / 2, z), (.035, y - 1.35, .045), .008, mirror=True, bone='body', color=(.60, .62, .58), rough=.45, metal=.1) if z < s['duct'][2] else None
    for k, (x, r_, col) in enumerate(((xa + .05, .016, (.5, .5, .52)), (xa + .09, .011, (.55, .42, .1)), (xc - .07, .02, (.25, .26, .28)), (xc - .12, .012, (.5, .5, .52)))): m.tube([(x, y - .075, z0 + .06), (x, y - .075, z1 - .06)], r_, 8, mirror=True, bone='body', color=col, rough=.35, metal=.7)
    for x in s['store_x']:
        c = np.array([x, s['store_y'], (z0 + z1) / 2 - .02]); missile(m, c, s['store_l'], .089, 'rack.L'); m.box(c + [0, .13, 0], (.07, .06, 1.7), .012, mirror=True, bone='rack.L', color=(.34, .35, .36), rough=.4, metal=.6)
        for z in (-.55, .55): m.tube([c + [0, .15, z], c + [0, .30, z - .16]], .018, 8, True, bone='rack.L', color=STEEL, rough=.3, metal=.9); m.tube([c + [0, .15, z - .3], c + [0, .30, z - .16]], .014, 8, True, bone='rack.L', color=STEEL, rough=.3, metal=.9)
    # ---- wheels and legs
    for w, bone, wb, mir in ((mg, 'gear.L', 'wheel.L', True), (ng, 'gear.N', 'wheel.N', False)):
        a, b, r = np.array(w['pivot'], float), np.array(w['axle'], float), w['r']; off = w.get('off', .0); foot = b + [-off, 0, 0]; d = un_(foot - a); L = np.linalg.norm(foot - a); q = a + d * L * .62; c1 = (.74, .75, .74)
        m.cyl(a - d * .06, q, w['leg'], segs=20, mirror=mir, bone=bone, color=c1, rough=.35, metal=.25); m.cyl(q - d * .03, q + d * .03, w['leg'] * 1.18, segs=20, mirror=mir, bone=bone, color=c1, rough=.35, metal=.25); m.cyl(q, foot, w['leg'] * .68, segs=18, mirror=mir, bone=bone, color=(.85, .86, .88), rough=.08, metal=1.); m.cyl(a - [.16, 0, 0], a + [.16, 0, 0], w['leg'] * .85, segs=16, mirror=mir, bone=bone, color=STEEL, rough=.35, metal=.8); m.cyl(foot - [.03 if off else .10, 0, 0], b + [(.05 if off else .10), 0, 0], w['leg'] * .5, segs=14, mirror=mir, bone=bone, color=STEEL, rough=.3, metal=.9)
        k0, k1 = q + [0, 0, -w['leg'] * .9], foot + [0, .05, -w['leg'] * .6]; kn = (k0 + k1) / 2 + [0, 0, -.15]; [m.tube([u_, v_], [.026, .02], 8, mir, bone=bone, color=c1, rough=.4, metal=.3) for u_, v_ in ((k0, kn), (kn, k1))]; m.cyl(kn - [.03, 0, 0], kn + [.03, 0, 0], .022, segs=10, mirror=mir, bone=bone, color=STEEL, rough=.3, metal=.9)
        br = np.array(w['brace'], float); m.tube([q + d * -.08, br], [.034, .03], 10, mir, bone=bone, color=c1, rough=.38, metal=.25); m.tube([a + d * .1 + [.05, 0, .06], q + [.05, 0, .05], foot + [.05 if off else .04, .12, .04]], .010, 6, mir, bone=bone, color=(.03, .03, .03), rough=.6, metal=.1); m.tube([a + d * .1 + [-.05, 0, .05], q + [-.045, 0, .05]], .008, 6, mir, bone=bone, color=(.5, .38, .08), rough=.5, metal=.4)
        wheel(m, b, r, w['w'], wb, mir)
        if not mir:
            h = q + [0, .10, w['leg'] + .05]; lm = m.lightmat((1, .96, .86), 4.); m.lathe(h - [0, 0, .05], h + [0, 0, .05], [(0, .03), (.4, .055), (1, .06)], 18, bone=bone, color=STEEL, rough=.3, metal=.8); m.cyl(h + [0, 0, .045], h + [0, 0, .055], .05, segs=18, bone=bone, mat=lm, color=(1, 1, 1)); f = [foot + [x, y_, 0] for x, y_ in ((-.13, .0), (-.13, r + .06), (.13, r + .06), (.13, .0))]; m.tube(f, .028, 10, bone=bone, color=c1, rough=.35, metal=.3)
    g.flush(); cockpit(g, s); s['rest'](g, s, at); TAIL[name](g, s, at)
    # ---- paint
    al, nm, orm = s['paint'](g, s, A, C); enc = lambda im, q: cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes(); J = m.J
    def tex(b): J['images'].append(dict(mimeType='image/webp', _new=b)); J['textures'].append(dict(sampler=0, extensions={'EXT_texture_webp': dict(source=len(J['images']) - 1)})); return len(J['textures']) - 1
    o = tex(enc(orm, 84)); J['materials'][0] = dict(name='Airframe', doubleSided=False, pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex(enc(al, 88))), metallicRoughnessTexture=dict(index=o), metallicFactor=1., roughnessFactor=1.), normalTexture=dict(index=tex(enc(nm, 88)), scale=1.), occlusionTexture=dict(index=o, strength=1.), extras=dict(detail=dict(id='finish_ceramic', m=.5, n=.35)))
    if 'finish' in s: s['finish'](g, J['materials'][0], tex, enc)
    os.makedirs('/tmp/f/jet/tx', exist_ok=True); [cv2.imwrite(f'/tmp/f/jet/tx/{name}_{k}.jpg', cv2.resize(v, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)) for k, v in (('al', al), ('nm', nm), ('orm', orm))]
    g.skin(); g.hinge = hinge; clips(g, s); m.J['asset'].setdefault('extras', {})['built'] = 'src/jets/build_jets.py'; os.makedirs(out_dir, exist_ok=True); m.save(out_dir); return g
def fin(g, s, base, d, out, rud, tc, row, name='rudder', hinge_b=(1., .6)):
    m = g.m; le, te = ln_(out[0], out[1]), ln_(out[3], out[2]); out = [(*p[:2], k) for p, k in zip(out, 'sssc')]; a0, a1 = rud; p0, p1 = pt_on(out, x=a0, near=te(a0) + .0), pt_on(out, x=a1, near=te(a1)); A, T = slab(base, d, out, lens(le, te, tc)); q = [p0, p1, (p1[0], round(p1[1] + hinge_b[1], 4)), (p0[0], round(p0[1] + hinge_b[0], 4))]; A.region('both', name, q); A.build()
    c = np.array([[(q[2][0] + q[3][0]) / 2, 0, (q[2][1] + q[3][1]) / 2]]); pv = T(c, c)[0][0]; [m.bone(f'{name}.{k}', 'body', pv * [x, 1, 1]) for k, x in (('L', 1), ('R', -1))]; ax = np.array([[q[2][0] - q[3][0], 0, q[2][1] - q[3][1]]]); g.ax = {**getattr(g, 'ax', {}), name: un_(T(ax, ax)[1][0])}
    for side in ('top', 'low'): V, N, P, F = A.patch(side, ['skin']); V, N = T(V, N); g.put('body', V, N, g.uv(P, row), F)
    E = A.rim('top', ['skin']); g.walls(A, E[A.on_out(E, 'sc')], 'body', row, T); g.closed(A, name, name + '.L', row, row, T); g.paintfin = (out, q); return A, T
def tailplane(g, s, out, y, tc, row, pivot, dihedral=0.):
    m = g.m; h = len(out) // 2; q = np.array(out); le, te = (lambda a: np.interp(a, q[:h, 0], q[:h, 1])), (lambda a: np.interp(a, q[h:, 0][::-1], q[h:, 1][::-1])); A, T = slab((0, y, 0), (1, 0, 0), [(*p, k) for p, k in zip(out, 's' * (len(out) - 1) + 'c')], lens(le, te, tc)); A.build(); [m.bone(f'stab.{k}', 'body', np.array(pivot) * [x, 1, 1]) for k, x in (('L', 1), ('R', -1))]
    for side in ('top', 'low'): V, N, P, F = A.patch(side, ['skin']); V, N = T(V, N); g.put('stab.L', V, N, g.uv(P, row), F)
    E = A.rim('top', ['skin']); g.walls(A, E, 'stab.L', row, T); return A
HOT, BURNT = (.16, .145, .13), (.24, .215, .19)
def wedge(m, out, yo, yi, bone, color, rough=.4, metal=.9):
    """a flat flap seen from above: outline (x, z), upper face yo(z), lower face yi(z)"""
    P = np.array(out, float); n = len(P); c = P.mean(0); V = np.vstack([np.c_[P[:, 0], yo(P[:, 1]), P[:, 1]], np.c_[P[:, 0], yi(P[:, 1]), P[:, 1]], [[c[0], yo(c[1]), c[1]], [c[0], yi(c[1]), c[1]]]]); i = np.arange(n); j = (i + 1) % n; a = np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]); F = np.vstack([np.stack([0 * i + 2 * n, j, i], 1), np.stack([0 * i + 2 * n + 1, n + i, n + j], 1), np.stack([i, j, n + j], 1), np.stack([i, n + j, n + i], 1)]); F = F if a > 0 else F[:, ::-1]; m._put(V, F, True, dict(bone=bone, color=color, rough=rough, metal=metal, angle=25, wear=.5))
def tail22(g, s, at):
    m = g.m; r = s['rows']; fin(g, s, (1.595, 2.35, 0), (.447, .894, 0), [(0, -3.98), (3.52, -5.42), (3.52, -6.84), (0, -8.30)], (.48, 3.12), lambda a: .055 - .008 * a, r[2]); tailplane(g, s, [(2.26, -6.52), (3.23, -6.55), (4.80, -7.66), (4.76, -8.87), (3.1, -9.46), (2.2, -8.86)], 2.36, lambda a: .062 - .006 * a, r[3], (2.3, 2.36, -7.75))
    cx, cy = .75, 2.255; e = lambda z, a, b, n: oval(cx, cy, z, a, b, 56, n); g.loft([e(-6.5, .59, .60, 2), e(-6.68, .598, .605, 2), e(-6.95, .59, .56, 2.5), e(-7.18, .575, .47, 5), e(-7.30, .565, .435, 8)], color=BURNT, rough=.38, metal=.85, angle=50); g.loft([e(-7.30, .565, .435, 8), e(-7.30, .52, .40, 8)], color=HOT, rough=.5, metal=.8); g.loft([e(-7.30, .52, .40, 8), e(-6.95, .50, .40, 4), e(-6.3, .44, .42, 2)], color=(.16, .15, .145), rough=.55, metal=.6, inward=True, angle=60)
    hot = m.lightmat((1, .32, .07), 1.6, name='Burner'); m.cyl((cx, cy, -6.34), (cx, cy, -6.30), .45, segs=32, mirror=True, color=(.05, .045, .04), rough=.8, metal=.4); [m.tube([(cx + q * np.cos(t), cy + q * np.sin(t), -6.37) for t in np.linspace(0, 2 * np.pi, 25)], .012, 6, True, mat=hot, color=(1, 1, 1)) for q in (.14, .28, .39)]
    for n, sg in (('nozU', 1), ('nozD', -1)): h = np.array((cx, cy + sg * .42, -7.26)); [m.bone(f'{n}.{k}', 'body', h * [x, 1, 1]) for k, x in (('L', 1), ('R', -1))]; yo = lambda z: cy + sg * (.445 - (-7.24 - np.asarray(z)) * .22); yi = lambda z: cy + sg * (.365 - (-7.24 - np.asarray(z)) * .145); f = [(.205, -7.24), (.205, -7.98), (.48, -8.10), (.75, -8.26), (1.02, -8.10), (1.295, -7.98), (1.295, -7.24)]; wedge(m, f, *((yo, yi) if sg > 0 else (yi, yo)), n + '.L', BURNT); [m.box((x, cy + sg * .40, -7.62), (.012, .10, .70), .003, rotm('x', -sg * 11), True, bone=n + '.L', color=HOT, rough=.5, metal=.8) for x in (.42, .75, 1.08)]
    for x in (.185, 1.315): m.plate([(x, cy + .43, -7.22), (x, cy + .33, -7.78), (x, cy - .33, -7.78), (x, cy - .43, -7.22)], .028, .006, True, bone='body', color=BURNT, rough=.42, metal=.85)
    g.loft([[(-.135, 2.66, -6.6), (.135, 2.66, -6.6), (.135, 1.78, -6.6), (-.135, 1.78, -6.6)], [(-.10, 2.52, -7.0), (.10, 2.52, -7.0), (.10, 1.95, -7.0), (-.10, 1.95, -7.0)], [(-.03, 2.32, -7.45), (.03, 2.32, -7.45), (.03, 2.2, -7.45), (-.03, 2.2, -7.45)]], color=(.10, .105, .115), rough=.5, metal=.4, mirror=False, cap=True)
def tail35(g, s, at):
    m = g.m; r = s['rows']; fin(g, s, (1.384, 2.05, 0), (.333, .943, 0), [(0, -3.80), (2.42, -6.14), (2.42, -7.45), (0, -6.23)], (.38, 2.12), lambda a: .060 - .008 * a, r[2], hinge_b=(.78, .5)); tailplane(g, s, [(1.79, -5.40), (3.56, -6.42), (3.47, -7.82), (1.79, -7.60)], 1.99, lambda a: .066 - .008 * a, r[3], (1.79, 1.99, -6.75))
    cy = 2.065; e = lambda z, a, b=None: oval(0, cy, z, a, b or a, 60); g.loft([e(-5.5, .64, .67), e(-5.68, .65, .675), e(-5.85, .645, .655), e(-6.08, .60)], color=BURNT, rough=.38, metal=.85, mirror=False, angle=50); g.loft([e(-6.08, .57), e(-5.7, .52), e(-5.2, .50)], color=(.16, .15, .145), rough=.55, metal=.6, inward=True, mirror=False, angle=60); hot = m.lightmat((1, .32, .07), 1.6, name='Burner'); m.cyl((0, cy, -5.24), (0, cy, -5.2), .52, segs=36, color=(.05, .045, .04), rough=.8, metal=.4); [m.tube([(q * np.cos(t), cy + q * np.sin(t), -5.27) for t in np.linspace(0, 2 * np.pi, 29)], .013, 6, mat=hot, color=(1, 1, 1)) for q in (.16, .31, .44)]
    m.bone('noz', 'body', (0, cy, -6.05)); n = 15; P = lambda r_, a, z: (r_ * np.cos(a), cy + r_ * np.sin(a), z)
    for k in range(n):
        a, h = 2 * np.pi * k / n, np.pi / n; m.plate([P(.602, a - h * .97, -6.03), P(.602, a + h * .97, -6.03), P(.475, a + h * .95, -6.66), P(.445, a, -6.80), P(.475, a - h * .95, -6.66)], .022, .006, bone='noz', color=BURNT if k % 2 else (.29, .265, .24), rough=.36, metal=.9); m.plate([P(.565, a, -6.04), P(.565, a + 2 * h, -6.04), P(.435, a + 2 * h, -6.62), P(.435, a, -6.62)], .014, .003, bone='noz', color=(.14, .13, .125), rough=.55, metal=.7); m.plate([P(.606, a + h * .55, -6.05), P(.606, a - h * .55, -6.05), P(.53, a - h * .5, -6.40), P(.53, a + h * .5, -6.40)], .03, .006, bone='noz', color=(.42, .40, .37), rough=.35, metal=.95)
def strip(g, side, pts, w, mat, up=.004):
    """a thin lit strip on the skin along plan points"""
    m = g.m; H = g.A.U if side == 'top' else g.A.L; P = np.array(pts, float); t = un_(np.gradient(P, axis=0)); n = np.c_[-t[:, 1], t[:, 0]] * w / 2; a, b = P + n, P - n; sg = 1 if side == 'top' else -1; f = lambda q: np.c_[q[:, 0], H(q[:, 0], q[:, 1]), q[:, 1]] + H.normal(q[:, 0], q[:, 1], sg) * up; V = np.vstack([f(a), f(b)]); k = len(P); i = np.arange(k - 1); F = np.vstack([np.stack([i, i + 1, k + i + 1], 1), np.stack([i, k + i + 1, k + i], 1)]); T = V[F]; c = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])[:, 1].sum(); F = F if c * sg > 0 else F[:, ::-1]; m._put(V, F, True, dict(bone='body', mat=mat, color=(1, 1, 1), angle=60))
def lamps(g, tip, at):
    m = g.m; x, z = tip; y = (at(x - .05, z - .12) + at(x - .05, z - .12, True)) / 2
    for sx, c, n in ((1, (1, .05, .03), 'Red lamp'), (-1, (.03, 1, .25), 'Green lamp')): m.box(((x + .004) * sx, y, z - .16), (.03, .028, .16), .01, bone='body', mat=m.lightmat(c, 4., dict(mode='blink', rate=.8, amt=.9), n), color=(1, 1, 1))
def rest22(g, s, at):
    m = g.m; fm = m.lightmat((.45, 1, .35), .30, name='Formation strips'); strip(g, 'top', [(.78, 6.55), (.80, 6.3), (.82, 6.05)], .035, fm); strip(g, 'top', [(6.60, -3.65), (6.64, -3.9), (6.64, -4.15)], .03, fm); lamps(g, (6.955, -3.45), at); [m.tube([(x, at(x, z), z), (x + .03, at(x, z) - .06, z + .02), (x + .03, at(x, z) - .07, z + .17)], [.014, .012, .006], 8, True, bone='body', color=STEEL, rough=.25, metal=.95) for x, z in ((.40, 7.6),)]
def rest35(g, s, at):
    from scipy.spatial import ConvexHull
    m = g.m; fm = m.lightmat((.45, 1, .35), .30, name='Formation strips'); strip(g, 'top', [(.54, 5.8), (.57, 5.55), (.60, 5.3)], .035, fm); strip(g, 'top', [(5.18, -2.2), (5.19, -2.45), (5.19, -2.7)], .03, fm); lamps(g, (5.355, -1.98), at)
    z = 6.42; y = at(0, z); f = np.array([(-.17, y + .04, z + .24), (.17, y + .04, z + .24), (.23, y + .06, z - .02), (.17, y + .02, z - .30), (-.17, y + .02, z - .30), (-.23, y + .06, z - .02), (-.10, y - .11, z + .10), (.10, y - .11, z + .10), (.12, y - .13, z - .10), (-.12, y - .13, z - .10)]); H = ConvexHull(f); F = H.simplices.copy(); c = f.mean(0); T = f[F]; k = (np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]) * (T.mean(1) - c)).sum(1) < 0; F[k] = F[k][:, ::-1]; m.add(f, F, bone='body', color=(.02, .016, .03), rough=.04, metal=.55, angle=10, wear=0); [m.tube([f[a], f[b]], .008, 6, bone='body', color=(.16, .17, .18), rough=.4, metal=.6) for a, b in ((0, 6), (1, 7), (2, 7), (2, 8), (3, 8), (4, 9), (5, 9), (5, 6), (6, 7), (7, 8), (8, 9), (9, 6), (0, 1), (3, 4))]
    m.tube([(.30, at(.30, 6.9), 6.9), (.33, at(.30, 6.9) - .06, 6.93), (.33, at(.30, 6.9) - .065, 7.06)], [.014, .012, .006], 8, True, bone='body', color=STEEL, rough=.25, metal=.95)
# ---------------------------------------------------------------- paint
def common(g, s, A, C, sh, band, bandr):
    top, low, fin_, tail = s['rows']; out = g.A.out; sharp = [(np.array(a), np.array(b)) for a, b in g.A.sharp]
    return top, low, fin_, tail
def edgeband(sh, a, b, w, row, **k): a1, b1 = offset(a, b, w); sh.area([a, b, b1, a1], row, **k); sh.line([a1, b1], row, 1.4)
def paint22(g, s, A, C):
    lt, dk, ed = (.092, .086, .080), (.054, .051, .048), (.118, .112, .105); sh = paint.Sheet(g.z1, g.k, lt, 7); top, low, fr, tr = s['rows']                          # BGR, linear: two greys and the lighter edge
    for row in (top, low):
        for P in ([(0, 3.1), (1.3, 2.6), (2.5, .2), (3.6, -1.2), (3.0, -3.2), (1.5, -3.8), (0, -2.6)], [(4.4, -1.6), (7.2, -3.6), (7.2, -4.6), (5.4, -4.4), (4.5, -3.2)], [(0, 9.6), (.5, 9.6), (.55, 7.9), (0, 7.7)], [(1.4, -5.0), (3.6, -5.2), (3.4, -6.5), (1.9, -8.6), (1.2, -8.6), (1.1, -6.2)]): sh.area(P, row, color=dk, soft=9)
    LE = lambda v: np.array((2.64, .29)) * (1 - v) + np.array((6.96, -3.41)) * v; TE = lambda v: np.array((2.45, -6.31)) * (1 - v) + np.array((6.95, -4.6)) * v
    for row in (top, low):
        for r in paint.cells(LE, TE, (.10, .26, .44, .62, .80), (.0, .12, .28, .46, .64, .82, .97)): [sh.panel(q, row) for q in r]
        for a, b in zip((3.0, 1.9, .9, -.1, -1.1, -2.2, -3.3, -4.4, -5.5), (1.9, .9, -.1, -1.1, -2.2, -3.3, -4.4, -5.5, -6.6)):
            for x0, x1 in ((0, .52), (.52, 1.12), (1.12, 1.72), (1.72, 2.32)): sh.panel([(x0, a), (x1, a - .0), (x1, b), (x0, b)], row, bolts=row == top or x0 > 1.05)
        for a, b in zip((9.0, 8.1, 7.1, 6.0, 5.0, 4.1), (8.1, 7.1, 6.0, 5.0, 4.1, 3.0)): sh.panel([(.0 if row == low or a > 7.5 else .56, a), (1.3, a), (1.3, b), (.0 if row == low or a > 7.5 else .56, b)], row); sh.line([(.45, a), (.55, b)], row, 1.2) if row == low else None
    k = dict(color=ed, rough=.46, metal=.12)
    for row in (top, low):
        edgeband(sh, (2.64, .29), (6.96, -3.41), -.17, row, **k); edgeband(sh, (6.96, -3.41), (6.95, -4.33), -.14, row, **k); edgeband(sh, (6.95, -4.33), (6.42, -5.17), -.14, row, **k); edgeband(sh, (6.42, -5.17), (3.24, -6.31), -.14, row, **k); edgeband(sh, (1.06, 4.47), (2.16, 3.72), -.13, row, **k); edgeband(sh, (2.16, 3.72), (2.33, .60), -.10, row, **k)
        n = [p[:2] for p in A.out if p[1] > 4.5]; [edgeband(sh, a, b, -.05, row, **k) for a, b in zip(n, n[1:])]
        for q in C.values(): sh.line(q, row, 2.4, 1.6, .45, close=True); sh.dots(np.array(q)[[3, 2]] + [0, .06], row, .06, 1.2, .8)
    cg = s['canopy']; sh.area(cg, top, color=(.045, .043, .041), rough=.5, metal=.15); sh.line(cg, top, 2.4, 1.5, .4); q = [(x * 1.10 + .02, s['cz'] + (z - s['cz']) * 1.03) for x, z in cg]; sh.line(q, top, 1.)
    for q in (s['bay'][0], s['bay'][1], s['mg']['door'], s['ng']['door']): c = np.mean(q, 0); r = [tuple(c + (np.array(p) - c) * (1 + .09 / max(np.linalg.norm(np.array(p) - c), .2))) for p in q]; sh.area(r, low, color=ed, rough=.46, metal=.12); sh.area(q, low, color=lt); sh.line(q, low, 2.6, 1.8, .38, close=True)
    q = s['gun']['door']; sh.area(q, top, tone=.92); sh.line(q, top, 2.2, 1.5, .42, close=True)
    for c, w, l in (((.30, 2.4), .30, .42), ((.9, .6), .34, .5), ((1.5, -.7), .3, .42), ((.36, -1.6), .28, .5), ((.8, -3.7), .4, .5), ((3.4, -2.2), .3, .3), ((4.6, -3.0), .26, .3), ((.35, 8.2), .3, .36)): sh.hatch(c, w, l, top)
    for c, w, l in (((.5, 6.9), .28, .4), ((.55, 5.6), .22, .5), ((.55, -1.9), .4, .5), ((.6, -3.2), .5, .6), ((1.5, -3.9), .34, .5), ((3.2, -1.8), .28, .34), ((4.3, -2.9), .26, .3), ((.36, -4.8), .3, .5)): sh.hatch(c, w, l, low)
    for row in (top, low): [sh.area([(x0, -5.7), (x1, -5.7), (x1, -6.9), (x0, -6.9)], row, color=c_, rough=.42, metal=.6, soft=16) for x0, x1, c_ in ((.1, 1.4, (.10, .105, .115)),)]; sh.area([(.2, -6.25), (1.3, -6.25), (1.3, -6.7), (.2, -6.7)], row, color=(.085, .10, .13), rough=.38, metal=.75, soft=7)
    sh.area([(1.30, 2.2), (1.6, 2.2), (1.66, 3.5), (1.24, 3.5)], top, tone=.72, soft=12)
    # fin and tailplane
    o, q = g.paintfin; o = [p[:2] for p in o]; sh.area(o, fr, color=lt); sh.area([(1.6, -3.5), (3.8, -4.5), (3.8, -7.5), (2.2, -7.5)], fr, color=dk, soft=9); L_, T_ = ln_(o[0], o[1]), (lambda h: -8.30 + (h / 3.52) * 1.46); f = lambda h: np.array((h, L_(h))); t = lambda h: np.array((h, T_(h)))
    [[sh.panel(p, fr) for p in r] for r in paint.cells(f, t, (.08, .3, .52, .72), (0, .7, 1.4, 2.1, 2.8, 3.45))]; edgeband(sh, o[0], o[1], .13, fr, **k); edgeband(sh, (3.52, -5.42), (3.52, -6.84), -.12, fr, **k); edgeband(sh, (0, -8.30), (3.52, -6.84), .11, fr, **k); sh.line(q, fr, 2.4, 1.6, .45, close=True); sh.area([(2.9, -5.6), (3.0, -5.6), (3.0, -6.6), (2.9, -6.6)], fr, tone=.8)
    o = [(2.26, -6.52), (3.23, -6.55), (4.80, -7.66), (4.76, -8.87), (3.1, -9.46), (2.2, -8.86)]; sh.area([(x * 1.02, z) for x, z in o], tr, color=lt); [[sh.panel(p, tr) for p in r] for r in paint.cells(lambda h: np.array((2.3 + h * 2.4, -6.6 - h * 1.0)), lambda h: np.array((2.3 + h * 2.4, -9.0 + abs(h - .4) * .5)), (.1, .4, .7, .92), (0, .3, .62, .95))]; [edgeband(sh, a, b, -.13, tr, **k) for a, b in zip(o[1:5], o[2:6])]
    return sh.finish(None)
def paint35(g, s, A, C):
    base, ed, pt = (.066, .063, .060), (.108, .105, .100), (.050, .048, .046); sh = paint.Sheet(g.z1, g.k, base, 11); top, low, fr, tr = s['rows']; k = dict(color=ed, rough=.44, metal=.15)                 # one dark grey with the lighter toothed tapes of its panels
    def tape(P, row, w=2.6): sh.area_line(P, row, w) if hasattr(sh, 'area_line') else sh.line(P, row, 1.4)
    LE = lambda v: np.array((2.47, -.16)) * (1 - v) + np.array((5.35, -1.93)) * v; TE = lambda v: np.array((2.02, -4.14)) * (1 - v) + np.array((5.35, -3.55)) * v
    for row in (top, low):
        for r in paint.cells(LE, TE, (.12, .32, .54, .78), (0, .16, .36, .56, .76, .96)): [sh.panel(q, row) for q in r]
        for a, b in zip((2.9, 2.0, 1.1, .2, -.8, -1.8, -2.8, -3.8, -4.8), (2.0, 1.1, .2, -.8, -1.8, -2.8, -3.8, -4.8, -5.7)):
            for x0, x1 in ((0, .46), (.46, 1.0), (1.0, 1.42), (1.42, 1.9)): sh.panel([(x0, a), (x1, a), (x1, b), (x0, b)], row, bolts=row == top or x0 > 1.05)
        for a, b in zip((7.3, 6.5, 5.6, 4.7, 3.8), (6.5, 5.6, 4.7, 3.8, 2.9)): sh.panel([(0 if row == low or a > 6.4 else .55, a), (1.1, a), (1.1, b), (0 if row == low or a > 6.4 else .55, b)], row)
        sh.area([(0, 7.9), (.5, 7.9), (.42, 6.75), (0, 6.6)], row, color=pt, rough=.5, metal=.05); T_ = [(x, 2.75 + .09 * (i % 2)) for i, x in enumerate(np.linspace(0, 1.75, 11))]; sh.area(T_ + [(1.75, 2.66), (0, 2.66)], row, **k); T_ = [(x, -3.35 + .09 * (i % 2)) for i, x in enumerate(np.linspace(0, 1.95, 13))]; sh.area(T_ + [(1.95, -3.44), (0, -3.44)], row, **k); T_ = [(x, .15 + .09 * (i % 2)) for i, x in enumerate(np.linspace(0, 1.8, 12))]; sh.area(T_ + [(1.8, .06), (0, .06)], row, **k) if row == top else None
        for x in (.98,): sh.area([(x, 2.7), (x + .05, 2.7), (x + .05, -5.6), (x, -5.6)], row, **k) if row == top else None
        for a, b, w in (((2.47, -.16), (5.35, -1.93), -.17), ((5.35, -1.93), (5.35, -3.08), -.14), ((5.35, -3.08), (5.04, -3.60), -.13), ((5.04, -3.60), (2.02, -4.14), -.14), ((1.58, 3.60), (1.72, 2.31), -.09), ((1.72, 2.31), (1.74, .71), -.07), ((1.74, .71), (2.47, -.16), -.09)): edgeband(sh, a, b, w, row, **k)
        n = [p[:2] for p in A.out if p[1] > 3.6]; [edgeband(sh, a, b, -.045, row, **k) for a, b in zip(n, n[1:])]
        for q in C.values(): sh.line(q, row, 2.4, 1.6, .45, close=True); sh.dots(np.array(q)[[3, 2]] + [0, .06], row, .06, 1.2, .8)
    edgeband(sh, (1.58, 3.60), (1.03, 3.16), .10, top, **k); cg = s['canopy']; sh.area([(x * 1.12 + .03, s['cz'] + (z - s['cz']) * 1.04) for x, z in cg], top, **k); sh.area(cg, top, color=(.045, .043, .041), rough=.5, metal=.15); sh.line(cg, top, 2.4, 1.5, .4)
    for q in (s['bay'][0], s['bay'][1], s['mg']['door'], s['ng']['door']): c = np.mean(q, 0); r = [tuple(c + (np.array(p) - c) * (1 + .11 / max(np.linalg.norm(np.array(p) - c), .2))) for p in q]; sh.area(r, low, **k)
    for q in (s['bay'][0], s['bay'][1], s['mg']['door'], s['ng']['door']): sh.area(q, low, color=base); sh.line(q, low, 2.6, 1.8, .38, close=True)
    q = s['gun']['door']; c = np.mean(q, 0); sh.area([tuple(c + (np.array(p) - c) * [1.7, 1.2]) for p in q], top, **k); sh.area(q, top, color=base); sh.line(q, top, 2.2, 1.5, .42, close=True)
    for c, w, l in (((.26, 1.6), .28, .4), ((.7, .7), .3, .44), ((.26, -.4), .3, .5), ((.72, -1.4), .34, .44), ((.3, -2.4), .34, .5), ((3.0, -1.6), .26, .3), ((3.9, -2.4), .24, .28), ((.26, 6.35), .2, .24)): sh.hatch(c, w, l, top)
    for c, w, l in (((.36, 6.2), .18, .3), ((.5, -1.7), .4, .5), ((.6, -2.9), .4, .5), ((1.3, -3.6), .3, .44), ((3.0, -1.9), .26, .3), ((3.8, -2.6), .24, .28), ((.3, -4.6), .3, .5)): sh.hatch(c, w, l, low)
    for row in (top, low): sh.area([(0, -5.0), (.7, -5.0), (.7, -5.8), (0, -5.8)], row, color=(.085, .095, .115), rough=.42, metal=.6, soft=12)
    o, q = g.paintfin; o = [p[:2] for p in o]; f = lambda h: np.array((h, -3.80 - h / 2.42 * 2.34)); t = lambda h: np.array((h, -6.23 - h / 2.42 * 1.22)); [[sh.panel(p, fr) for p in r] for r in paint.cells(f, t, (.1, .36, .6, .74), (0, .6, 1.2, 1.8, 2.35))]; edgeband(sh, o[0], o[1], .12, fr, **k); edgeband(sh, (2.42, -6.14), (2.42, -7.45), -.11, fr, **k); edgeband(sh, (0, -6.23), (2.42, -7.45), .10, fr, **k); sh.line(q, fr, 2.4, 1.6, .45, close=True)
    o = [(1.79, -5.40), (3.56, -6.42), (3.47, -7.82), (1.79, -7.60)]; [[sh.panel(p, tr) for p in r] for r in paint.cells(lambda h: np.array((1.8 + h * 1.7, -5.45 - h * .95)), lambda h: np.array((1.8 + h * 1.7, -7.6 - h * .2)), (.1, .4, .7, .92), (0, .32, .64, .95))]; [edgeband(sh, a, b, -.12, tr, **k) for a, b in zip(o, o[1:])]
    return sh.finish(None)
# ---------------------------------------------------------------- clips
def clips(g, s):
    m = g.m; Z = lambda t: 0 * np.asarray(t, float); w = lambda t, T, p=0.: np.sin(2 * np.pi * np.asarray(t, float) / T + p); from _tripo_kit import sm, hump, kick, vec, spin; G = m.grid; go = lambda n, T, d, **k: m.play(n, T, m.tracks(d), **k); f22_ = 'nozU.L' in m.bones; P = {}
    m.J['animations'] = []; rz = s['mg'].get('rz', 0.); cs = s['c_open']
    def two(n, a, ax=None, k=1):
        """the same turn on both sides about a hinge line given for the left"""
        a = np.asarray(a, float); return {f'{n}.L': dict(rot=a[:, None] * ax), f'{n}.R': dict(rot=a[:, None] * ax * [1, -1, -1])}
    def state(t, gear=0., bay=0., gun=0., can=0., el=0., ail=0., fl=0., lef=0., rud=0., noz=0., turn=0., hit=0., opn=0.):
        """gear, bay, gun, can: 0 shut or down .. 1 away or open; el: tails, back edge up; ail: left wing down; fl: flaps down; degrees"""
        q = lambda v: np.asarray(v, float) + Z(t); gear, bay, gun, can, el, ail, fl, lef, rud, noz = map(q, (gear, bay, gun, can, el, ail, fl, lef, rud, noz)); a = sm(gear, .05, .72); c = sm(gear, .66, 1.); b1, b2 = sm(bay, 0, .5), sm(bay, .42, 1.); d = {}
        for k, x in (('L', 1), ('R', -1)):
            d['bayO.' + k] = dict(rot=vec(Z(t), Z(t), 92 * x * b1)); d['bayI.' + k] = dict(rot=vec(Z(t), Z(t), -92 * x * b1)); d['rack.' + k] = dict(move=vec(Z(t), -s['drop'] * b2, Z(t))); d['mgdoor.' + k] = dict(rot=vec(Z(t), Z(t), s['mg']['open'] * x * (1 - c))); d['ngdoor.' + k] = dict(rot=vec(Z(t), Z(t), 86 * x * (1 - c))); d['gear.' + k] = dict(rot=vec(-90 * a, Z(t), rz * x * sm(a, 0, .8))); d['stab.' + k] = dict(rot=vec(el + .3 * x * ail * 0 - .3 * x * ail, Z(t), Z(t)))
        d['gear.N'] = dict(rot=vec(-s['ng']['fold'] * a, Z(t), Z(t))); d['canopy'] = dict(rot=vec(cs * can, Z(t), Z(t))); d['gundoor'] = dict(rot=vec(Z(t), Z(t), (84 if s['gun']['side'] == 'L' else -84) * gun * (1 if s['gun']['hinge'] == 'in' else -1)))
        d.update(two('lef', lef, g.hinge['lef'])); F = {}
        for n in s['flaps']: ax = g.hinge[n]; k = 1. if n == 'flap' else .6; r = 1. if n == 'ail' or len(s['flaps']) == 1 else .4; L, R = -fl * k - r * ail, -fl * k + r * ail; d[n + '.L'] = dict(rot=L[:, None] * ax); d[n + '.R'] = dict(rot=R[:, None] * ax * [1, -1, -1])
        ax = g.ax['rudder']; d['rudder.L'] = dict(rot=rud[:, None] * ax); d['rudder.R'] = dict(rot=rud[:, None] * ax * [-1, 1, 1])
        if f22_:
            for k in 'LR': d['nozU.' + k] = dict(rot=vec(noz + 3 * opn, Z(t), Z(t))); d['nozD.' + k] = dict(rot=vec(noz - 3 * opn, Z(t), Z(t)))
        else: o = 1 + .07 * q(opn); d.update({n: dict(scale=vec(o, o, 1 + Z(t))) for n in ('noz', 'noz.L', 'noz.R')})
        for n in m.bones: d.update({n: dict(rot=spin(s['fan'], 'z'))} if n.startswith('fan') and s.get('fan') else {})
        if 'extra' in s: d.update(s['extra'](g, t, dict(gear=gear, el=el, ail=ail, fl=fl, can=can)))
        return {k: v for k, v in d.items() if k in m.bones}
    fly = 2.4; body = lambda t, **k: k
    T = 10.; t = G(T); m.play('Display', T, {**m.tracks(state(t)), 'root': dict(rot=spin(1, 'y'))}, power=[(0, .0), (T, .0)])
    T = 8.; t = G(T); go('Idle', T, {**state(t, el=-3, fl=4), 'body': dict(move=vec(Z(t), .0008 * w(t, .125), Z(t)))},                  # parked, engines running: nothing flexes, sways or breathes (docs: SHIP-RULES.md);
       power=[(0, .15), (T, .15)], sound='engine')
    T = 7.; t = G(T); a = lambda p, q: hump(t, p, q, .35, .4); go('Control Check', T, state(t, el=18 * a(.2, 1.4) - 20 * a(1.4, 2.6), ail=22 * a(2.7, 3.8) - 22 * a(3.8, 4.9), rud=22 * a(4.8, 5.5) - 22 * a(5.5, 6.3), fl=28 * a(5.9, 6.95), lef=22 * a(5.9, 6.95), noz=14 * a(.2, 1.4) - 14 * a(1.4, 2.6)), loop=False, sound='servo', soundAt=.2, power=[(0, .15), (T, .15)])
    T = 7.; t = G(T); go('Canopy', T, state(t, can=hump(t, .4, 6.7, 2.2, 2.2), fl=0), loop=False, sound='servo', soundAt=.4, power=[(0, 0.), (T, 0.)])
    air = lambda t, y=0., z=0.: dict(root=dict(move=vec(.0 * t, fly + y + Z(t), z + Z(t))))
    T = 9.; t = G(T); u = sm(t, .6, 3.6) - sm(t, 4.9, 8.2); go('Landing Gear', T, {**state(t, gear=u, el=2, fl=18 * (1 - u), lef=10 * (1 - u)), 'root': dict(move=vec(.1 * w(t, 9), fly + .08 * w(t, 4.5), Z(t))), 'body': dict(rot=vec(-3 + .6 * w(t, 4.5), Z(t), 1.2 * w(t, 9)))}, loop=False, speed=60., sound='servo', soundAt=.6, power=[(0, .7), (T, .7)])
    T = 9.; t = G(T); b = np.where(t < 4.5, np.clip((t - .5) / 2.6, 0, 1), np.clip((8.5 - t) / 2.6, 0, 1)); go('Weapons Bay', T, {**state(t, gear=1., bay=b, el=1.5), 'root': dict(move=vec(.1 * w(t, 9), fly + .5 + .08 * w(t, 4.5), Z(t))), 'body': dict(rot=vec(-1 + .5 * w(t, 4.5), Z(t), 4 * w(t, 9)))}, loop=False, speed=80., sound='servo', soundAt=.5, power=[(0, .9), (T, .9)])
    T = 5.2; t = G(T); sh = [.95 + .055 * k for k in range(22)] + [3.0 + .055 * k for k in range(18)]; on = hump(t, .35, 4.7, .35, .4); r = hump(t, .55, 4.6, .4, .6); sk = (hump(t, .92, 2.25, .05, .1) + hump(t, 2.97, 4.05, .05, .1)) * w(t, .06); turn = np.cumsum(r) / max(np.cumsum(r)[-1], 1e-9)
    go('Fire Gun', T, {**state(t, gear=1., gun=on, el=2 + 2 * hump(t, 2.0, 3.4)), 'gun': dict(rot=spin(lambda q: 14 * np.interp(q, t, turn), 'z')), 'flash': dict(move=m.pops(sh, .028), scale=lambda q: np.full((len(q), 3), .3)), 'root': dict(move=vec(.02 * sk, fly + .1 * w(t, T), -.03 * np.abs(sk))), 'body': dict(rot=vec(1.5 * hump(t, .5, 4.6, .8, .8) + .12 * sk, 4 * hump(t, 2.1, 4.8, .8, .9), .15 * sk + 5 * hump(t, 2.1, 4.8, .8, .9)))}, loop=False, speed=110., sound='shot', soundAt=.95, power=[(0, 1), (T, 1)])
    T = 8.; t = G(T); go('Cruise', T, {**state(t, gear=1., el=1.5 + 2.5 * w(t, 4, .4), ail=6 * w(t, 8, 1.7), noz=2 * w(t, 4), opn=.4), 'root': dict(move=vec(.4 * w(t, 8, .5), fly + .18 * w(t, 4), Z(t))), 'body': dict(rot=vec(-2 + 1.2 * w(t, 4, .8), 2 * w(t, 8, 1.2), 13 * w(t, 8)))}, speed=90., power=[(0, 1), (4, 1.2), (8, 1)], sound='jet')
    T = 8.; t = G(T); up = sm(t, 2.0, 6.0); pt = 10 * hump(t, 1.6, 6.6, 1.1, 1.9) + 2 * sm(t, 5.4, 8); k = lambda q: 16 * np.clip(q / 3.2, 0, 1) ** 1.6; go('Take Off', T, {**state(t, gear=sm(t, 3.6, 6.4), el=16 * hump(t, 1.4, 4, .5, 1.) + 1.5 * up, fl=20 * (1 - sm(t, 4.6, 6.8)), lef=14 * (1 - sm(t, 4.6, 6.8)), noz=10 * hump(t, 1.4, 4., .5, 1.), opn=hump(t, .3, 7, .6, 1)), 'root': dict(move=vec(Z(t), fly * up, Z(t))), 'body': dict(rot=vec(-pt, Z(t), 1.2 * w(t, 3) * up), move=vec(Z(t), .015 * w(t, .3) * (1 - sm(t, 1.4, 2.2)) + np.sin(np.radians(pt)) * 2.3, Z(t))), **{x: dict(rot=spin(k, 'x')) for x in ('wheel.L', 'wheel.R', 'wheel.N')}}, loop=False, speed=60., power=[(0, .3), (.8, 2.2), (6, 2.2), (8, 1.1)], sound='jet', soundAt=.3)
    T = 4.6; t = G(T); roll = 360 * sm(t, .7, 3.8); h = hump(t, .1, 4.5, .5, .8); go('Barrel Roll', T, {**state(t, gear=1., el=6 * h, ail=-20 * hump(t, .5, 3.2, .3, .5) + 14 * hump(t, 3.2, 4., .25, .4), noz=6 * h, opn=h), 'root': dict(move=vec(1.1 * np.sin(np.radians(roll)), fly + 3.6 * hump(t, .2, 4.5, .9, .9) + .5 * (1 - np.cos(np.radians(roll))), Z(t))), 'body': dict(rot=vec(-2 - 5 * h, Z(t), roll))}, loop=False, speed=110., power=[(0, 1), (.6, 2.2), (3.6, 1.8), (4.6, 1)], sound='jet', soundAt=.2)
    m.order('Idle', 'Control Check', 'Canopy', 'Landing Gear', 'Weapons Bay', 'Fire Gun', 'Take Off', 'Cruise', 'Barrel Roll', 'Display'); m.check()
def bays(z0, z1, a, b, c, d=.07): return [*saw((a, z1), (b, z1), 2, d), *saw((b, z0), (a, z0), 2, d)], [*saw((b, z1), (c, z1), 2, d), *saw((c, z0), (b, z0), 2, d)]
_c22, _c35 = [(0, 7.02), (.20, 6.84), (.36, 6.48), (.465, 6.0), (.52, 5.4), (.54, 4.9), (.52, 4.4), (.44, 3.95), (.27, 3.62), (0, 3.5)], [(0, 6.16), (.20, 6.02), (.345, 5.7), (.44, 5.25), (.505, 4.75), (.53, 4.3), (.51, 3.85), (.43, 3.45), (.26, 3.17), (0, 3.06)]
r3 = lambda P: [(round(float(a), 4), round(float(b), 4)) for a, b in P]
SPEC = {
 'f22': dict(tpl='v102_f22raptor_single', id='v109_f22_remodel', key='V109_F22_REMODEL_GLB_DEFLATE_B64', z1=9.5, k=215.2, rows=(6, 1512, 3018, (2562, -3300)), lipx=.72, z_x=7.2, lip=[(.72, 3.95), (1.55, 3.42), (2.17, 3.55)], te=((3.24, -6.31), (6.42, -5.17)), te_z=-5.7, le_z=-1.56, flaps=dict(flap=(3.34, 4.84, 1.0), ail=(4.90, 6.34, .74)), lef=(2.95, 6.70, .42), canopy=_c22, cz=5.25, c_hinge=3.52, c_open=-38, tint=[.92, .74, .42], floor=2.14, seat=(2.42, 4.72), tub=.47, panel=(2.98, 5.80), cowl=.55, screens='four', hud=1,
    bay=tuple(map(r3, bays(-.72, 3.0, .07, .54, 1.02))), bays=(-.72, 3.0, .07, .54, 1.02), bay_y=1.98, store_x=(.31, .79), store_y=1.66, store_l=3.45, drop=.46, duct=(1.50, 1.90, 1.7, .40, .34), mg=dict(door=r3([(1.2, -2.66), (1.2, -.28), *saw((1.2, -.28), (2.0, -.28), 2, .07)[1:], (2.0, -2.66), *saw((2.0, -2.66), (1.2, -2.66), 2, .07)[1:-1]]), roof=2.42, pivot=(1.5, 1.97, -2.36), axle=(1.72, .45, -2.36), r=.45, w=.32, off=.22, leg=.075, brace=(1.5, 1.93, -2.62), open=84), ng=dict(door=r3([(0, 3.78), (.30, 3.78), (.30, 5.96), (0, 5.96)]), roof=2.11, pivot=(0, 1.80, 4.12), axle=(0, .32, 4.05), r=.32, w=.20, leg=.062, brace=(0, 1.76, 3.90), fold=92.7),
    gun=dict(side='R', door=r3([(1.38, 1.30), (1.55, 1.30), (1.55, 2.05), (1.38, 2.05)]), hinge='in', n=6, r=.042), rest=rest22, paint=paint22),
 'f35': dict(tpl='v104_f35a_single', id='v110_f35_remodel', key='V110_F35_REMODEL_GLB_DEFLATE_B64', edge=.15, z1=7.88, k=258., rows=(6, 1392, 2780, 2971), lipx=.72, z_x=4.9, lip=[(.72, 2.88), (1.30, 2.95), (1.58, 3.60)], te=((2.02, -4.14), (5.04, -3.60)), te_z=-3.87, le_z=-1.05, flaps=dict(flap=(2.14, 4.72, .74)), lef=(2.62, 5.20, .36), canopy=_c35, cz=4.6, c_hinge=6.12, c_open=42, tint=[.80, .74, .62], floor=2.20, seat=(2.40, 4.16), tub=.45, panel=(2.76, 5.12), cowl=.42, screens='wide', hud=0, pk=.90, bow=5.02,
    bay=tuple(map(r3, bays(-1.05, 2.4, .10, .52, 1.02))), bays=(-1.05, 2.4, .10, .52, 1.02), bay_y=1.86, store_x=(.32, .80), store_y=1.52, store_l=3.2, drop=.44, duct=(1.20, 1.90, 1.3, .30, .28), mg=dict(door=r3([(1.12, -2.48), (1.12, -.16), *saw((1.12, -.16), (1.66, -.16), 2, .06)[1:], (1.66, -2.48), *saw((1.66, -2.48), (1.12, -2.48), 2, .06)[1:-1]]), roof=2.17, pivot=(1.32, 1.80, -2.2), axle=(1.95, .41, -2.2), r=.41, w=.28, off=.20, leg=.075, brace=(1.33, 1.76, -2.42), open=78, rz=-19.), ng=dict(door=r3([(0, 3.62), (.29, 3.62), (.29, 5.88), (0, 5.88)]), roof=2.17, pivot=(0, 1.86, 3.95), axle=(0, .31, 3.90), r=.31, w=.20, leg=.060, brace=(0, 1.82, 3.74), fold=91.8),
    gun=dict(side='L', door=r3([(1.14, 1.55), (1.31, 1.55), (1.31, 2.25), (1.14, 2.25)]), hinge='in', n=4, r=.036), rest=rest35, paint=paint35)}
TAIL = dict(f22=tail22, f35=tail35)
if __name__ == '__main__':
    av = sys.argv[1:]; o = av[av.index('--out') + 1] if '--out' in av else ROOT
    for n in [a for a in av if a in SPEC] or SPEC: print(n); assemble(n, o)
