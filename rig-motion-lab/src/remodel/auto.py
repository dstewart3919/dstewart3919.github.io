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
    if cfg.get('barrels', True) and not rot:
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
    if rot:                                                       # slivers left between the barrel cut and the outline would show as loose plates
        bc = cut.any(0); op = cv2.morphologyEx(m0, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11))); m0[:, bc] = op[:, bc]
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
    for j, b in enumerate(barrels):
        parts.append(dict(name='barrel%d' % j, type='cyl', x0=b['x0'], x1=b['x1'], y=b['y'], rl=b['rl'], rz=b['rz'], lat_off=b['off'], segs=40,
                          bore=dict(r=b.get('bore') or cfg.get('barrel_bore', 0.62) * min(b['rl'], b['rz']), depth=min(0.08 * cfg['length'] / S, abs(b['x1'] - b['x0']) - 2)),
                          bev=float(np.clip(0.08 * b['rz'], 0.5, 1.5)) * S, tint='sample'))
    # flash parking spot: the thickest point of the front half; muzzle height: the main barrel run
    band = np.zeros_like(din); lo_, hi_ = sorted((int(c.xc), int(mx))); band[:, lo_:hi_ + 1] = 1
    py, px = np.unravel_index(np.argmax(din * band * side), din.shape)
    main = max(runs, key=lambda r: r[1] - r[0]) if runs else (py, py)
    if rot: main = rot[2]
    c.auto_info = dict(park=(int(px), int(py)), muzzle_y=float((main[0] + main[1]) / 2), levels=[round(float(v), 1) for v in lv], bores=len(bores), barrels=len(barrels) + (len(rot[0]) - 1 if rot else 0), rotary=bool(rot))
    cfg.setdefault('park', c.auto_info['park']); cfg.setdefault('muzzle_y', c.auto_info['muzzle_y'])
    return parts
