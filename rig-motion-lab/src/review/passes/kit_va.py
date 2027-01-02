"""Shared helpers of the vehiclesA passes: textured lofts, wings, nozzles, intakes, gear, skinned straight from the reference
sheet that every vNNN model already carries as its texture (five views on one 1280 x 752 page, nose to the left).
All outlines are given in sheet pixels, so the shape and its texture always match and no backdrop can bleed in."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from sculpt import *
from scipy.interpolate import PchipInterpolator as Pchip
DARK = (.012, .012, .013); STEEL = (.16, .155, .15); GUN = (.045, .046, .05); RUB = (.018, .018, .019); BURNT = (.12, .095, .075); CHROME = (.45, .46, .48)
class Snap:
    """Frozen copy of some parts to shoot rays at while new parts are being added."""
    def __init__(g, m, s): g.T = np.vstack([p['A']['POSITION'][p['F'][k[p['F']].all(1)]] for p, k in zip(m.P, s)])
    def ray(g, o, d):
        r = g._ray(o, d)                                 # a ray that slips through a crack between two panels tries again beside it
        for j in ((.004, .003, .005), (-.006, -.004, .003), (.012, -.01, -.012), (-.02, .02, .018), (.03, -.03, .03)):
            if r is None: r = g._ray(np.asarray(o, float) + np.array(j) * (np.abs(unit(d)) < .5), d)
        return r
    def _ray(g, o, d):
        o = np.asarray(o, float); d = unit(d); a, e1, e2 = g.T[:, 0], g.T[:, 1] - g.T[:, 0], g.T[:, 2] - g.T[:, 0]; h = np.cross(d, e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-14; iv = 1 / np.where(ok, det, 1); t0 = o - a; u = (t0 * h).sum(1) * iv; q = np.cross(t0, e1); v = (q @ d) * iv; t = (e2 * q).sum(1) * iv; ok &= (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-9); return o + d * t[ok].min() if ok.any() else None
class Kit:
    def __init__(k, mid, L, wipe=True, **views):
        """views: side=dict(n=nose px, t=tail px, g=ground row), top/bottom=dict(n, t, c=centre row, fold), front/rear=dict(c=centre col, g=ground row, k=px per m)."""
        k.m = m = Model(mid); k.door = (.1, .1, .1); k.L = L; k.V = views; k.id = mid; a = m.image('base', 0); k.H = a.shape[0]; k.src = a[-752:].copy() if k.H > 752 else a.copy()
        for n, v in views.items(): v.setdefault('k', abs(v['t'] - v['n']) / L if 't' in v else views['side']['k'])
        k.good = {n: np.zeros((752, 1280), np.uint8) for n in views}
        k.tmpl = {p['mat']: p for p in m.P}
        if wipe: m.P = []
        for p in m.P:                                    # whatever stays keeps its texels: the page is cut to the clean half
            if k.H > 752 and 'TEXCOORD_0' in p['A']: v = p['A']['TEXCOORD_0'][:, 1] * k.H; p['A']['TEXCOORD_0'][:, 1] = np.where(v >= 720, v - 720, v) / 752
    def glass(k, color=(.4, .43, .47)):
        """Index of the textured glass material; made from the paint when the model has none."""
        M = k.m.J['materials']; i = next((i for i, x in enumerate(M) if 'glass' in x.get('name', '')), None)
        if i is None: x = json.loads(json.dumps(M[0])); x['name'] = 'MAT_V02_glass'; M.append(x); i = len(M) - 1
        k.m.material(i, rough=.05, metal=.1, color=color); return i
    # sheet <-> model
    def z(k, u, view='side'): v = k.V[view]; return k.L / 2 - (np.asarray(u, float) - v['n']) / v['k']
    def y(k, r, view='side'): v = k.V[view]; return (v['g'] - np.asarray(r, float)) / v['k']
    def u(k, z, view='side'): v = k.V[view]; return v['n'] + (k.L / 2 - np.asarray(z)) * v['k']
    def px(k, P, view):
        v = k.V[view]; x, y, z = P.T; s = v['k']
        if view == 'side': return np.c_[v['n'] + (k.L / 2 - z) * s, v['g'] - y * s]
        if view in ('top', 'bottom'):
            x = np.abs(x) * v['fold'] if v.get('fold') else x; return np.c_[v['n'] + (k.L / 2 - z) * s, v['c'] + x * s * (1 if view == 'top' else -1)]
        return np.c_[v['c'] + (x if view == 'front' else -x) * s, v['g'] - y * s]
    def skin(k, V, F, view=None, mat=0, up=.6, end=.93, use=None, angle=40, color=None, bone='body', mirror=False, mark=True, shift=(0, 0), soft=True, warp=None, cols=0):
        """Add a mesh to the textured hull. view: one view for all faces, or None: chosen by the smooth normal of each face. shift: texel offset. warp: fn(texels) -> texels."""
        if mirror:
            k.skin(V, F, view, mat, up, end, use, angle, color, bone, False, mark, shift, soft, warp, cols); return k.skin(np.asarray(V) * [-1, 1, 1], np.asarray(F)[:, ::-1], view, mat, up, end, use, angle, color, bone, False, mark, shift, soft, warp, cols)
        m = k.m; V = np.asarray(V, float); F = np.asarray(F, np.int64); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ok = np.linalg.norm(fn, axis=1) > (-1 if cols else 1e-12); F, fn = F[ok], fn[ok]
        n = unit(fn)
        if soft: N = np.zeros_like(V); [np.add.at(N, F[:, i], fn) for i in range(3)]; N = unit(N); n = unit(N[F].sum(1) * .7 + n)
        names = [w for w in ('side', 'top', 'bottom', 'front', 'rear') if w in k.V and (use is None or w in use)]
        if view: ch = np.full(len(F), 0); names = [view]
        else:
            sc = {'side': np.abs(n[:, 0]) * up / max((1 - up * up) ** .5, 1e-3), 'top': n[:, 1], 'bottom': -n[:, 1], 'front': np.where(n[:, 2] > end, 2, -9), 'rear': np.where(n[:, 2] < -end, 2, -9)}; Q = np.array([sc[w] for w in names])
            fz, cols = cols < 0, abs(cols)
            if cols:                                     # a loft: one view per strip along the hull, so the seams run straight
                from scipy.ndimage import uniform_filter1d; e = len(Q[0]) // (2 * cols) * 2 * cols; q = Q[:, :e].reshape(len(Q), -1, 2, cols).mean(2); q = uniform_filter1d(q, 1 if fz else max(q.shape[1] * 2 // 3, 1), axis=1, mode='nearest'); K = np.repeat(q[:, :, None], 2, 2).reshape(len(Q), e); K[[w in ('front', 'rear') for w in names]] = Q[[w in ('front', 'rear') for w in names], :e]; Q[:, :e] = K
            ch = np.argmax(Q, 0)
        i = next((i for i, p in enumerate(m.P) if p['mat'] == mat and not p.get('new')), None)
        if i is None: t = k.tmpl.get(mat) or k.tmpl[0]; i = len(m.P); m.P.append(dict(t, mat=mat, pi=t['pi'] if mat in k.tmpl else None, A={a: np.zeros((0, x.shape[1]), x.dtype) for a, x in t['A'].items()}, F=np.zeros((0, 3), np.int64)))
        p = m.P[i]
        for c, w in enumerate(names):
            f = F[ch == c]
            if not len(f): continue
            used, g = np.unique(f, return_inverse=True); P = V[used]; q = k.px(P, w) + shift; q = warp(q) if warp else q; uv = q / [1280, 752]
            if mark:
                for t in q[g.reshape(-1, 3)].round().astype(np.int32): cv2.fillConvexPoly(k.good[w], t, 1)
            nv = len(P); A = dict(POSITION=P, NORMAL=np.tile([0, 1., 0], (nv, 1)), TEXCOORD_0=uv); col = np.ones((nv, 4))
            if color is not None: col[:, :3] = np.broadcast_to(np.asarray(color, float), (len(V), 3))[used]
            A['COLOR_0'] = col; j = np.zeros((nv, 4), np.uint8); j[:, 0] = m.bones.index(bone); wt = np.zeros((nv, 4)); wt[:, 0] = 1; A['JOINTS_0'] = j; A['WEIGHTS_0'] = wt
            for a in p['A']:
                if a not in A: raise KeyError(a)
                d = p['A'][a].shape[1]; A[a] = A[a][:, :d]
            if not len(p['F']): p['A'] = {a: A[a] for a in p['A']}; p['F'] = g.reshape(-1, 3); 
            else: n0 = len(p['A']['POSITION']); p['A'] = {a: np.vstack([p['A'][a], A[a]]) for a in p['A']}; p['F'] = np.vstack([p['F'], g.reshape(-1, 3) + n0])
        k._todo = getattr(k, '_todo', []); k._todo.append((mat, V, angle)); return V, F
    # ---- shapes
    @staticmethod
    def rings(R, seg, a0=0.0):
        """R rows: z, halfwidth, top, bottom, exponent, mid (0..1 height of the widest line), x centre."""
        th = np.arange(seg) * 2 * np.pi / seg + a0; c, s = np.cos(th), np.sin(th); V = []
        for z, w, t, b, e, mi, x in R:
            ym = b + (t - b) * mi; X = x + w * np.sign(c) * np.abs(c) ** (2 / e); Y = ym + np.where(s > 0, t - ym, ym - b) * np.sign(s) * np.abs(s) ** (2 / e); V.append(np.c_[X, Y, np.full(seg, z)])
        return np.array(V)
    @staticmethod
    def stitch(V, cap0=True, cap1=True):
        """Quads between rings running from the nose (+Z) to the tail; caps as fans."""
        n, s = V.shape[:2]; i = np.arange(s); j = (i + 1) % s; F = []
        for a in range(n - 1): p, q = a * s, (a + 1) * s; F += [np.stack([p + i, q + j, p + j], 1), np.stack([p + i, q + i, q + j], 1)]
        P = [V.reshape(-1, 3)]; o = n * s
        if cap0: P.append(V[0].mean(0)[None]); F.append(np.stack([0 * i + o, i, j], 1)); o += 1
        if cap1: P.append(V[-1].mean(0)[None]); q = (n - 1) * s; F.append(np.stack([0 * i + o, q + j, q + i], 1))
        return np.vstack(P), np.vstack(F)
    def rows(k, T, n=44, ex=2.3, mid=.5, x=0.0, plan='top'):
        """T rows in pixels: side u, top row, bottom row, half width (plan px) [, exponent, mid, x px]. Smooth curves through them."""
        T = [list(t) + [ex, mid, x][len(t) - 4:] if len(t) < 7 else list(t) for t in T]; T = np.array(T, float); z = k.z(T[:, 0]); R = np.c_[z, T[:, 3] / k.V[plan]['k'], k.y(T[:, 1]), k.y(T[:, 2]), T[:, 4], T[:, 5], T[:, 6] / k.V[plan]['k']]
        s = -z; q = np.linspace(0, 1, n); q = s[0] + (s[-1] - s[0]) * (q + .35 * (np.where(q < .5, 2 * q * q, 1 - 2 * (1 - q) ** 2) - q)); q = np.unique(np.r_[q, s]); return np.c_[-q, Pchip(s, R[:, 1:])(q)]
    def loft(k, T, n=44, seg=44, ex=2.3, mid=.5, x=0.0, plan='top', caps=(True, True), px=True, **kw):
        R = k.rows(T, n, ex, mid, x, plan) if px else np.array(T, float); V, F = k.stitch(k.rings(R, seg), *caps); k.last = R; kw.setdefault('cols', seg); return k.skin(V, F, **kw)
    def foil(k, secs, nd=(0, 1, 0), nc=11, tip=True, camber=0.0, **kw):
        """Wing / fin through sections (LE xyz, TE xyz, thickness m): real aerofoil, round leading edge, closed tip."""
        S = [(np.array(a, float), np.array(b, float), t) for a, b, t in secs]; nd = np.asarray(nd, float)
        if tip:
            a, b, t = S[-1]; d = unit((a + b) / 2 - (S[-2][0] + S[-2][1]) / 2); c = np.linalg.norm(a - b); S[-1] = (a, b, t); S.append((a + d * t * .35 + (b - a) * .02, b + d * t * .35 + (a - b) * .01, t * .55)); S.append((a + d * t * .5 + (b - a) * .05, b + d * t * .5 + (a - b) * .03, t * .08))
        c = (1 - np.cos(np.linspace(0, np.pi, nc))) / 2; yt = 5 * (.2969 * np.sqrt(c) - .126 * c - .3516 * c ** 2 + .2843 * c ** 3 - .1015 * c ** 4); yt[-1] = .06; yt[0] = 0; R = []
        for a, b, t in S:
            up = a + (b - a) * c[:, None] + nd * (yt * t)[:, None]; dn = a + (b - a) * c[:, None] - nd * (yt * t)[:, None]; R.append(np.vstack([up[::-1], dn[1:]]))
        R = np.array(R); V, F = k.stitch(R); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); cen = V.mean(0)
        if ((V[F].mean(1) - cen) * fn).sum() < 0: F = F[:, ::-1]
        kw.setdefault('up', 1e-3); kw.setdefault('end', 9); kw.setdefault('soft', False); return k.skin(V, F, **kw)
    def wing(k, le, te, yz, th, both=True, view='top', nseg=8, **kw):
        """Planform in plan pixels: le / te = [(rows from the centre line, u), ...]; yz = [(rows, height m), ...]; th = (root, tip) thickness m."""
        s = k.V[view]['k']; le, te, yz = (np.array(q, float) for q in (le, te, yz)); X = np.unique(np.r_[np.linspace(le[0, 0], le[-1, 0], nseg), le[:, 0], te[:, 0][(te[:, 0] > le[0, 0]) & (te[:, 0] < le[-1, 0])]]); S = []
        for x in X:
            f = (x - X[0]) / (X[-1] - X[0]); y = np.interp(x, yz[:, 0], yz[:, 1]); S.append(([x / s, y, k.z(np.interp(x, le[:, 0], le[:, 1]), view)], [x / s, y, k.z(np.interp(x, te[:, 0], te[:, 1]), view)], th[0] + (th[1] - th[0]) * f))
        kw.setdefault('use', ('top', 'bottom')); return k.foil(S, mirror=both, **kw)
    def fin(k, le, te, x0, x1, th, both=False, nseg=6, **kw):
        """Upright fin in side pixels: le / te = [(row, u), ...] from the root up; x from x0 (root) to x1 (tip) metres."""
        le, te = (np.array(sorted(q, reverse=True), float) for q in (le, te)); r = np.linspace(le[0, 0], le[-1, 0], nseg); r = np.unique(np.r_[r, le[:, 0]])[::-1]; S = []
        for v in r:
            f = (r[0] - v) / (r[0] - r[-1]); x = x0 + (x1 - x0) * f; S.append(([x, k.y(v), k.z(np.interp(-v, -le[:, 0], le[:, 1]))], [x, k.y(v), k.z(np.interp(-v, -te[:, 0], te[:, 1]))], th[0] + (th[1] - th[0]) * f))
        d = np.array([S[-1][0][0] - S[0][0][0], S[-1][0][1] - S[0][0][1], 0]); nd = unit([d[1], -d[0], 0]); return k.foil(S, nd=nd, view='side', mirror=both, **kw)
    def hull(k, T, n=46, wall=.09, bow=None, **kw):
        """Boat hull from pixel rows: side u, keel, chine and sheer rows, half widths at chine and sheer (plan px), deck row. Bulwark with an inside, deck inside it."""
        T = np.array(T, float); z = k.z(T[:, 0]); s = k.V['top']['k']; R = Pchip(-z, np.c_[k.y(T[:, 1]), k.y(T[:, 2]), k.y(T[:, 3]), T[:, 4] / s, T[:, 5] / s, k.y(T[:, 6])]); q = np.unique(np.r_[np.linspace(-z[0], -z[-1], n), np.linspace(-z[0], -z[0] + (z[0] - z[-1]) * .15, 9), -z]); V = []; k.hr = R
        for a in q:
            K, C, S, wc, ws, D = R(a); D = min(D, S - .02); w = max(ws - wall, .02); i = [[0, K], [wc * .5, K + (C - K) * .42], [wc, C], [wc + (ws - wc) * .45, C + (S - C) * .3], [wc + (ws - wc) * .8, C + (S - C) * .64], [ws, S - .03], [ws - .01, S], [w, S], [w, S - .03], [w * .985, D], [w * .5, D], [0, D + .015]]
            V.append([[x, y, -a] for x, y in i] + [[-x, y, -a] for x, y in i[-2:0:-1]])
        V, F = k.stitch(np.array(V)); kw.setdefault('up', .7); kw.setdefault('soft', False); return k.skin(V, F, **kw)
    def at(k, u): q = k.hr(-float(k.z(u))); return dict(keel=q[0], chine=q[1], sheer=q[2], wc=q[3], ws=q[4], deck=q[5])
    def rail(k, P, h, r=.022, col=(.42, .27, .02), posts=None, bars=2, mirror=False, close=False):
        """Railing over the foot line P: posts, top bar and lower bars."""
        P = np.array(P, float); P = np.vstack([P, P[:1]]) if close else P
        for b in range(bars): k.m.tube(P + [0, h * (b + 1) / bars, 0], r, 8, mirror=mirror, color=col, rough=.45, metal=.4)
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        for q in np.linspace(0, t[-1], posts or max(int(t[-1] / .55), 1) + 1): p = np.array([np.interp(q, t, P[:, i]) for i in range(3)]); k.m.cyl(p - [0, .03, 0], p + [0, h, 0], r * 1.05, segs=8, mirror=mirror, color=col, rough=.45, metal=.4)
    def window(k, at, w, h, rot=None, mirror=False, frame=(.03, .03, .032), col=(.03, .045, .05), th=.06, bar=.05):
        """Glass pane in a raised frame facing +Z at `at` (turn it with rot)."""
        R = np.eye(3) if rot is None else np.asarray(rot); at = np.array(at, float); k.m.box(at, [w, h, th * .5], bev=.01, rot=R, mirror=mirror, color=col, rough=.05, metal=.35, wear=0)
        for d, sz in (([0, h / 2, 0], [w + bar, bar, th]), ([0, -h / 2, 0], [w + bar, bar, th]), ([w / 2, 0, 0], [bar, h, th]), ([-w / 2, 0, 0], [bar, h, th])): k.m.box(at + R @ np.array(d), sz, bev=.012, rot=R, mirror=mirror, color=frame, rough=.5, metal=.4)
    def reskin(k, parts, **kw):
        """Existing parts (their numbers) get the clean page's texture back, projected by the direction each face looks."""
        m = k.m; s = m.sel(parts=parts); VV, FF, o = [], [], 0
        for p, q in zip(m.P, s):
            f = p['F'][q[p['F']].all(1)]
            if not len(f): continue
            w = p['w']; X = np.zeros((w.max() + 1, 3)); X[w] = p['A']['POSITION']; u, g = np.unique(w[f], return_inverse=True); VV.append(X[u]); FF.append(g.reshape(-1, 3) + o); o += len(u)
        m.delete(s); m.P = [p for p in m.P if len(p['F'])]; return k.skin(np.vstack(VV), np.vstack(FF), **kw)
    def pane(k, poly, axis, sign, hull, off=.006, sag=0.0, col=(.012, .016, .018), frame=(.012, .012, .013), fr=.012, mirror=False, step=.05, rough=.04, metal=.3, glow=None, flat=None):
        """Window laid over the body: poly in the plane across `axis` (two model coordinates), found by rays from the `sign` side; glass skin with a seal round it."""
        a = 'xyz'.index(axis); oth = [i for i in range(3) if i != a]; P = np.array(poly, float); P = np.vstack([P, P[:1]]); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(int(t[-1] / step), 12); q = np.arange(n) * t[-1] / n; P = np.c_[np.interp(q, t, P[:, 0]), np.interp(q, t, P[:, 1])]; c = P.mean(0); d = np.zeros(3); d[a] = -sign
        def hit(p): o = np.zeros(3); o[oth] = p; o[a] = sign * 60; return hull.ray(o, d)
        rings = []; last = None
        for f in (1, .92, .78, .6, .4, .2):
            r = []
            for p in P: h = hit(c + (p - c) * f); h = h if h is not None else last; last = h if h is not None else last; r.append(h)
            r = np.array([x if x is not None else last for x in r]); r[:, a] = np.median(np.stack([r[:, a], np.roll(r[:, a], 1), np.roll(r[:, a], -1)]), 0) + sign * (off + sag * (1 - f * f)); rings.append(r)
        if flat is not None:                             # a plane through the rim instead of the dents under it
            r = rings[0]; A = np.c_[np.ones(n), r[:, oth]]; q = np.ones(n, bool)
            for _ in range(6): w = np.linalg.lstsq(A[q], r[q, a], rcond=None)[0]; e = (r[:, a] - A @ w) * sign; q = e > np.percentile(e, 45)
            for r in rings: r[:, a] = np.c_[np.ones(n), r[:, oth]] @ w + sign * flat
        V = np.vstack(rings + [rings[-1].mean(0)[None]]); i = np.arange(n); j = (i + 1) % n; F = []
        for b in range(5): F += [np.stack([b * n + i, b * n + j, (b + 1) * n + j], 1), np.stack([b * n + i, (b + 1) * n + j, (b + 1) * n + i], 1)]
        F = np.vstack(F + [np.stack([5 * n + i, 5 * n + j, 0 * i + 6 * n], 1)]); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])[:, a].sum() * sign; F = F if fn > 0 else F[:, ::-1]; k._two(V, F, np.broadcast_to(np.array(col, float), (len(V), 3)), mirror, dict(rough=rough, metal=metal, wear=0, angle=60, glow=glow))
        if fr: L = np.vstack([rings[0], rings[0][:2]]); k.m.tube(L, fr, 8, mirror=mirror, color=frame, rough=.55, metal=.2)
        return rings[0]
    # ---- armour
    def sect(k, S, **kw):
        """Plated hull from half sections: S = [(side u, [(x m, row), ...] from the bottom centre round to the top centre), ...]; straight plates, hard edges."""
        V = [[[x, float(k.y(r)), float(k.z(u))] for x, r in p] + [[-x, float(k.y(r)), float(k.z(u))] for x, r in p[-2:0:-1]] for u, p in S]; V, F = k.stitch(np.array(V)); kw.setdefault('up', .62); kw.setdefault('soft', False); kw.setdefault('cols', -(len(V) - 2) // len(S) if 0 else -(2 * len(S[0][1]) - 2)); return k.skin(V, F, **kw)
    def slab(k, poly, x0, x1, bev=.02, mirror=True, view='side', **kw):
        """Plate cut from a side outline (u, row) between x0 (inside) and x1 (outside), bevelled outer rim."""
        P = np.array([[0, k.y(r), k.z(u)] for u, r in poly], float); c = P.mean(0); a = np.cross(P - c, np.roll(P, -1, 0) - c).sum(0)[0]; P = P if a > 0 else P[::-1]; n = len(P); I = P + unit(c - P) * bev * 1.6; V = np.vstack([P + [x0, 0, 0], P + [x1 - bev, 0, 0], I + [x1, 0, 0], [c + [x1, 0, 0]], [c + [x0, 0, 0]]]); i = np.arange(n); j = (i + 1) % n; F = []
        for q in range(2): F += [np.stack([q * n + i, q * n + j, (q + 1) * n + j], 1), np.stack([q * n + i, (q + 1) * n + j, (q + 1) * n + i], 1)]
        F += [np.stack([2 * n + i, 2 * n + j, 0 * i + 3 * n], 1), np.stack([j, i, 0 * i + 3 * n + 1], 1)]; return k.skin(V, np.vstack(F), view=view, mirror=mirror, soft=False, **kw)
    def boxes(k, L, mirror=False, **kw):
        """Many plain boxes in one go: L = [(centre, size, 3x3 or None), ...]."""
        c = np.array([[a, b, d] for a in (-.5, .5) for b in (-.5, .5) for d in (-.5, .5)]); f = np.array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]); V = []; F = []
        for i, (o, sz, R) in enumerate(L): V.append((c * sz) @ (np.eye(3) if R is None else np.asarray(R)).T + o); F.append(f + 8 * i)
        V, F = np.vstack(V), np.vstack(F); kw.setdefault('color', GUN); kw.setdefault('angle', 20); k.m._put(V, F, mirror, kw)
    def track(k, x, w, C, t=.09, pitch=.15, col=(.05, .043, .036)):
        """Link track round the wheels C = [(z, y, r), ...] with sag-free runs: shoes, grousers, guide horns; both sides."""
        from scipy.spatial import ConvexHull
        P = np.vstack([np.c_[z + (r + t / 2) * np.cos(a), y + (r + t / 2) * np.sin(a)] for z, y, r in C for a in [np.linspace(0, 2 * np.pi, 48, endpoint=False)]]); P = P[ConvexHull(P).vertices]; P = np.vstack([P, P[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = int(round(d[-1] / pitch)); q = np.arange(n) * d[-1] / n; f = lambda s: np.c_[np.interp(s % d[-1], d, P[:, 0]), np.interp(s % d[-1], d, P[:, 1])]; A, B = f(q - pitch * .3), f(q + pitch * .3); M = (A + B) / 2; T = unit(B - A); L, G = [], []
        for (z, y), (tz, ty) in zip(M, T):
            R = np.array([[1, 0, 0], [0, tz, ty], [0, -ty, tz]]); up = R @ [0, 1., 0]; s = -1 if up @ [0, y - np.mean(M[:, 1]), z - np.mean(M[:, 0])] < 0 else 1; o = np.array([x, y, z]); L.append((o, [w, t * .5, d[-1] / n * .9], R)); G.append((o + up * s * t * .42, [w * .96, t * .42, d[-1] / n * .3], R)); G += [(o + up * s * t * .3 + [w * q_, 0, 0], [w * .1, t * .5, d[-1] / n * .75], R) for q_ in (-.42, .42)]; G.append((o - up * s * t * .75, [w * .1, t * 1.3, d[-1] / n * .4], R)); L.append((o, [w * 1.04, t * .28, d[-1] / n * .25], R))
        k.boxes(L, True, color=col, rough=.75, metal=.35, wear=.4); k.boxes(G, True, color=np.array(col) * 1.35, rough=.7, metal=.4, wear=.4)
    def road(k, u, r_, r, x0, x1, teeth=0, shift=(0, 0)):
        """Road wheel at side pixel (u, row), radius r px: rubber rim, dished disc wearing its own photo, hub; teeth > 0: a sprocket."""
        z, y = float(k.z(u)), float(k.y(r_)); R = r / k.V['side']['k']; w = x1 - x0; n = 36; th = np.arange(n) * 2 * np.pi / n; pr = [(x0, .3), (x0, .96), (x0 + w * .12, 1), (x1 - w * .12, 1), (x1, .96), (x1, .8), (x1 - w * .2, .76), (x1 - w * .28, .4), (x1 - w * .05, .32), (x1 + w * .06, .24), (x1 + w * .08, .02)]; V = np.array([np.c_[np.full(n, a), y + R * b * np.sin(th), z - R * b * np.cos(th)] for a, b in pr]); V_, F = k.stitch(V)
        fn = np.cross(V_[F[:, 1]] - V_[F[:, 0]], V_[F[:, 2]] - V_[F[:, 0]]); F = F if (fn * (V_[F].mean(1) - [(x0 + x1) / 2, y, z])).sum() > 0 else F[:, ::-1]; k.skin(V_, F, view='side', mirror=True, soft=False, shift=shift)
        for q in range(10): a = q * np.pi / 5; k.m.cyl([x1 - w * .06, y + R * .3 * np.sin(a), z + R * .3 * np.cos(a)], [x1 + w * .01, y + R * .3 * np.sin(a), z + R * .3 * np.cos(a)], R * .035, segs=6, bev=0, mirror=True, color=STEEL) if not q % 2 else None
        if teeth: k.boxes([([(x0 + x1) / 2 + o * w * .36, y + (R * 1.02) * np.sin(a), z + (R * 1.02) * np.cos(a)], [w * .14, R * .22, R * .14], rotm('x', -np.degrees(a) + 90)) for a in np.arange(teeth) * 2 * np.pi / teeth for o in (-1, 1)], True, color=STEEL, rough=.5, metal=.7)
    def barrel(k, y, z0, z1, r, x=0, brake=None, sleeve=None, evac=None, col=(.2, .15, .09), rings=5, tex=False):
        """Gun barrel from z0 (mantlet) forward to z1: stepped tube, sleeves, evacuator, muzzle or brake, deep bore."""
        L = z1 - z0; f = lambda q: q; pr = [(0, r * 1.45), (.06, r * 1.45), (.07, r * 1.18)]
        for i in range(rings): a = .1 + i * (.78 / rings); b = a + .78 / rings; q = r * (1.12 - .14 * i / rings); pr += [(a, q), (b - .014, q * .985), (b - .012, q * 1.07), (b - .002, q * 1.07)]
        pr += [(.9, r * .95), (.985, r * .93), (.987, r * 1.06), (1, r * 1.02), (.999, r * .62), (.9, r * .58), (.88, r * .02)] if not brake else [(.9, r * .95), (.905, r * brake), (.925, r * brake), (.928, r * .98), (.945, r * .98), (.948, r * brake), (.968, r * brake), (.97, r), (.982, r), (.984, r * brake), (1, r * brake * .97), (.999, r * .62), (.9, r * .58), (.88, r * .02)]
        k.m.lathe([x, y, z0], [x, y, z1], pr, 32, color=col, rough=.5, metal=.35, wear=.35)
        if evac: k.m.lathe([x, y, z0 + L * (evac - .07)], [x, y, z0 + L * (evac + .07)], [(0, r * 1.0), (.12, r * 1.4), (.88, r * 1.4), (1, r * 1.0)], 32, color=col, rough=.5, metal=.35, wear=.3)
    def mgun(k, at, L=1.2, col=GUN, mirror=False):
        x, y, z = at; k.m.box([x, y, z], [.13, .17, L * .5], bev=.025, color=col, metal=.7, rough=.4); k.m.lathe([x, y + .02, z + L * .22], [x, y + .02, z + L * .85], [(0, .05), (.3, .05), (.31, .03), (.88, .028), (.9, .042), (1, .04)], 14, color=col, metal=.8, rough=.35); k.m.box([x + .16, y - .03, z + .02], [.17, .2, .26], bev=.02, color=(.06, .065, .04), rough=.6, metal=.2); k.m.box([x, y - .17, z], [.09, .2, .12], color=col); k.m.box([x, y + .12, z - L * .1], [.05, .06, .2], color=col)
    def hatch(k, at, r, col, th=.09, scopes=7, lid=True):
        x, y, z = at; k.m.lathe([x, y - .05, z], [x, y + th, z], [(0, r * 1.12), (.45, r * 1.12), (.55, r * 1.02), (.95, r), (1, r * .94)], 32, color=col, rough=.6, metal=.25); lid and k.m.lathe([x, y + th * .9, z], [x, y + th * 1.6, z], [(0, r * .8), (.6, r * .8), (1, r * .7)], 28, color=np.array(col) * 1.1, rough=.6, metal=.25)
        k.boxes([([x + r * .98 * np.cos(a), y + th * .9, z + r * .98 * np.sin(a)], [r * .26, th * 1.1, r * .2], rotm('y', -np.degrees(a) + 90)) for a in np.linspace(0, 2 * np.pi, scopes, endpoint=False)], color=np.array(col) * .75, rough=.55, metal=.3); lid and k.m.tube([[x - r * .3, y + th * 1.5, z], [x - r * .3, y + th * 2.3, z], [x + r * .3, y + th * 2.3, z], [x + r * .3, y + th * 1.5, z]], .018, 6, color=GUN)
    def smoke(k, at, n=4, col=(.1, .09, .06), r=.055, up=35, out=40):
        x, y, z = at; d = np.array([np.sin(np.radians(out)), np.tan(np.radians(up)), np.cos(np.radians(out))]); d = unit(d); s = unit(np.cross(d, [0, 1, 0])); k.m.box([x, y, z], [.1, .16, r * 2.6 * n], bev=.02, mirror=True, rot=rotm('y', out - 90), color=col)
        for i in range(n): o = np.array([x, y, z]) + s * (i - (n - 1) / 2) * r * 2.5; k.m.lathe(o - d * .02, o + d * .26, [(0, r), (.9, r), (1, r * .95), (.98, r * .75), (.5, r * .7)], 14, mirror=True, color=col, rough=.5, metal=.4)
    def lamp(k, at, r=.1, col=(.1, .1, .08), mirror=True, guard=True):
        x, y, z = at; k.m.lathe([x, y, z - r * 1.4], [x, y, z + r * .3], [(0, r * .5), (.25, r * .95), (.9, r), (1, r * .96), (.93, r * .84)], 20, mirror=mirror, color=col, rough=.5, metal=.4); k.m.cyl([x, y, z + r * .02], [x, y, z + r * .16], r * .86, mirror=mirror, color=(.72, .72, .66), rough=.08, metal=.35, wear=0)
        if guard: [k.m.tube([[x + o, y - r * 1.3, z], [x + o, y - r * .9, z + r * .7], [x + o, y + r * .9, z + r * .7], [x + o, y + r * 1.3, z]], .014, 6, mirror=mirror, color=GUN) for o in (-r * .5, r * .5)]
    def hook(k, at, r=.09, mirror=True, back=False):
        x, y, z = at; s = -1 if back else 1; k.m.box([x, y, z], [r * 1.6, r * 1.8, r * .8], bev=.02, mirror=mirror, color=GUN); k.m.tube([[x + r * .7 * np.cos(a), y - r * .9 + r * 1.1 * np.sin(a), z + s * r * .5] for a in np.linspace(0, 2 * np.pi, 15)], r * .24, 8, mirror=mirror, color=(.14, .13, .12), metal=.6)
    # ---- plain hardware
    def ring_part(k, R, seg=40, col=None, mirror=False, x=None, **kw):
        """Closed skin through rings (z, w, top, bottom, e, mid, x) in metres; col: one colour per ring."""
        R = np.array(R, float); V = k.rings(R, seg); P, F = k.stitch(V); C = np.vstack([np.repeat(np.array(col, float), seg, 0), col[0], col[-1]]) if col is not None else (.1, .1, .1); kw.setdefault('wear', .1); kw.setdefault('angle', 38); k._two(P, F, C, mirror, kw)
    def _two(k, P, F, C, mirror, kw):
        k.m.add(P, F, color=C, **kw)
        if mirror: k.m.add(P * [-1, 1, 1], F[:, ::-1], color=C, **kw)
    def nozzle(k, x, y, z0, z1, r0, r1, petals=20, mirror=False, col=BURNT, glow=None, depth=None, ry=1.0):
        """Petalled exhaust from z0 (front) back to z1, with a deep dark throat, flame holder and optional glow disc."""
        k.noz = getattr(k, 'noz', []) + [(s * x, y, z1, r1) for s in ((1, -1) if mirror and x else (1,))]; seg = petals * 4; th = np.arange(seg) * 2 * np.pi / seg; g = np.where(np.arange(seg) % 4 == 0, 1.0, 0.0); L = z0 - z1; depth = depth or L * .8; R = []; C = []; c = np.array(col)
        for f, r, gr, cc in ((0, r0 * .96, 0, .6), (.06, r0, 0, .8), (.2, r0 * 1.0, 0, .7), (.22, r0 * .965, .02, .5), (.5, r0 + (r1 - r0) * .55, .05, 1.0), (.52, (r0 + (r1 - r0) * .55) * 1.02, .05, .7), (.97, r1, .06, 1.25), (1, r1 * .97, .05, .9)): R.append((z0 - L * f, r, gr)); C.append(c * cc)
        for f, r, cc in ((0, r1 * .9, .5), (.35, r1 * .84, .25), (.75, r1 * .8, .12), (1, r1 * .78, .1)): R.append((z1 + depth * f, r, .03)); C.append(np.array(DARK) * .8 + c * cc * .3)
        V = np.array([np.c_[x + r * (1 - gr * g) * np.cos(th), y + ry * r * (1 - gr * g) * np.sin(th), np.full(seg, z)] for z, r, gr in R]); P, F = k.stitch(V); CC = np.vstack([np.repeat(np.array(C), seg, 0), C[0], C[-1]]); k._two(P, F, CC, mirror, dict(rough=.42, metal=.8, angle=30, wear=.2))
        for s in ((1, -1) if mirror and abs(x) > 1e-6 else (1,)):
            zc = z1 + depth * .96
            for rr in (.35, .6): k.m.lathe([s * x, y, zc - depth * .1], [s * x, y, zc - depth * .02], [(0, r1 * (rr - .05)), (.5, r1 * rr), (1, r1 * (rr - .05))], 24, color=STEEL, rough=.5, metal=.8)
            for a in range(6): t = a * np.pi / 3; d = np.array([np.cos(t), ry * np.sin(t), 0]); k.m.tube([np.array([s * x, y, zc - depth * .06]) + d * r1 * .08, np.array([s * x, y, zc - depth * .06]) + d * r1 * .76], r1 * .035, 6, color=STEEL, rough=.5, metal=.8)
            if glow is not None: k.m.cyl([s * x, y, zc - depth * .015], [s * x, y, zc + .002], r1 * .74, color=(1, 1, 1), glow=glow, wear=0)
    def intake(k, x, y, z, w, h, e=6, depth=.9, lip=.06, col=GUN, mirror=False, fan=False, rake=0.0):
        """Open mouth facing +Z: lip, dark tunnel, back wall (fan blades with fan=True). w, h: half sizes of the opening's outside. rake: top set forward (m)."""
        R = [(z - .12, w * .99, y + h * .99, y - h * .99, e, .5, x), (z + .02, w, y + h, y - h, e, .5, x), (z + .05, w - lip * .4, y + h - lip * .4, y - h + lip * .4, e, .5, x), (z + .03, w - lip, y + h - lip, y - h + lip, e, .5, x), (z - depth, (w - lip) * .92, y + (h - lip) * .92, y - (h - lip) * .92, e, .5, x)]
        C = [col, col, np.array(col) * 1.6, DARK, np.array(DARK) * .5]; V = k.rings(np.array(R, float), 44); V[..., 2] += rake * ((V[..., 1] - y) / h) * np.array([0, 1, 1, 1, 0])[:, None]; P, F = k.stitch(V, False); CC = np.vstack([np.repeat(np.array(C, float), 44, 0), C[-1]]); k._two(P, F, CC, mirror, dict(rough=.55, metal=.4, wear=.1))
        if fan: [k.fan(s * x, y, z - depth * .75, min(w, h) - lip) for s in ((1, -1) if mirror else (1,))]
    def fan(k, x, y, z, r, n=18, axis='z', col=STEEL):
        c = np.array([x, y, z], float); B = np.eye(3) if axis == 'z' else np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float).T; V = []; F = []
        for i in range(n):
            a = i * 2 * np.pi / n
            for q, (rr, tw) in enumerate(((.2, .5), (.98, .16))):
                for da, dz in ((-tw * .5, -.05 * r), (tw * .5, .06 * r)): V.append([r * rr * np.cos(a + da * (.6 if q else 1)), r * rr * np.sin(a + da * (.6 if q else 1)), dz])
            o = 4 * i; F += [[o, o + 1, o + 3], [o, o + 3, o + 2], [o, o + 3, o + 1], [o, o + 2, o + 3]]
        k.m.add(np.array(V) @ B.T + c, F, color=col, rough=.35, metal=.85); d = B @ np.array([0, 0, 1.]); k.m.lathe(c - d * r * .1, c + d * r * .4, [(0, r * .24), (.4, r * .22), (.8, r * .12), (1, r * .02)], 20, color=np.array(col) * 1.4, rough=.35, metal=.8)
    def gear(k, x, ytop, z, r, w, mirror=False, lean=0.0, twin=False, door=True, y0=0.0):
        """Landing gear standing on y0: tyre, rim, oleo leg, drag brace, scissor link, door."""
        for s in ((1, -1) if mirror and x else (1,)):
            X = s * x; ax = [X + s * lean, y0 + r, z]
            for o in ((-w * .75, w * .75) if twin else (0,)): k.wheel(ax[0] + o, ax[1], z, r, w)
            leg = ax[0] - (0 if twin else s * (w * .95) if x else 0); hub = [leg, y0 + r, z]; top = [X - (0 if twin else s * w * .5 if x else 0), ytop, z]
            if not x and not twin: [k.m.box([q * w * .75, y0 + r * 1.35, z], [w * .16, r * .95, r * .3], color=STEEL, rough=.4, metal=.7) for q in (-1, 1)]; hub = [0, y0 + r * 1.85, z]; k.m.cyl([-w * .85, y0 + r, z], [w * .85, y0 + r, z], r * .12, color=CHROME); k.m.box([0, y0 + r * 1.85, z], [w * 1.7, r * .2, r * .32], color=STEEL, rough=.4, metal=.7)
            else: k.m.cyl([ax[0] - s * w * (1.1 if not twin else 1.2), y0 + r, z], [ax[0] + s * w * (.55 if not twin else 1.2), y0 + r, z], r * .13, color=CHROME, metal=.9, rough=.25)
            q = np.array(hub) * .45 + np.array(top) * .55; k.m.cyl(hub, q + 0, r * .12, color=CHROME, metal=.95, rough=.18); k.m.cyl(q, top, r * .2, color=(.3, .31, .32), metal=.5, rough=.4); k.m.cyl([q[0], q[1] - r * .08, q[2]], q + [0, r * .1, 0], r * .25, color=STEEL)
            k.m.tube([q + [0, r * .2, 0], [top[0], ytop, z + r * 1.6]], r * .09, 8, color=STEEL, metal=.6); k.m.tube([hub, [hub[0], (hub[1] + q[1]) / 2, z - r * .42], q], r * .06, 6, color=STEEL, metal=.6)
            if door: k.m.box([X + s * (w * .9 if x else w * 1.5), ytop - r * .55, z], [.035, r * 1.3, r * 1.9], rot=rotm('z', s * 12), color=k.door, rough=.6, metal=.2)
    def wheel(k, x, y, z, r, w, rim=(.3, .3, .3), segs=30):
        h = w / 2; k.m.lathe([x - h, y, z], [x + h, y, z], [(0, r * .6), (.02, r * .84), (.14, r * .96), (.3, r), (.36, r * .985), (.42, r), (.58, r), (.64, r * .985), (.7, r), (.86, r * .96), (.98, r * .84), (1, r * .6)], segs, color=RUB, rough=.92, metal=0, wear=.15)
        for s in (-1, 1): k.m.lathe([x + s * h * .55, y, z], [x + s * h * 1.03, y, z], [(0, r * .64), (.85, r * .63), (.95, r * .58), (.75, r * .5), (.6, r * .3), (.95, r * .24), (1, r * .1)], 24, color=rim, rough=.4, metal=.7)
        for a in range(6): t = a * np.pi / 3; [k.m.cyl([x + s * h * .8, y + r * .4 * np.sin(t), z + r * .4 * np.cos(t)], [x + s * h * .95, y + r * .4 * np.sin(t), z + r * .4 * np.cos(t)], r * .05, segs=8, color=STEEL) for s in (-1, 1)]
    def store(k, x, y, z, L, r, kind='missile', mirror=True, col=(.32, .33, .34), nose=(.1, .1, .1), band=None):
        """Under-wing display store centred at x, y, z: a slim rocket with fins, a round bomb or a drop tank."""
        for s in ((1, -1) if mirror else (1,)):
            a, b = [s * x, y, z - L / 2], [s * x, y, z + L / 2]
            if kind == 'missile':
                k.m.lathe(a, b, [(0, r * .8), (.01, r), (.8, r), (.805, r * .97), (.83, r), (.9, r * .8), (.97, r * .4), (1, r * .05)], 16, color=col, rough=.45, metal=.35); fins = ((.05, .16, 2.3), (.7, .1, 1.7))
            elif kind == 'bomb': k.m.lathe(a, b, [(0, r * .55), (.18, r * .62), (.4, r * .98), (.6, r), (.85, r * .7), (.97, r * .25), (1, r * .1)], 20, color=col, rough=.6, metal=.2); fins = ((.02, .2, 1.35),)
            else: k.m.lathe(a, b, [(0, r * .05), (.08, r * .4), (.25, r * .85), (.4, r), (.6, r), (.78, r * .82), (.92, r * .4), (1, r * .04)], 24, color=col, rough=.45, metal=.35); fins = ((.04, .14, 1.3),)
            if band is not None: k.m.cyl([s * x, y, z + L * .22], [s * x, y, z + L * .27], r * 1.012, bev=0, color=band, rough=.5, metal=.2, segs=24)
            for f0, fl, rr in fins:
                for q in range(4):
                    t = np.pi / 4 + q * np.pi / 2; d = np.array([np.cos(t), np.sin(t), 0]); o = np.array([s * x, y, z - L / 2 + L * f0]); k.m.plate([o + d * r * .4, o + d * r * rr, o + d * r * rr + [0, 0, L * fl * .45], o + d * r * .7 + [0, 0, L * fl]], r * .12, color=np.array(col) * .8, rough=.5, metal=.4)
    def pylon(k, x, y0, y1, z0, z1, w=.09, col=(.2, .2, .2), mirror=True):
        for s in ((1, -1) if mirror else (1,)):
            P = [[s * x, y1, z0], [s * x, y0, z0 - (z0 - z1) * .22], [s * x, y0, z1 + (z0 - z1) * .12], [s * x, y1, z1]]; k.m.plate(P, w, color=col, rough=.5, metal=.4)
    def vent(k, at, w, l, n=5, rot=None, col=GUN, mirror=False):
        """Louvred vent lying in the XZ plane at `at` (rot turns it)."""
        R = np.eye(3) if rot is None else np.asarray(rot); at = np.array(at, float)
        for s in ((1, -1) if mirror else (1,)):
            M = np.diag([s, 1, 1]); RR = M @ R @ M; A = at * [s, 1, 1]; k.m.box(A, [w, .05, l], rot=RR, color=DARK, rough=.8, metal=.2)
            for i in range(n): k.m.box(A + RR @ np.array([0, .03, -l / 2 + l * (i + .5) / n]), [w * .94, .02, l / n * .62], rot=RR @ rotm('x', 28), color=col, rough=.5, metal=.5)
    def tail(k, R=None, end=-1, col=(.05, .05, .055), out=.004, th=.12, mirror=False, ribs=0):
        """Dark bulkhead with a stepped rim over the flat end of a loft (its rows R)."""
        z, w, t, b, e, mi, x = (k.last if R is None else np.array(R, float))[end]; d = -1 if end else 1; c = b + (t - b) * mi; f = lambda q, o: (z + d * o, w * q, c + (t - c) * q, c - (c - b) * q, e, mi, x)
        S = [f(1.012, -.02), f(1.012, out), f(.93, th * .5), f(.9, th * .18), f(.55, th * .15)]; S = S if d < 0 else S[::-1]; k.ring_part(S, 40, [col, np.array(col) * 1.5, np.array(col) * 1.2, np.array(col) * .5, np.array(col) * .6][:: 1 if d < 0 else -1], mirror, rough=.55, metal=.5)
        for i in range(ribs): q = (i + .5) / ribs * 1.5 - .75; [k.m.box([s * x, c + (t - b) / 2 * q, z + d * th * .1], [w * 1.3, (t - b) / ribs * .3, th * .5], color=GUN) for s in ((1, -1) if mirror else (1,))]
    def frame(k, z, R=None, r=.03, a=(0, 180), col=GUN, mirror=False, n=22):
        """Rib over a loft (its rows R) at station z between angles a (degrees, 90 = top)."""
        R = k.last if R is None else R; o = np.argsort(R[:, 0]); q = np.array([np.interp(z, R[o, 0], R[o, i]) for i in range(R.shape[1])]); th = np.radians(np.linspace(*a, n)); c, s = np.cos(th), np.sin(th); _, w, t, b, e, mi, x = q; ym = b + (t - b) * mi
        P = np.c_[x + w * np.sign(c) * np.abs(c) ** (2 / e), ym + np.where(s > 0, t - ym, ym - b) * np.sign(s) * np.abs(s) ** (2 / e), np.full(n, z)]; k.m.tube(P, r, 8, color=col, rough=.45, metal=.5)
    # ---- finish
    def texture(k, scale=2, erode=3, pale=None, sharp=.7, q=82, nk=1.0, gain=1.0, grain=2.0, keep=(), extra=None, soft=9, flat=0.0, fs=28):
        """Clean page: only texels under the shapes stay, the backdrop takes the colours beside them; larger, sharper, own normal and height maps."""
        a = k.src.astype(np.float32); L = a.mean(2); S = a.max(2) - a.min(2); ok = np.zeros(L.shape, np.uint8)
        for n, g in k.good.items(): ok |= g if n in keep else cv2.erode(cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), np.ones((2 * erode + 1,) * 2, np.uint8), borderValue=0)
        if pale is not None: d = cv2.GaussianBlur(np.abs(cv2.Laplacian(cv2.GaussianBlur(L, (0, 0), 1), cv2.CV_32F)), (0, 0), 2.5); bad = (L > pale) & (S < 30) & (d < soft); bad = cv2.dilate(cv2.morphologyEx(bad.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), np.ones((5, 5), np.uint8)); ok &= 1 - bad
        if extra is not None: ok = extra(ok)
        k.ok = ok; w = ok.astype(np.float32); c = a * w[..., None]; lv = []
        while min(w.shape) > 3: lv.append((c, w)); c, w = cv2.pyrDown(c), cv2.pyrDown(w)
        f = c / np.maximum(w, 1e-6)[..., None]
        for c, w in reversed(lv): t = np.clip(w * 4, 0, 1)[..., None]; f = c / np.maximum(w, 1e-6)[..., None] * t + cv2.resize(f, w.shape[::-1]) * (1 - t)
        A = np.where(ok[..., None] > 0, a, f); A = np.clip(((A / 255) ** 1.0) * 255 * gain, 0, 255).astype(np.float32); G = A.mean(2); h = G - cv2.GaussianBlur(G, (0, 0), 3.5); h = np.clip(h, -26, 14); h[ok == 0] = 0; h = cv2.GaussianBlur(h, (0, 0), .7)
        B = cv2.resize(A, None, fx=scale, fy=scale, interpolation=cv2.INTER_LANCZOS4); B += sharp * (B - cv2.GaussianBlur(B, (0, 0), 1.3 * scale)); rs = np.random.RandomState(5); g = cv2.GaussianBlur(rs.randn(*B.shape[:2]).astype(np.float32), (0, 0), .8) * 2; B *= (1 + grain / 100 * g)[..., None]
        k.m.set_image('base', B, 0, q); gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8, cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8; N = unit(np.dstack([-gx * .09 * nk, gy * .09 * nk, np.ones_like(gx)])); k.m.set_image('normal', ((N * .5 + .5) * 255)[..., ::-1], 0, 88); k.m.set_image('height', np.repeat((190 + h * 1.5)[..., None], 3, 2), 0, 70)
        if any('emissiveTexture' in M for M in k.m.J['materials']):
            for M in k.m.J['materials']:
                if 'emissiveTexture' in M: del M['emissiveTexture']; M.pop('emissiveFactor', None); M.get('extensions', {}).pop('KHR_materials_emissive_strength', None)
    def save(k, normals=True):
        m = k.m
        if normals:                                      # smooth over texture seams, one pass per textured primitive
            m._lab(); m.normals([np.full(len(p['A']['POSITION']), not p.get('new')) for p in m.P], getattr(k, 'crease', 40))
        lo = min(p['A']['POSITION'][np.unique(p['F']), 1].min() for p in m.P if len(p['F']))
        for p in m.P: p['A']['POSITION'][:, 1] -= lo
        if getattr(k, 'noz', None) and os.path.isdir('/tmp/rv/vA'): open('/tmp/rv/vA/fx_%s.json' % k.id, 'w').write(json.dumps([dict(type='thruster', at=[round(float(a), 3), round(float(b - lo), 3), round(float(c), 3)], dir=[0, 0, -1], r=round(float(r) * .8, 3), len=round(float(r) * 5, 3), color=getattr(k, 'fxcol', [1.0, .62, .25])) for a, b, c, r in k.noz]))
        m.P = [p for p in m.P if len(p['F'])]
        for p in m.P:                                    # half-millimetre grid: same shape, far smaller file
            p['A']['POSITION'] = np.round(p['A']['POSITION'] * 2048) / 2048
            if 'TEXCOORD_0' in p['A']: p['A']['TEXCOORD_0'] = np.round(p['A']['TEXCOORD_0'] * 8192) / 8192
            if 'COLOR_0' in p['A']: p['A']['COLOR_0'] = np.round(p['A']['COLOR_0'] * 64) / 64
        import sculpt; u = sculpt.unit; sculpt.unit = lambda v: np.round(u(v) * 512) / 512      # normals on a 1/512 grid as well
        try: m.save()
        finally: sculpt.unit = u
