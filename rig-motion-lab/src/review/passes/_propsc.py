"""Shared helpers for the propsC review passes (entries w68 to w100): carve real openings, retile wrongly painted faces, add seated hardware.
The projected skins share one atlas: side view in the top third, top view in the middle, front and back views at the bottom."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
def tri2d(P):
    """Ear clipping of a simple polygon: list of counter-clockwise triangles."""
    P = np.asarray(P, float); ar = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    x, y = P.T
    if (x * np.roll(y, -1) - np.roll(x, -1) * y).sum() < 0: P = P[::-1]
    I = list(range(len(P))); T = []; guard = 0
    while len(I) > 3 and guard < 5000:
        guard += 1; hit = False
        for k in range(len(I)):
            a, b, c = P[I[k - 1]], P[I[k]], P[I[(k + 1) % len(I)]]
            s = ar(a, b, c)
            if s <= 1e-14: 
                if abs(s) <= 1e-14: I.pop(k); hit = True; break
                continue
            if any(ar(a, b, P[j]) > 0 and ar(b, c, P[j]) > 0 and ar(c, a, P[j]) > 0 for j in I if j not in (I[k - 1], I[k], I[(k + 1) % len(I)])): continue
            T.append(np.array([a, b, c])); I.pop(k); hit = True; break
        if not hit: break
    if len(I) == 3: T.append(P[I])
    return T
class Prop(Model):
    def __init__(g, mid):
        super().__init__(mid); p = g.P[0]; A = p['A']; U, V, N = A['TEXCOORD_0'], A['POSITION'], A['NORMAL']; g.H = g.image('base', 0).shape[0]; g.WI = g.image('base', 0).shape[1]
        def fit(k, a, b):
            M = np.c_[V[k][:, [a, b]], np.ones(k.sum())]; w = np.ones(len(M))
            for _ in range(8):
                C = np.linalg.lstsq(M * w[:, None], U[k] * w[:, None], rcond=None)[0]; w = 1 / np.maximum(np.linalg.norm(M @ C - U[k], axis=1), 1e-4)
            return C
        g.S = fit((U[:, 1] < 1 / 3) & (np.abs(N[:, 0]) > .7), 2, 1)              # (z, y, 1) -> uv of the side view
        g.lo, g.hi = g.bounds(g.sel(bone='weapon'))
    def px(g, zy): zy = np.atleast_2d(np.asarray(zy, float)); return (np.c_[zy, np.ones(len(zy))] @ g.S) * [g.WI, g.H]
    def zy(g, px): px = np.atleast_2d(np.asarray(px, float)) / [g.WI, g.H]; return (px - g.S[2]) @ np.linalg.inv(g.S[:2])
    def view(g, f=None, axis=0):
        """Which side-view texels the mesh covers (as a check picture)."""
        im = g.image('base', 0)[:g.H // 3].copy(); M = np.zeros(im.shape[:2], np.uint8)
        for p in g.P[:2]:
            for t in g.px(p['A']['POSITION'][p['F'].ravel()][:, [2, 1]]).reshape(-1, 3, 2): cv2.fillConvexPoly(M, np.round(t).astype(np.int32), 1)
        g.M = M; return im, M
    def pale(g, minpx=60, lum=140, sat=26, grow=1, raw=False):
        """Openings that the sheet shows as pale backdrop: list of pixel polygons."""
        im, M = g.view(); a = cv2.GaussianBlur(im, (0, 0), .8).astype(int); L = a.mean(2); s = a.max(2) - a.min(2); b = ((L > lum) & (s < sat) & (M > 0)).astype(np.uint8); b = cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); b = cv2.dilate(b, np.ones((3, 3), np.uint8), iterations=grow); out = []
        for c in cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0]:
            if cv2.contourArea(c) >= minpx: q = cv2.approxPolyDP(c, 1.1, True)[:, 0]; out.append(q)
        return out
    def carve(g, seeds=(), polys=(), zones=(), tol=2.2, box=None, small=350, show=None, eps=1.0, minpx=25):
        """Cut away the sheet's backdrop: flood from seed points (x, y[, tol]) in the side view up to the drawn edges, plus hand polygons. Loose crumbs left behind go too."""
        import pickle, hashlib; cd = os.environ.get('PROPSC_CACHE'); key = hashlib.md5(repr((g.id, seeds, polys, zones, tol, small, eps, minpx)).encode()).hexdigest()
        if cd and show is None and os.path.exists(f'{cd}/{key}'): g.P, g.J['images'], g._pc = pickle.load(open(f'{cd}/{key}', 'rb')); g._lab(); return
        im, M = g.view(); a = cv2.GaussianBlur(im, (0, 0), 1.0); C = np.zeros(M.shape, np.uint8); inM = M > 0
        for s in seeds:
            t = s[2] if len(s) > 2 else tol; m = np.zeros((M.shape[0] + 2, M.shape[1] + 2), np.uint8); m[1:-1, 1:-1] = (~inM).astype(np.uint8); x, y = int(s[0]), int(s[1])
            if not inM[y, x]: print('  seed off the model', s); continue
            cv2.floodFill(a.copy(), m, (x, y), 0, (t,) * 3, (t,) * 3, 4 | (2 << 8) | cv2.FLOODFILL_MASK_ONLY); r = m[1:-1, 1:-1] == 2; n = int(r.sum())
            if n > (s[3] if len(s) > 3 else 16000): print('  seed leaks', s, n); continue
            C |= r.astype(np.uint8)
        L = a.astype(int).mean(2); sat = a.astype(int).max(2) - a.min(2)
        for z in zones: x0, y0, x1, y1, th = z[:5]; b = np.zeros_like(C); b[y0:y1, x0:x1] = ((L > th) & (sat < (z[5] if len(z) > 5 else 24)) & inM)[y0:y1, x0:x1]; C |= cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        C = cv2.morphologyEx(C, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); C = cv2.dilate(C, np.ones((3, 3), np.uint8), iterations=1)
        for q in polys: cv2.fillPoly(C, [np.round(np.asarray(q, float).reshape(-1, 2)).astype(np.int32)], 1)
        n, l, st, _ = cv2.connectedComponentsWithStats((inM & (C == 0)).astype(np.uint8), connectivity=4)
        for i in range(1, n):
            if st[i, 4] < small: C[l == i] = 1
        C &= cv2.dilate(M, np.ones((3, 3), np.uint8)); C |= (cv2.dilate(C, np.ones((9, 9), np.uint8)) > 0).astype(np.uint8) & (cv2.dilate(M, np.ones((3, 3), np.uint8)) == 0).astype(np.uint8); C = (cv2.GaussianBlur(C.astype(np.float32), (0, 0), 1.1) > .5).astype(np.uint8); out = []
        cs, hi = cv2.findContours(C, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        for c in cs:
            if cv2.contourArea(c) >= minpx:
                q = cv2.approxPolyDP(c, eps, True)[:, 0]
                if len(q) > 2: out.append(q)
        if show is not None:
            v = (im * np.where(inM[..., None], 1, .3)).astype(np.uint8); v[C > 0] = (v[C > 0] * .35 + np.array([200, 0, 200]) * .65).astype(np.uint8); show.append(v)
        else:
            fr = (cv2.dilate(C, np.ones((9, 9), np.uint8)) > 0) & (C == 0) & (L > 105) & (sat < 26); full = g.image('base', 0); im2 = cv2.inpaint(im, (cv2.dilate((fr | (C > 0)).astype(np.uint8), np.ones((3, 3), np.uint8))), 4, cv2.INPAINT_TELEA) if C.sum() < 60000 else im
            full[:g.H // 3] = im2; g.set_image('base', full, 0); g.__dict__.pop('_bl', None); g.cut(out)
            if cd: pickle.dump((g.P, g.J['images'], 0), open(f'{cd}/{key}', 'wb'))
        return out
    def poly(g, *pts): return np.array(pts, float).reshape(-1, 2)
    def cut(g, polys, walls=True, seg=0.006):
        """Cut openings right through the prop, side to side. polys: pixel polygons in the side view."""
        for Q in polys:
            P = g.zy(Q); x, y = P.T
            if (x * np.roll(y, -1) - np.roll(x, -1) * y).sum() < 0: P = P[::-1]
            W = []
            if walls:
                body = g.sel(bone='weapon')
                for a, b in zip(P, np.roll(P, -1, 0)):
                    d = b - a; L = np.linalg.norm(d)
                    if L < 1e-5: continue
                    out = np.array([d[1], -d[0]]) / L; n = max(1, int(round(L / seg)))
                    for k in range(n):
                        s, e = a + d * k / n, a + d * (k + 1) / n; q = (s + e) / 2 + out * .0012
                        h1 = g.ray([1, q[1], q[0]], [-1, 0, 0], body); h0 = g.ray([-1, q[1], q[0]], [1, 0, 0], body)
                        if h1 is not None and h0 is not None and h1[0] - h0[0] > .001: W.append((s, e, h0[0], h1[0], out))
            for t in tri2d(P): g._sub(t)
            if W: g._walls(W)
        g._lab()
    def _sub(g, T):
        lo, hi = T.min(0), T.max(0); E = [(T[i], T[(i + 1) % 3]) for i in range(3)]
        for p in g.P:
            if len(p['F']) == 0 or p.get('new'): continue
            V = p['A']['POSITION']; b = V[p['F']][:, :, [2, 1]]; k = ((b.max(1) > lo + 1e-7) & (b.min(1) < hi - 1e-7)).all(1)
            if 'JOINTS_0' in p['A']: k &= (g.bones.index('weapon') == p['A']['JOINTS_0'][p['F'][:, 0], 0])
            idx = np.where(k)[0]
            if not len(idx): continue
            names = list(p['A']); full = np.hstack([p['A'][a].astype(float) for a in names]); wd = [p['A'][a].shape[1] for a in names]; keep = np.ones(len(p['F']), bool); new = []; ps = names.index('POSITION'); o = sum(wd[:ps]); cz, cy = o + 2, o + 1
            for i in idx:
                pol = full[p['F'][i]]; pieces = []; cur = pol
                for a, c in E:
                    d = c - a; s = (cur[:, cy] - a[1]) * d[0] - (cur[:, cz] - a[0]) * d[1]            # > 0 inside
                    ins, outp = [], []; n = len(cur)
                    for j in range(n):
                        u, v, su, sv = cur[j], cur[(j + 1) % n], s[j], s[(j + 1) % n]
                        (ins if su >= 0 else outp).append(u)
                        if su == 0: outp.append(u)
                        if su * sv < 0: m = u + (v - u) * (su / (su - sv)); ins.append(m); outp.append(m)
                    if len(outp) >= 3: pieces.append(np.array(outp))
                    cur = np.array(ins)
                    if len(cur) < 3: break
                if len(cur) >= 3:
                    keep[i] = False; new += pieces
            if keep.all(): continue
            vs, fs, n0 = [], [], len(full)
            for q in new:
                m = len(q); vs.append(q); fs += [(n0, n0 + j, n0 + j + 1) for j in range(1, m - 1)]; n0 += m
            full = np.vstack([full] + vs); p['F'] = np.vstack([p['F'][keep], np.array(fs, np.int64).reshape(-1, 3)]); c = 0
            ar = np.linalg.norm(np.cross(full[p['F'][:, 1]][:, o:o + 3] - full[p['F'][:, 0]][:, o:o + 3], full[p['F'][:, 2]][:, o:o + 3] - full[p['F'][:, 0]][:, o:o + 3]), axis=1); p['F'] = p['F'][ar > 1e-11]
            for a, w in zip(names, wd):
                x = full[:, c:c + w]; c += w; p['A'][a] = x.astype(p['A'][a].dtype) if a == 'JOINTS_0' else x
    def push(g, prim, V, N, F, uv, col):
        """Raw triangles into an existing projected or tiled primitive."""
        p = g.P[prim]; n = len(V); n0 = len(p['A']['POSITION']); j = np.zeros((n, 4), p['A']['JOINTS_0'].dtype); j[:, 0] = g.bones.index('weapon'); w = np.zeros((n, 4)); w[:, 0] = 1
        new = dict(POSITION=V, NORMAL=N, TEXCOORD_0=uv, COLOR_0=np.c_[np.broadcast_to(col, (n, 3)), np.ones(n)], JOINTS_0=j, WEIGHTS_0=w)
        for a in p['A']: p['A'][a] = np.vstack([p['A'][a], new.get(a, np.zeros((n, p['A'][a].shape[1])))])
        p['F'] = np.vstack([p['F'], np.asarray(F) + n0])
    def _walls(g, W):
        V, N, F, U = [], [], [], []
        for s, e, x0, x1, o in W:
            n = len(V); V += [[x0, s[1], s[0]], [x1, s[1], s[0]], [x1, e[1], e[0]], [x0, e[1], e[0]]]; nr = [0, -o[1], -o[0]]; N += [nr] * 4; mid = np.array([(s + e) / 2 + o * k for k in (.0035, .005)]); uv = g.px(mid) / [g.WI, g.H]; U += [uv[0], uv[1], uv[1], uv[0]]
            a = np.cross(np.subtract(V[n + 1], V[n]), np.subtract(V[n + 2], V[n])); f = [[n, n + 1, n + 2], [n, n + 2, n + 3]]; F += f if a @ nr > 0 else [t[::-1] for t in f]
        g.push(0, np.array(V, float), np.array(N, float), np.array(F), np.array(U), np.full(3, .72))
    def tone(g, zy, r=5):
        """Linear colour of the side view near (z, y) points."""
        im = g._bl if hasattr(g, '_bl') else cv2.GaussianBlur((g.image('base', 0)[:g.H // 3, :, ::-1] / 255.) ** 2.2, (0, 0), 6); g._bl = im; q = np.round(g.px(zy)).astype(int); return im[np.clip(q[:, 1], 0, im.shape[0] - 1), np.clip(q[:, 0], 0, im.shape[1] - 1)]
    def retile(g, fn, k=1.0, color=None):
        """Faces painted by a view that does not really show them take the tiled steel, tinted from the side view. fn(centre, normal, uv) -> mask."""
        p, q = g.P[0], g.P[1]; F = p['F']; V, U = p['A']['POSITION'], p['A']['TEXCOORD_0']; c = V[F].mean(1); n = unit(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])); m = fn(c, n, U[F].mean(1))
        if not m.any(): return 0
        st = float(((g.image('base', 1) / 255.) ** 2.2).mean()); f = F[m]; v = V[f].reshape(-1, 3); nn = np.repeat(n[m], 3, 0); N = p['A']['NORMAL'][f].reshape(-1, 3); ax = np.abs(nn).argmax(1); uv = np.where((ax == 0)[:, None], v[:, [2, 1]], np.where((ax == 1)[:, None], v[:, [0, 2]], v[:, [0, 1]])) * 20
        ic = c[m].copy(); ic -= n[m] * .006; col = (np.broadcast_to(np.asarray(color, float), (m.sum(), 3)) if color is not None else g.tone(ic[:, [2, 1]])) * k / max(st, .05); col = np.repeat(np.clip(col, 0, 1), 3, 0)
        n0 = len(q['A']['POSITION']); g.push(1, v, N, np.arange(len(v)).reshape(-1, 3), uv, col[0]); q['A']['COLOR_0'][n0:, :3] = col; p['F'] = F[~m]; g._lab(); return int(m.sum())
    def ends(g, front=None, back=None, k=1.0):
        """Front and back pictures only belong on the nearest faces: everything deeper than front/back metres from the ends is retiled."""
        front = .22 * (g.hi[2] - g.lo[2]) if front is None else front; back = front if back is None else back
        return g.retile(lambda c, n, u: (u[:, 1] > 2 / 3) & (((u[:, 0] < .5) & (c[:, 2] < g.hi[2] - front)) | ((u[:, 0] >= .5) & (c[:, 2] > g.lo[2] + back))), k)
    def thin(g, box, f, blend=.012, cx=0, round_=0.0, top=True):
        """Grips, magazines and fore-grips narrower than the body. box: pixel box (x0, y0, x1, y1) of the side view; f: width factor, blended in below y0 (or above y1 when top is False)."""
        (z0, y1), (z1, y0) = g.zy([box[0], box[1]])[0], g.zy([box[2], box[3]])[0]; F = g.sel(bone='weapon')
        def fn(P):
            y = P[:, 1]; w = np.clip(((y1 - y) if top else (y - y0)) / blend, 0, 1); w = w * w * (3 - 2 * w); k = (P[:, 2] > z0 - .001) & (P[:, 2] < z1 + .001) & (y > y0 - .002) & (y < y1); u = np.clip((P[:, 2] - z0) / (z1 - z0) * 2 - 1, -1, 1); P[:, 0] = np.where(k, cx + (P[:, 0] - cx) * (1 + (f * (1 - round_ * np.abs(u) ** 3) - 1) * w), P[:, 0]); return P
        g.warp(F, fn)
    def round(g, z0, z1, yc, blend=.02, k=1.0, xc=0):
        """Square section to round section between z0 and z1 around the axis (xc, yc)."""
        def fn(P):
            d = P[:, :2] - [xc, yc]; a = np.abs(d).max(1); r = np.maximum(np.linalg.norm(d, axis=1), 1e-9); w = np.clip(np.minimum(P[:, 2] - z0, z1 - P[:, 2]) / blend, 0, 1) * k; P[:, :2] = [xc, yc] + d * (1 + (a / r - 1) * w)[:, None]; return P
        g.warp(g.sel(bone='weapon'), fn)
    def drop(g, fn):
        """Delete whole faces of the old mesh whose corners all satisfy fn(P)."""
        s = g.sel(bone='weapon', fn=fn); g.delete([k & (not p.get('new')) for k, p in zip(s, g.P)]); g._lab()
    def turned(g, prof, yc, xc=0, segs=48, k=.94, dy=0, yt=None, rt=None, tint=1.0, capf=False, capb=False):
        """Round part along z that wears the side view: the picture is unrolled over each half, so nothing smears at the top. prof: (z, radius) rows; yt, rt: centre and half height of the drawn part when they differ from the mesh."""
        prof = np.asarray(prof, float); z, r = prof[:, 0], prof[:, 1]; yt = yc if yt is None else yt; rt = r if rt is None else np.broadcast_to(np.asarray(rt, float), len(r)); th = np.linspace(0, np.pi, segs // 2 + 1); V, N, U, F = [], [], [], []; sl = np.gradient(r, z) if len(z) > 1 else r * 0
        for s in (1, -1):
            for i in range(len(z) - 1):
                n0 = len(V) * 1; m = len(th); sl = (r[i + 1] - r[i]) / max(abs(z[i + 1] - z[i]), 1e-6) * np.sign(z[i + 1] - z[i])
                for j in (i, i + 1):
                    for t in th: V.append([xc + s * r[j] * np.sin(t), yc + r[j] * np.cos(t), z[j]]); N.append([s * np.sin(t), np.cos(t), -sl]); U.append(g.px([z[j], yt + rt[j] * k * (1 - 2 * t / np.pi) + dy])[0] / [g.WI, g.H])
                for q in range(m - 1): f = [[n0 + q, n0 + q + 1, n0 + m + q + 1], [n0 + q, n0 + m + q + 1, n0 + m + q]]; F += f if s < 0 else [w[::-1] for w in f]
        V, N, F = np.array(V), unit(np.array(N)), np.array(F); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); b = (c * N[F[:, 0]]).sum(1) < 0; F[b] = F[b][:, ::-1]
        for on, i in ((capf, -1), (capb, 0)):
            if on:
                n0 = len(V); a = np.linspace(0, 2 * np.pi, segs, endpoint=False); V = np.vstack([V, np.c_[xc + r[i] * np.cos(a), yc + r[i] * np.sin(a), np.full(segs, z[i])]]); nz = 1 if i else -1; N = np.vstack([N, np.tile([0, 0, nz], (segs, 1))]); U = list(U) + [g.px([z[i] - nz * .004, yt])[0] / [g.WI, g.H]] * segs; f = np.array([[n0, n0 + j, n0 + j + 1] for j in range(1, segs - 1)]); F = np.vstack([F, f if nz > 0 else f[:, ::-1]])
        g.push(0, V, N, F, np.array(U), np.full(3, tint)); g._lab()
    # ---- clean rebuild of the flat sides
    def outline(g, cut, trims=(), adds=(), soft=1.6, shave=()):
        """Silhouette of the drawn prop: the mesh's coverage minus the backdrop (cut: a CUTS entry), a little smoothed. Pale fringe next to it is painted over."""
        r = []; im, M = g.view(); keep = g.image('base', 0); q = g.carve(show=r, **cut) if cut else []; C = np.zeros(M.shape, np.uint8)
        for c in q: cv2.fillPoly(C, [c.astype(np.int32)], 1)
        S = ((M > 0) & (C == 0)).astype(np.uint8)
        S = cv2.morphologyEx(S, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)); a = cv2.GaussianBlur(im, (0, 0), 1).astype(int); L = a.mean(2); sat = a.max(2) - a.min(2)
        for x0, y0, x1, y1 in shave:                                               # grey fringe under wood or paint, joined to the outside
            b = np.zeros_like(S); b[y0:y1, x0:x1] = ((sat < 17) & (L > 45) & (S > 0))[y0:y1, x0:x1]; b = cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); _, l = cv2.connectedComponents(b); e = np.unique(l[(cv2.dilate((S == 0).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & (l > 0)]); S[np.isin(l, e) & (l > 0)] = 0; o = cv2.morphologyEx(S, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (19, 19))); S[y0:y1, x0:x1] = o[y0:y1, x0:x1]
        for t in trims: cv2.fillPoly(S, [np.round(np.asarray(t, float).reshape(-1, 2)).astype(np.int32)], 0)
        for t in adds: cv2.fillPoly(S, [np.round(np.asarray(t, float).reshape(-1, 2)).astype(np.int32)], 1)
        S = (cv2.GaussianBlur(S.astype(np.float32), (0, 0), soft) > .5).astype(np.uint8); a = im.astype(int); L = a.mean(2); sat = a.max(2) - a.min(2); inn = cv2.erode(S, np.ones((9, 9), np.uint8)); ring = (S > 0) & (inn == 0) & (L > 100) & (sat < 24) & (L > cv2.blur(L.astype(np.float32), (41, 41)) * 1.25)
        bs = cv2.blur(sat.astype(np.float32), (41, 41)); ring |= (S > 0) & (cv2.erode(S, np.ones((23, 23), np.uint8)) == 0) & (bs > 24) & (sat < bs * .5) & (L > 95)
        keep[:g.H // 3] = cv2.inpaint(im, (cv2.dilate(ring.astype(np.uint8), np.ones((3, 3), np.uint8)) | (cv2.erode(S, np.ones((4, 4), np.uint8)) == 0) & (cv2.dilate(S, np.ones((9, 9), np.uint8)) > 0)).astype(np.uint8), 4, cv2.INPAINT_TELEA); g.set_image('base', keep, 0); g.__dict__.pop('_bl', None); g.SM = S; return S
    def _topfit(g):
        if not hasattr(g, 'TF'):
            A = g.P0; U, V, N = A['TEXCOORD_0'], A['POSITION'], A['NORMAL']; k = (U[:, 1] > .335) & (U[:, 1] < .665) & (N[:, 1] > .8); M = np.c_[V[k][:, [0, 2]], np.ones(k.sum())]; w = np.ones(len(M))
            for _ in range(8): C = np.linalg.lstsq(M * w[:, None], U[k] * w[:, None], rcond=None)[0]; w = 1 / np.maximum(np.linalg.norm(M @ C - U[k], axis=1), 1e-4)
            g.TF = C; g.TW = np.abs(V[k][:, 0]).max()
        return g.TF
    def slab(g, S, w, bev=.003, top=False, eps=.9, rings=2, minpx=30, tint=1.0, dome=0.0, x0=0.0, wx=None, streak=.85):
        """Bevelled solid, 2 w wide, whose outline is the mask S (side-view pixels); it wears the side view. dome: extra roundness (0..1) for grips."""
        im = g.WI; cs, hi = cv2.findContours(S, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); DT = cv2.distanceTransform(S, cv2.DIST_L2, 5); px = abs(g.zy([1, 0])[0, 0] - g.zy([0, 0])[0, 0]); py = abs(g.zy([0, 1])[0, 1] - g.zy([0, 0])[0, 1]); mm = (px + py) / 2
        if hi is None: return
        for ci, c in enumerate(cs):
            if hi[0][ci][3] >= 0 or cv2.contourArea(c) < minpx: continue
            loops = [c] + [cs[j] for j in range(len(cs)) if hi[0][j][3] == ci and cv2.contourArea(cs[j]) > 14]; R = []
            for k, l in enumerate(loops):
                q = cv2.approxPolyDP(l, eps, True)[:, 0].astype(float)
                if len(q) < 3: continue
                P = g.zy(q + (0 if k == 0 else 0)); x, y = P.T; ar = (x * np.roll(y, -1) - np.roll(x, -1) * y).sum()
                if (ar < 0) != (k > 0): P = P[::-1]
                R.append(P)                                                       # outer counter-clockwise, holes clockwise: material on the left
            if not R: continue
            b = min(bev, w * .9); steps = [(b * (1 - np.cos(a)), b * (1 - np.sin(a))) for a in np.linspace(0, np.pi / 2, rings + 1)]; V, F, U, Lp, rimv = [], [], [], [], []
            for P in R:
                n = len(P); d0 = unit(P - np.roll(P, 1, 0)); d1 = unit(np.roll(P, -1, 0) - P); n0 = np.c_[-d0[:, 1], d0[:, 0]]; n1 = np.c_[-d1[:, 1], d1[:, 0]]; m = unit(n0 + n1); ln = 1 / np.maximum((m * n1).sum(1), .55); lim = np.ones(n)
                for i in range(n):
                    for f in (1, .7, .45, .25, .1):
                        t = P[i] + m[i] * ln[i] * b * f * 1.0; tx, ty = np.round(g.px(t)[0]).astype(int); lim[i] = f
                        if 0 <= ty < DT.shape[0] and 0 <= tx < DT.shape[1] and DT[ty, tx] * mm > b * f * .55: break
                rg = [P + (m * (ln * lim)[:, None]) * o for o, _ in steps]; Lp.append((P, rg, m))
            for s in (1, -1):
                for P, rg, m in Lp:
                    n = len(P)
                    for k in range(len(steps) - 1):
                        o = len(V)
                        for kk in (k, k + 1):
                            for i in range(n): rimv += [len(V)] if kk == 0 else []; V.append([x0 + s * (w - steps[kk][1]), rg[kk][i, 1], rg[kk][i, 0]]); U.append(g.px(rg[kk][i] + m[i] * (.0032 if kk == 0 else .0016))[0] / [g.WI, g.H])
                        for i in range(n): j = (i + 1) % n; f = [[o + i, o + j, o + n + j], [o + i, o + n + j, o + n + i]]; F += f if s < 0 else [t[::-1] for t in f]
                T = g._cdt([rg[-1] for _, rg, _ in Lp])
                for t in T:
                    o = len(V); V += [[x0 + s * w, p[1], p[0]] for p in t]; U += list(g.px(t) / [g.WI, g.H]); F.append([o, o + 1, o + 2] if s < 0 else [o, o + 2, o + 1])
            nside = len(F); TF = g._topfit() if top else None
            RV, RF, RU, RC = [], [], [], []
            for P, rg, m in Lp:                                                    # the rim, side to side: top view picture on top, tiled steel in the part's own colour elsewhere
                n = len(P); wy = w - steps[0][1]; co = g.tone(P + m * .010); co = sum(np.roll(co, q, 0) for q in range(-3, 4)) / 7
                for i in range(n):
                    j = (i + 1) % n; q = np.array([[x0 - wy, P[i, 1], P[i, 0]], [x0 + wy, P[i, 1], P[i, 0]], [x0 + wy, P[j, 1], P[j, 0]], [x0 - wy, P[j, 1], P[j, 0]]]); out = -(m[i] + m[j]); fl = np.cross(q[1] - q[0], q[2] - q[0])[[2, 1]] @ out < 0; f = [[0, 1, 2], [0, 2, 3]]; f = [t[::-1] for t in f] if fl else f
                    if top and -m[i, 1] > .75 and -m[j, 1] > .75: o = len(V); sc = min(1.0, .96 * g.TW / max(w, 1e-6)) if wx is None else wx; V += q.tolist(); U += [list(np.array([v[0] * sc, v[2], 1]) @ TF) for v in q]; F += [[o + t for t in f_] for f_ in f]
                    else: o = len(RV); RV += q.tolist(); RF += [[o + t for t in f_] for f_ in f]; RC += [co[i], co[i], co[j], co[j]]; vert = abs(m[i, 1]) > .7; RU += [[v[0] * 20, v[2] * 20] if vert else [v[0] * 20, v[1] * 20] for v in q]
            V, F = np.array(V, float), np.array(F, np.int64)
            fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); a = fn[:nside, 0] * (V[F[:nside]].mean(1)[:, 0] - x0) < 0; idx = np.where(a)[0]; F[idx] = F[idx][:, ::-1]
            if dome:                                                               # rounder towards the outline
                pp = np.round(g.px(V[:, [2, 1]])).astype(int); d = DT[np.clip(pp[:, 1], 0, DT.shape[0] - 1), np.clip(pp[:, 0], 0, DT.shape[1] - 1)]; mx = max(d.max(), 1); d[rimv] = 0; V[:, 0] = x0 + (V[:, 0] - x0) * (1 - dome * (1 - np.clip(d / mx, 0, 1)) ** 2)
            p = g.P[0]; n0 = len(p['A']['POSITION']); g.push(0, V, np.tile([0, 1., 0], (len(V), 1)), F, np.array(U), np.full(3, tint)); jobs = [(0, n0)]
            if RF:
                k1 = g._p1(); RV = np.array(RV, float)
                if dome: pp = np.round(g.px(RV[:, [2, 1]])).astype(int); RV[:, 0] = x0 + (RV[:, 0] - x0) * (1 - dome)
                n1 = len(g.P[k1]['A']['POSITION']); g.push(k1, RV, np.tile([0, 1., 0], (len(RV), 1)), np.array(RF), np.array(RU), np.full(3, .1)); g.P[k1]['A']['COLOR_0'][n1:, :3] = np.clip(np.array(RC) * streak / g.steel, 0, 1); jobs.append((k1, n1))
            g._lab(); s = [np.zeros(len(q['A']['POSITION']), bool) for q in g.P]
            for k, n in jobs: s[k][n:] = True
            g.normals(s, 38)
    def _p1(g):
        for i, p in enumerate(g.P):
            if p['mat'] == 1: return i
        p = dict(g.tile); p['A'] = {k: v[:0] for k, v in g.tile['A'].items()}; p['F'] = np.zeros((0, 3), np.int64); g.P.append(p); return len(g.P) - 1
    def _cdt(g, R):
        """Constrained triangulation (Blender's) of an outline with holes, safe against small self crossings."""
        import bpy; from mathutils import Vector; from mathutils.geometry import delaunay_2d_cdt
        P = np.vstack(R) * 1e3; e = []; n = 0
        for r in R: e += [(n + i, n + (i + 1) % len(r)) for i in range(len(r))]; n += len(r)
        v, _, f, *_ = delaunay_2d_cdt([Vector(p) for p in P], e, [], 0, 1e-5); v = np.array([tuple(q) for q in v]); T = v[np.array([t for t in f if len(t) == 3])]; c = T.mean(1); w = np.zeros(len(c))
        for r in R:                                                                # winding number of every triangle centre
            a = r * 1e3; b = np.roll(a, -1, 0)
            for (x0, y0), (x1, y1) in zip(a, b): s = (x1 - x0) * (c[:, 1] - y0) - (y1 - y0) * (c[:, 0] - x0); w += ((y0 <= c[:, 1]) & (y1 > c[:, 1]) & (s > 0)).astype(int) - ((y0 > c[:, 1]) & (y1 <= c[:, 1]) & (s < 0)).astype(int)
        T = T[w > 0] / 1e3; a = (T[:, 1, 0] - T[:, 0, 0]) * (T[:, 2, 1] - T[:, 0, 1]) - (T[:, 1, 1] - T[:, 0, 1]) * (T[:, 2, 0] - T[:, 0, 0]); T[a < 0] = T[a < 0][:, ::-1]; return T
    def _bridge(g, R):
        """Outer loop and hole loops joined into one simple polygon."""
        P = [tuple(p) for p in R[0]]; H = sorted(R[1:], key=lambda h: -h[:, 0].max())
        def cross(a, b, c, d):
            o = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < -1e-20 and o(c, d, a) * o(c, d, b) < -1e-20
        for h in H:
            best = None; Q = np.array(P); E = [(Q[i], Q[(i + 1) % len(Q)]) for i in range(len(Q))] + [(x[i], x[(i + 1) % len(x)]) for x in H for i in range(len(x))]; D = np.linalg.norm(Q[:, None] - h[None], axis=2); order = np.argsort(D.ravel())[:400]
            for o in order:
                i, j = divmod(int(o), len(h))
                if not any(cross(Q[i], h[j], a, b) for a, b in E): best = (i, j); break
            if best is None: continue
            i, j = best; hh = [tuple(p) for p in np.roll(h, -j, 0)]; P = P[:i + 1] + hh + [hh[0]] + P[i:]
        return np.array(P)
    def rebuild(g, cut, zones, base, rounds=(), keep=None, trims=(), adds=(), top=True, bev=.003, soft=1.6, rear=9, shave=()):
        """The stepped slabs go. zones: (polygon or box in pixels, half width[, options]); the rest gets the half width `base`. rounds: lists of (x, top, bottom) pixel rows turned round. keep: side-view x from which the old mesh stays (barrel clusters)."""
        g.steel = float(((g.image('base', 1) / 255.) ** 2.2).mean()); g.tile = g.P[1]; A = g.P[0]['A']; g.P0 = {k: v.copy() for k, v in A.items()}; S = g.outline(cut, trims, adds, soft, shave); S[:, :rear] = 0
        if keep is None: g.delete([k & (not p.get('new')) for k, p in zip(g.sel(bone='weapon'), g.P)])
        else: g.cut([[(-60, -200), (keep, -200), (keep, 800), (-60, 800)]], walls=False); S[:, int(keep) + 6:] = 0
        g.P = [p for i, p in enumerate(g.P) if i == 0 or len(p['F'])]
        for r in rounds:
            o = r[-1] if isinstance(r[-1], dict) else {}; r = [q for q in r if not isinstance(q, dict)]; Q = [(x, a) for x, a, b in r] + [(x, b) for x, a, b in r[::-1]]; rm = np.zeros_like(S); cv2.fillPoly(rm, [np.round(np.array(Q)).astype(np.int32)], 1); S[rm > 0] = 0; near = cv2.dilate(rm, np.ones((25, 9), np.uint8)) > 0; S[near & (cv2.morphologyEx(S, cv2.MORPH_OPEN, np.ones((11, 11), np.uint8)) == 0)] = 0; S[:, int(r[-1][0]) - 2:] *= r[-1][0] < 1000; z = [g.zy([x, 0])[0, 0] for x, a, b in r]; ya = np.array([g.zy([x, a])[0, 1] for x, a, b in r]); yb = np.array([g.zy([x, b])[0, 1] for x, a, b in r]); rr = (ya - yb) / 2; yc = float(np.median((ya + yb) / 2)); g.turned(list(zip(z, rr * o.get('k', 1))), yc, xc=o.get('x', 0), rt=rr, capf=o.get('capf', False), capb=o.get('capb', False), segs=o.get('segs', 40), tint=o.get('tint', 1.0))
        left = S.copy(); done = []; g.L = g.L[:len(g.P)]
        for z in zones:
            q = np.asarray(z[0], float); m = np.zeros_like(S); o = z[2] if len(z) > 2 else {}
            if q.ndim == 1: m[max(int(q[1]), 0):int(q[3]), max(int(q[0]), 0):int(q[2])] = 1
            else: cv2.fillPoly(m, [np.round(q).astype(np.int32)], 1)
            yy = np.where(m.any(1))[0][0]
            if yy > 140 and np.where(m.any(0))[0][0] > 190 and z[1] >= .008 and not o.get('exact'): b = cv2.dilate(m, np.ones((1, 47), np.uint8)); b[:yy + 40] = 0; b[-14:] |= b[-15]; m |= b
            if yy > 140 and np.where(m.any(0))[0][0] > 190 and z[1] >= .008 and not o.get('exact'):                    # no thin spurs of backdrop on grips and magazines
                q = m & left; k = cv2.morphologyEx(q, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (o.pop('spur', 19),) * 2)); d = (q > 0) & (k == 0); d[:yy + 14] = 0; S[d] = 0; left = left & S
            o.pop('spur', 0); done.append((m & left, z[1], o)); left = left & (1 - m)
        n, l, st, _ = cv2.connectedComponentsWithStats(S)
        for i in range(1, n):
            if st[i, 4] < 350: S[l == i] = 0; left[l == i] = 0
        done.append((left, base, dict(top=top)))
        for m, w, o in done:
            m = m & S
            m = cv2.dilate(m, np.ones((5, 5), np.uint8)) & S if not o.get('exact') else m
            if m.any(): o = {k: v for k, v in o.items() if k != 'exact'}; o.setdefault('bev', bev); g.slab(m, w, **o)
        g._lab()
    def flash(g, px):
        """Rest place of the muzzle flash (hidden inside the prop), and the Fire keys that wait there."""
        b = g.J['nodes'][g.joints[g.bones.index('flash')]]; o = np.array(b['translation'], float); t = g.zy([px])[0]; w = g.pivot('flash'); c = g.bounds(g.sel(bone='flash')); d = np.array([0, t[1] - (c[0] + c[1])[1] / 2, t[0] - (c[0] + c[1])[2] / 2]); b['translation'] = [float(v) for v in o + d]
        for a in g.J['animations']:
            try: g.clip(a['name'], 'flash', lambda q, v: np.where((np.abs(v - o) < 2e-3).all(1)[:, None], o + d, v), 'translation')
            except KeyError: pass
        return d
    def seat_flash(g):
        """The resting muzzle flash glows, so it must lie wholly inside the prop: nearest place where both sides cover it."""
        body = g.sel(bone='weapon'); lo, hi = g.bounds(g.sel(bone='flash')); h = (hi - lo) / 2; r = np.array(g.J['nodes'][g.joints[g.bones.index('flash')]]['translation'], float); c = (lo + hi) / 2; B = g.bounds(body); V = np.vstack([p['A']['POSITION'][p['F'][k[p['F']].all(1)]] for p, k in zip(g.P, body)]); n = 220; zs = np.linspace(B[0][2], B[1][2], n * 3); ys = np.linspace(B[0][1], B[1][1], n); D = {}
        for s in (1, -1):                                                          # nearest cover on each side, as a depth picture
            d = np.zeros((n, n * 3)); V = V.reshape(-1, 3, 3)
            for a, b, e in V:
                if min(s * a[0], s * b[0], s * e[0]) < h[0] + .0015: continue
                t = np.array([[(q[2] - zs[0]) / (zs[1] - zs[0]), (q[1] - ys[0]) / (ys[1] - ys[0])] for q in (a, b, e)]); cv2.fillConvexPoly(d, np.round(t).astype(np.int32), 1)
            D[s] = d
        ok = ((D[1] > 0) & (D[-1] > 0)).astype(np.uint8); kz, ky = int(np.ceil(2 * h[2] / (zs[1] - zs[0]))) + 5, int(np.ceil(2 * h[1] / (ys[1] - ys[0]))) + 5; ok = cv2.erode(ok, np.ones((ky | 1, kz | 1), np.uint8), borderType=cv2.BORDER_CONSTANT, borderValue=0); yy, xx = np.where(ok)
        if not len(yy): print('  no room for the flash', g.id); return
        q = np.hypot(zs[xx] - c[2], ys[yy] - c[1]).argmin(); g.flash(g.px([zs[xx[q]], ys[yy[q]]])[0])
    # ---- seated hardware
    def side(g, z, y, s=1): h = g.ray([s, y, z], [-s, 0, 0], g.sel(bone='weapon')); return None if h is None else h[0]
    def top(g, z, x=0, up=1): h = g.ray([x, 9 * up, z], [0, -up, 0], g.sel(bone='weapon')); return None if h is None else h[1]
    def screw(g, zy, r=.005, col=(.12, .12, .13), both=True, slot=True):
        for z, y in np.atleast_2d(zy):
            for s in (1, -1) if both else (1,):
                x = g.side(z, y, s)
                if x is None: continue
                x = abs(x); g.lathe([s * (x - .002), y, z], [s * (x + r * .42), y, z], [(0, r * 1.25), (.62, r * 1.25), (.72, r), (.93, r), (1, r * .85), (1, r * .5), (.72, r * .45)], 14, color=col, bone='weapon', rough=.35, metal=.8)
    def muzzle(g, z, y, r, bore, L=.05, col=(.1, .1, .105), x=0, back=.01, rings=(), rough=.38, metal=.85, segs=36, depth=None):
        """Turned muzzle with a real dark bore. z: front face; L: length behind it; rings: (0..1 along, extra radius, width)."""
        prof = [(0, r - .002), (.03, r)]
        for a, h, w in rings: prof += [(a - w / 2, r), (a - w / 2 + .01, r + h), (a + w / 2 - .01, r + h), (a + w / 2, r)]
        prof += [(.95, r), (1, r - .05 * L), (1, bore + .0015), (.97, bore)]; d = depth or L * .8; prof += [(1 - d / L, bore)]
        g.lathe([x, y, z - L], [x, y, z], prof, segs, color=col, bone='weapon', rough=rough, metal=metal, wear=.1); g.cyl([x, y, z - d - .001], [x, y, z - d + .002], bore * 1.02, color=(.002, .002, .002), bone='weapon', rough=.9, metal=0, wear=0)
        g.lathe([x, y, z - d], [x, y, z - d * .35], [(0, bore * .5), (0, bore * .985), (1, bore * .985), (1, bore * .97), (.05, bore * .96)], segs, color=(.006, .006, .006), bone='weapon', rough=.8, metal=.2, wear=0)
    def pad(g, y0, y1, w, z=None, th=.012, n=7, col=(.018, .018, .019), z1=None):
        """Ribbed rubber butt pad on the rear face; z1: rear z at the top when the butt leans."""
        z = g.lo[2] if z is None else z; z1 = z if z1 is None else z1; an = np.degrees(np.arctan2(z1 - z, y1 - y0)); R = rotm('x', an); c = [0, (y0 + y1) / 2, (z + z1) / 2 - th * .35]; h = (y1 - y0) / np.cos(np.radians(an))
        g.box(c, [w, h, th], bev=.004, rot=R, color=col, bone='weapon', rough=.85, metal=0)
        for i in range(n): t = (i + .5) / n - .5; g.box(np.array(c) + R @ np.array([0, t * h * .84, -th * .5]), [w * .8, h * .84 / n * .55, .005], bev=.0015, rot=R, color=np.array(col) * 1.7, bone='weapon', rough=.8, metal=0)
    def rail(g, z0, z1, y=None, w=.021, up=1, pitch=.010, col=(.035, .035, .037), h=.007):
        """Slotted accessory rail lying on the top (up=1) or underside (up=-1)."""
        ys = [g.top(z, 0, up) for z in np.linspace(z0, z1, 9)]; ys = [v for v in ys if v is not None]; y = (max(ys) if up > 0 else min(ys)) if y is None else y
        g.box([0, y + up * h * .1, (z0 + z1) / 2], [w * .72, h, z1 - z0], bev=.001, color=col, bone='weapon', rough=.5, metal=.6); n = max(2, int((z1 - z0) / pitch))
        for i in range(n): z = z0 + (i + .5) * (z1 - z0) / n; g.box([0, y + up * h * .72, z], [w, h * .62, (z1 - z0) / n * .56], bev=.0012, color=col, bone='weapon', rough=.45, metal=.6)
    def strap(g, px, w=.012, th=.0036, col=(.05, .05, .052), rough=.45, metal=.7, segs=10, dx=0):
        """Bent strip (trigger guards, triggers, loops) along side-view pixels, centred on the prop."""
        P = g.zy(px); n = 6; Q = np.vstack([P[0] * 2 - P[1], P, P[-1] * 2 - P[-2]]); t = np.linspace(0, 1, n, endpoint=False)[:, None]; C = [.5 * ((2 * Q[i]) + (Q[i + 1] - Q[i - 1]) * t + (2 * Q[i - 1] - 5 * Q[i] + 4 * Q[i + 1] - Q[i + 2]) * t ** 2 + (-Q[i - 1] + 3 * Q[i] - 3 * Q[i + 1] + Q[i + 2]) * t ** 3) for i in range(1, len(Q) - 2)]
        C = np.vstack(C + [P[-1:]]); s = g.tube(np.c_[np.full(len(C), dx), C[:, 1], C[:, 0]], th / 2, segs, color=col, bone='weapon', rough=rough, metal=metal, wear=.1); k = w / th; g.warp(s, lambda V: np.c_[(V[:, 0] - dx) * k + dx, V[:, 1:]]); g.normals(s, 50); return s
    def lines(g, boxes, dark=30, hat=18):
        """Black hairlines drawn across the side view by the old skin are painted out."""
        f = g.image('base', 0); L = f.mean(2).astype(np.uint8); h = cv2.morphologyEx(L, cv2.MORPH_BLACKHAT, np.ones((7, 7), np.uint8)); m = np.zeros_like(L)
        for x0, y0, x1, y1 in boxes: m[y0:y1, x0:x1] = ((h > hat) & (L < dark))[y0:y1, x0:x1]
        g.set_image('base', cv2.inpaint(f, cv2.dilate(m, np.ones((3, 3), np.uint8)), 4, cv2.INPAINT_TELEA), 0)
    # ---- pixel-placed parts
    def yz(g, x, y): z, h = g.zy([x, y])[0]; return float(z), float(h)
    def mm(g, d): return float(abs(g.zy([0, d])[0, 1] - g.zy([0, 0])[0, 1]))
    def butt(g, top, bot, w, n=8, th=.012, col=(.018, .018, .019)):
        """Ribbed pad between two pixels on the rear edge."""
        (z1, y1), (z0, y0) = g.yz(*top), g.yz(*bot); g.pad(y0, y1, w * 2, z=z0, z1=z1, th=th, n=n, col=col)
    def muz(g, x, yt, yb, bore=.55, L=22, col=(.07, .07, .072), slots=0, **kw):
        """Muzzle ring in pixels: x of the front face, top and bottom rows, bore as a share of the radius, L pixels long."""
        z, a = g.yz(x, yt); _, b = g.yz(x, yb); r = (a - b) / 2; Lm = abs(g.yz(L, 0)[0] - g.yz(0, 0)[0]); kw.setdefault('rough', .42); kw.setdefault('metal', .7); g.muzzle(z, (a + b) / 2, r, r * bore, L=Lm, col=col, **kw)
        for k in range(slots): t = 2 * np.pi * k / slots; d = np.array([np.cos(t), np.sin(t), 0]); g.box(d * r + [0, (a + b) / 2, z - Lm * .55], [r * .12, r * .32, Lm * .5], rot=rotm('z', np.degrees(t)), color=(.004, .004, .004), bone='weapon', rough=.9, metal=0)
    def cluster(g, x0, x1, yt, yb, n=6, col=(.05, .05, .052), r=None, plate=True, core=True, xp=None):
        """Ring of barrels from x0 to x1 inside the rows yt..yb, with a bored front plate."""
        z0, a = g.yz(x0, yt); z1, b = g.yz(x1, yb); R = (a - b) / 2; yc = (a + b) / 2; r = r or R * min(.30, .8 * np.sin(np.pi / n) / (1 + np.sin(np.pi / n)) * 1.05); q = R - r * 1.12
        for k in range(n):
            t = 2 * np.pi * (k + .5) / n; c = np.array([q * np.cos(t), yc + q * np.sin(t), 0]); e = [0, 0, z1]; g.lathe(c + [0, 0, z0], c + e, [(0, r), (.985, r), (1, r * .9), (1, r * .62), (.93, r * .6), (.93, .0005)], 18, color=col, bone='weapon', rough=.32, metal=.85, wear=.1); g.cyl(c + [0, 0, z1 - (z1 - z0) * .07 - .0004], c + [0, 0, z1 - (z1 - z0) * .07 + .0008], r * .61, color=(.002, .002, .002), bone='weapon', rough=.9, metal=0, segs=18, wear=0)
        if core: g.cyl([0, yc, z0], [0, yc, z1 - .006], max(q - r * 1.3, .004), color=np.array(col) * .6, bone='weapon', rough=.5, metal=.7)
        if plate:
            zp = z1 - .012 if xp is None else g.yz(xp, 0)[0]; g.lathe([0, yc, zp - .012], [0, yc, zp], [(0, R * .97), (.8, R * .97), (1, R * .93), (1, 0.0006)], 40, color=np.array(col) * 1.3, bone='weapon', rough=.45, metal=.7)
    def disc(g, x, yt, yb, front=True, col=(.1, .1, .1), rough=.45, metal=.6, prof=None):
        """Turned cover on the flat end of a round part."""
        z, a = g.yz(x, yt); _, b = g.yz(x, yb); R = (a - b) / 2; yc = (a + b) / 2; s = 1 if front else -1; g.lathe([0, yc, z - s * .004], [0, yc, z + s * .006], prof and [(p, r * R) for p, r in prof] or [(0, R * 1.0), (.45, R * 1.0), (.75, R * .94), (.75, R * .78), (.45, R * .74), (.45, R * .5), (1, R * .46), (1, R * .2), (.6, R * .16), (.6, .0005)], 48, color=col, bone='weapon', rough=rough, metal=metal)
    def lens(g, x, yt, yb, front=True, col=(.02, .05, .09)):
        z, a = g.yz(x, yt); _, b = g.yz(x, yb); R = (a - b) / 2; yc = (a + b) / 2; s = 1 if front else -1; g.lathe([0, yc, z - s * .008], [0, yc, z + s * .004], [(0, R * 1.03), (.9, R * 1.03), (1, R * .98), (1, R * .84), (.45, R * .8)], 36, color=(.03, .03, .032), bone='weapon', rough=.45, metal=.5); g.lathe([0, yc, z - s * .004], [0, yc, z + s * .001], [(0, R * .8), (.4, R * .8), (.8, R * .5), (1, R * .05)], 36, color=col, bone='weapon', rough=.06, metal=.3, angle=60, wear=0)
    def post(g, x, rows, col=(.09, .09, .09), xo=0, **kw):
        """Upright turned column at side-view x: rows of (y pixel, radius in x pixels), top to bottom."""
        z = g.yz(x, 0)[0]; Y = [g.yz(x, y)[1] for y, _ in rows]; k = abs(g.yz(1, 0)[0] - g.yz(0, 0)[0]); kw.setdefault('rough', .45); kw.setdefault('metal', .6); y0, y1 = Y[0], Y[-1]; g.lathe([xo, y0, z], [xo, y1, z], [((y - y0) / (y1 - y0), r * k) for y, (_, r) in zip(Y, rows)], 44, color=col, bone='weapon', **kw)
    def dark(g, boxes, thr=120):
        """Slots of brakes and shrouds that show the pale backdrop turn black."""
        f = g.image('base', 0); L = cv2.GaussianBlur(f, (0, 0), 1).mean(2)
        for x0, y0, x1, y1 in boxes: b = np.zeros(L.shape, np.uint8); b[y0:y1, x0:x1] = L[y0:y1, x0:x1] > thr; b = cv2.dilate(b, np.ones((3, 3), np.uint8)); f[b > 0] = (12, 12, 12)
        g.set_image('base', f, 0)
    def finish(g, normal=None, depth=None, gain=None, rough=None, metal=None, steel=1.5, smetal=.45, srough=.55):
        g.material(0, normal=normal, depth=depth, rough=rough, metal=metal, color=None if gain is None else np.broadcast_to(gain, 3)); g.material(1, metal=smetal, rough=srough)
        for p in g.P:
            if p['mat'] == 1: p['A']['COLOR_0'][:, :3] = np.clip(p['A']['COLOR_0'][:, :3] * steel, 0, 1)
def sheet(ids, out):
    """Side views with the covered outline and the found openings, for reading pixel coordinates."""
    rows = []
    for i in ids:
        g = Prop(i); im, M = g.view(); pol = g.pale(); im = (im * np.where(M[..., None] > 0, 1, .35)).astype(np.uint8); y0, y1 = np.where(M.any(1))[0][[0, -1]]; im = cv2.resize(im, None, fx=1.5, fy=1.5)
        for q in pol: cv2.polylines(im, [np.round(q * 1.5 + .7).astype(np.int32)], True, (0, 0, 255), 1)
        for x in range(0, g.WI, 50): cv2.line(im, (int(x * 1.5), 0), (int(x * 1.5), im.shape[0]), (255, 255, 0) if x % 100 == 0 else (90, 90, 0), 1) if x % 100 == 0 else None; cv2.putText(im, str(x), (int(x * 1.5) + 1, im.shape[0] - 3), 0, .35, (0, 255, 255), 1)
        for y in range(0, g.H // 3, 50): cv2.line(im, (0, int(y * 1.5)), (6, int(y * 1.5)), (0, 255, 255), 1); cv2.putText(im, str(y), (8, int(y * 1.5) + 4), 0, .35, (0, 255, 255), 1); cv2.line(im, (0, int(y * 1.5)), (im.shape[1], int(y * 1.5)), (90, 90, 0), 1) if y % 100 == 0 else None
        cv2.putText(im, i, (600, 14), 0, .5, (0, 255, 0), 1); s = g.S; print(i, 'z = %.4f + %.6f px; y = %.4f %+.6f py' % (*[float(v) for v in (g.zy([0, 0])[0, 0], g.zy([1, 0])[0, 0] - g.zy([0, 0])[0, 0])], float(g.zy([0, 0])[0, 1]), float(g.zy([0, 1])[0, 1] - g.zy([0, 0])[0, 1])), 'bounds', g.lo.round(3), g.hi.round(3), 'pale', len(pol), 'fit', np.abs(s[0, 1]) < 1e-3); rows.append(im)
    cv2.imwrite(out, np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
if __name__ == '__main__': sheet(sys.argv[2:], sys.argv[1])
