"""Shared steps for the organic / energy props of group propsA (w01..w13, w26, w27, w30, w31, w33).
These models are one closed skin with a side picture (upper half of the atlas) and a top picture (lower half) projected on it.
Reskin(m).go(...) : even out the voxel steps, round the diamond cross-section, repair the backdrop that bled into the pictures
(folding the picture back at its outline), and lay the UVs again so rims, bores and butts show folded picture instead of streaks."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
from scipy.ndimage import map_coordinates
bil = lambda I, x, y: map_coordinates(I, [np.asarray(y, float), np.asarray(x, float)], order=1, mode='nearest')
_add = Model.add
Model.add = lambda g, V, F, bone='body', **k: _add(g, V, F, bone='weapon' if bone == 'body' and 'body' not in g.bones else bone, **k)      # these props hang on one bone, 'weapon'
ss = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
class Reskin:
    def __init__(s, m):
        s.m = m; p = s.p = m.P[0]; V, N, T = (p['A'][k] for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); s.h, s.w = m.image('base').shape[:2]
        s.r = r_ = 1 / 3 if s.h > s.w else .5; side = (T[:, 1] < r_) & (np.abs(N[:, 0]) > .5); q = np.c_[V[side], np.ones(side.sum())]
        c = np.linalg.lstsq(q[:, 2:], T[side, 0], rcond=None)[0]; s.uz, s.u0 = c
        c = np.linalg.lstsq(q[:, [1, 3]], T[side, 1], rcond=None)[0]; r = np.abs(q[:, [1, 3]] @ c - T[side, 1]); k = r < .01 if (r < .01).mean() > .5 else r < np.median(r) * 2; c = np.linalg.lstsq(q[k][:, [1, 3]], T[side, 1][k], rcond=None)[0]; s.vy, s.v0 = c
        t = (T[:, 1] > r_) & (T[:, 1] < 2 * r_) & (np.abs(N[:, 1]) > .6); q = np.c_[V[t, 0], np.ones(t.sum())]; c = np.linalg.lstsq(q, T[t, 1], rcond=None)[0]
        for _ in range(4): r = np.abs(q @ c - T[t, 1]); k = r <= np.quantile(r, .8); c = np.linalg.lstsq(q[k], T[t, 1][k], rcond=None)[0]
        s.vx, s.t0 = c; s.fiterr = (float(np.abs(V[side, 1] * s.vy + s.v0 - T[side, 1]).max()), float(np.median(np.abs(q @ c - T[t, 1]))))
        w = p['w']; n = w.max() + 1; s.X = np.zeros((n, 3)); s.X[w] = V; F = w[p['F']]; s.F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; s.sc = np.ptp(s.X[:, 2]); print(m.id, 'uv', np.round([s.uz, s.u0, s.vy, s.v0, s.vx, s.t0], 3), 'err', np.round(s.fiterr, 4))
    def drop(s, minf=600):
        n = len(s.X); k, l = connected_components(coo_matrix((np.ones(len(s.F) * 2), (np.r_[s.F[:, 0], s.F[:, 1]], np.r_[s.F[:, 1], s.F[:, 2]])), shape=(n, n)), directed=False); c = np.bincount(l[s.F[:, 0]], minlength=k); print('  loose bits dropped:', int(((c > 0) & (c < minf)).sum())); s.F = s.F[c[l[s.F[:, 0]]] >= minf]
    def close(s):
        """cap the open slits along the middle line"""
        F = s.F; e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); n = len(s.X); k = np.minimum(e[:, 0], e[:, 1]) * n + np.maximum(e[:, 0], e[:, 1]); u, inv, c = np.unique(k, return_inverse=True, return_counts=True); b = e[c[inv.ravel()] == 1]; nx = {}
        for p, q in b: nx.setdefault(q, []).append(p)
        X, new, cnt = list(s.X), [], 0
        while nx:
            a = next(iter(nx)); path = [a]
            while path[-1] in nx:
                l = nx[path[-1]]; q = l.pop(); 
                if not l: del nx[path[-1]]
                if q == a: break
                path.append(q)
            if len(path) < 3 or len(path) > 400: continue
            P = np.array([X[i] for i in path]); X.append(P.mean(0)); ci = len(X) - 1; new += [[path[i], path[(i + 1) % len(path)], ci] for i in range(len(path))]; cnt += 1; s.src = getattr(s, 'src', []) + [path[0]]
        s.X = np.array(X); s.F = np.vstack([F, new]) if new else F; print('  slits closed:', cnt)
    def smooth(s, it, k=.5, weight=None):
        n = len(s.X); e = np.vstack([s.F[:, [0, 1]], s.F[:, [1, 2]], s.F[:, [2, 0]]]); A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); A.data[:] = 1; d = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]; M = np.ones((n, 1)) if weight is None else weight(s.X)[:, None]
        for _ in range(it):
            for l in (k, -k * 1.03): s.X += l * M * ((A @ s.X) / d - s.X)
        s.A, s.d = A, d
    def px(s, X, row=0): return np.c_[(X[:, 2] * s.uz + s.u0) * s.w, ((X[:, 1] * s.vy + s.v0) if row == 0 else (X[:, 0] * s.vx + s.t0)) * s.h]
    def sil(s, row):
        M = np.zeros((s.h, s.w), np.uint8); P = np.round(s.px(s.X, row) * 8).astype(np.int32)[s.F]
        for t in P: cv2.fillConvexPoly(M, t, 1, shift=3)
        return M
    def width(s, cell=4):
        """widest |x| near each spot of the side view"""
        q = (s.px(s.X) / cell).astype(int); G = np.zeros((s.h // cell + 2, s.w // cell + 2), np.float32); q = np.clip(q, 0, np.array(G.shape[::-1]) - 1); np.maximum.at(G, (q[:, 1], q[:, 0]), np.abs(s.X[:, 0]).astype(np.float32)); return cv2.dilate(G, np.ones((3, 3), np.uint8)), cell
    def round(s, k=.8, ylow=-9, fade=.03, zr=(-9, 9), grow=0.):
        """diamond section -> rounder; ylow: grips and loops below stay as they are. grow: fuller body, share of the half width"""
        nb = 160; z = s.X[:, 2]; b = np.clip(((z - z.min()) / s.sc * nb).astype(int), 0, nb - 1); up = s.X[:, 1] > ylow - fade * .3; W = np.zeros(nb); np.maximum.at(W, b[up], np.abs(s.X[up, 0])); W = np.maximum(np.maximum(W, np.r_[W[1:], 0]), np.r_[0, W[:-1]]); W = cv2.GaussianBlur(W[:, None], (0, 0), sigmaY=1.5, sigmaX=.1, borderType=cv2.BORDER_REPLICATE).ravel()
        w = np.interp((z - z.min()) / s.sc * nb - .5, np.arange(nb), W); t = np.clip(np.abs(s.X[:, 0]) / np.maximum(w, 1e-6), 0, 1); f = k * ss((s.X[:, 1] - ylow) / fade + 1) * ss((z - zr[0]) / fade) * ss((zr[1] - z) / fade); s.X[:, 0] = np.sign(s.X[:, 0]) * np.abs(s.X[:, 0]) * (1 - f) + np.sign(s.X[:, 0]) * w * np.sqrt(t * (2 - t)) * f * (1 + grow)
    def repair(s, inset=5, pale=None, band=22, depth=40, holes=()):
        """picture outside the outline (and backdrop inside its edge) := the picture folded back at the edge. pale: (min lum, max sat) of backdrop colour inside the outline"""
        m = s.m; a = m.image('base').astype(np.float32); ok = np.zeros((s.h, s.w), bool)
        for row in (0, 1):
            S = s.sil(row); y0, y1 = int(row * s.r * s.h), int((row + 1) * s.r * s.h); S[:y0] = 0; S[y1:] = 0; D = cv2.distanceTransform(cv2.copyMakeBorder(S, 1, 1, 1, 1, cv2.BORDER_CONSTANT), cv2.DIST_L2, 5)[1:-1, 1:-1]; g = D > inset
            if pale: L = a.mean(2); sat = a.max(2) - a.min(2); d = cv2.GaussianBlur(np.abs(cv2.Laplacian(cv2.GaussianBlur(L, (0, 0), 1), cv2.CV_32F)), (0, 0), 2.5); g &= ~(cv2.dilate(((L > pale[0]) & (sat < pale[1]) & (d < (pale[2] if len(pale) > 2 else 6)) & (D < band)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
            for z, y, rz, ry in holes:      # grip loops that are painted, not open: backdrop inside them goes too (centre and half size in metres)
                if row == 0: Yg, Xg = np.mgrid[:s.h, :s.w]; cx, cy = (z * s.uz + s.u0) * s.w, (y * s.vy + s.v0) * s.h; g &= ((Xg - cx) / (rz * s.uz * s.w)) ** 2 + ((Yg - cy) / (ry * s.vy * s.h)) ** 2 > 1
            ok |= g
        s.ok = ok; _, lab = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(ok); L = np.zeros(lab.max() + 1, np.int64); L[lab[ys, xs]] = np.arange(len(ys)); by, bx = ys[L[lab]], xs[L[lab]]; Y, X = np.mgrid[:s.h, :s.w]; ry, rx = by * 2 - Y, bx * 2 - X; l = np.hypot(by - Y, bx - X); f = np.minimum(1, depth / np.maximum(l, 1)); ry, rx = (by + (by - Y) * f).astype(int), (bx + (bx - X) * f).astype(int); ry, rx = np.clip(ry, 0, s.h - 1), np.clip(rx, 0, s.w - 1); bad = ~ok[ry, rx]; ry[bad], rx[bad] = by[bad], bx[bad]
        if s.h > s.w: ok[int(2 * s.r * s.h):] = True      # the front and back pictures stay
        s.map = (np.where(ok, X, rx), np.where(ok, Y, ry)); mat = m.J['materials'][0]
        for k in ('base', 'normal', 'emis', 'height', 'mr'):
            if (k == 'height' and 'parallax' in mat.get('extras', {})) or (k != 'height' and m._slot(mat, k)):
                im = m.image(k); h, w = im.shape[:2]; i = cv2.resize(s.map[0].astype(np.float32), (w, h), interpolation=cv2.INTER_NEAREST) * w / s.w; j = cv2.resize(s.map[1].astype(np.float32), (w, h), interpolation=cv2.INTER_NEAREST) * h / s.h; m.set_image(k, im[np.clip(j.astype(int), 0, h - 1), np.clip(i.astype(int), 0, w - 1)], q=88)
        print('  picture kept %.0f%% of the outline' % (100 * ok.sum() / max((s.sil(0).sum() + s.sil(1).sum()), 1)))
    def uv(s, top=.8, bottom=.8, crease=60, maxfold=70, it=14, front=None):
        """side picture folded over the rims, top picture on what faces up / down (evened out, so no combs along the join)"""
        X, F = s.X, s.F; fn = np.cross(X[F[:, 1]] - X[F[:, 0]], X[F[:, 2]] - X[F[:, 0]]); N = np.zeros_like(X)
        for j in range(3): np.add.at(N, F[:, j], fn)
        N = unit(N); G = N.copy()
        for _ in range(it): G = unit((s.A @ G) / s.d + G)
        fy = G[F].mean(1); fy = unit(fy); T = (fy[:, 1] > top) | (fy[:, 1] < -bottom)
        W, c = s.width(); q = s.px(X); wx = bil(W, q[:, 0] / c - .5, q[:, 1] / c - .5); S = cv2.GaussianBlur(s.sil(0).astype(np.float32), (0, 0), 7); S[int(s.r * s.h):] = 0; gx, gy = cv2.Sobel(S, cv2.CV_32F, 1, 0, scale=.125), cv2.Sobel(S, cv2.CV_32F, 0, 1, scale=.125); smp = lambda I: bil(I, q[:, 0], q[:, 1])
        g = np.c_[smp(gx), smp(gy)]; l = np.linalg.norm(g, axis=1); g = g / np.maximum(l, 1e-6)[:, None] * ss(l / .03)[:, None]; d = np.minimum(np.maximum(wx - np.abs(X[:, 0]), 0) * abs(s.uz) * s.w, maxfold); a = q + g * d[:, None]; a[:, 1] = np.clip(a[:, 1], 2, s.h * s.r - 3); a[:, 0] = np.clip(a[:, 0], 2, s.w - 3); b = s.px(X, 1); b[:, 1] = np.clip(b[:, 1], s.h * s.r + 3, s.h * s.r * 2 - 3)
        co = F.ravel(); t = np.repeat(T, 3); U = np.where(t[:, None], b[co], a[co]) / [s.w, s.h]; key = np.c_[co, t]; _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); p = s.p; v = co[fi]
        # carry the skin weights and colours over from the old vertices
        n0 = len(X) - len(getattr(s, 'src', [])); o = np.zeros(len(X), int); o[p['w']] = np.arange(len(p['w'])); o[n0:] = o[getattr(s, 'src', [])] if n0 < len(X) else 0; A = {k: x[o[v]].copy() for k, x in p['A'].items()}; A['POSITION'] = X[v]; A['NORMAL'] = N[v]; A['TEXCOORD_0'] = U[fi]
        if 'COLOR_0' in A: A['COLOR_0'][:, :3] = np.clip(A['COLOR_0'][:, :3], .5, 1)
        p['A'] = A; p['F'] = inv.reshape(-1, 3); s.m._lab(); k = [np.zeros(len(q_['A']['POSITION']), bool) for q_ in s.m.P]; k[0][:] = True
        if crease: s.m.normals(k, crease)
        s.m._lab(); return s
def hide_flash(m, z, y, muzzle=None):
    """the muzzle light rests inside the solid body, so it does not show at the stock or in the grip loop; at the shot it stands at `muzzle` (y, z)"""
    J = m.J; j = m.joints[m.bones.index('flash')]; w = J['nodes'][m.joints[m.bones.index('weapon')]]['translation']; old = np.array(J['nodes'][j]['translation']); r = np.array([0, y - w[1], z - w[2]]); J['nodes'][j]['translation'] = r.tolist()
    def f(t, v):
        rest = np.abs(v - old).max(1) < 1e-3; v = v.copy(); v[rest] = r
        if muzzle: v[~rest] = [0, muzzle[0] - w[1], muzzle[1] - w[2]]
        return v
    m.clip('Fire', 'flash', f, 'translation')
def section(m, z):
    """middle height, half height and half width of the skin near z"""
    V = m.P[0]['A']['POSITION']; V = V[np.abs(V[:, 2] - z) < .01]; return (V[:, 1].min() + V[:, 1].max()) / 2, np.ptp(V[:, 1]) / 2, np.abs(V[:, 0]).max()
def flare(s, z0, ratio, zfull=None, cap=12.):
    """fill out a front end that runs flat: half width -> ratio x half height from z0 (0) to zfull (1)"""
    X = s.X; zmax = X[:, 2].max(); zfull = zfull or (z0 + zmax) / 2; nb = 60; k = X[:, 2] > z0; q = np.clip((X[k, 2] - z0) / (zmax - z0) * nb, 0, nb - 1e-6); b = q.astype(int); W = np.zeros(nb); H = np.full(nb, 1e9); T = np.full(nb, -1e9); np.maximum.at(W, b, np.abs(X[k, 0])); np.minimum.at(H, b, X[k, 1]); np.maximum.at(T, b, X[k, 1]); ok = W > 0; i = np.arange(nb); W = np.interp(i, i[ok], W[ok]); h = np.interp(i, i[ok], ((T - H) / 2)[ok])
    g = np.maximum(np.maximum(h * ratio, W), 1e-6); g = np.minimum(g, W * cap); g = np.convolve(np.pad(g, 2, mode='edge'), np.ones(5) / 5, 'valid'); w = np.interp(q - .5, i, W); t = np.interp(q - .5, i, g); l = ss((X[k, 2] - z0) / (zfull - z0)); t = w * (1 - l) + t * l; X[k, 0] = np.sign(X[k, 0]) * np.minimum(np.abs(X[k, 0]) / np.maximum(w, 1e-6), 1.02) * np.maximum(t, 0)
def push(s, z0, y0=-9, y1=9, k=.05, x=9):
    """press what stands in front of z0 (between y0 and y1) back, to make room for a real opening"""
    q = (s.X[:, 2] > z0) & (s.X[:, 1] > y0) & (s.X[:, 1] < y1) & (np.abs(s.X[:, 0]) < x); s.X[q, 2] = z0 + (s.X[q, 2] - z0) * k
def rev(m, a, b, prof, segs=36, mirror=False, cap0=False, cap1=False, **kw):
    """turned surface like lathe, but left open where asked, so an opening is really open"""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = unit(d); u = unit(np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0])); v = np.cross(t, u); th = np.arange(segs) * 2 * np.pi / segs; C = np.outer(np.cos(th), u) + np.outer(np.sin(th), v); V = [a + d * prof[0][0]]
    for q, r in prof: V += list(a + d * q + C * r)
    V.append(a + d * prof[-1][0]); n = len(prof); i = np.arange(segs); j = (i + 1) % segs; F = [np.stack([0 * i, 1 + j, 1 + i], 1)] if cap0 else []
    for k in range(n - 1): p, q = 1 + k * segs, 1 + (k + 1) * segs; F += [np.stack([p + i, p + j, q + j], 1), np.stack([p + i, q + j, q + i], 1)]
    e = 1 + (n - 1) * segs; F += [np.stack([0 * i + e + segs, e + i, e + j], 1)] if cap1 else []; return m._put(np.array(V), np.vstack(F), mirror, kw)
def bore(m, y, z, R, depth, x=0., back=.05, col=(.05, .05, .055), glow=None, inner=(.012, .012, .014), rough=.4, metal=.7, wall=.22, rings=3, core=.62, mirror=False, segs=36, lip=.12, bands=2):
    """a real round opening: collar with a rolled lip and grooves, stepped dark throat `depth` deep and (glow) a lit core on its floor. back: how far the collar runs into the body"""
    L = depth + back; a, b = np.array([x, y, z - L]), np.array([x, y, z]); r = R * (1 - wall); e = back / L; k = R * lip / L; c = [(0, R * .9), (.06, R * .97)]
    for i in range(bands): q = .06 + (.94 - 3 * k) * (i + 1) / (bands + 1); w = min(.05, k); c += [(q - w, R * .97), (q - w * .7, R * .92), (q + w * .7, R * .92), (q + w, R * .97)]
    c += [(1 - 3 * k, R * .97), (1 - 2.4 * k, R * 1.03), (1 - .6 * k, R * 1.03), (1, R * .97), (1, r * 1.08), (1 - .8 * k, r)]
    sel = [rev(m, a, b, c, segs, mirror, color=col, rough=rough, metal=metal, wear=.4)]; p = [(1 - .75 * k, r * 1.005)]; top = 1 - k
    for i in range(rings): q = top - (top - e) * i / rings; h = (top - e) / rings; p += [(q, r * (.98 - .07 * i)), (q - h * .45, r * (.98 - .07 * i)), (q - h * .55, r * (.91 - .07 * i))]
    sel.append(rev(m, a, b, p + [(e, p[-1][1]), (e, .0004)], segs, mirror, color=inner, rough=.55, metal=.5))
    if glow is not None: g = r * core; sel.append(rev(m, [x, y, z - depth], [x, y, z - depth * .45], [(0, g), (.3, g * .92), (.7, g * .55), (1, g * .06)], segs, mirror, color=np.clip(glow, 0, 1), rough=.4, metal=0, glow=glow, wear=0)); sel.append(rev(m, [x, y, z - depth * .5 - r * .05], [x, y, z - depth * .5 + r * .05], [(0, r * .97), (.2, r * .86), (.8, r * .86), (1, r * .97)], segs, mirror, color=np.clip(glow, 0, 1) * .8, rough=.4, metal=0, glow=np.array(glow) * .45, wear=0))
    return sel
def spike(m, base, tip, r, bend=(0, 0, 0), n=9, segs=10, mirror=False, flat=1., **kw):
    """horn / claw / thorn: thick at the root, bent by `bend` in the middle, sharp tip"""
    a, b, c = (np.asarray(v, float) for v in (base, tip, bend)); t = np.linspace(0, 1, n)[:, None]; return m.tube(a + (b - a) * t + c * 4 * t * (1 - t), np.maximum(r * (1 - t.ravel() ** 1.4), r * .05), segs, mirror, **kw)
def seat(m, x, y, z, d, sink=.004):
    """point on the skin seen from outside along d, pushed `sink` into it"""
    h = m.ray(np.array([x, y, z], float) - np.asarray(d, float) * 2, d, m.sel(prim=0)); return None if h is None else h + unit(d) * sink
def recolor(m, tint, lum=165, sat=45, k=1., maps=('base',), rows=None):
    """burnt-out white areas of the picture take a colour (kept brighter towards their middle). tint: linear-ish 0..1 rgb"""
    for u in maps:
        a = m.image(u).astype(np.float32); L = a.mean(2); S = a.max(2) - a.min(2); w = ss((L - lum) / 40) * ss((sat - S) / 20 + .5) * k; w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1.2)[..., None]; c = np.array(tint[::-1], np.float32) * 255 * (.45 + .55 * (L[..., None] / 255) ** 3); m.set_image(u, a * (1 - w) + c * w, q=88)
def done(m, i): m.save(OUT)
OUT = None
