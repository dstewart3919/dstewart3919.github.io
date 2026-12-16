"""Edge + background-model segmentation for floating craft on a grey studio backdrop (jets, space fighters).
Per view cell: fit a smooth (quadratic) background to the cell, take pixels that differ from it OR carry edges (panel lines, outlines),
close and fill, then peel the soft ground shadow (darker than the backdrop, grey, textureless) and keep the main piece."""
import numpy as np, cv2

def _bgfit(img, cell, it=3):
    x0, x1, y0, y1 = cell; sub = img[y0:y1, x0:x1].astype(np.float32); H, W = sub.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]; u = xx.ravel() / W - 0.5; v = yy.ravel() / H - 0.5
    A = np.stack([np.ones_like(u), u, v, u * u, v * v, u * v], 1); px = sub.reshape(-1, 3)
    keep = np.ones(len(px), bool); g = sub.mean(2).ravel(); keep = np.abs(g - np.median(g)) < 25
    for _ in range(it):
        idx = np.nonzero(keep)[0][::7]; C = np.linalg.lstsq(A[idx], px[idx], rcond=None)[0]; bg = A @ C
        d = np.abs(px - bg).max(1); keep = d < max(6.0, 2.5 * np.median(d[keep]))
    return bg.reshape(H, W, 3)

def seg_cell(img, cell, thr=14, edge_lo=40, edge_hi=100, close=7, largest=True):
    x0, x1, y0, y1 = cell; sub = img[y0:y1, x0:x1]; bg = _bgfit(img, cell); f = sub.astype(np.float32)
    g = cv2.GaussianBlur(cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY), (0, 0), 1.0); E = cv2.Canny(g, edge_lo, edge_hi) > 0
    def local(cand, k=121):                                     # local backdrop: mean of the non-craft pixels around each pixel
        w = (~cand).astype(np.float32); num = cv2.blur(np.where(cand[..., None], 0, f), (k, k)); den = cv2.blur(w, (k, k))[..., None]
        return np.where(den > 0.03, num / np.maximum(den, 1e-3), bg)
    bg = local(cv2.dilate(E.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0)        # edges are reliable even where the backdrop shades
    cand = cv2.dilate(((np.abs(f - bg).max(2) > thr) | E).astype(np.uint8), np.ones((15, 15), np.uint8)) > 0
    if cand.mean() < 0.6: bg = local(cand)
    d = np.abs(f - bg).max(2); dv = f.mean(2) - bg.mean(2)
    hsv = cv2.cvtColor(sub, cv2.COLOR_BGR2HSV).astype(int)
    tex = cv2.blur(np.abs(cv2.Laplacian(cv2.GaussianBlur(g.astype(np.float32), (0, 0), 1.5), cv2.CV_32F)), (9, 9))
    shadow = (dv < -3) & (hsv[..., 1] < 40) & (tex < 2.0) & ~cv2.dilate(E.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)
    m = ((d > thr) & ~shadow) | E
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((close, close), np.uint8))
    ff = np.pad(m, 1); fm = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8); cv2.floodFill(ff, fm, (0, 0), 1); m = m | (1 - ff[1:-1, 1:-1])
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    m[shadow & (cv2.erode(m, np.ones((15, 15), np.uint8)) == 0)] = 0          # shadow fringe hugging the craft
    ed = cv2.blur(E.astype(np.float32), (31, 31))                                # backdrop / shadow leaks carry no panel lines
    m[(ed < 0.004) & (d < 2.5 * thr)] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    ff = np.pad(m, 1); fm = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8); cv2.floodFill(ff, fm, (0, 0), 1); m = m | (1 - ff[1:-1, 1:-1])
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8)
    if largest and n > 1: m = (lb == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
    out = np.zeros(img.shape[:2], np.uint8); out[y0:y1, x0:x1] = m; return out

def _cut(prof, c, w):
    a, b = int(max(c - w, 0)), int(min(c + w, len(prof) - 1)); sm = np.convolve(prof, np.ones(9) / 9, 'same'); return a + int(np.argmin(sm[a:b + 1]))

def split_views2(img, spec):
    """segment the whole sheet once, then split it into the five view cells along the emptiest row / columns near the layout lines
    (a long nose may cross a third-line; a ground-shadow line may join neighbouring views) and keep each cell's main piece"""
    Hh, W = img.shape[:2]
    fg = seg_cell(img, (0, W, 0, Hh), spec.get('seg_thr', 11), close=spec.get('seg_close', 9), largest=False)
    h2 = spec['_h2'] if spec.get('_h2') else _cut(fg.sum(1).astype(float), Hh / 2, Hh / 8)
    t1 = _cut(fg[:h2].sum(0).astype(float), W / 3, W / 9); t2 = _cut(fg[:h2].sum(0).astype(float), 2 * W / 3, W / 9); b1 = _cut(fg[h2:].sum(0).astype(float), W / 2, W / 8)
    cells = {'front': (0, t1, 0, h2), 'side': (t1, t2, 0, h2), 'back': (t2, W, 0, h2), 'top': (0, b1, h2, Hh), 'under': (b1, W, h2, Hh)}
    v = {}; out = np.zeros_like(fg)
    for k, (x0, x1, y0, y1) in cells.items():
        sub = np.zeros_like(fg); sub[y0:y1, x0:x1] = fg[y0:y1, x0:x1]
        sub = cv2.morphologyEx(sub, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))       # thin shadow lines between views
        n, lb, st, _ = cv2.connectedComponentsWithStats(sub, 8); m = (lb == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
        if k in ('side', 'front', 'back'):                                          # ground-shadow strip: flat, at the bottom; trim to the craft's extent higher up
            yy, xx = np.nonzero(m); lim = yy.min() + (0.75 if k == 'side' else 0.85) * (yy.max() - yy.min())
            up = xx[yy < lim]; m[:, :max(up.min() - 2, 0)] = 0; m[:, up.max() + 3:] = 0
            n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8); m = (lb == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
        ys, xs = np.nonzero(m); out |= m; v[k] = dict(m=m, x0=xs.min(), x1=xs.max(), y0=ys.min(), y1=ys.max())
    return out, v

def fix_rot(img, spec):
    """plan views drawn nose-up (some sheets): turn each bottom-half view a quarter turn so the nose points left like the side view.
    Nose-up when the view's height, not its width, matches the side view's length (the views share one scale); spec plan_rot forces it."""
    Hh, W = img.shape[:2]; h2 = Hh // 2; out = img.copy(); turned = False
    G = seg_cell(img, (0, W, 0, Hh), spec.get('seg_thr', 11), close=spec.get('seg_close', 9), largest=False)
    _, v = split_views2(img, spec); Ls = v['side']['x1'] - v['side']['x0'] + 1
    nG, lG, sG, _ = cv2.connectedComponentsWithStats(G, 8)
    for k, (x0, x1) in (('top', (0, W // 2)), ('under', (W // 2, W))):
        V = v[k]; bw = V['x1'] - V['x0'] + 1; bh = V['y1'] - V['y0'] + 1
        force = spec.get('plan_rot')
        if force is False or (force is None and abs(np.log(bh / Ls)) >= abs(np.log(bw / Ls)) - 0.05): continue
        ids, cnt = np.unique(lG[V['m'] > 0], return_counts=True); cnt = cnt[ids > 0]; ids = ids[ids > 0]
        if not len(ids): continue
        m = (lG == ids[np.argmax(cnt)]).astype(np.uint8)                        # whole craft, even a nose that crosses the half line
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); hull = np.zeros_like(m); cv2.fillPoly(hull, [cv2.convexHull(np.vstack(cs))], 1)
        ys, xs = np.nonzero(m); pad = 20; a0, a1, b0, b1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, Hh), max(xs.min() - pad, 0), min(xs.max() + pad + 1, W)
        patch = img[a0:a1, b0:b1].copy(); ph_ = hull[a0:a1, b0:b1]
        fill = np.median(np.r_[patch[0], patch[-1], patch[:, 0], patch[:, -1]], 0).astype(np.float32)
        er = cv2.GaussianBlur(cv2.dilate(m[a0:a1, b0:b1].astype(np.float32), np.ones((25, 25), np.uint8)), (0, 0), 5)[..., None]   # erase the old view
        out[a0:a1, b0:b1] = np.clip(er * fill + (1 - er) * out[a0:a1, b0:b1], 0, 255).astype(np.uint8)
        rp = cv2.rotate(patch, cv2.ROTATE_90_COUNTERCLOCKWISE); rm = cv2.rotate(ph_, cv2.ROTATE_90_COUNTERCLOCKWISE)
        ch, cw = Hh - h2, x1 - x0; ph, pw = rp.shape[:2]; s_ = min(1.0, 0.96 * cw / pw, 0.96 * ch / ph)
        if s_ < 1.0: rp = cv2.resize(rp, None, fx=s_, fy=s_, interpolation=cv2.INTER_AREA); rm = cv2.resize(rm, None, fx=s_, fy=s_, interpolation=cv2.INTER_NEAREST); ph, pw = rp.shape[:2]
        alpha = cv2.GaussianBlur(cv2.dilate(rm.astype(np.float32), np.ones((13, 13), np.uint8)), (0, 0), 3)[..., None]
        oy, ox = h2 + (ch - ph) // 2, x0 + (cw - pw) // 2; reg = out[oy:oy + ph, ox:ox + pw].astype(np.float32)
        out[oy:oy + ph, ox:ox + pw] = np.clip(alpha * rp + (1 - alpha) * reg, 0, 255).astype(np.uint8); turned = True
    return out, turned


def fix_rot_pad(img, spec):
    """wide nose-up plan views (flying wings): a quarter turn at full scale on a taller canvas. Each half grows to fit the turned
    plans; the top row of views keeps its pixels (feathered into a flat backdrop above), the plans go into a clean backdrop below."""
    Hh, W = img.shape[:2]
    G = seg_cell(img, (0, W, 0, Hh), spec.get('seg_thr', 11), close=spec.get('seg_close', 9), largest=False)
    h2 = _cut(G.sum(1).astype(float), Hh / 2, Hh / 6); G2 = G.copy(); G2[:h2] = 0
    nG, lG, sG, _ = cv2.connectedComponentsWithStats(G2, 8); pats = []
    for x0, x1 in ((0, W // 2), (W // 2, W)):
        sub = lG[h2:, x0:x1]; ids, cnt = np.unique(sub[sub > 0], return_counts=True)
        if not len(ids): return img, False
        m = (lG == ids[np.argmax(cnt)]).astype(np.uint8); xs_ = np.nonzero(m.any(0))[0]
        if np.ptp(xs_) > 0.6 * W: m[:, :x0] = 0; m[:, x1:] = 0
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        hull = np.zeros_like(m); cv2.fillPoly(hull, [cv2.convexHull(np.vstack(cs))], 1)
        ys, xs = np.nonzero(m); pad = 12; a0, a1, b0, b1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, Hh), max(xs.min() - pad, 0), min(xs.max() + pad + 1, W)
        mm = m[a0:a1, b0:b1]; rows_ = np.nonzero(mm.any(1))[0]; n_ = max(int(0.1 * len(rows_)), 1)
        wtop = mm[rows_[:n_]].sum(1).mean(); wbot = mm[rows_[-n_:]].sum(1).mean()   # the nose end of the plan is the narrow one
        rot = cv2.ROTATE_90_COUNTERCLOCKWISE if wtop <= wbot else cv2.ROTATE_90_CLOCKWISE    # nose up -> left (as the side view), nose down -> left too
        if not spec.get('front_left', True): rot = cv2.ROTATE_90_CLOCKWISE if rot == cv2.ROTATE_90_COUNTERCLOCKWISE else cv2.ROTATE_90_COUNTERCLOCKWISE
        pats.append((x0, x1, cv2.rotate(img[a0:a1, b0:b1], rot), cv2.rotate(hull[a0:a1, b0:b1], rot)))
    Hb = max(Hh - h2, max(p[2].shape[0] for p in pats) + 60); Ht = h2
    fill = np.median(np.r_[img[0], img[h2 - 1], img[:, 0], img[:, -1]], 0).astype(np.float32)
    out = np.empty((h2 + Hb, W, 3), np.float32); out[:] = fill; out[:h2] = img[:h2]
    for x0, x1, rp, rm in pats:
        ph, pw = rp.shape[:2]; oy, ox = h2 + (Hb - ph) // 2, x0 + max((x1 - x0 - pw) // 2, 0); pw = min(pw, W - ox)
        al = cv2.GaussianBlur(cv2.dilate(rm.astype(np.float32), np.ones((9, 9), np.uint8)), (0, 0), 2)[:, :pw, None]
        out[oy:oy + ph, ox:ox + pw] = al * rp[:, :pw] + (1 - al) * out[oy:oy + ph, ox:ox + pw]
    spec['_h2'] = Ht; return np.clip(out, 0, 255).astype(np.uint8), True


def fix_rot_cell(img, spec):
    """capital-ship sheets: a plan / underside drawn nose-up in its own bottom cell. The craft is cut out of a band that reaches a little
    above the half line (noses cross it), picked as the blob with most pixels in the bottom cell (never the side view above), erased
    under a feathered backdrop, and put back a quarter turn counter-clockwise (nose left like the side view), centred in the bottom cell
    and shrunk only to fit. Auto when the blob is clearly taller than wide; spec plan_rot forces it (True) or stops it (False)."""
    Hh, W = img.shape[:2]; h2 = Hh // 2; ya = max(h2 - Hh // 5, 0); out = img.copy(); turned = []
    force = spec.get('plan_rot')
    for k, (x0, x1) in (('top', (0, W // 2)), ('under', (W // 2, W))):
        m = seg_cell(img, (x0, x1, ya, Hh), spec.get('seg_thr', 11), close=spec.get('seg_close', 9), largest=False)
        if m.shape[0] == Hh: m = m[ya:Hh, x0:x1]                                   # seg_cell answers in sheet coordinates
        n, lb, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
        if n < 2: continue
        mb = seg_cell(img, (x0, x1, h2, Hh), spec.get('seg_thr', 11), close=spec.get('seg_close', 9), largest=True)
        if mb.shape[0] == Hh: mb = mb[h2:Hh, x0:x1]
        mb = np.r_[np.zeros((h2 - ya, mb.shape[1]), mb.dtype), mb] > 0               # the bottom cell's own craft, then grown up across the half line
        mband = lb > 0; r0 = h2 - ya; m = mb.copy()
        prev = m[r0]; k3 = np.ones(7, bool)
        for r in range(r0 - 1, -1, -1):                                               # grow a nose up across the half line, row by row, while it narrows
            cur = mband[r] & (np.convolve(prev, k3, 'same') > 0)
            if not cur.any() or cur.sum() > 1.05 * prev.sum() + 3: break
            m[r] = cur; prev = cur
        m = m.astype(np.uint8)
        ys, xs = np.nonzero(m); bh, bw = np.ptp(ys) + 1, np.ptp(xs) + 1
        fk_ = force.get(k, False) if isinstance(force, dict) else force                 # plan_rot={'top': 'cw'}: per view, and which way (nose-down plans turn clockwise)
        if fk_ is False or (fk_ is None and bh < spec.get('rot_aspect', 1.15) * bw): continue
        rot_ = cv2.ROTATE_90_CLOCKWISE if fk_ == 'cw' else cv2.ROTATE_90_COUNTERCLOCKWISE
        sub = out[ya:Hh, x0:x1]; ch, cw = sub.shape[:2]; pad = 10
        a0, a1, b0, b1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, ch), max(xs.min() - pad, 0), min(xs.max() + pad + 1, cw)
        bot = out[h2:Hh, x0:x1]; fill = np.median(np.r_[bot[-1], bot[:, 0], bot[:, -1]], 0).astype(np.float32)
        patch = sub[a0:a1, b0:b1].copy(); pm = m[a0:a1, b0:b1].astype(np.float32)
        pk_ = cv2.GaussianBlur(cv2.dilate(pm, np.ones((7, 7), np.uint8)), (0, 0), 1.5)[..., None]; patch = (pk_ * patch + (1 - pk_) * fill).astype(np.uint8)   # only the craft travels
        er = cv2.GaussianBlur(cv2.dilate(m.astype(np.float32), np.ones((31, 31), np.uint8)), (0, 0), 6)[..., None]   # erase the old view (and its shadow edge)
        sub = np.clip(er * fill + (1 - er) * sub, 0, 255); bh2 = Hh - h2
        sub[h2 - ya:] = np.where(np.arange(bh2)[:, None, None] >= 0, fill, 0)          # the bottom cell becomes clean backdrop
        rp = cv2.rotate(patch, rot_); rm = cv2.rotate(pm, rot_)
        ph, pw = rp.shape[:2]; s_ = min(1.0, 0.96 * cw / pw, 0.96 * bh2 / ph)
        if s_ < 1.0: rp = cv2.resize(rp, None, fx=s_, fy=s_, interpolation=cv2.INTER_AREA); rm = cv2.resize(rm, None, fx=s_, fy=s_, interpolation=cv2.INTER_NEAREST); ph, pw = rp.shape[:2]
        al = cv2.GaussianBlur(cv2.dilate(rm, np.ones((9, 9), np.uint8)), (0, 0), 2)[..., None]
        oy, ox = h2 - ya + (bh2 - ph) // 2, (cw - pw) // 2
        sub[oy:oy + ph, ox:ox + pw] = al * rp + (1 - al) * sub[oy:oy + ph, ox:ox + pw]
        out[ya:Hh, x0:x1] = np.clip(sub, 0, 255).astype(np.uint8); turned.append(k)
    return out, bool(turned)
