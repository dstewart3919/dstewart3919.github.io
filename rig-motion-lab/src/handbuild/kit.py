"""Hand-build kit for the five-view vehicle sheets (front | side | back on top, plan | underside below).
The sheet itself is the colour atlas (textures/<id>/albedo.webp, top 720 rows); its normal and height maps (made by the
vehicle pipeline with the Parallax Texture Generator photo path) are reused. A model is built by hand from:
  loft()   a superellipse body along the length: top and bottom from the side outline, half-width from the plan
  slab()   a flat part traced from a region of a view's outline (fins, claws, spikes, wings), rounded edges
  tube()   a tapered elliptic tube along a hand-set path (legs, claws, pods)
  parts    cylinders and boxes from mech_model for nozzles, wheels, guns
Every face takes the sheet view that looks at it (plan, underside, side, front, back). Nose is +Z, ground is the side
view's lowest point."""
import sys, io, json, numpy as np, cv2
from PIL import Image
from scipy.spatial import Delaunay
from scipy.ndimage import median_filter, gaussian_filter1d
sys.path.insert(0, '/home/claude/rig-motion-lab/src'); sys.path.insert(0, '/home/claude/mech')
import build_hypercar as H
from build_hypercar import P
from mech_model import lin, PARTS, Fr, box, cyl, tube as hose
REPO = '/home/claude/rig-motion-lab/'; TAU = 2 * np.pi
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def line(pts):
    p = np.asarray(pts, float); return lambda x: np.where((np.asarray(x) >= p[0, 0]) & (np.asarray(x) <= p[-1, 0]), np.interp(x, p[:, 0], p[:, 1]), np.nan)
def bil(img, p):
    x = np.clip(p[:, 0], 0, img.shape[1] - 1.001); y = np.clip(p[:, 1], 0, img.shape[0] - 1.001); x0 = x.astype(int); y0 = y.astype(int); fx = x - x0; fy = y - y0
    return img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy) + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy
def cut_views(img, thr=14, det=4.0):
    """Object mask on the light-grey backdrop: differs from the backdrop AND has surface detail (soft shadows have none)."""
    a = img.astype(np.float32); lum = a.mean(2); sat = a.max(2) - a.min(2); bg = cv2.medianBlur(cv2.resize(lum, None, fx=0.125, fy=0.125).astype(np.uint8), 31).astype(np.float32); bg = cv2.resize(bg, lum.shape[::-1])
    d = cv2.GaussianBlur(np.abs(cv2.Laplacian(lum, cv2.CV_32F, ksize=3)), (0, 0), 1.6)
    m = ((((np.abs(lum - bg) > thr) & (d > det)) | (sat > 45) | (lum < bg - 70))).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    k, lb, st, _ = cv2.connectedComponentsWithStats(m); big = [i for i in range(1, k) if st[i, 4] > 2500]; out = np.zeros_like(m)
    for i in big: out[lb == i] = 1
    inv = 1 - out; k2, lb2, st2, _ = cv2.connectedComponentsWithStats(inv.astype(np.uint8))
    for i in range(1, k2):
        x, y, w, h, n = st2[i]
        if n < 0.004 * out.sum() and x > 0 and y > 0 and x + w < m.shape[1] and y + h < m.shape[0]: out[lb2 == i] = 1
    return out
class Sheet:
    def __init__(g, mid, L, nose_left=True, plan='left', boxes=None, thr=14, det=4.0, row_split=None, ygnd=None):
        """L: length in metres. plan: where the nose points in the plan and underside views ('left', 'right', 'down', 'up')."""
        g.id = mid; g.L = L; im = np.asarray(Image.open(REPO + 'textures/%s/albedo.webp' % mid).convert('RGB'))[:720, :, ::-1].copy(); g.img = im; g.H, g.W = im.shape[:2]
        m = cut_views(im, thr, det); g.full = m; k, lb, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8))
        if boxes is None:
            rs = row_split or 360; comp = [i for i in range(1, k) if st[i, 4] > 2500]; up = sorted([i for i in comp if st[i, 1] + st[i, 3] / 2 < rs], key=lambda i: st[i, 0]); lo = sorted([i for i in comp if st[i, 1] + st[i, 3] / 2 >= rs], key=lambda i: st[i, 0])
            def merge(ids): x0 = min(st[i, 0] for i in ids); y0 = min(st[i, 1] for i in ids); x1 = max(st[i, 0] + st[i, 2] for i in ids); y1 = max(st[i, 1] + st[i, 3] for i in ids); return (x0, y0, x1, y1)
            def groups(ids, n):
                seeds = sorted(sorted(ids, key=lambda i: -st[i, 4])[:n], key=lambda i: st[i, 0]); gs = [[i] for i in seeds]; cx = lambda i: st[i, 0] + st[i, 2] / 2
                for i in ids:
                    if i not in seeds: gs[int(np.argmin([abs(cx(i) - cx(s_)) for s_ in seeds]))].append(i)
                return gs
            thirds = groups(up, 3); halves = groups(lo, 2)
            boxes = dict(zip(('front', 'side', 'back', 'top', 'under'), [merge(t) for t in thirds + halves]))
        g.box = boxes; g.mask = {}
        for v, (x0, y0, x1, y1) in boxes.items(): mm = np.zeros_like(m, bool); mm[y0:y1, x0:x1] = m[y0:y1, x0:x1] > 0; g.mask[v] = mm
        g.nl = nose_left; g.plan = plan; g.bb = {v: g._bb(v) for v in boxes}; x0, y0, x1, y1 = g.bb['side']; g.S = L / (x1 - x0); g.ygnd = y1 if ygnd is None else ygnd; g.Hm = (y1 - y0) * g.S
        px0, py0, px1, py1 = g.bb['top']; g.St = L / ((px1 - px0) if plan in ('left', 'right') else (py1 - py0))
        g.Wm = ((py1 - py0) if plan in ('left', 'right') else (px1 - px0)) * g.St
        for v in ('front', 'back'): fx0, fy0, fx1, fy1 = g.bb[v]; setattr(g, 'S' + v[0], g.Hm / (fy1 - fy0))
    def _bb(g, v): ys, xs = np.where(g.mask[v]); return xs.min(), ys.min(), xs.max(), ys.max()
    # side view frame
    def Z(g, x): x0, _, x1, _ = g.bb['side']; a = (np.asarray(x, float) - x0) if g.nl else (x1 - np.asarray(x, float)); return g.L / 2 - a * g.S
    def Y(g, y): return (g.ygnd - np.asarray(y, float)) * g.S
    def sx(g, Z): x0, _, x1, _ = g.bb['side']; a = (g.L / 2 - Z) / g.S; return x0 + a if g.nl else x1 - a
    def P3(g, pts, X=0.0): p = np.asarray(pts, float); return np.stack([np.broadcast_to(X, len(p)).astype(float), g.Y(p[:, 1]), g.Z(p[:, 0])], 1)
    # plan frame: pixel (x, y) of the plan view <-> (X, Z)
    def plan_px(g, view, X, Z):
        x0, y0, x1, y1 = g.bb[view]; a = (g.L / 2 - Z) / g.St; sg = 1 if view == 'top' else -1; X = X / getattr(g, 'pk', 1.0)      # pk: plan drawn wider than the true beam (perspective)
        if g.plan == 'left': return x0 + a, (y0 + y1) / 2 - sg * X / g.St
        if g.plan == 'right': return x1 - a, (y0 + y1) / 2 + sg * X / g.St
        if g.plan == 'down': return (x0 + x1) / 2 - sg * X / g.St, y1 - a
        return (x0 + x1) / 2 + sg * X / g.St, y0 + a
    def uv(g, view, V):
        X, Y, Z = V.T
        if view in ('top', 'under'): x, y = g.plan_px(view, X, Z)
        elif view == 'side': x, y = g.sx(Z), g.ygnd - Y / g.S
        else:
            x0, y0, x1, y1 = g.bb['front' if view == 'front' else 'back']; s = g.Sf if view == 'front' else g.Sb; x = (x0 + x1) / 2 + (1 if view == 'front' else -1) * X / s; y = y1 - Y / s
        return np.stack([x / g.W, y / g.H], 1)
    def add(g, bone, V, T, ref=None, w=(1, 1, 1, 0.75, 0.75)):
        V = np.asarray(V, float); T = np.asarray(T, int); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); nr = np.linalg.norm(f, axis=1); k = nr > 1e-14; T, f, nr = T[k], f[k], nr[k]
        if ref is not None: fl = (f * ref(V[T].mean(1))).sum(1) < 0; T[fl] = T[fl][:, ::-1]; f[fl] *= -1
        n_ = f / nr[:, None]; cls = np.argmax(np.stack([w[0] * n_[:, 1], w[1] * -n_[:, 1], w[2] * np.abs(n_[:, 0]), w[3] * n_[:, 2], w[4] * -n_[:, 2]], 1), 1)
        vw = ['top', 'under', 'side', 'front', 'back']; n = len(V); T2 = T + cls[:, None] * n; UV = np.vstack([g.uv(v, V) for v in vw]); V5 = np.vstack([V] * 5)
        used = np.unique(T2); rm = np.full(5 * n, -1); rm[used] = np.arange(len(used)); H.GROUPS['photo'].append(dict(V=V5[used], T=rm[T2], C=np.ones((len(used), 3)), bone=bone, UV=UV[used]))
    def grid(g, Pg, bone, ref, **kw):
        n, m = Pg.shape[:2]; idx = np.arange(n * m).reshape(n, m); a, b, c, d = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
        g.add(bone, Pg.reshape(-1, 3), np.vstack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), ref, **kw)
    def halfwidth(g, view='top'):
        """Half-width (px of the plan scale) per plan station a = 0..len from the nose."""
        m = g.mask[view]; x0, y0, x1, y1 = g.bb[view]; out = []
        if g.plan in ('left', 'right'):
            for x in (range(x0, x1 + 1) if g.plan == 'left' else range(x1, x0 - 1, -1)): c = np.where(m[:, x])[0]; out.append((c.max() - c.min()) / 2 if len(c) else 0)
        else:
            for y in (range(y1, y0 - 1, -1) if g.plan == 'down' else range(y0, y1 + 1)): c = np.where(m[y])[0]; out.append((c.max() - c.min()) / 2 if len(c) else 0)
        return np.array(out, float)
    def loft(g, x0=None, x1=None, top_clip=None, bot_clip=None, wmax=None, wscale=1.0, n=110, m=56, ex=2.4, bone='body', view='top', wfun=None, lean=0.0):
        """Body between side-view columns x0..x1 (px). top_clip/bot_clip: line() limits (side px). wmax: cap on the half-width (m)."""
        sm = g.mask['side']; bx0, _, bx1, _ = g.bb['side']; x0 = bx0 if x0 is None else int(x0); x1 = bx1 if x1 is None else int(x1); xs = np.arange(x0, x1 + 1); T = np.full(len(xs), np.nan); B = T.copy()
        for i, x in enumerate(xs):
            c = np.where(sm[:, x])[0]
            if not len(c): continue
            t, b = c.min(), c.max()
            if top_clip is not None and not np.isnan(top_clip(x)): t = max(t, top_clip(x))
            if bot_clip is not None and not np.isnan(bot_clip(x)): b = min(b, bot_clip(x))
            T[i], B[i] = t, max(b, t + 2)
        hw = g.halfwidth(view) * g.St; zz = g.Z(xs); a = (g.L / 2 - zz) / g.St; W = np.interp(a, np.arange(len(hw)), hw) * wscale
        if wfun is not None: W = wfun(zz, W)
        if wmax is not None: W = np.minimum(W, wmax)
        for arr in (T, B):
            ok = ~np.isnan(arr); arr[:] = np.interp(np.arange(len(arr)), np.where(ok)[0], arr[ok]); arr[:] = gaussian_filter1d(median_filter(arr, 5), 2.0)
        W = np.maximum(gaussian_filter1d(median_filter(W, 5), 2.0), 2 * g.S)
        k = np.linspace(0, len(xs) - 1, n).astype(int); zk = zz[k]; yc = g.Y((T[k] + B[k]) / 2); hh = (B[k] - T[k]) / 2 * g.S; wk = W[k]; g.rz = (zk, yc, hh, wk, ex)
        th = np.linspace(0, TAU, m + 1); c, s_ = np.cos(th), np.sin(th)
        rings = np.array([np.stack([w * np.sign(c) * np.abs(c) ** (2 / ex), y + h * np.sign(s_) * np.abs(s_) ** (2 / ex), np.full_like(th, z)], 1) for z, y, h, w in zip(zk, yc, hh, wk)])
        o = np.argsort(zk); g.grid(rings, bone, lambda p: p - np.stack([np.zeros(len(p)), np.interp(p[:, 2], zk[o], yc[o]), p[:, 2]], 1))
        for r, z, y in ((rings[0], zk[0], yc[0]), (rings[-1], zk[-1], yc[-1])):
            sg = np.sign(z - zk.mean()) or 1.0; g.add(bone, np.vstack([r[:-1], [[0, y, z + sg * 0.002 * g.L]]]), [(i, (i + 1) % m, m) for i in range(m)], lambda p, sg=sg: np.tile([0, 0, sg], (len(p), 1)))
    def loft_tab(g, tab, n=90, m=48, ex=2.4, bone='body', yoff=0.0, **kw):
        """Hand body: tab rows of (side x px, top y px, bottom y px, half-width m); smooth through the rows."""
        t = np.asarray(tab, float); xs = np.linspace(t[0, 0], t[-1, 0], n); T = P(t[:, 0], t[:, 1])(xs); B = P(t[:, 0], t[:, 2])(xs); wk = np.maximum(P(t[:, 0], t[:, 3])(xs), 1e-3)
        zk = g.Z(xs); yc = g.Y((T + B) / 2) + yoff; hh = np.maximum((B - T) / 2 * g.S, 1e-3); g.rz = (zk, yc, hh, wk, ex); th = np.linspace(0, TAU, m + 1); c, s_ = np.cos(th), np.sin(th)
        rings = np.array([np.stack([w * np.sign(c) * np.abs(c) ** (2 / ex), y + h * np.sign(s_) * np.abs(s_) ** (2 / ex), np.full_like(th, z)], 1) for z, y, h, w in zip(zk, yc, hh, wk)])
        o = np.argsort(zk); g.grid(rings, bone, lambda p: p - np.stack([np.zeros(len(p)), np.interp(p[:, 2], zk[o], yc[o]), p[:, 2]], 1), **kw)
        for r, z, y in ((rings[0], zk[0], yc[0]), (rings[-1], zk[-1], yc[-1])):
            sg = np.sign(z - zk.mean()) or 1.0; g.add(bone, np.vstack([r[:-1], [[0, y, z + sg * 0.002 * g.L]]]), [(i, (i + 1) % m, m) for i in range(m)], lambda p, sg=sg: np.tile([0, 0, sg], (len(p), 1)), **kw)
    def plate(g, a, b, c, d, th, bone='body', taper=0.5, **kw):
        """Wing or fin plate: corners a (root leading), b (root trailing), c (tip trailing), d (tip leading); th thick at the root, th*taper at the tip; bevelled edges."""
        a, b, c, d = (np.asarray(v, float) for v in (a, b, c, d)); nrm = np.cross(b - a, d - a); nrm /= np.linalg.norm(nrm); ctr = (a + b + c + d) / 4
        ins = lambda p, k: p + (ctr - p) * k; V = []
        for p, t in ((a, th), (b, th), (c, th * taper), (d, th * taper)): V += [ins(p, 0.0), ins(p, 0.12) + nrm * t / 2, ins(p, 0.12) - nrm * t / 2]
        V = np.array(V); T = []
        for i in range(4):
            j = (i + 1) % 4; e0, u0, l0, e1, u1, l1 = 3 * i, 3 * i + 1, 3 * i + 2, 3 * j, 3 * j + 1, 3 * j + 2; T += [(e0, e1, u1), (e0, u1, u0), (e0, l1, e1), (e0, l0, l1)]
        T += [(1, 4, 7), (1, 7, 10), (2, 8, 5), (2, 11, 8)]; g.add(bone, V, T, lambda p: p - ctr, **kw)
    def surf(g, z, y):
        zk, yc, hh, wk, ex = g.rz; o = np.argsort(zk); w = np.interp(z, zk[o], wk[o]); c = np.interp(z, zk[o], yc[o]); h = np.interp(z, zk[o], hh[o]); return w * np.clip(1 - np.abs((y - c) / np.maximum(h, 1e-6)) ** ex, 0, 1) ** (1 / ex)
    def top_at(g, z, x=0.0):
        zk, yc, hh, wk, ex = g.rz; o = np.argsort(zk); w = np.interp(z, zk[o], wk[o]); c = np.interp(z, zk[o], yc[o]); h = np.interp(z, zk[o], hh[o]); return c + h * np.clip(1 - np.abs(x / np.maximum(w, 1e-6)) ** ex, 0, 1) ** (1 / ex)
    def slab(g, region, t, bevel, view='side', off=0.0, bone='body', step=2.5, mirror=False, cant=0.0, pivot=None, height=None):
        """Flat part traced from a boolean region (full-sheet pixels) of a view. side: lies in the YZ plane at X=off (mirror: also -off;
        cant: degrees leaned outward about pivot). top/under: lies in the XZ plane at Y=off, or on height(X, Z) if given."""
        reg = cv2.GaussianBlur(region.astype(np.float32), (0, 0), 1.0) > 0.5
        if reg.sum() < 40: return
        k_, lb_, st_, _ = cv2.connectedComponentsWithStats(reg.astype(np.uint8)); reg = lb_ == (1 + np.argmax(st_[1:, 4]))                     # the largest piece only: no floating specks
        ys, xs = np.where(reg); ox, oy = max(xs.min() - 3, 0), max(ys.min() - 3, 0); reg = reg[oy:ys.max() + 4, ox:xs.max() + 4]
        dist = cv2.distanceTransform(reg.astype(np.uint8), cv2.DIST_L2, 5); dil = cv2.dilate(reg.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32); cs, _ = cv2.findContours(reg.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); bp = []
        for c in cs:
            c = c[:, 0, :].astype(float)
            if len(c) < 10: continue
            k = 3; cc = np.vstack([c[-k:], c, c[:k]]); cm = np.array([cc[i:i + 2 * k + 1].mean(0) for i in range(len(c))]); cl = np.vstack([cm, cm[:1]]); Ls = np.r_[0, np.cumsum(np.linalg.norm(np.diff(cl, axis=0), axis=1))]
            tt = np.linspace(0, Ls[-1], max(int(Ls[-1] / step), 8), endpoint=False); bp.append(np.stack([np.interp(tt, Ls, cl[:, 0]), np.interp(tt, Ls, cl[:, 1])], 1))
        bp = np.vstack(bp); gy, gx = np.mgrid[0:reg.shape[0]:step * 1.5, 0:reg.shape[1]:step * 1.5]; ip = np.stack([gx.ravel(), gy.ravel()], 1); ip = ip[dist[ip[:, 1].astype(int), ip[:, 0].astype(int)] > step * 1.1]; pts = np.vstack([bp, ip]); nb = len(bp)
        tri = Delaunay(pts).simplices; ok = bil(reg.astype(np.float32), pts[tri].mean(1)) > 0.5
        for a, b in ((0, 1), (1, 2), (2, 0)): ok &= bil(dil, (pts[tri[:, a]] + pts[tri[:, b]]) / 2) > 0.5
        tri = tri[ok]; sc = g.S if view == 'side' else g.St; d = bil(dist, pts); d[:nb] = 0; h = t / 2 * np.sqrt(np.clip(1 - (1 - np.clip(d * sc / bevel, 0, 1)) ** 2, 0, 1)); px, py = pts[:, 0] + ox, pts[:, 1] + oy
        idx_b = np.r_[np.arange(nb), len(pts) + np.arange(len(pts) - nb)]; T = np.vstack([tri, idx_b[tri][:, ::-1]])
        if view == 'side':
            for sg in ((1, -1) if mirror else (1,)):
                base = np.stack([np.full(len(pts), sg * off), g.Y(py), g.Z(px)], 1); top = base.copy(); top[:, 0] += h; bot = base[nb:].copy(); bot[:, 0] -= h[nb:]; V = np.vstack([top, bot])
                if cant:
                    pv = np.asarray(pivot if pivot is not None else [sg * off, V[:, 1].min(), 0], float); a = np.radians(cant) * sg; dx, dy = V[:, 0] - sg * off, V[:, 1] - pv[1]; V[:, 0] = sg * off + dx * np.cos(a) + dy * np.sin(a); V[:, 1] = pv[1] - dx * np.sin(a) + dy * np.cos(a)
                g.add(bone if not isinstance(bone, (list, tuple)) else bone[0 if sg > 0 else 1], V, T, lambda p, sg=sg: np.stack([p[:, 0] - sg * off, np.zeros(len(p)), np.zeros(len(p))], 1) + 1e-9)
        else:
            x0, y0, x1, y1 = g.bb[view]; sgv = 1 if view == 'top' else -1
            if g.plan == 'left': Zc = g.L / 2 - (px - x0) * g.St; Xc = -sgv * (py - (y0 + y1) / 2) * g.St
            elif g.plan == 'right': Zc = g.L / 2 - (x1 - px) * g.St; Xc = sgv * (py - (y0 + y1) / 2) * g.St
            elif g.plan == 'down': Zc = g.L / 2 - (y1 - py) * g.St; Xc = -sgv * (px - (x0 + x1) / 2) * g.St
            else: Zc = g.L / 2 - (py - y0) * g.St; Xc = sgv * (px - (x0 + x1) / 2) * g.St
            yb = (height(Xc, Zc) if height is not None else np.zeros(len(pts))) + off; base = np.stack([Xc, yb, Zc], 1); top = base.copy(); top[:, 1] += h; bot = base[nb:].copy(); bot[:, 1] -= h[nb:]
            g.add(bone, np.vstack([top, bot]), T, lambda p: np.stack([np.zeros(len(p)), p[:, 1] - np.interp(p[:, 2], Zc[np.argsort(Zc)], yb[np.argsort(Zc)]), np.zeros(len(p))], 1) + 1e-9 if height is not None else np.stack([np.zeros(len(p)), p[:, 1] - off, np.zeros(len(p))], 1) + 1e-9)
    def tube(g, path, rx, ry, m=14, bone='body', up=(0, 1, 0), mirror=False, **kw):
        """Tapered elliptic tube along a path of (X, Y, Z) points; rx, ry per point. mirror: also the -X copy (bone may be a pair)."""
        for sg in ((1, -1) if mirror else (1,)):
            path_ = np.asarray(path, float) * [sg, 1, 1]; n = len(path_); th = np.linspace(0, TAU, m + 1); rings = []
            for i in range(n):
                t = path_[min(i + 1, n - 1)] - path_[max(i - 1, 0)]; t /= np.linalg.norm(t); u = np.asarray(up, float); s_ = np.cross(u, t); s_ /= np.linalg.norm(s_); u2 = np.cross(t, s_)
                rings.append(path_[i] + np.outer(np.cos(th) * rx[i], s_) + np.outer(np.sin(th) * ry[i], u2))
            rings = np.array(rings); b = bone if not isinstance(bone, (list, tuple)) else bone[0 if sg > 0 else 1]
            g.grid(rings, b, lambda c, p=path_: c - p[np.argmin(((c[:, None, :] - p[None]) ** 2).sum(2), 1)], **kw)
            for r, a, bb in ((rings[0], path_[0], path_[1]), (rings[-1], path_[-1], path_[-2])): g.add(b, np.vstack([r[:-1], [a + (a - bb) * 0.1]]), [(i, (i + 1) % m, m) for i in range(m)], lambda c, q=bb: c - q, **kw)
    def spline(g, pts, n=24):
        p = np.asarray(pts, float); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; tt = np.linspace(0, t[-1], n); return np.stack([P(t, p[:, k])(tt) for k in range(3)], 1), tt / t[-1]
    def grid_img(g, path, views=('side', 'top', 'front', 'back'), scale=1.0):
        out = []
        for v in views:
            x0, y0, x1, y1 = g.bb[v]; x0, y0 = max(x0 - 6, 0), max(y0 - 6, 0); c = g.img[y0:y1 + 7, x0:x1 + 7].copy(); mm = g.mask[v][y0:y1 + 7, x0:x1 + 7]; c[~mm] = (c[~mm] * 0.5 + np.array([200, 120, 60]) * 0.5).astype(np.uint8)
            for x in range((x0 // 50 + 1) * 50, x1 + 7, 50): cv2.line(c, (x - x0, 0), (x - x0, c.shape[0]), (0, 255, 255), 1); cv2.putText(c, str(x), (x - x0 + 2, 10), 0, 0.33, (0, 0, 255), 1)
            for y in range((y0 // 50 + 1) * 50, y1 + 7, 50): cv2.line(c, (0, y - y0), (c.shape[1], y - y0), (255, 255, 0), 1); cv2.putText(c, str(y), (1, y - y0 - 2), 0, 0.33, (255, 0, 0), 1)
            out.append(c)
        hmax = max(c.shape[0] for c in out); row = np.hstack([cv2.copyMakeBorder(c, 0, hmax - c.shape[0], 0, 4, cv2.BORDER_CONSTANT, value=(255, 255, 255)) for c in out]); cv2.imwrite(path, cv2.resize(row, None, fx=scale, fy=scale))
def region(g, view, x0=None, x1=None, y0=None, y1=None, above=None, below=None):
    """Part of a view's mask inside a pixel box; above/below: line() over x keeping pixels above/below it."""
    m = g.mask[view].copy(); Yc, Xc = np.mgrid[0:g.H, 0:g.W]
    if x0 is not None: m &= Xc >= x0
    if x1 is not None: m &= Xc <= x1
    if y0 is not None: m &= Yc >= y0
    if y1 is not None: m &= Yc <= y1
    if above is not None: v = above(Xc); m &= ~np.isnan(v) & (Yc < v)
    if below is not None: v = below(Xc); m &= ~np.isnan(v) & (Yc > v)
    return m
def qa(ax, d): a = np.radians(d) / 2; ax = np.asarray(ax, float); return np.array([*(ax / np.linalg.norm(ax) * np.sin(a)), np.cos(a)])
def qm(*q):
    o = np.array([0, 0, 0, 1.0])
    for b in q: ax, ay, az, aw = o; bx, by, bz, bw = b; o = np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
    return o
rx = lambda d: qa((1, 0, 0), d); ry = lambda d: qa((0, 1, 0), d); rz = lambda d: qa((0, 0, 1), d)
def ptg_detail(mat, shape, period, res=512):
    """A Material Manager material's relief (Parallax Texture Generator, src/tripo/materials/ptg_bake.cjs), tiled over an
    image of `shape` every `period` pixels: returns height 0..1, crevice shade 0..1 (1 = open) and a tangent normal map (RGB float -1..1)."""
    import subprocess, tempfile, os
    d = os.path.join(tempfile.gettempdir(), 'ptg_' + mat.replace('.', '_') + '_%d' % res)
    if not os.path.exists(d + '/maps.json'): subprocess.run(['node', REPO + 'src/tripo/materials/ptg_bake.cjs', mat, d, str(res)], check=True, capture_output=True)
    h = cv2.imread(d + '/height.png', 0).astype(np.float32) / 255; ao = cv2.imread(d + '/ao.png', 0).astype(np.float32) / 255
    k = period / res; h = cv2.resize(h, (period, period), interpolation=cv2.INTER_AREA); ao = cv2.resize(ao, (period, period), interpolation=cv2.INTER_AREA)
    reps = (shape[0] // period + 1, shape[1] // period + 1); H_ = np.tile(h, reps)[:shape[0], :shape[1]]; A_ = np.tile(ao, reps)[:shape[0], :shape[1]]
    hp = np.pad(h, 1, mode='wrap'); gx = (hp[1:-1, 2:] - hp[1:-1, :-2]) / 2; gy = (hp[2:, 1:-1] - hp[:-2, 1:-1]) / 2; n = np.dstack([-gx * 6, gy * 6, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return H_, A_, np.tile(n, reps + (1,))[:shape[0], :shape[1]]
def export(g, parts, names, parent, heads, clips, title, key, glow_hue=None, glow=2.2, tone=0.75, rough=0.5, metal=0.25, normal=0.5, ao=None, out='/home/claude/v5/', detail=None):
    def build():
        PARTS.clear(); [v.clear() for v in H.GROUPS.values()]; parts()
        for p in PARTS: p.setdefault('grp', 'hard')
        return PARTS
    H.GROUPS.clear(); H.GROUPS.update({'photo': [], 'glass': []}); H.build = build; H.NAMES = names; H.PARENT = parent; H.HEAD = np.array(heads, float); H.AO_H = ao or max(0.022, g.L / 260); H.AO_DENSE = False
    def webp(im, q=92): b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    a = g.img.astype(np.float32); k = np.zeros(a.shape[:2] + (1,), np.float32)
    if glow_hue:
        hsv = cv2.cvtColor(g.img, cv2.COLOR_BGR2HSV).astype(np.float32); k = ((hsv[..., 0] >= glow_hue[0]) & (hsv[..., 0] <= glow_hue[1])).astype(np.float32) * np.clip((hsv[..., 1] - 70) / 50, 0, 1) * np.clip((hsv[..., 2] - 95) / 50, 0, 1) * g.full; k = cv2.GaussianBlur(k, (0, 0), 0.7)[..., None]
    m_ = cv2.erode(g.full.astype(np.uint8), np.ones((5, 5), np.uint8)); lum_ = a.mean(2); sat_ = a.max(2) - a.min(2); bgl = np.median(lum_[g.full == 0]); m_ &= ~((np.abs(lum_ - bgl) < 30) & (sat_ < 22) & (cv2.GaussianBlur(np.abs(cv2.Laplacian(lum_, cv2.CV_32F)), (0, 0), 2) < 2.5)).astype(np.uint8)
    levels = []; c_ = a * m_[..., None]; w_ = m_.astype(np.float32)                 # backdrop and shadow texels take the colours of the object next to them (push-pull)
    while min(w_.shape) > 4: levels.append((c_, w_)); c_ = cv2.pyrDown(c_); w_ = cv2.pyrDown(w_)
    fill = c_ / np.maximum(w_, 1e-6)[..., None]
    for c_, w_ in reversed(levels): up = cv2.resize(fill, (w_.shape[1], w_.shape[0])); kk = np.clip(w_ * 4, 0, 1)[..., None]; fill = c_ / np.maximum(w_, 1e-6)[..., None] * kk + up * (1 - kk)
    a = np.where(m_[..., None] > 0, a, fill)
    col = np.clip(((a / 255) ** 2.2 * tone), 0, 1) ** (1 / 2.2) * 255; col = (col * (1 - k) + a * k).astype(np.uint8); gl = np.clip(a * 1.4 * k, 0, 255).astype(np.uint8)
    tx = lambda f: Image.open(REPO + 'textures/%s/%s.webp' % (g.id, f)).convert('RGB').crop((0, 0, g.W, g.H))
    nrm_i, hgt_i, col_i, gl_i = tx('normal'), tx('height'), Image.fromarray(col[..., ::-1]), Image.fromarray(gl[..., ::-1]); src_note = ''
    if detail:
        # close-up detail from the Material Manager: the atlas is doubled in size and the material's panel relief (tiled every
        # `period` metres of hull) is laid into the colour (crevice shade), the normal map and the height map. UVs are unchanged.
        up = detail.get('up', 2); sz = (g.W * up, g.H * up); big = lambda im: np.asarray(im.resize(sz, Image.LANCZOS)).astype(np.float32)
        C_, N_, Hh, G_ = big(col_i), big(nrm_i) / 127.5 - 1, big(hgt_i), big(gl_i); st = detail.get('strength', 0.5)
        Hd, Ad, Nd = ptg_detail(detail['material'], (sz[1], sz[0]), max(16, int(round(detail.get('period', 10.0) / g.S * up))))
        C_ *= (1 - st * 0.55 * (1 - Ad))[..., None] * (1 + st * 0.10 * (Hd - Hd.mean()))[..., None]
        nb = np.dstack([N_[..., 0] + Nd[..., 0] * st * 1.4, N_[..., 1] + Nd[..., 1] * st * 1.4, N_[..., 2] * Nd[..., 2]]); nb /= np.maximum(np.linalg.norm(nb, axis=2, keepdims=True), 1e-6)
        Hh = Hh * (1 - 0.45 * st) + Hd[..., None] * 255 * 0.45 * st
        u8 = lambda a: Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); col_i, nrm_i, hgt_i, gl_i = u8(C_), u8((nb + 1) * 127.5), u8(Hh), u8(G_)
        src_note = '; close-up panel relief from the Material Manager material %s (Parallax Texture Generator), tiled every %g m' % (detail['material'], detail.get('period', 10.0))
    H.PHOTO.update(images=[webp(col_i, 90), webp(nrm_i, 90), webp(hgt_i, 90), webp(gl_i, 85)], depth=[0.003, 0.003], normal=normal, rough=rough, metal=metal, glow=glow if glow_hue else 0.0,
                   name='Hull (projected sheet)', source='vehicle sheet %s; normal and height from the parallax-texture-generator photo path%s' % (g.id[:4], src_note))
    H.export(out_name=g.id, js_key=key, generator=g.id[:4] + '-hand-builder', mesh_name=title, out_dir=out, mats={}, scale=max(4.0, 400.0 / g.L), clips=clips)

BOXES = {'v089': dict(front=(20, 10, 298, 400), side=(300, 30, 990, 400), back=(990, 20, 1262, 400), top=(10, 385, 632, 705), under=(640, 385, 1262, 705)),
         'v092': dict(front=(20, 30, 300, 325), side=(300, 20, 946, 335), back=(946, 30, 1262, 325), top=(50, 330, 424, 714), under=(630, 340, 1252, 694)),
         'v049': dict(front=(20, 20, 358, 292), side=(360, 30, 874, 274), back=(880, 20, 1264, 292), top=(50, 290, 562, 704), under=(650, 290, 1192, 704)),
         'v060': dict(front=(30, 30, 394, 292), side=(408, 36, 894, 302), back=(908, 30, 1264, 298), top=(170, 366, 504, 714), under=(688, 306, 1166, 714)),
         'v091': dict(front=(10, 20, 350, 310), side=(360, 10, 935, 310), back=(945, 20, 1270, 310), top=(20, 345, 620, 660), under=(670, 350, 1262, 660)),
         'v095': dict(front=(10, 40, 345, 275), side=(355, 30, 915, 285), back=(920, 40, 1262, 275), top=(110, 390, 535, 690), under=(675, 340, 1205, 640)),
         'v097': dict(front=(15, 80, 305, 290), side=(320, 90, 955, 295), back=(965, 80, 1262, 295), top=(15, 370, 625, 625), under=(660, 370, 1262, 630)),
         'v048': dict(front=(10, 40, 414, 308), side=(424, 50, 860, 328), back=(860, 50, 1274, 302), top=(190, 366, 434, 686), under=(848, 366, 1066, 686))}
