"""An aircraft as two height fields over its plan: the skin seen from above and from below, measured off a template model, then laid new.
Template -> maps(): highest and lowest point every centimetre -> clean() (both halves evened, gear and fins bridged) -> Air: the plan is cut along real lines (doors, flaps, canopy) and
filled with triangles, small where the shape bends; every region becomes a part of its own with a rim, so doors, flaps and canopy open on true edges. Normals come from the field itself.
One 4096 picture for the whole skin: plan view, left half used for both sides."""
import sys, os, numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); sys.path[:0] = [os.path.join(ROOT, 'src', 'review', 'passes_anim'), os.path.join(ROOT, 'src', 'review')]
from scipy.spatial import Delaunay, cKDTree
from scipy import ndimage
S, X0, Z0, NX, NZ = .01, -8., -10., 1600, 2000
unit = lambda v: np.asarray(v, float) / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def maps(P):
    """P: triangles n x 3 x 3 -> highest and lowest y over the plan"""
    P = P.astype(np.float32); U = np.full((NZ, NX), -9., np.float32); L = np.full((NZ, NX), 99., np.float32); a = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2; n = np.clip(np.ceil(a / (S * S) * 3).astype(int), 1, None); rng = np.random.default_rng(0)
    for k in range(0, len(P), 20000):
        r = np.repeat(np.arange(k, min(k + 20000, len(P))), n[k:k + 20000]); u, v = rng.random((2, len(r))).astype(np.float32); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; q = P[r, 0] + (P[r, 1] - P[r, 0]) * u[:, None] + (P[r, 2] - P[r, 0]) * v[:, None]; ix = ((q[:, 0] - X0) / S).astype(int); iz = ((q[:, 2] - Z0) / S).astype(int); np.maximum.at(U, (iz, ix), q[:, 1]); np.minimum.at(L, (iz, ix), q[:, 1])
    return U, L
gx = lambda x: (np.asarray(x, float) - X0) / S - .5
gz = lambda z: (np.asarray(z, float) - Z0) / S - .5
class Field:
    def __init__(f, H): f.H = H.astype(np.float32); q = cv2.GaussianBlur(f.H, (0, 0), 1.6); f.gz, f.gx = [v / S for v in np.gradient(q)]
    def at(f, M, x, z): return ndimage.map_coordinates(M, [np.atleast_1d(gz(z)), np.atleast_1d(gx(x))], order=1, mode='nearest')
    def __call__(f, x, z): return f.at(f.H, x, z)
    def normal(f, x, z, up=1): return unit(np.stack([-f.at(f.gx, x, z) * up, np.full(np.shape(np.atleast_1d(x)), up, float), -f.at(f.gz, x, z) * up], 1)) * 1.
class Rounded(Field):
    """middle surface M and half thickness h, closed toward the sharp edges by the exact distance to them (a grid alone would leave steps along slanted edges)"""
    def __init__(f, M, h, sg, sharp, edge, grid): Field.__init__(f, grid); f.M, f.h, f.sg, f.sharp, f.edge = M.astype(np.float32), h.astype(np.float32), sg, sharp, edge
    def __call__(f, x, z):
        x, z = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float)); x, z = np.broadcast_arrays(x, z); d = np.full(x.shape, 9.); X = np.abs(x)
        for a, b in f.sharp: t = b - a; q = np.clip(((X - a[0]) * t[0] + (z - a[1]) * t[1]) / (t @ t), 0, 1); d = np.minimum(d, np.hypot(X - a[0] - q * t[0], z - a[1] - q * t[1]))
        return f.at(f.M, x, z) + f.sg * np.maximum(f.at(f.h, x, z) * np.clip(d / f.edge, 0, 1) ** .55, .006)
def clean(H, ok, sg):
    """no gaps, both halves the same, small bumps gone, edges kept"""
    lab = ndimage.distance_transform_edt(~ok, return_distances=False, return_indices=True); H = H[tuple(lab)]; H = cv2.medianBlur(H.astype(np.float32), 5); a, b = ok, ok[:, ::-1]; F = H[:, ::-1]; H = np.where(ok & ok[:, ::-1], (H + F) / 2, np.where(ok, H, np.where(ok[:, ::-1], F, (H + F) / 2))); return H.astype(np.float32)
def soften(H, k=3, c=.035, s=7, g=2.): 
    H = H.astype(np.float32)
    for _ in range(k): H = cv2.bilateralFilter(H, 0, c, s)
    return cv2.GaussianBlur(H, (0, 0), g)
def flow(H, sz, xm, z0, z1, soft=.35):
    """evened along the flight direction only (sz metres), for |x| < xm between two stations: long clean curves, sections untouched"""
    G = cv2.GaussianBlur(H.astype(np.float32), (1, 0) if False else (1, int(sz / S * 6) | 1), 1e-3, sigmaY=sz / S); x = np.abs((np.arange(NX) + .5) * S + X0)[None]; z = ((np.arange(NZ) + .5) * S + Z0)[:, None]; q = lambda a: np.clip(a, 0, 1); w = q((xm - x) / soft) * q((z - z0) / soft) * q((z1 - z) / soft); w = w * w * (3 - 2 * w); return (H * (1 - w) + G * w).astype(np.float32)
def rows(z0, z1): return int(round((z0 - Z0) / S)), int(round((z1 - Z0) / S))
def cols(x0, x1): return int(round((x0 - X0) / S)), int(round((x1 - X0) / S))
def bridge_z(H, z0, z1, xm, x0=0., soft=0.):
    """|x| in x0..xm between two stations: straight from one section to the other (gear, doors and wells in between vanish)"""
    a, b = rows(z0, z1); t = np.linspace(0, 1, b - a)[:, None]; r = H[a - 3:a + 3].mean(0) * (1 - t) + H[b - 3:b + 3].mean(0) * t; x = np.abs((np.arange(NX) + .5) * S + X0); k = (x <= xm) & (x >= x0); w = np.clip((xm - x) / soft, 0, 1) if soft else np.ones(NX); w = (w * w * (3 - 2 * w))[None]; H[a:b, k] = (H[a:b] * (1 - w) + r * w)[:, k]; return H
def bridge_x(H, x0, x1, z0, z1):
    a, b = rows(z0, z1); 
    for sg in (1, -1):
        i, j = cols(*sorted((x0 * sg, x1 * sg))); t = np.linspace(0, 1, j - i)[None]; H[a:b, i:j] = H[a:b, i - 3:i].mean(1, keepdims=True) * (1 - t) + H[a:b, j:j + 3].mean(1, keepdims=True) * t
    return H
def inside(P, poly):
    x, y = P[..., 0], P[..., 1]; q = np.array(poly, float); o = np.zeros(x.shape, bool)
    for a, b in zip(q, np.roll(q, -1, 0)): o ^= ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] + 1e-15) + a[0])
    return o
def offset(a, b, d):
    """the line a-b moved d to its left"""
    a, b = np.asarray(a, float), np.asarray(b, float); t = unit(b - a); n = np.array([-t[1], t[0]]); return a + n * d, b + n * d
def saw(a, b, n, d):
    """a line with n teeth of depth d (stealth door edges); ends stay"""
    a, b = np.asarray(a, float), np.asarray(b, float); t = unit(b - a); m = np.array([-t[1], t[0]]); return [tuple(a + (b - a) * k / (2 * n) + m * (d if k % 2 else 0)) for k in range(2 * n + 1)]
class Air:
    """half the aircraft, x >= 0. outline: [(x, z, kind)]: kind of the edge that starts there: 's' sharp, 'c' closed by a wall, 'o' open (intake), 'm' the middle line"""
    def __init__(g, U, L, outline, tol=.006, edge=.07):
        g.out = [(float(a), float(b)) for a, b, _ in outline]; g.kind = [k for *_, k in outline]; g.edge = edge; g.sharp = [(np.array(g.out[i]), np.array(g.out[(i + 1) % len(g.out)])) for i, k in enumerate(g.kind) if k in 'so']; g.tol = tol; g.set(U, L); g.regions = {'top': {}, 'low': {}}; g.lines = {'top': [], 'low': []}; g.alt = {}
    def set(g, U, L):
        x, z = np.meshgrid((np.arange(NX) + .5) * S + X0, (np.arange(NZ) + .5) * S + Z0); d = np.full(x.shape, 9., np.float32); X = np.abs(x)
        for a, b in g.sharp: t = b - a; q = np.clip(((X - a[0]) * t[0] + (z - a[1]) * t[1]) / (t @ t), 0, 1); d = np.minimum(d, np.hypot(X - a[0] - q * t[0], z - a[1] - q * t[1]))
        out = ~inside(np.dstack([X, z]), g.out); d = np.where(out, 0, d); f = np.clip(d / g.edge, 0, 1) ** .55; M = (U + L) / 2; h = np.maximum((U - L) / 2, .012); deep = out | ((d < .03) if g.sharp else out); lab = ndimage.distance_transform_edt(deep, return_distances=False, return_indices=True); q = lambda A: A[tuple(lab)]; M, h = cv2.GaussianBlur(q(M).astype(np.float32), (0, 0), 1.2), cv2.GaussianBlur(q(h).astype(np.float32), (0, 0), 1.2); g.U, g.L = [Rounded(M, h, s, g.sharp, g.edge, M + s * np.maximum(h * f, .006)) for s in (1, -1)]
        k = lambda H: ndimage.minimum_filter(np.sqrt(8 * g.tol / np.maximum(np.max([np.abs(cv2.Sobel(cv2.GaussianBlur(H, (0, 0), 3), cv2.CV_32F, *o, ksize=5)) / 16 / S / S for o in ((2, 0), (0, 2))], 0), 1e-4)), 5); g.need = np.clip(np.minimum(k(g.U.H), k(g.L.H)), .06, .42)
    def want(g, P): return ndimage.map_coordinates(g.need, [gz(P[:, 1]), gx(P[:, 0])], order=0, mode='nearest')
    def region(g, side, name, poly, field=None):
        """side: top, low or both"""
        for s in (('top', 'low') if side == 'both' else (side,)): g.regions[s][name] = [tuple(map(float, p)) for p in poly]
        if field is not None: g.alt[name] = field
    def line(g, side, pts):
        for s in (('top', 'low') if side == 'both' else (side,)): g.lines[s].append([tuple(map(float, p)) for p in pts])
    def split(g, a, b, extra=1):
        """points along a piece of line: the same from both ends, whichever surface asks"""
        a, b = (a, b) if a <= b else (b, a); A, B = np.array(a), np.array(b); l = np.linalg.norm(B - A); q = A + (B - A) * np.linspace(0, 1, 9)[:, None]; h = np.clip(g.want(q).min(), .05, .2); n = max(1, int(np.ceil(l / h))) * extra; return A + (B - A) * np.linspace(0, 1, n + 1)[:, None]
    def mesh(g, side):
        seg = []
        for poly in [g.out] + list(g.regions[side].values()): seg += list(zip(poly, poly[1:] + poly[:1]))
        for l in g.lines[side]: seg += list(zip(l, l[1:]))
        both = [g.out] + [p for s in ('top', 'low') for p in g.regions[s].values()] + [l for s in ('top', 'low') for l in g.lines[s]]; ends = np.array(sorted({p for l in both for p in l}))
        def pieces(a, b):                                                                          # a piece of line stops wherever another line ends on it
            A, B = np.array(a), np.array(b); t = B - A; l2 = t @ t
            if l2 < 1e-10: return []
            q = ((ends - A) @ t) / l2; on = (q > 1e-4) & (q < 1 - 1e-4) & (np.linalg.norm(ends - A - q[:, None] * t, axis=1) < 2e-4); p = [a] + [tuple(ends[i]) for i in np.where(on)[0][np.argsort(q[on])]] + [b]; return list(zip(p, p[1:]))
        seg = sorted({(min(s), max(s)) for a, b in seg for s in pieces(a, b)}); g.seg = seg; more = {s: 1 for s in seg}
        # places inside: cells split where the surface bends
        lo, hi = np.min(g.out, 0), np.max(g.out, 0); c, h = [np.stack(np.meshgrid(np.arange(lo[0], hi[0] + .4, .4), np.arange(lo[1], hi[1] + .4, .4)), 2).reshape(-1, 2)], .4; P = []; q = c[0]
        while True:
            t = np.min([g.want(q + np.array(o) * h * .35) for o in ((0, 0), (1, 1), (1, -1), (-1, 1), (-1, -1))], 0); fine = (t < h * .8) & (h > .06); P.append(q[~fine]); q = (q[fine][:, None] + np.array([(1, 1), (1, -1), (-1, 1), (-1, -1)])[None] * h / 4).reshape(-1, 2); h /= 2
            if not len(q): break
        P = np.vstack(P); P = P[inside(P, g.out)]
        rail = []; near_ = lambda p: np.min([np.linalg.norm(p - a - np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a), axis=1) for a, b in g.sharp], 0) if g.sharp else np.full(len(p), 9.); P = P[near_(P) > .155]                       # rows of points that run along the sharp edges: the steep border is even
        for a, b in seg:
            A, B = np.array(a), np.array(b); mid = (A + B) / 2; on = [np.linalg.norm(mid - p - np.clip(((mid - p) @ (q - p)) / ((q - p) @ (q - p)), 0, 1) * (q - p)) < 2e-3 for p, q in g.sharp]
            if not any(on): continue
            t = (B - A) / np.linalg.norm(B - A); n = np.array([-t[1], t[0]]); n = n if inside((mid + n * .01)[None], g.out)[0] else -n; q = g.split(a, b)
            for d in (.012, .035, .07, .115): e = q + n * d; k = near_(e) > d * .93; rail.append(e[k & inside(e, g.out)])
        rail = np.vstack(rail) if rail else np.zeros((0, 2))
        for _ in range(7):
            B = [g.split(*s, more[s]) for s in seg]; sp = np.concatenate([np.full(len(b), np.linalg.norm(b[1] - b[0])) for b in B]); B1 = np.vstack(B); t = cKDTree(B1); d, i = t.query(P); I = P[d > .62 * np.maximum(sp[i], .05)]; other = np.vstack([b for s, b in zip(seg, B) if not any(np.linalg.norm((np.array(s[0]) + s[1]) / 2 - p - np.clip((((np.array(s[0]) + s[1]) / 2 - p) @ (q - p)) / ((q - p) @ (q - p)), 0, 1) * (q - p)) < 2e-3 for p, q in g.sharp)] or [np.full((1, 2), 99.)]); I = np.vstack([I, rail[cKDTree(other).query(rail)[0] > .035]]); V = np.vstack([B1, I]); _, ix, inv = np.unique(np.round(V * 1e4).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); V = V[ix]; T = Delaunay(V, qhull_options='QJ Pp').simplices; E = {tuple(e) for e in np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1).tolist()}; k = 0; bad = 0
            for s, b in zip(seg, B):
                j = inv[k:k + len(b)]; k += len(b)
                if any(tuple(sorted(e)) not in E for e in zip(j[:-1].tolist(), j[1:].tolist()) if e[0] != e[1]): more[s] *= 2; bad += 1
            if not bad: break
        c = V[T].mean(1); a = V[T]; e, f = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]; ar = e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]; T = np.where((ar < 0)[:, None], T[:, ::-1], T); k = inside(c, g.out) & (np.abs(ar) > 1e-9); T, c = T[k], c[k]; lab = np.zeros(len(T), int); names = ['skin'] + list(g.regions[side])
        for n, poly in enumerate(g.regions[side].values()): lab[inside(c, poly) & (lab == 0)] = n + 1
        return V, T, lab, names, bad
    def build(g):
        g.M = {}
        for s in ('top', 'low'): g.M[s] = g.mesh(s); print('  %s: %d points, %d triangles, %d lines not met' % (s, len(g.M[s][0]), len(g.M[s][1]), g.M[s][4]))
    def fld(g, side, name): return g.alt.get(name) or (g.U if side == 'top' else g.L)
    def patch(g, side, names):
        """skin of some regions: V, N, plan places, triangles (left half)"""
        V2, T, lab, nm, _ = g.M[side]; O = []; o = 0
        for n in names:
            t = T[lab == nm.index(n)]; u, f = np.unique(t, return_inverse=True); f = f.reshape(-1, 3); p = V2[u]; F = g.fld(side, n); y = F(p[:, 0], p[:, 1]); N = F.normal(p[:, 0], p[:, 1], 1 if side == 'top' else -1); N[np.abs(p[:, 0]) < 1e-6, 0] = 0; f = f[:, ::-1] if side == 'top' else f; O.append((np.c_[p[:, 0], y, p[:, 1]], unit(N), p, f + o)); o += len(p)
        return [np.vstack([q[k] for q in O]) for k in range(4)]
    def rim(g, side, names):
        """border of some regions, as pairs of plan points in order around (the region on the left)"""
        V2, T, lab, nm, _ = g.M[side]; t = T[np.isin(lab, [nm.index(n) for n in names])]; e = np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); has = set(map(tuple, e.tolist())); b = np.array([x for x in e.tolist() if (x[1], x[0]) not in has]); return V2[b]
    def on_out(g, E, kinds):
        """which border pieces lie on edges of the outline of these kinds"""
        m = E.mean(1); k = np.zeros(len(E), bool)
        for i, q in enumerate(g.kind):
            if q in kinds: a, b = np.array(g.out[i]), np.array(g.out[(i + 1) % len(g.out)]); t = b - a; s = np.clip(((m - a) @ t) / (t @ t), 0, 1); k |= np.linalg.norm(m - a - s[:, None] * t, axis=1) < 2e-3
        return k
def wall(E, y0, y1, flip=False):
    """a strip standing on border pieces E (n x 2 x 2) from heights y0(x, z) to y1(x, z)"""
    a, b = E[:, 0], E[:, 1]; f = lambda p, y: np.c_[p[:, 0], y(p[:, 0], p[:, 1]), p[:, 1]]; V = np.stack([f(a, y0), f(b, y0), f(b, y1), f(a, y1)], 1).reshape(-1, 3); i = np.arange(len(E))[:, None] * 4; F = np.vstack([i + [0, 1, 2], i + [0, 2, 3]]); F = F[:, ::-1] if flip else F; n = unit(np.cross(V[1::4] - V[0::4], V[2::4] - V[0::4])) * (-1 if flip else 1); return V, np.repeat(n, 4, 0), np.stack([a, b, b, a], 1).reshape(-1, 2), F
