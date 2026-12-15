"""Automatic part layout for a weapon sheet: a terraced visual hull.
Every side-view pixel gets a half-thickness = min(top-view half-width of its column, front/back-view half-width of its row, a bound from the local
size of the outline so thin rods and triggers stay thin). Those thicknesses are clustered into a few levels; each level is a clean vectorised outline
(vec.py) extruded to its own thickness, so the model is a stack of flat-sided, bevelled slabs (hard surface) instead of an inflated pillow.
Muzzle openings are bored as real holes. Organic sheets use wide, rounded bevels on smoother outlines."""
import numpy as np, cv2
from scipy import ndimage
import vec, core
from vec import BW

def thickness(c, cfg):
    import core
    side = c.side.astype(bool); Hh, W = c.shape; wt = core.top_halfwidth(c)
    wf = np.zeros(Hh)
    for m in (c.v.get('front'), c.v.get('back')):
        if m is None or cfg.get('no_end_views'): continue
        bx0, bx1, by0, by1 = BW.bbox(m); sf = (by1 - by0) / max(c.sy1 - c.sy0, 1)
        for y in range(c.sy0, c.sy1 + 1):
            yf = int(round(by0 + (y - c.sy0) * sf))
            if 0 <= yf < Hh and m[yf].any(): r = np.nonzero(m[yf])[0]; wf[y] = max(wf[y], (r.max() - r.min() + 1) / 2 / sf)
    wf = ndimage.maximum_filter1d(wf, 7) * cfg.get('width', 1.0); wf = np.where(wf > 0, wf, np.inf)
    din = cv2.distanceTransform(side.astype(np.uint8), cv2.DIST_L2, 5)
    # local thickness: the radius of the largest disc inside the outline that covers the pixel (constant across a stroke of even width, so no contour rings)
    R = np.zeros(side.shape, np.float32); m8 = side.astype(np.uint8)
    for r_ in (2, 3, 5, 7, 10, 14, 19, 26, 35, 47, 62):
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r_ + 1, 2 * r_ + 1)); op = cv2.morphologyEx(m8, cv2.MORPH_OPEN, k)
        if not op.any(): break
        R[op > 0] = r_
    Hm = np.minimum(np.minimum(wt[None, :], wf[:, None]), cfg.get('round', 1.25) * R + 2.0)
    Hm = np.maximum(Hm, cfg.get('min_hw', 3.0)) * side
    Hm = ndimage.median_filter(Hm, 11) * side
    return np.maximum(Hm, cfg.get('min_hw', 3.0) * side), din

def muzzle_holes(c, y0, y1):
    """dark round openings in the front (muzzle) view between side rows y0..y1 -> [(lateral px, side y px, radius px)]"""
    fr = c.v.get('front')
    if fr is None: return []
    bx0, bx1, by0, by1 = BW.bbox(fr); sf = (by1 - by0) / max(c.sy1 - c.sy0, 1); fcx = (bx0 + bx1) / 2
    hh = (y1 - y0) * sf; ya, yb = by0, by1 + 1               # the whole end view: its scale and offset against the side view are not reliable
    if hh < 6: return []
    g = cv2.cvtColor(c.img, cv2.COLOR_BGR2GRAY)[ya:yb, bx0:bx1 + 1].astype(np.float32); m = cv2.erode(fr[ya:yb, bx0:bx1 + 1], np.ones((3, 3), np.uint8))
    if m.sum() < 30: return []
    thr = min(np.percentile(g[m > 0], 30), 70); dk = ((g < thr) & (m > 0)).astype(np.uint8); dk = cv2.morphologyEx(dk, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n_, lb_, st_, cen = cv2.connectedComponentsWithStats(dk, 8); out = []; area = hh ** 2
    for k in range(1, n_):
        x_, y_, w_, h_, a_ = st_[k]
        if a_ < 0.02 * area or not (0.6 < w_ / max(h_, 1) < 1.6) or a_ < 0.5 * w_ * h_: continue
        cx, cy = cen[k]; out.append([(bx0 + cx - fcx) / sf, cy / sf, 0.5 * (w_ + h_) / 2 / sf, a_])
    if not out: return []
    def cluster(seed):                                        # the muzzle cluster: holes of about the same size, close to each other
        cl = [seed]; grow = True
        while grow:
            grow = False
            for o in out:
                if o in cl or not (0.8 <= o[2] / seed[2] <= 1.25): continue
                if min(np.hypot(o[0] - q[0], o[1] - q[1]) for q in cl) <= 3.4 * seed[2]: cl.append(o); grow = True
        return cl
    cl = max((cluster(s) for s in out), key=lambda q: (len(q), sum(o[3] for o in q)))
    if not 2 <= len(cl) <= 4: return []                          # 5+ round holes are a rotary ring (ring_holes) or a row of vents
    ys_ = [o[1] for o in cl]; xs_ = [o[0] for o in cl]; r_ = np.mean([o[2] for o in cl]); my_ = np.mean(ys_); mx_ = np.mean(xs_)
    kf = (y1 - y0 + 1) / (max(ys_) - min(ys_) + 2 * r_)                          # fit the cluster's height to the side view's barrel run
    return [((o[0] - mx_) * kf, (y0 + y1) / 2 + (o[1] - my_) * kf, o[2] * kf) for o in cl]

def ring_holes(c):
    """a rotary (gatling) barrel ring in the front view -> (holes [(dx, dy, r)] about the ring centre, ring radius), front-view px; or None"""
    fr = c.v.get('front')
    if fr is None: return None
    bx0, bx1, by0, by1 = BW.bbox(fr); g = cv2.cvtColor(c.img, cv2.COLOR_BGR2GRAY)[by0:by1 + 1, bx0:bx1 + 1].astype(np.float32)
    m = cv2.erode(fr[by0:by1 + 1, bx0:bx1 + 1], np.ones((3, 3), np.uint8))
    if m.sum() < 30: return None
    thr = min(np.percentile(g[m > 0], 30), 70); dk = ((g < thr) & (m > 0)).astype(np.uint8); dk = cv2.morphologyEx(dk, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n_, lb_, st_, cen = cv2.connectedComponentsWithStats(dk, 8); out = []
    for k in range(1, n_):
        x_, y_, w_, h_, a_ = st_[k]
        if a_ < 40 or a_ > 0.05 * m.sum() or not (0.6 < w_ / max(h_, 1) < 1.7) or a_ < 0.55 * w_ * h_: continue
        out.append((cen[k][0], cen[k][1], (w_ + h_) / 4.0))
    best = None
    for sd in out:
        cl = [sd]; grow = True
        while grow:
            grow = False
            for o in out:
                if o in cl or not (0.75 <= o[2] / sd[2] <= 1.33): continue
                if min(np.hypot(o[0] - q[0], o[1] - q[1]) for q in cl) <= 5.5 * sd[2]: cl.append(o); grow = True
        if len(cl) < 5: continue
        P = np.array(cl); cx, cy = P[:, 0].mean(), P[:, 1].mean(); d = np.hypot(P[:, 0] - cx, P[:, 1] - cy); R = np.median(d)
        ring = P[d > 0.4 * R]
        if len(ring) < 5 and not (len(ring) == 4 and len(P) > 4): continue          # 4 round a centre hole is a ring too; 4 alone is a quad (muzzle_holes)
        cx, cy = ring[:, 0].mean(), ring[:, 1].mean(); d = np.hypot(ring[:, 0] - cx, ring[:, 1] - cy); R = d.mean()
        ang = np.sort(np.arctan2(ring[:, 1] - cy, ring[:, 0] - cx)); gaps = np.diff(np.r_[ang, ang[0] + 2 * np.pi])
        if d.std() / R > 0.2 or gaps.max() > 2.2 * 2 * np.pi / len(ring) or R < 1.5 * ring[:, 2].mean(): continue
        if best is None or len(ring) > len(best[0]): best = ([(x - cx, y - cy, r) for x, y, r in ring], R)
    return best

def rotary(c, side, wt, mx):
    """barrel ring parts for a gatling: the band of columns behind the muzzle where the silhouette keeps the barrel cluster's top and bottom"""
    rh = ring_holes(c)
    if rh is None: return None
    holes, R = rh; L = c.sx1 - c.sx0; tops = []; bots = []
    for f in np.linspace(0.06, 0.12, 7):
        yy = np.nonzero(side[:, int(mx - c.sgn * f * L)])[0]
        if len(yy): tops.append(yy.min()); bots.append(yy.max())
    if not tops: return None
    t0, b0 = np.median(tops), np.median(bots); h = b0 - t0 + 1; tol = 0.12 * h; x = int(mx - c.sgn * 0.06 * L); last = x; miss = 0
    while 0 < x < side.shape[1] - 1 and miss <= 16:
        yy = np.nonzero(side[:, x])[0]
        if len(yy) and abs(yy.min() - t0) <= tol and abs(yy.max() - b0) <= tol: last = x; miss = 0
        else: miss += 1
        x -= int(c.sgn)
    xb = last
    if c.cfg.get('rotary_len'): xb = int(mx - c.sgn * c.cfg['rotary_len'] * L)       # per-sheet override (specs.py) when the band is hidden by a magazine or mount
    Lb = abs(mx - xb)
    if Lb < 1.2 * h: return None
    rm = float(np.mean([r for _, _, r in holes])); k = h / (2 * (R + 1.6 * rm)); wb = float(np.median(wt[min(xb, mx):max(xb, mx) + 1]))
    if (R + 1.6 * rm) * k > wb: k = wb / (R + 1.6 * rm)
    P = np.array([(dx, dy) for dx, dy, _ in holes]); sp = min(np.linalg.norm(p - q) for j, p in enumerate(P) for q in P[j + 1:])
    rb = min(1.6 * rm, 0.5 * sp) * k; yc = (t0 + b0) / 2; x0 = xb - c.sgn * 3
    parts = [dict(name='barrel%d' % j, type='cyl', x0=x0, x1=mx, y=yc + dy * k, rl=rb, rz=rb, lat_off=dx * k, segs=24,
                  bore=dict(r=min(0.8 * rb, rm * k), depth=min(0.08 * c.cfg['length'] / c.SPX, Lb - 2)), bev=float(np.clip(0.08 * rb, 0.4, 1.2)) * c.SPX, tint='sample')
             for j, (dx, dy, _) in enumerate(holes)]
    hub = max(R * k - 0.6 * rb, 0.4 * R * k)
    parts.append(dict(name='hub', type='cyl', x0=x0, x1=mx - c.sgn * 0.3 * rb, y=yc, rl=hub, rz=hub, lat_off=0.0, segs=32, bev=float(np.clip(0.06 * hub, 0.4, 1.2)) * c.SPX, tint='sample'))
    cut = np.zeros(side.shape, bool); cut[int(t0 - tol):int(b0 + tol) + 1, min(xb, mx):max(xb, mx) + 1] = True
    return parts, cut, (int(t0), int(b0))

def front_roundness(c, zc, hz):
    """mean width / max width of the front view over the rows of a section centred at side row zc with half-height hz: ~0.79 for a circle, ~1 for a box"""
    fr = c.v.get('front')
    if fr is None: return 1.0, 0.0
    bx0, bx1, by0, by1 = BW.bbox(fr); sf = (by1 - by0) / max(c.sy1 - c.sy0, 1)
    ya = int(round(by0 + (zc - hz - c.sy0) * sf)); yb = int(round(by0 + (zc + hz - c.sy0) * sf))
    w = np.array([fr[y, bx0:bx1 + 1].sum() for y in range(max(ya, by0), min(yb, by1) + 1)], float)
    if len(w) < 6 or w.max() <= 0: return 1.0, 0.0
    return float(w.mean() / w.max()), float(w.max() / 2 / sf)

def simplify_profile(P, tol):
    """Douglas-Peucker on a lathe profile [x, z, rl, rz]: keep only the rings needed to stay within tol px (so straight runs cost two rings)"""
    keep = {0, len(P) - 1}; st = [(0, len(P) - 1)]
    while st:
        i, j = st.pop()
        if j <= i + 1: continue
        t = (P[i + 1:j, 0] - P[i, 0]) / (P[j, 0] - P[i, 0] if P[j, 0] != P[i, 0] else 1); lin = P[i] + t[:, None] * (P[j] - P[i])
        err = np.abs(P[i + 1:j, 1:] - lin[:, 1:]).max(1); m = int(np.argmax(err))
        if err[m] > tol: keep.add(i + 1 + m); st += [(i, i + 1 + m), (i + 1 + m, j)]
    return sorted(keep)

def tubes(c, side, wt, mx, xin, runs, rear=False):
    """round sections (lathe / revolve): from the muzzle back, the columns where the section about the barrel axis is about as wide (top view) as it is
    tall (side view) and the front view is round -> one loft part of varying radius (bell muzzles, tube bodies, round barrels, revolver drums)"""
    cfg = c.cfg
    if not cfg.get('tubes', True) or not runs: return None
    side = ndimage.binary_closing(side, np.ones((17, 1), bool))     # a dark bore or bell mouth may split the muzzle column: bridge short vertical gaps
    runs = [(sl.start, sl.stop - 1) for (sl,) in ndimage.find_objects(ndimage.label(side[:, xin])[0]) if sl.stop - sl.start >= 6] or runs
    main = max(runs, key=lambda r: r[1] - r[0]); yref = (main[0] + main[1]) / 2; W = side.shape[1]
    if not rear and cfg.get('holes', True) and len(muzzle_holes(c, main[0], main[1])) >= 2: return None     # several muzzles: real barrels, not one tube
    sg = -c.sgn if rear else c.sgn
    xs = []; tops = []; bots = []; x = xin; miss = 0
    while 0 < x < W - 1 and miss <= 6:
        col = side[:, x]; yc = int(round(yref if not tops else (tops[-1] + bots[-1]) / 2))
        if col[yc]:
            a0 = yc
            while a0 > 0 and col[a0 - 1]: a0 -= 1
            a1 = yc
            while a1 < len(col) - 1 and col[a1 + 1]: a1 += 1
            xs.append(x); tops.append(a0); bots.append(a1); miss = 0
        else: miss += 1
        x -= int(sg)
    if len(xs) < 20: return None
    xs = np.array(xs); tops = np.array(tops, float); bots = np.array(bots, float); w = int(cfg.get('tube_win', 31))
    top_r = ndimage.grey_closing(tops, size=w); bot_r = ndimage.grey_opening(bots, size=w)        # drop sights above and grips below the tube
    top_r = ndimage.uniform_filter1d(top_r, 5); bot_r = ndimage.uniform_filter1d(bot_r, 5)
    hz = (bot_r - top_r) / 2; zc = (top_r + bot_r) / 2; ww = wt[xs]
    ok = (hz >= 3) & (ww >= cfg.get('tube_lo', 0.72) * hz) & (ww <= cfg.get('tube_hi', 1.4) * hz)
    n = 0; miss = 0; last = -1
    while n < len(xs) and miss <= 10:
        if ok[n]: last = n; miss = 0
        else: miss += 1
        n += 1
    if last < 0: return None
    k = last + 1; hmed = float(np.median(hz[:k]))
    k3 = max(3, int(0.3 * k)); cap = float(hz[:k3].max()); zm = float(np.median(zc[:k]))     # past the mouth the section may not grow (a grip or mount below is not tube)
    hz[k3:k] = np.minimum(hz[k3:k], cap); zc[k3:k] = np.clip(zc[k3:k], zm - 0.3 * hmed, zm + 0.3 * hmed)
    if abs(xs[k - 1] - xs[0]) < cfg.get('tube_min', 3.0) * hmed: return None
    rnd, fhw = front_roundness(c, float(np.median(zc[:k])), hmed)
    if fhw > 1.5 * float(hz[:k].max()):                                          # the end view is dominated by wider parts behind (a revolver drum behind its barrel): trust the side/top match if long
        if abs(xs[k - 1] - xs[0]) < 5 * hmed: return None
    elif rnd > cfg.get('tube_round', 0.9): return None
    idx = simplify_profile(np.stack([xs[:k], zc[:k], np.clip(ww[:k], cfg.get('tube_oval', 0.8) * hz[:k], 1.25 * hz[:k]), hz[:k]], 1), cfg.get('tube_tol', 1.0))
    ext = int(abs(mx - xs[0])) + 1 if cfg.get('tube_to_end', False) else 2           # run the first ring out to the very end of the outline
    rings = [(float(xs[i] + sg * (ext if i == 0 else 0)), float(zc[i]), float(np.clip(ww[i], cfg.get('tube_oval', 0.8) * hz[i], 1.25 * hz[i])), float(hz[i]), 0.0) for i in idx]
    cut = np.zeros(side.shape, bool); Y = np.arange(side.shape[0])[:, None]
    for i in range(k):
        cut[:, xs[i]] = np.abs(Y[:, 0] - zc[i]) <= hz[i] + 1.5
    for x_ in range(int(min(xs[0], xs[0] + sg * ext)), int(max(xs[0], xs[0] + sg * ext)) + 1):
        if 0 <= x_ < side.shape[1]: cut[:, x_] = np.abs(Y[:, 0] - zc[0]) <= hz[0] + 1.5
    mz = rings[0]; bore = dict(r=cfg.get('tube_bore', 0.5) * mz[3], depth=min(0.07 * cfg['length'] / c.SPX, abs(xs[k - 1] - xs[0]) - 2))
    part = dict(name='tube_rear' if rear else 'tube', type='loft', rings=rings, segs=cfg.get('tube_segs', 48), bore=(dict(r=cfg['tube_rear_bore'] * mz[3], depth=bore['depth'], at='min') if cfg.get('tube_rear_bore') else None) if rear else (bore if cfg.get('bore', True) else None), bev=float(np.clip(0.06 * hmed, 0.5, 1.4)) * c.SPX, bev_seg=2, tint='sample')
    return part, cut, (int(mz[1] - mz[3]), int(mz[1] + mz[3])), dict(len=int(abs(xs[k - 1] - xs[0])), r=round(hmed, 1), round=round(rnd, 2))

def make_parts_organic(c):
    """organic sculpt path: a smoothed visual hull. Each side-view pixel gets a lateral half-extent from the thickness map, rounded towards the outline
    like an ellipse (so edges are soft but thin prongs and spines keep their own thickness); the field is blurred in 3D and contoured (marching cubes),
    then decimated in Blender to the triangle budget."""
    from skimage.measure import marching_cubes
    cfg = c.cfg; side = c.side.astype(bool); Hm, din = thickness(c, cfg); d = cfg.get('voxel', 1.5)
    x0, x1, y0, y1 = c.sx0 - 4, c.sx1 + 5, c.sy0 - 4, c.sy1 + 5
    u = np.clip(din / np.maximum(cfg.get('round_edge', 0.9) * Hm, 1.0), 0, 1); e = Hm * np.sqrt(np.clip(1 - (1 - u) ** 2, 0, 1))
    dout = cv2.distanceTransform((~side).astype(np.uint8), cv2.DIST_L2, 5)
    rel = cfg.get('relief', 5.0)                                    # surface relief from the sheet's shading (high-pass luminance): ridges, plates and vents stand out
    if rel:
        g = cv2.cvtColor(c.img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.0; hp = g - cv2.GaussianBlur(g, (0, 0), 6.0)
        e = np.where(side, np.maximum(e + rel * np.clip(hp / 0.12, -1, 1) * np.clip(u * 2, 0, 1), 0.5), e)
    E = np.where(side, e, -dout)[y0:y1, x0:x1].astype(np.float32)
    E = cv2.resize(E, (int((x1 - x0) / d), int((y1 - y0) / d)), interpolation=cv2.INTER_AREA)
    L = float(Hm.max()) + float(cfg.get('relief', 5.0)) + 6; lat = np.arange(-L, L + d, d, dtype=np.float32)
    F = E[:, :, None] - np.abs(lat)[None, None, :]                    # > 0 inside
    F = ndimage.gaussian_filter(F, cfg.get('field_sigma', 0.7))
    V, T, _, _ = marching_cubes(F, 0.0)
    V = np.stack([x0 + V[:, 1] * d, y0 + V[:, 0] * d, lat[0] + V[:, 2] * d], 1)          # sheet x, sheet y, lateral px
    c.auto_info = dict(organic='sculpt', verts=len(V), tris=len(T))
    band = np.zeros_like(din); mx = c.sx1 if c.sgn > 0 else c.sx0; lo_, hi_ = sorted((int(c.xc), int(mx))); band[:, lo_:hi_ + 1] = 1
    py, px = np.unravel_index(np.argmax(din * band * side), din.shape); cfg.setdefault('park', (int(px), int(py))); cfg.setdefault('muzzle_y', float(py))
    return [dict(name='body', type='mesh', V=V, F=T[:, ::-1], target_tris=cfg.get('target_tris', 40000), smooth_iter=cfg.get('smooth_iter', 1), tint='sample')]

def levels(vals, K):
    q = np.quantile(vals, np.linspace(0.1, 0.95, K))
    for _ in range(30):
        lab = np.argmin(np.abs(vals[:, None] - q[None, :]), 1)
        q = np.array([vals[lab == k].mean() if (lab == k).any() else q[k] for k in range(K)])
    q = np.sort(q); out = [q[0]]
    for v in q[1:]:
        if v > out[-1] * 1.18 + 1.5: out.append(v)
    return np.array(out)

def make_parts(c):
    cfg = c.cfg; S = c.SPX; side = c.side.astype(bool); organic = cfg.get('organic', False)
    if organic and cfg.get('sculpt', True): return make_parts_organic(c)
    Hm, din = thickness(c, cfg); vals = Hm[side]
    # muzzle bores: one per barrel run at the muzzle end
    mx = c.sx1 if c.sgn > 0 else c.sx0; k_ = max(int(0.008 * (c.sx1 - c.sx0)), 4); xin = int(mx - c.sgn * k_)
    cols = side[:, xin].astype(bool); runs = []; y = 0
    while y < len(cols):
        if cols[y]:
            y1 = y
            while y1 + 1 < len(cols) and cols[y1 + 1]: y1 += 1
            if y1 - y + 1 >= 6: runs.append((y, y1))
            y = y1 + 1
        else: y += 1
    # barrels: a muzzle run that keeps its height going back, and is about as wide as it is tall in the top view, becomes a real cylinder
    wt = core.top_halfwidth(c); barrels = []; cut = np.zeros(side.shape, bool)
    rot = rotary(c, side, wt, mx) if cfg.get('rotary', True) else None
    if rot: cut = rot[1]
    tub = None if rot else tubes(c, side, wt, mx, xin, runs)
    if tub: cut = tub[1]
    rx = c.sx0 if c.sgn > 0 else c.sx1; xr = int(rx + c.sgn * k_); rcol = side[:, xr]; rruns = []
    for lab_, (sl,) in enumerate(ndimage.find_objects(ndimage.label(rcol)[0])):
        if sl.stop - sl.start >= 6: rruns.append((sl.start, sl.stop - 1))
    tubr = None if rot else tubes(c, side, wt, rx, xr, rruns, rear=True)          # a round back end too (launcher venturi, tube body)
    if tubr: cut = cut | tubr[1]
    if cfg.get('barrels', True) and not rot and not tub:
        for y0, y1 in runs:
            h = (y1 - y0 + 1) / 2; bcy = (y0 + y1) / 2; x = xin; tol = max(2.0, 0.22 * h)
            last = x; miss = 0
            while 0 < x < side.shape[1] - 1 and miss <= 12:      # sights, bands and ribs may stick out for a few px: tolerate short misses
                col = side[:, x]; yc = int(round(bcy)); ok = bool(col[yc])
                if ok:
                    a0 = yc
                    while a0 > 0 and col[a0 - 1]: a0 -= 1
                    a1 = yc
                    while a1 < len(col) - 1 and col[a1 + 1]: a1 += 1
                    ok = a0 <= y0 + tol and a1 >= y1 - tol and abs(a0 - y0) <= max(tol, 0.5 * h) and abs(a1 - y1) <= max(tol, 0.5 * h)
                if ok: last = x; miss = 0
                else: miss += 1
                x -= int(c.sgn)
            xb = last; Lb = abs(mx - xb); wb = float(np.median(wt[min(xb, mx):max(xb, mx) + 1])) if Lb > 0 else 0
            if Lb < 5 * h or h < 3: continue
            if 0.55 * h <= wb <= 1.6 * h: offs = [0.0]; rl = min(h, max(wb, 0.8 * h))
            elif 1.6 * h < wb <= 2.6 * h: offs = [wb - h, -(wb - h)]; rl = h         # side-by-side pair
            else: continue
            holes = muzzle_holes(c, y0, y1) if cfg.get('holes', True) else []
            if len(holes) >= 2:                                    # the front view shows several muzzles: one barrel per hole
                pts = np.array([(l, y) for l, y, _ in holes]); dmin = min(np.linalg.norm(p - q) for k1, p in enumerate(pts) for q in pts[k1 + 1:])
                rb = min(0.5 * dmin, h)
                lat_ext = max(abs(l) for l, _, _ in holes) + rb
                if wb > 0 and lat_ext > wb:                         # side-by-side barrels must fit the top view's width
                    kl = wb / lat_ext; holes = [(l * kl, y, rh * kl) for l, y, rh in holes]; rb *= kl
                for l, y, rh in holes: barrels.append(dict(x0=xb - c.sgn * 3, x1=mx, y=y, rl=rb, rz=rb, off=l, bore=min(0.8 * rb, rh)))
            else:
                for o in offs: barrels.append(dict(x0=xb - c.sgn * 3, x1=mx, y=bcy, rl=rl, rz=h, off=o))
            cut[max(y0 - 1, 0):y1 + 2, min(xb, mx):max(xb, mx) + 1] = True
    lv = levels(vals, cfg.get('levels', 4)); lab = np.argmin(np.abs(Hm[..., None] - lv[None, None, :]), 2) * side
    area = side.sum(); min_area = max(cfg.get('min_area', 0.004) * area, 60)
    sig = 2.2 if organic else 1.0; eps = 2.0 if organic else 1.3
    m0 = (side & ~cut).astype(np.uint8)
    if rot or tub or tubr:                                        # slivers left between the barrel cut and the outline would show as loose plates
        bc = cut.any(0); op = cv2.morphologyEx(m0, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (cfg.get('sliver', 11),) * 2)); m0[:, bc] = op[:, bc]
    masks = [m0]
    for k in range(1, len(lv)):
        m = (lab >= k).astype(np.uint8) & masks[-1]
        m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)) & masks[-1]
        n_, lb_, st_, _ = cv2.connectedComponentsWithStats(m, 8); keep = np.zeros(n_, bool); keep[1:] = st_[1:, 4] >= min_area; m = keep[lb_].astype(np.uint8)
        if m.sum() < min_area: break
        snap = cfg.get('snap', 7)                                   # a thicker slab that stops a few px short of the outline would leave a thin rim and a wall: run it out to the outline
        if snap: ring = (cv2.distanceTransform(side.astype(np.uint8), cv2.DIST_L2, 5) <= snap); m = (m | (cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * snap + 1,) * 2)) & ring)) & masks[-1]
        masks.append(m)
    lv = lv[:len(masks)]
    bores = []
    if cfg.get('bore', True):
        for y0, y1 in runs:
            if cut[int((y0 + y1) / 2), xin]: continue
            bcy = (y0 + y1) / 2; r = cfg.get('bore_r', 0.42) * min((y1 - y0 + 1) / 2, Hm[int(bcy), xin])
            if r >= 2.5 and r * S > 0.001:
                depth = min(0.07 * cfg['length'] / S, 12 * r); bores.append(dict(bore=(mx + c.sgn * 3, mx - c.sgn * depth, bcy, r)))
    parts = []
    for k, (m, hw) in enumerate(zip(masks, lv)):
        polys = vec.contours(vec.big_mask(m, sigma=sig), eps=eps, min_area=min_area / 4)
        if not polys: continue
        if organic: bev, seg = float(np.clip(0.3 * hw, 1.0, 6.0)) * S, 3
        else: bev, seg = float(np.clip(0.1 * hw, 0.6, 1.6)) * S, 2
        cuts = [b for b in bores if m[int(b['bore'][2]), xin]]
        parts.append(dict(name='slab%d' % k, type='extrude', polys=polys, lat=(-float(hw), float(hw)), bev=bev, bev_seg=seg, cuts=cuts, tint='sample', plan=cfg.get('plan', True)))
    if rot: parts += rot[0]
    if tub: parts.append(tub[0])
    if tubr: parts.append(tubr[0])
    for j, b in enumerate(barrels):
        parts.append(dict(name='barrel%d' % j, type='cyl', x0=b['x0'], x1=b['x1'], y=b['y'], rl=b['rl'], rz=b['rz'], lat_off=b['off'], segs=40,
                          bore=dict(r=b.get('bore') or cfg.get('barrel_bore', 0.62) * min(b['rl'], b['rz']), depth=min(0.08 * cfg['length'] / S, abs(b['x1'] - b['x0']) - 2)),
                          bev=float(np.clip(0.08 * b['rz'], 0.5, 1.5)) * S, tint='sample'))
    # flash parking spot: the thickest point of the front half; muzzle height: the main barrel run
    band = np.zeros_like(din); lo_, hi_ = sorted((int(c.xc), int(mx))); band[:, lo_:hi_ + 1] = 1
    py, px = np.unravel_index(np.argmax(din * band * side), din.shape)
    main = max(runs, key=lambda r: r[1] - r[0]) if runs else (py, py)
    if rot: main = rot[2]
    if tub: main = tub[2]
    c.auto_info = dict(park=(int(px), int(py)), muzzle_y=float((main[0] + main[1]) / 2), levels=[round(float(v), 1) for v in lv], bores=len(bores), barrels=len(barrels) + (len(rot[0]) - 1 if rot else 0), rotary=bool(rot), tube=tub[3] if tub else None, tube_rear=tubr[3] if tubr else None)
    cfg.setdefault('park', c.auto_info['park']); cfg.setdefault('muzzle_y', c.auto_info['muzzle_y'])
    return parts
