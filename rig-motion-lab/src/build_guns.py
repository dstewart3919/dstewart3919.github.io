"""Four weapons modelled by hand against the user's four-view sheets (top, side, muzzle end, butt end):
  pistol  green-lit bio pistol          cannon  heavy magenta-lit cannon
  spine   orange-lit rifle with plate fins          claw  cyan-lit rifle with claws at the muzzle
Shared kit:
  receiver()  a superellipse loft along the bore, top and bottom measured off the side outline, half-width off the clean
              upper edge of the top view; hand-drawn clip lines keep grips, fins and claws out of it
  slab()      a flat part traced from the outline (grips, trigger guards, stocks, fins, claws): a 2D triangulation of the
              region, real openings kept, given a thickness with rounded edges (bevel radius in metres)
  glass glow tubes, emitter rings, triggers and a muzzle flash as parts
Skin: each picture is projected onto the faces that look its way, the lights become a glow map, and the Parallax Texture
Generator (fine-detail bands) gives normal and height maps.     python3 build_guns.py [pistol cannon spine claw]"""
import sys, io, glob, json, numpy as np, cv2
from PIL import Image, ImageFilter
from scipy.spatial import Delaunay
from scipy.ndimage import median_filter, gaussian_filter1d
sys.path.insert(0, '/home/claude/hyper'); sys.path.insert(0, '/home/claude/mech')
import build_hypercar as H
from build_hypercar import P
from mech_model import lin, PARTS, Fr, box, cyl, tube as hose
D = '/home/claude/guns/'; TAU = 2 * np.pi
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def line(pts):
    """Clip line through (x, y) points in side-view pixels; NaN outside its x range."""
    p = np.asarray(pts, float); return lambda x: np.where((np.asarray(x) >= p[0, 0]) & (np.asarray(x) <= p[-1, 0]), np.interp(x, p[:, 0], p[:, 1]), np.nan)
def bil(img, p):
    x = np.clip(p[:, 0], 0, img.shape[1] - 1.001); y = np.clip(p[:, 1], 0, img.shape[0] - 1.001); x0 = x.astype(int); y0 = y.astype(int); fx = x - x0; fy = y - y0
    return img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy) + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy

class Gun:
    def __init__(g, name, S, dirZ, axis_y):
        g.n = name; R = json.load(open(D + name + '/regions.json')); g.AW, g.AH = R['size']; g.f = R['scale']; g.rg = R['regions']; g.S = S; g.dz = dirZ
        g.mask = {v: cv2.imread(D + name + '/mask_%s.png' % v, 0) > 0 for v in ('side', 'top', 'front', 'rear')}; g.o = {v: g.rg[v]['crop'][:2] for v in g.rg}
        ys, xs = np.where(g.mask['side']); g.sy0, g.sy1 = ys.min(), ys.max(); g.xc = g.o['side'][0] + (xs.min() + xs.max()) / 2; g.ya = g.o['side'][1] + axis_y
        x0, y0, x1, y1 = g.rg['top']['crop']; c = cv2.imread(D + 'sheet_%s.jpg' % name)[y0:y1, x0:x1].astype(np.float32); lum = c.mean(2); sat = c.max(2) - c.min(2)
        m = cv2.morphologyEx(((lum < 140) | (sat > 60)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) & g.mask['top']
        cols = [x for x in range(m.shape[1]) if m[:, x].sum() > 4]; U = np.array([np.argmax(m[:, x]) for x in cols]); L = np.array([m.shape[0] - 1 - np.argmax(m[::-1, x]) for x in cols])
        span = L - U; g.ytc = y0 + float(np.median(((U + L) / 2)[span > 0.6 * span.max()]))           # top view: bore line from the shadow-free cut
        g.ends = {}
        for v, sg in (('front', 1), ('rear', -1)):
            ys, xs = np.where(g.mask[v]); Se = S * (g.sy1 - g.sy0) / (ys.max() - ys.min()); ytop = (g.ya - (g.o['side'][1] + g.sy0)) * S
            g.ends[v] = dict(S=Se, xc=g.o[v][0] + (xs.min() + xs.max()) / 2, ya=g.o[v][1] + ys.min() + ytop / Se, sg=sg)
    def fx(g, row):
        r = np.where(g.mask['side'][int(row)])[0]; return r.min() if g.dz < 0 else r.max()          # muzzle-end edge of the outline on a row
    # ---- frames
    def Z(g, x_side): return g.dz * (g.o['side'][0] + np.asarray(x_side, float) - g.xc) * g.S
    def Y(g, y_side): return (g.ya - (g.o['side'][1] + np.asarray(y_side, float))) * g.S
    def X(g, y_top): return (g.o['top'][1] + np.asarray(y_top, float) - g.ytc) * g.S
    def P3(g, pts, X=0.0): p = np.asarray(pts, float); return np.stack([np.broadcast_to(X, len(p)).astype(float), g.Y(p[:, 1]), g.Z(p[:, 0])], 1)
    def atlas(g, view, xs, ys):
        (cx0, cy0, cx1, cy1), (px, py, pw, ph) = g.rg[view]['crop'], g.rg[view]['place']
        return np.stack([(px + (xs - cx0) * pw / (cx1 - cx0)) / g.AW, (py + (ys - cy0) * ph / (cy1 - cy0)) / g.AH], 1)
    def uv(g, view, V):
        X, Y, Z = V.T; xs = g.xc + Z / (g.dz * g.S)
        if view == 'side': return g.atlas('side', xs, g.ya - Y / g.S)
        if view in ('top', 'under'): return g.atlas('top', xs, g.ytc + (1 if view == 'top' else -1) * X / g.S)
        e = g.ends[view]; return g.atlas(view, e['xc'] + e['sg'] * X / e['S'], e['ya'] - Y / e['S'])
    def add(g, bone, V, T, ref=None):
        V = np.asarray(V, float); T = np.asarray(T, int); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); nrm = np.linalg.norm(f, axis=1); k = nrm > 1e-14; T, f, nrm = T[k], f[k], nrm[k]
        if ref is not None:
            fl = (f * ref(V[T].mean(1))).sum(1) < 0; T[fl] = T[fl][:, ::-1]; f[fl] *= -1
        n_ = f / nrm[:, None]; cls = np.argmax(np.stack([n_[:, 1], -0.8 * n_[:, 1], 1.05 * np.abs(n_[:, 0]), 0.6 * n_[:, 2], -0.6 * n_[:, 2]], 1), 1)   # steps in the outline keep the side picture; true end faces take the end views
        vw = ['top', 'under', 'side', 'front', 'rear']; n = len(V); T2 = T + cls[:, None] * n; UV = np.vstack([g.uv(v, V) for v in vw]); V5 = np.vstack([V] * 5)
        used = np.unique(T2); rm = np.full(5 * n, -1); rm[used] = np.arange(len(used))
        H.GROUPS['photo'].append(dict(V=V5[used], T=rm[T2], C=np.ones((len(used), 3)), bone=bone, UV=UV[used]))
    # ---- receiver: loft along the bore
    def receiver(g, x0, x1, top_clip=None, bot_cut=None, wclip=None, n=120, m=48, ex=2.5, bone='body', ymax=1e9):
        sm, tm = g.mask['side'], g.mask['top']; xs = np.arange(int(x0), int(x1) + 1); T = np.full(len(xs), np.nan); B = T.copy(); W = T.copy(); dxt = g.o['side'][0] - g.o['top'][0]; ytc = g.ytc - g.o['top'][1]
        for i, x in enumerate(xs):
            c = np.where(sm[:, x])[0]
            if len(c):
                t, b = c.min(), c.max()
                if top_clip is not None and not np.isnan(top_clip(x)): t = max(t, top_clip(x))
                if bot_cut is not None and not np.isnan(bot_cut(x)): b = min(b, bot_cut(x))
                b = min(b, ymax); T[i], B[i] = t, max(b, t + 2)
            xt = x + dxt
            if 0 <= xt < tm.shape[1] and tm[:, xt].any():
                w = ytc - np.argmax(tm[:, xt]); w = min(w, wclip(x)) if wclip is not None and not np.isnan(wclip(x)) else w; W[i] = max(w, 2)
        for a in (T, B, W):
            ok = ~np.isnan(a); a[:] = np.interp(np.arange(len(a)), np.where(ok)[0], a[ok]); a[:] = gaussian_filter1d(median_filter(a, 5), 2.5)
        k = np.linspace(0, len(xs) - 1, n).astype(int); xk = xs[k]; zk = g.Z(xk); yc = g.Y((T[k] + B[k]) / 2); hh = (B[k] - T[k]) / 2 * g.S; wk = W[k] * g.S
        g.rz = (zk, yc, hh, wk)
        th = np.linspace(0, TAU, m + 1); c, s_ = np.cos(th), np.sin(th)
        rings = np.array([np.stack([w * np.sign(c) * np.abs(c) ** (2 / ex), y + h * np.sign(s_) * np.abs(s_) ** (2 / ex), np.full_like(th, z)], 1) for z, y, h, w in zip(zk, yc, hh, wk)])
        g.grid(rings, bone, lambda p: p - np.stack([np.zeros(len(p)), np.interp(p[:, 2], zk[::-1] if zk[0] > zk[-1] else zk, yc[::-1] if zk[0] > zk[-1] else yc), p[:, 2]], 1))
        for r, z, y in ((rings[0], zk[0], yc[0]), (rings[-1], zk[-1], yc[-1])):
            sg = np.sign(z - zk.mean()); g.add(bone, np.vstack([r[:-1], [[0, y, z + sg * 0.002]]]), [(i, (i + 1) % m, m) for i in range(m)], lambda p, sg=sg: np.tile([0, 0, sg], (len(p), 1)))
    def surf(g, z, y):
        """Receiver surface half-width at bore position z and height y (for parts laid on it)."""
        zk, yc, hh, wk = g.rz; o = np.argsort(zk); w = np.interp(z, zk[o], wk[o]); c = np.interp(z, zk[o], yc[o]); h = np.interp(z, zk[o], hh[o])
        return w * np.clip(1 - np.abs((y - c) / np.maximum(h, 1e-6)) ** 2.5, 0, 1) ** (1 / 2.5)
    def grid(g, Pg, bone, ref):
        n, m = Pg.shape[:2]; idx = np.arange(n * m).reshape(n, m); a, b, c, d = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
        g.add(bone, Pg.reshape(-1, 3), np.vstack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), ref)
    # ---- slab: a flat part traced from the outline, rounded edges
    def slab(g, region, t, bevel, view='side', off=0.0, bone='body', step=2.5):
        reg = cv2.GaussianBlur(region.astype(np.float32), (0, 0), 1.0) > 0.5
        if reg.sum() < 40: return
        dist = cv2.distanceTransform(reg.astype(np.uint8), cv2.DIST_L2, 5); dil = cv2.dilate(reg.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(np.float32)
        cs, _ = cv2.findContours(reg.astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE); bp = []
        for c in cs:
            c = c[:, 0, :].astype(float)
            if len(c) < 10: continue
            k = 3; cc = np.vstack([c[-k:], c, c[:k]]); cm = np.array([cc[i:i + 2 * k + 1].mean(0) for i in range(len(c))]); cl = np.vstack([cm, cm[:1]])
            L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(cl, axis=0), axis=1))]; tt = np.linspace(0, L[-1], max(int(L[-1] / step), 8), endpoint=False)
            bp.append(np.stack([np.interp(tt, L, cl[:, 0]), np.interp(tt, L, cl[:, 1])], 1))
        bp = np.vstack(bp); gy, gx = np.mgrid[0:reg.shape[0]:step * 1.5, 0:reg.shape[1]:step * 1.5]; ip = np.stack([gx.ravel(), gy.ravel()], 1)
        ip = ip[dist[ip[:, 1].astype(int), ip[:, 0].astype(int)] > step * 1.1]; pts = np.vstack([bp, ip]); nb = len(bp)
        tri = Delaunay(pts).simplices; ok = bil(reg.astype(np.float32), pts[tri].mean(1)) > 0.5
        for a, b in ((0, 1), (1, 2), (2, 0)): ok &= bil(dil, (pts[tri[:, a]] + pts[tri[:, b]]) / 2) > 0.5
        tri = tri[ok]; d = bil(dist, pts); d[:nb] = 0; h = t / 2 * np.sqrt(np.clip(1 - (1 - np.clip(d * g.S / bevel, 0, 1)) ** 2, 0, 1))
        if view == 'side': base = np.stack([np.zeros(len(pts)), g.Y(pts[:, 1]), g.Z(pts[:, 0])], 1); ax = 0
        else: base = np.stack([g.X(pts[:, 1]), np.zeros(len(pts)), g.Z(pts[:, 0] + g.o['top'][0] - g.o['side'][0])], 1); ax = 1
        top = base.copy(); top[:, ax] += off + h; bot = base[nb:].copy(); bot[:, ax] += off - h[nb:]
        idx_b = np.r_[np.arange(nb), len(pts) + np.arange(len(pts) - nb)]; V = np.vstack([top, bot])
        g.add(bone, V, np.vstack([tri, idx_b[tri][:, ::-1]]), lambda p: np.eye(3)[ax] * (p[:, ax:ax + 1] - off) + 1e-9)
    # ---- small parts
    def glowtube(g, path, r_px, X, col, glow=0.6, bone='body'):
        p = g.P3(path); zs, ys = p[:, 2], p[:, 1]
        for sg in (1, -1):
            q = p.copy(); q[:, 0] = sg * (g.surf(zs, ys) + 0.35 * r_px * g.S + X); hose(Fr(bone), q, r_px * g.S, col, segs=10, n=6, metal=0.0, wear=0.0); PARTS[-1]['D'][:, 2] = glow
    def ring(g, c, r, rt, col, glow=0.7, bone='body', n=28):
        a = np.linspace(0, TAU, n + 1); pts = np.asarray(c, float) + np.stack([r * np.cos(a), r * np.sin(a), 0 * a], 1); hose(Fr(bone), pts, rt, col, segs=8, n=1, metal=0.4, wear=0.0); PARTS[-1]['D'][:, 2] = glow

GUN = lin(0.05, 0.048, 0.052); BORE = lin(0.012, 0.012, 0.014); BLACK = lin(0.02, 0.02, 0.022)
def rx(d): a = np.radians(d) / 2; return np.array([np.sin(a), 0, 0, np.cos(a)])
def ry(d): a = np.radians(d) / 2; return np.array([0, np.sin(a), 0, np.cos(a)])
def rz(d): a = np.radians(d) / 2; return np.array([0, 0, np.sin(a), np.cos(a)])
def clips(L, hide, fire_x=None, charge_x=None):
    B = 'body'; Z3 = np.zeros(3)
    def disp(t, d): return {B: ry(360 * t / d)}, {B: np.array([0, 0.03 * L * np.sin(TAU * t / d), 0])}
    def fire(t, d):
        t0 = 0.3; k = ss(t0, t0 + 0.04, t) * (1 - ss(t0 + 0.06, t0 + 0.5, t)); pull = ss(0.1, 0.28, t) * (1 - ss(0.45, 0.75, t)); lit = t0 - 1e-9 <= t < t0 + 0.07 - 1e-9
        r = {B: rx(-6 * k), 'trigger': rx(24 * pull)}; tr = {B: np.array([0, 0.012 * L * k, -0.045 * L * k]), 'flash': np.array([0, 0, hide]) if lit else Z3}
        if fire_x: fire_x(t, k, r, tr)
        return r, tr
    def charge(t, d):
        o = ss(0.2, 1.4, t) * (1 - ss(1.9, 2.35, t)); r = {B: rz(0.7 * o * np.sin(70 * t))}; tr = {B: Z3}
        if charge_x: charge_x(t, o, r, tr)
        return r, tr
    return [('Display', disp, 8.0, dict(loop=True)), ('Fire', fire, 1.2, dict(loop=False, breaks=[0.3 - 1e-4, 0.3, 0.37 - 1e-4, 0.37])), ('Charge', charge, 2.4, dict(loop=False))]
def flash(g, pos, r, col, hide):
    f = Fr('flash'); p = np.asarray(pos, float) - [0, 0, hide]
    cyl(f, p, p + [0, 0, r * 3.2], r, col, r2=0.0, segs=12, bev=0.0, glow=1.0, wear=0.0); cyl(f, p + [0, 0, -0.001], p + [0, 0, 0.001], r * 1.6, col, segs=16, bev=0.0, glow=0.9, wear=0.0)
def regions(g):
    sm = g.mask['side']; Yc, Xc = np.mgrid[0:sm.shape[0], 0:sm.shape[1]]; return sm, Xc, Yc
def ycut(fn, Xc): v = fn(Xc); return np.where(np.isnan(v), 1e9, v)

# ======================================================================== the four weapons
def pistol():
    g = Gun('pistol', 6.4e-4, -1, 90); GRN = np.array([0.35, 1.0, 0.55]); cut = line([(232, 170), (330, 152), (472, 132)])
    def parts():
        g.receiver(6, 466, top_clip=line([(86, 22), (216, 22)]), bot_cut=cut, ex=2.6)
        sm, Xc, Yc = regions(g); low = sm & (Xc >= 232) & (Yc > ycut(cut, Xc) - 8) & ~(((Xc - 288) / 33.0) ** 2 + ((Yc - 189) / 24.0) ** 2 < 1)
        g.slab(low, 0.030, 0.011); g.slab(sm & (Xc >= 86) & (Xc <= 216) & (Yc < 28), 0.006, 0.0025)                       # grip and guard, dorsal fins
        hose(Fr('trigger'), g.P3([(303, 166), (301, 182), (293, 198)]), 4.5 * g.S, GUN, segs=10, n=6, metal=0.6)
        g.glowtube([(214, 46), (240, 31), (270, 25), (300, 31), (320, 47)], 7, 0.0, GRN, 0.3)
        zf, zl = float(g.Z(g.fx(70))), float(g.Z(g.fx(111))); yu, yl = float(g.Y(70)), float(g.Y(111))
        cyl(Fr('body'), (0, yu, zf - 0.004), (0, yu, zf + 0.001), 15 * g.S, BORE, segs=24, bev=0.0)                        # bore faces
        g.ring((0, yu, zf + 0.0015), 12 * g.S, 2.2 * g.S, GRN, 0.45, bone='ring')
        for k in range(6):
            a = k * 60; cyl(Fr('ring'), (0, yu, zf + 0.0005), (0, yu, zf + 0.0025), 3.2 * g.S, GRN, segs=6, bev=0.0, glow=0.4, wear=0.0); PARTS[-1]['V'][:, :2] += np.array([np.cos(np.radians(a)), np.sin(np.radians(a))]) * 7 * g.S
        cyl(Fr('body'), (0, yl, zl - 0.002), (0, yl, zl + 0.0015), 6.5 * g.S, GRN, segs=16, bev=0.0, glow=0.4, wear=0.0)
        flash(g, (0, yu, zf + 0.003), 0.006, GRN, 0.12)
    zf, yu = float(g.Z(g.fx(70))), float(g.Y(70))
    heads = [[0, 0, 0], [0, 0, 0], list(g.P3([(303, 166)])[0]), [0, yu, zf], [0, yu, zf - 0.12]]
    C = clips(0.28, 0.12, lambda t, k, r, tr: r.update(ring=rz(-60 * k)), lambda t, o, r, tr: r.update(ring=rz(-900 * ss(0.2, 2.2, t))))
    return g, parts, ['root', 'body', 'trigger', 'ring', 'flash'], [-1, 0, 1, 1, 1], heads, C, 'Bio pistol', 0.06, GRN
def cannon():
    g = Gun('cannon', 1.28e-3, -1, 122); MAG = np.array([0.85, 0.3, 1.0]); cut = line([(470, 213), (600, 210), (720, 206)])
    def parts():
        g.receiver(8, 906, bot_cut=cut, ex=2.3, ymax=222)                          # below 222 the side cut holds a strip of floor shadow
        sm, Xc, Yc = regions(g); g.slab(sm & (Xc >= 470) & (Xc <= 724) & (Yc > ycut(cut, Xc) - 10) & (Yc < 300), 0.034, 0.013)   # rows below 300 are floor shadow
        hose(Fr('trigger'), g.P3([(529, 214), (525, 230), (517, 245)]), 5 * g.S, GUN, segs=10, n=6, metal=0.6)
        zd, yd = float(g.Z(516)), float(g.Y(140)); wd = float(g.surf(zd, yd))
        for sg in (1, -1):                                                         # side dials (own bone, spin in Charge)
            x = sg * (wd + 0.002); cyl(Fr('dial'), (x - sg * 0.006, yd, zd), (x + sg * 0.002, yd, zd), 30 * g.S, GUN, segs=32, bev=0.002, metal=0.7)
            a = np.linspace(0, TAU, 33); hose(Fr('dial'), np.stack([np.full(33, x + sg * 0.002), yd + 24 * g.S * np.sin(a), zd + 24 * g.S * np.cos(a)], 1), 2.6 * g.S, MAG, segs=8, n=1, metal=0.3, wear=0.0); PARTS[-1]['D'][:, 2] = 0.45
            box(Fr('dial'), (x + sg * 0.003, yd, zd), (0.004, 0.006, 40 * g.S), GUN, bev=0.001, metal=0.7)
        zf, yb = float(g.Z(g.fx(118))), float(g.Y(118)); cyl(Fr('body'), (0, yb, zf - 0.02), (0, yb, zf + 0.001), 26 * g.S, BORE, segs=28, bev=0.0)
        g.ring((0, yb, zf + 0.002), 32 * g.S, 3.5 * g.S, MAG, 0.45); flash(g, (0, yb, zf + 0.004), 0.016, MAG, 0.5)
    zf, yb = float(g.Z(g.fx(118))), float(g.Y(118))
    heads = [[0, 0, 0], [0, 0, 0], list(g.P3([(529, 214)])[0]), [0, float(g.Y(140)), float(g.Z(516))], [0, yb, zf - 0.5]]
    C = clips(1.15, 0.5, lambda t, k, r, tr: r.update(dial=rx(70 * k)), lambda t, o, r, tr: r.update(dial=rx(-720 * ss(0.2, 2.2, t))))
    return g, parts, ['root', 'body', 'trigger', 'dial', 'flash'], [-1, 0, 1, 1, 1], heads, C, 'Magenta cannon', 0.22, MAG
def spine():
    g = Gun('spine', 1.19e-3, -1, 122); ORG = np.array([1.0, 0.55, 0.12]); top_c = line([(60, 92), (470, 92)]); bot_c = line([(60, 152), (470, 152)]); cut = line([(470, 168), (640, 174), (935, 180)])
    def bot_all(x): a = bot_c(x); b = cut(x); return np.where(np.isnan(a), b, a)
    def parts():
        g.receiver(8, 932, top_clip=top_c, bot_cut=bot_all, wclip=line([(0, 30), (470, 30)]), ex=2.4)
        sm, Xc, Yc = regions(g)
        g.slab(sm & (Xc >= 60) & (Xc < 470) & (Yc < 98), 0.012, 0.0045, bone='finsU'); g.slab(sm & (Xc >= 60) & (Xc < 470) & (Yc > 146), 0.012, 0.0045, bone='finsD')
        g.slab(sm & (Xc >= 470) & (Yc > ycut(cut, Xc) - 10), 0.040, 0.014)                       # grip, guard and skeleton stock
        tm = g.mask['top']; Yt, Xt = np.mgrid[0:tm.shape[0], 0:tm.shape[1]]; Xs = Xt + g.o['top'][0] - g.o['side'][0]; yt = g.ytc - g.o['top'][1]
        g.slab(tm & (Xs >= 60) & (Xs < 470) & (Yt < yt - 26), 0.012, 0.0045, view='top', bone='finsR'); g.slab(tm & (Xs >= 60) & (Xs < 470) & (Yt > yt + 26), 0.012, 0.0045, view='top', bone='finsL')
        hose(Fr('trigger'), g.P3([(541, 178), (539, 195), (531, 210)]), 5 * g.S, GUN, segs=10, n=6, metal=0.6)
        zf, yb = float(g.Z(g.fx(122))), float(g.Y(122)); cyl(Fr('body'), (0, yb, zf - 0.015), (0, yb, zf + 0.001), 9 * g.S, BORE, segs=20, bev=0.0)
        g.ring((0, yb, zf + 0.002), 13 * g.S, 2.6 * g.S, ORG, 0.45); flash(g, (0, yb, zf + 0.004), 0.012, ORG, 0.45)
    zf, yb = float(g.Z(g.fx(122))), float(g.Y(122)); z0 = float(g.Z(470))
    heads = [[0, 0, 0], [0, 0, 0], list(g.P3([(541, 178)])[0]), [0, float(g.Y(95)), z0], [0, float(g.Y(150)), z0], [0.03, yb, z0], [-0.03, yb, z0], [0, yb, zf - 0.45]]
    def fl(o, r, tr, a=1.0):
        r.update(finsU=rx(-1.2 * o * a), finsD=rx(1.2 * o * a), finsL=ry(-1.2 * o * a), finsR=ry(1.2 * o * a)); d = 0.006 * o * a
        tr.update(finsU=np.array([0, d, 0]), finsD=np.array([0, -d, 0]), finsL=np.array([d, 0, 0]), finsR=np.array([-d, 0, 0]))
    C = clips(1.1, 0.45, lambda t, k, r, tr: fl(k, r, tr, 0.4), lambda t, o, r, tr: fl(o, r, tr))
    return g, parts, ['root', 'body', 'trigger', 'finsU', 'finsD', 'finsL', 'finsR', 'flash'], [-1, 0, 1, 1, 1, 1, 1, 1], heads, C, 'Spine rifle', 0.2, ORG
def claw():
    g = Gun('claw', 1.2e-3, 1, 116); CYN = np.array([0.3, 0.95, 1.0]); top_c = line([(262, 62), (840, 62)]); cut = line([(232, 172), (450, 166), (700, 160), (866, 142)])
    def parts():
        g.receiver(200, 868, top_clip=top_c, bot_cut=cut, ex=2.4)
        sm, Xc, Yc = regions(g)
        g.slab(sm & (Xc < 246), 0.05, 0.017)                                                            # skeleton stock with its thumbhole
        g.slab(sm & (Xc >= 232) & (Xc < 866) & (Yc > ycut(cut, Xc) - 10), 0.034, 0.012)                # grip, guard, magazine
        g.slab(sm & (Xc >= 262) & (Xc < 840) & (Yc < 68), 0.010, 0.004)                                # dorsal spikes
        g.slab(sm & (Xc >= 862) & (Yc < 100), 0.02, 0.008, bone='clawU'); g.slab(sm & (Xc >= 862) & (Yc > 133), 0.02, 0.008, bone='clawD'); g.slab(sm & (Xc >= 862) & (Yc >= 100) & (Yc <= 133), 0.026, 0.01)
        tm = g.mask['top']; Yt, Xt = np.mgrid[0:tm.shape[0], 0:tm.shape[1]]; Xs = Xt + g.o['top'][0] - g.o['side'][0]; yt = g.ytc - g.o['top'][1]
        g.slab(tm & (Xs >= 862) & (Yt < yt - 17), 0.02, 0.008, view='top', bone='clawR'); g.slab(tm & (Xs >= 862) & (Yt > yt + 17), 0.02, 0.008, view='top', bone='clawL')
        hose(Fr('trigger'), g.P3([(321, 186), (319, 200), (311, 214)]), 5 * g.S, GUN, segs=10, n=6, metal=0.6)
        for pth in ([(228, 141), (262, 148), (302, 146)], [(556, 172), (598, 154), (642, 136)], [(334, 176), (346, 193), (364, 206)]): g.glowtube(pth, 6, 0.0, CYN, 0.3)
        zf, yb = float(g.Z(960)), float(g.Y(116)); cyl(Fr('body'), (0, yb, zf - 0.03), (0, yb, zf - 0.005), 12 * g.S, CYN, segs=20, bev=0.0, glow=0.5, wear=0.0)
        flash(g, (0, yb, zf), 0.014, CYN, 0.5)
    zb = float(g.Z(866)); yb = float(g.Y(116)); zf = float(g.Z(960))
    heads = [[0, 0, 0], [0, 0, 0], list(g.P3([(321, 186)])[0]), [0, float(g.Y(98)), zb], [0, float(g.Y(135)), zb], [0.012, yb, zb], [-0.012, yb, zb], [0, yb, zf - 0.5]]
    def op(o, r, a=1.0): r.update(clawU=rx(-28 * o * a), clawD=rx(28 * o * a), clawL=ry(28 * o * a), clawR=ry(-28 * o * a))
    C = clips(1.15, 0.5, lambda t, k, r, tr: op(k, r, 0.5), lambda t, o, r, tr: op(o, r))
    return g, parts, ['root', 'body', 'trigger', 'clawU', 'clawD', 'clawL', 'clawR', 'flash'], [-1, 0, 1, 1, 1, 1, 1, 1], heads, C, 'Claw rifle', 0.22, CYN

NFLAT = 0.25
def flat_normal(im, k):
    """The tool's normals assume a tile a metre or so across; on a hand-held weapon one texel is under a millimetre, so the
    slopes come out several times too steep. Scale the tangent components by k and renormalise."""
    n = np.asarray(im.convert('RGB'), np.float32) / 127.5 - 1; n[..., :2] *= k; n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(np.clip((n + 1) * 127.5, 0, 255).astype(np.uint8))
def export(name):
    g, parts, names, parent, heads, C, title, ao, gcol = {'pistol': pistol, 'cannon': cannon, 'spine': spine, 'claw': claw}[name]()
    def build():
        PARTS.clear(); [v.clear() for v in H.GROUPS.values()]; parts()
        for p in PARTS: p.setdefault('grp', 'hard')
        return PARTS
    H.GROUPS.clear(); H.GROUPS.update({'photo': [], 'glass': []}); H.build = build; H.NAMES = names; H.PARENT = parent; H.HEAD = np.array(heads, float); H.AO_H = 0.022 * ao; H.AO_DENSE = True                 # small-object occlusion settings in the shared exporter
    def webp(im, q=92): b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    a_ = np.asarray(Image.open(D + name + '/atlas.png').convert('RGB'), np.float32) / 255; gl = np.asarray(Image.open(D + name + '/glow.png').convert('L'), np.float32)[..., None] / 255; k = np.clip(gl * 3, 0, 1)
    lin_ = a_ ** 2.2; lum = (lin_ @ [0.2126, 0.7152, 0.0722])[..., None]; t_ = np.clip(((lin_ - lum) * 1.1 + lum) * 1.05, 0, 1) ** (1 / 2.2)
    at = Image.fromarray((np.clip(t_ * (1 - k) + a_ * k, 0, 1) * 255).astype(np.uint8)); at = Image.fromarray(np.clip(np.asarray(at, np.float32) * 1.5 - np.asarray(at.filter(ImageFilter.GaussianBlur(1.4)), np.float32) * 0.5, 0, 255).astype(np.uint8))
    pm = lambda kk: Image.open(glob.glob(D + name + '/pmat/*_' + kk + '.png')[0]).crop((0, 0, g.AW, g.AH))
    hgt = np.asarray(pm('height16'), np.float32); hgt = hgt / (65535 if hgt.max() > 255 else 255); hgt = Image.fromarray((np.clip(hgt, 0, 1) * 255).astype(np.uint8)).convert('RGB')
    wm = g.AW * g.S / g.f; hm = g.AH * g.S / g.f; dep = 0.0012 if name == 'pistol' else 0.0025
    H.PHOTO.update(images=[webp(at, 93), webp(flat_normal(pm('normal_gl'), NFLAT)), webp(hgt), webp(Image.open(D + name + '/glow.png').convert('RGB'))], depth=[dep / wm, dep / hm], normal=0.9, rough=0.45, metal=0.2, glow=2.4,
                   name='Weapon skin (projected pictures)', source='parallax-texture-generator (photo of the four-view atlas, fine-detail bands)')
    H.export(out_name=name, js_key=name.upper(), generator=name + '-builder', mesh_name=title, out_dir=D + name + '/', mats={}, scale=40.0, clips=C)
if __name__ == '__main__':
    for nm in (sys.argv[1:] or ['pistol', 'cannon', 'spine', 'claw']): export(nm)
