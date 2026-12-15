"""Automatic part layout for a weapon sheet: a terraced visual hull.
Every side-view pixel gets a half-thickness = min(top-view half-width of its column, front/back-view half-width of its row, a bound from the local
size of the outline so thin rods and triggers stay thin). Those thicknesses are clustered into a few levels; each level is a clean vectorised outline
(vec.py) extruded to its own thickness, so the model is a stack of flat-sided, bevelled slabs (hard surface) instead of an inflated pillow.
Muzzle openings are bored as real holes. Organic sheets use wide, rounded bevels on smoother outlines."""
import numpy as np, cv2
from scipy import ndimage
import vec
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
    din = cv2.distanceTransform(side.astype(np.uint8), cv2.DIST_L2, 5); R = ndimage.maximum_filter(din, size=cfg.get('win', 15))
    Hm = np.minimum(np.minimum(wt[None, :], wf[:, None]), cfg.get('round', 1.25) * R + 2.0)
    Hm = np.maximum(Hm, cfg.get('min_hw', 3.0)) * side
    Hm = ndimage.median_filter(Hm, 9) * side
    return np.maximum(Hm, cfg.get('min_hw', 3.0) * side), din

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
    lv = levels(vals, cfg.get('levels', 4)); lab = np.argmin(np.abs(Hm[..., None] - lv[None, None, :]), 2) * side
    area = side.sum(); min_area = max(cfg.get('min_area', 0.004) * area, 60)
    sig = 2.2 if organic else 1.0; eps = 2.0 if organic else 1.3
    masks = [side.astype(np.uint8)]
    for k in range(1, len(lv)):
        m = (lab >= k).astype(np.uint8) & masks[-1]
        m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)) & masks[-1]
        n_, lb_, st_, _ = cv2.connectedComponentsWithStats(m, 8); keep = np.zeros(n_, bool); keep[1:] = st_[1:, 4] >= min_area; m = keep[lb_].astype(np.uint8)
        if m.sum() < min_area: break
        masks.append(m)
    lv = lv[:len(masks)]
    # muzzle bores: one per barrel run at the muzzle end
    mx = c.sx1 if c.sgn > 0 else c.sx0; k_ = max(int(0.02 * (c.sx1 - c.sx0)), 3); xin = int(mx - c.sgn * k_)
    cols = side[:, min(mx, xin):max(mx, xin) + 1].all(1); runs = []; y = 0
    while y < len(cols):
        if cols[y]:
            y1 = y
            while y1 + 1 < len(cols) and cols[y1 + 1]: y1 += 1
            if y1 - y + 1 >= 6: runs.append((y, y1))
            y = y1 + 1
        else: y += 1
    bores = []
    if cfg.get('bore', True):
        for y0, y1 in runs:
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
    # flash parking spot: the thickest point of the front half; muzzle height: the main barrel run
    band = np.zeros_like(din); lo_, hi_ = sorted((int(c.xc), int(mx))); band[:, lo_:hi_ + 1] = 1
    py, px = np.unravel_index(np.argmax(din * band * side), din.shape)
    main = max(runs, key=lambda r: r[1] - r[0]) if runs else (py, py)
    c.auto_info = dict(park=(int(px), int(py)), muzzle_y=float((main[0] + main[1]) / 2), levels=[round(float(v), 1) for v in lv], bores=len(bores))
    cfg.setdefault('park', c.auto_info['park']); cfg.setdefault('muzzle_y', c.auto_info['muzzle_y'])
    return parts
