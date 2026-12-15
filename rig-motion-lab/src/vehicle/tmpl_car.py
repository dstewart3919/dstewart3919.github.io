"""Car / wheeled-vehicle template. Measurements from the sheet:
  side view: body run per station (the run that sits lowest in each column: sill to roof), wheel circles (Hough, one per half), separate
             appendages above the body (rear wing, mirrors, roof gear);  top view: plan half-width per station;
  front / back views: cross-section shape (half-width at each absolute height, as a share of the widest point), track (outer tyre edge).
Parts: body = loft of cross-sections (smooth quads, closed, capped), wheel wells cut with the exact boolean, tyres + dished rims lathed,
appendages = side x plan x front prisms (bevelled). Glass is found from the sheet colour above the beltline."""
import numpy as np, cv2
import tmpl as TM

def runs(col):
    idx = np.nonzero(col)[0]
    if not len(idx): return []
    br = np.nonzero(np.diff(idx) > 1)[0]; st = np.r_[idx[0], idx[br + 1]]; en = np.r_[idx[br], idx[-1]]; return list(zip(st, en))

def tyre_score(g, cx, cy, rr):
    yy, xx = np.ogrid[:g.shape[0], :g.shape[1]]; d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2); ring = (d > 0.78 * rr) & (d < 0.97 * rr)
    return float(g[ring].mean()) if ring.any() else 255.0

def find_car_wheels(sh, spec):
    """one tyre per half of the side view: Hough circles standing on the ground line (relaxing the accumulator threshold until both halves have one),
    falling back to the darkest blob touching the ground in each half"""
    r = sh.reg; V = sh.v['side']; x0, x1, y0, y1 = V['x0'], V['x1'], V['y0'], V['y1']; Hs = y1 - y0; Ws = x1 - x0
    g = cv2.GaussianBlur(cv2.cvtColor(sh.img[y0:y1 + 1, x0:x1 + 1], cv2.COLOR_BGR2GRAY), (0, 0), 1.5); best = {}; allc = []
    for acc in (45, 38, 32, 26, 21, 17, 14):
        cs = cv2.HoughCircles(g, cv2.HOUGH_GRADIENT, 1.2, int(0.25 * Hs), param1=100, param2=acc, minRadius=int(0.17 * Hs), maxRadius=int(0.42 * Hs))
        if cs is None: continue
        for cx, cy, rr in cs[0]:
            allc.append((cx, cy, rr))
            if abs(cy + rr - Hs) > 0.07 * Hs or cx - rr < -0.05 * Ws or cx + rr > 1.05 * Ws: continue
            h = 0 if cx < Ws / 2 else 1; best.setdefault(h, []).append((tyre_score(g, cx, cy, rr), cx, cy, rr))
        if len(best) == 2: break
    best = {h: min(v) for h, v in best.items()}          # the darkest ring wins (tyres are dark; false circles sit on doors or bumpers)
    if best:                                             # anchor = the darkest tyre; the other axle must share its hub height (its tyre is often lost in shadow, only the rim found)
        h0 = min(best, key=lambda h: best[h][0]); _, fx, fy, fr = best[h0]; best = {h0: (fx, fy, fr)}; other = [(tyre_score(g, cx, cy, rr), cx, cy, rr) for cx, cy, rr in allc if (cx >= Ws / 2) == (h0 == 0) and abs(cy - fy) < 0.06 * Hs and 0.4 * Ws < abs(cx - fx) < 0.85 * Ws]
        if other: _, cx, cy, rr = min(other); best[1 - h0] = (cx, fy, fr if rr < 0.85 * fr or rr > 1.15 * fr else rr)
    best = {h: (cx, cy, Hs - cy if rr < Hs - cy < 1.45 * rr else rr) for h, (cx, cy, rr) in best.items()}   # wheels stand on the ground: a rim-only circle grows to the tyre
    if len(best) < 2:                                    # fallback: dark blobs on the ground line
        hsv = cv2.cvtColor(sh.img[y0:y1 + 1, x0:x1 + 1], cv2.COLOR_BGR2HSV); dark = ((hsv[..., 2] < spec.get('tyre_v', 75)) & (V['m'][y0:y1 + 1, x0:x1 + 1] > 0)).astype(np.uint8)
        dark[:int(0.4 * Hs)] = 0; dark = cv2.morphologyEx(dark, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
        n, lb, st, cen = cv2.connectedComponentsWithStats(dark, 8)
        for h in (0, 1):
            if h in best: continue
            cand = [i for i in range(1, n) if (cen[i][0] < Ws / 2) == (h == 0) and st[i, 1] + st[i, 3] > 0.92 * Hs and st[i, 3] > 0.25 * Hs]
            if cand: i = max(cand, key=lambda i: st[i, 4]); rr = st[i, 3] / 2; best[h] = (st[i, 0] + st[i, 2] / 2, Hs - rr, rr)
    out = []
    for h, (cx, cy, rr) in sorted(best.items()):
        z = (r.L / 2 - cx * r.spx) if r.fl else (-r.L / 2 + cx * r.spx); out.append((z, (Hs - cy) * r.spx, rr * r.spx))
    return out

def section_profile(sh, view, H, n=64):
    """half-width share f(y) at heights y in [0, H] from a front/back silhouette (outer extent per row)"""
    V = sh.v[view]; m = V['m']; xc = (V['x0'] + V['x1']) / 2; sc = sh.reg.sf if view == 'front' else sh.reg.sb
    ys = np.linspace(0, H, n); f = np.zeros(n)
    for i, y in enumerate(ys):
        row = int(round(V['y1'] + 0.5 - y / sc))
        if V['y0'] <= row <= V['y1']:
            cs = np.nonzero(m[row])[0]
            if len(cs): f[i] = max(abs(cs.max() - xc), abs(cs.min() - xc))
    f = np.maximum.accumulate(f[::-1])[::-1] if False else f
    f = cv2.GaussianBlur(f.reshape(1, -1).astype(np.float32), (0, 0), 1.5).ravel(); return ys, f / max(f.max(), 1e-6)

def parts(sh, spec):
    r = sh.reg; V = sh.v['side']; S = V['m'].copy(); x0, x1, y0, y1 = V['x0'], V['x1'], V['y0'], V['y1']; meas = {}; L = r.L; Hs = r.H
    # ---- wheels
    wheels = find_car_wheels(sh, spec)
    if len(wheels) < 2: raise SystemExit('car template: need two wheel circles in the side view, found %d' % len(wheels))
    rw = float(np.mean([w[2] for w in wheels])); wheels = [(z, rw, rw) for z, _, _ in wheels]       # both tyres on the ground, same size
    # ---- body run per column: the lowest run (ground up), appendages = everything else
    body = np.zeros_like(S); Sw = S.copy()
    for z_, y_, r_ in wheels:                                  # tyres out of the silhouette first: the body is the longest run left per column
        u_ = int(round(x0 + ((r.L / 2 - z_) if r.fl else (z_ + r.L / 2)) / r.spx)); v_ = int(round(sh.side_row(y_))); cv2.circle(Sw, (u_, v_), int(1.06 * r_ / r.spx), 0, -1)
    for c in range(x0, x1 + 1):
        rr = runs(Sw[:, c])
        if len(rr) > 1 and rr[-1][1] - rr[-1][0] < 0.08 * (y1 - y0): rr = rr[:-1]      # a thin strip on the ground under an overhang is contact shadow, not body
        while len(rr) > 1 and rr[-1][0] - rr[-2][1] < spec.get('run_gap', 0.12) * (y1 - y0): rr = rr[:-2] + [(rr[-2][0], rr[-1][1])]   # a lip over a bumper, a chrome gap: one body span
        if rr: a, b = max(rr, key=lambda q: q[1] - q[0]); body[a:b + 1, c] = 1
    # contact shadow + floor seen under the car: achromatic pixels that are very dark or backdrop-grey, peeled up from the bottom of each column
    hsv = cv2.cvtColor(sh.img, cv2.COLOR_BGR2HSV).astype(int); ring = np.zeros_like(S); ring[max(y0 - 20, 0):y1 + 20, max(x0 - 20, 0):x1 + 20] = 1
    bgv = float(np.median(hsv[..., 2][(ring > 0) & (sh.fg == 0)])); lim = int(spec.get('under_peel', 0.25) * (y1 - y0))
    under = (hsv[..., 1] < spec.get('under_s', 18)) & ((hsv[..., 2] < 70) | (np.abs(hsv[..., 2] - bgv) < 40))
    for c in range(x0, x1 + 1):
        col = np.nonzero(body[:, c])[0]
        if not len(col): continue
        b = col.max(); k = 0
        while k < lim and body[b - k, c] and under[b - k, c]: k += 1
        if k < lim: body[b - k + 1:b + 1, c] = 0
    body = cv2.morphologyEx(body, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); app = ((Sw > 0) & (body == 0)).astype(np.uint8)
    app = cv2.morphologyEx(app, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # front view track: outer extent of the lowest rows
    F = sh.v['front']; rowg = int(round(sh.front_row(0.3 * rw))); cs = np.nonzero(F['m'][rowg])[0]; xcF = (F['x0'] + F['x1']) / 2
    W = r.Wt; xo = float(min((max(cs.max() - xcF, xcF - cs.min()) * r.sf) if len(cs) else 0.46 * W, 0.5 * W) * spec.get('track_scale', 0.98)); tw = spec.get('tyre_w', 0.11) * L * 0.5 + 0.0
    tw = float(np.clip(spec.get('tyre_w_m', 0.245 * W * 0.5 * 2 * 0.5 + 0.0), 0.16, 0.42)) if 'tyre_w_m' not in spec else spec['tyre_w_m']
    meas.update(wheel_r=rw, wheel_z=[round(w[0], 3) for w in wheels], track_half=xo, tyre_w=tw)
    # ---- stations
    nz = spec.get('stations', 130); cols = np.arange(x0, x1 + 1); zc = np.array([sh.side_m(c, 0)[0] for c in cols])
    tops = np.array([np.nonzero(body[:, c])[0].min() if body[:, c].any() else -1 for c in cols]); bots = np.array([np.nonzero(body[:, c])[0].max() if body[:, c].any() else -1 for c in cols])
    ok = tops >= 0; cols, zc, tops, bots = cols[ok], zc[ok], tops[ok], bots[ok]
    yt = np.array([sh.side_m(0, t)[1] for t in tops]) + 0.5 * r.spx; yb = np.array([sh.side_m(0, b)[1] for b in bots]) - 0.5 * r.spx
    yb = np.maximum(yb, spec.get('min_clear', 0.06) * Hs)
    order = np.argsort(zc); zc, yt, yb = zc[order], yt[order], yb[order]
    wz = np.zeros(len(zc), bool)
    for z_, _, r_ in wheels: wz |= np.abs(zc - z_) < 1.2 * r_
    if (~wz).sum() > 5: yb[wz] = np.interp(zc[wz], zc[~wz], yb[~wz])
    from scipy.ndimage import median_filter as _mf; yt = _mf(yt, size=7, mode='nearest'); yb = _mf(yb, size=9, mode='nearest')
    ks = cv2.GaussianBlur(yt.reshape(1, -1).astype(np.float32), (0, 0), spec.get('top_sigma', 2.5)).ravel(); yt = ks; yb = cv2.GaussianBlur(yb.reshape(1, -1).astype(np.float32), (0, 0), 2.0).ravel()
    T = sh.v['top']; Tm = T['m']; tz = []; tw_ = []
    for c in range(T['x0'], T['x1'] + 1):
        rr = np.nonzero(Tm[:, c])[0]
        if len(rr): z_, xa = sh.top_m(c, rr.min()); _, xb = sh.top_m(c, rr.max()); tz.append(z_); tw_.append(abs(xb - xa) / 2)
    tz = np.array(tz); tw_ = np.array(tw_); o2 = np.argsort(tz); tz, tw_ = tz[o2], tw_[o2]
    # plan width without mirrors / flares: a running median over ~8 % of the length, then a light blur
    from scipy.ndimage import median_filter
    win = max(3, int(spec.get('plan_med', 0.08) * len(tw_)) | 1); tw_ = np.minimum(tw_, median_filter(tw_, size=win, mode='nearest'))
    tw_ = cv2.GaussianBlur(tw_.reshape(1, -1).astype(np.float32), (0, 0), 2.0).ravel()
    z0, z1 = max(zc.min(), tz.min()), min(zc.max(), tz.max()); u = np.linspace(0, 1, nz); Z = z0 + (z1 - z0) * (0.55 * u + 0.45 * (0.5 - 0.5 * np.cos(np.pi * u)))   # denser at the ends
    YT = np.interp(Z, zc, yt); YB = np.interp(Z, zc, yb); HW = np.interp(Z, tz, tw_)
    # rounded ends: over the last few % the plan width and the height span ease in on an ellipse (bumper corners, no flat slab caps)
    Le = spec.get('end_round', 0.035) * L; d = np.minimum(Z - z0, z1 - Z); e = np.sqrt(np.clip(1 - ((Le - np.minimum(d, Le)) / Le) ** 2, 0, 1)); e = 0.45 + 0.55 * e
    span = YT - YB; HW = HW * e; YT = YT - (1 - e) * spec.get('end_drop', 0.12) * span; YB = YB + (1 - e) * 0.10 * span
    # one clean cross-section shape for the whole car, from the front and back silhouettes: above the widest height it only narrows
    # (glasshouse tumblehome), below it rounds in a little (sills, bumpers); tyres poking out of the front view are ignored
    yF, fF = section_profile(sh, 'front', Hs); _, fK = section_profile(sh, 'back', Hs); f0 = 0.5 * (fF + fK)
    im = int(np.argmax(f0)); fc = f0.copy(); fc[im:] = np.minimum.accumulate(f0[im:]); fc[:im] = np.maximum.accumulate(np.clip(f0[:im], spec.get('sill_f', 0.9), 1.0))
    fc = cv2.GaussianBlur(fc.reshape(1, -1).astype(np.float32), (0, 0), 2.0).ravel(); fc = np.maximum(fc / max(fc.max(), 1e-6), spec.get('min_f', 0.25))
    meas['section'] = [round(float(np.interp(q * Hs, yF, fc)), 2) for q in (0.1, 0.3, 0.5, 0.7, 0.9)]
    K = spec.get('levels', 32); Vb = []; ring_n = 2 * (K + 1)
    # shoulder = where the section first narrows below 85 % going up: above it is glasshouse. Hood / boot stations (top line near the shoulder)
    # have no glasshouse, so their section stays full width up to the top roll (a flat hood, not a crowned tube painted from the side)
    ysh = float(yF[np.argmax((yF > yF[im]) & (fc < spec.get('shoulder_f', 0.85)))]) if ((yF > yF[im]) & (fc < 0.85)).any() else 0.7 * Hs; meas['shoulder'] = round(ysh / Hs, 2)
    for z, ya, yb_, hw in zip(Z, YT, YB, HW):
        # levels: the lower body keeps fixed heights along the car (so side panels stay vertical where the roofline jumps), the rest spreads up to the top line
        yl = min(spec.get('belt_f', 0.5) * Hs, yb_ + 0.8 * (ya - yb_)); Kl = int(K * 0.55)
        ys = np.concatenate([np.linspace(ya, yl, K + 1 - Kl, endpoint=False), np.linspace(yl, yb_, Kl)]); f = np.interp(ys, yF, fc).copy()
        gh = float(np.clip((ya - ysh - 0.08 * Hs) / (0.18 * Hs), 0, 1)); f = gh * f + (1 - gh) * np.maximum(f, np.interp(min(ysh, ya), yF, fc) * 0.98)
        f[0] *= 0.84; f[1] *= 0.95; f[-1] *= 0.9                     # roof and floor round over instead of ending in a wall
        right = [(hw * fi, y, z) for fi, y in zip(f, ys)]; left = [(-hw * fi, y, z) for fi, y in zip(f[::-1], ys[::-1])]
        Vb += right + left
    Vb = np.array(Vb, float); Fb = []
    for i in range(nz - 1):
        for j in range(ring_n):
            a = i * ring_n + j; b = i * ring_n + (j + 1) % ring_n; Fb.append((a, b, b + ring_n, a + ring_n))
    c0 = len(Vb); c1 = c0 + 1; Vb = np.vstack([Vb, Vb[:ring_n].mean(0), Vb[-ring_n:].mean(0)])
    for j in range(ring_n): Fb.append((c0, (j + 1) % ring_n, j, -1)); Fb.append((c1, (nz - 1) * ring_n + j, (nz - 1) * ring_n + (j + 1) % ring_n, -1))
    meshes = {'body': (Vb, np.array(Fb, int))}; parts = []
    ops = []
    for z, y, rr in wheels:
        Vc, Fc = TM.lathe_x([(xo - tw - 0.06, rr * 1.13), (W, rr * 1.13)], 40, z, y); meshes['well_L%.2f' % z] = (Vc, Fc)
        Vc2, Fc2 = TM.lathe_x([(-W, rr * 1.13), (-(xo - tw - 0.06), rr * 1.13)], 40, z, y); meshes['well_R%.2f' % z] = (Vc2, Fc2)
        ops += [{'op': 'difference', 'shape': {'type': 'mesh', 'key': 'well_L%.2f' % z}}, {'op': 'difference', 'shape': {'type': 'mesh', 'key': 'well_R%.2f' % z}}]
    parts.append(dict(name='body', base={'type': 'mesh', 'key': 'body'}, ops=ops, smooth=spec.get('smooth_deg', 48), slot='MAT_V01_hull_paint', paint='project', thr=dict(side=0.5, top=0.5, under=0.5, front=0.5, back=0.5), best_facing=True, min_dot=spec.get('min_dot', 0.55), erode=spec.get('paint_erode', 5), flat_from='side', hole_tolerant=True, second_min=spec.get('second_min', 0.55), view_bias={'front': -0.25, 'back': -0.25, 'top': 0.0, 'side': spec.get('side_bias', 0.1)},
                      exclude=[(vw, xo - tw - 0.03, 2.05 * rw) for vw in ('front', 'back')]))
    # ---- tyres and rims
    tyre_col = np.median(sh.img[max(int(sh.side_row(0.15 * rw)), 0):int(sh.side_row(0.02 * rw)), x0:x1 + 1].reshape(-1, 3), 0)
    for i, (z, y, rr) in enumerate(wheels):
        for sx in (1, -1):
            a, b = (xo - tw, xo) if sx > 0 else (-xo + tw, -xo); w = b - a
            tyre = [(a + 0.06 * w, 0.62 * rr), (a, 0.8 * rr), (a + 0.1 * w, 0.97 * rr), (a + 0.3 * w, rr), (b - 0.3 * w, rr), (b - 0.1 * w, 0.97 * rr), (b, 0.8 * rr), (b - 0.06 * w, 0.66 * rr),
                    (b - 0.25 * w, 0.64 * rr), (b - 0.35 * w, 0.2 * rr), (b - 0.2 * w, 0.12 * rr), (b - 0.2 * w, 0.0001)]
            Vt, Ft = TM.lathe_z(tyre, 48); Vt = np.stack([Vt[:, 2], Vt[:, 1] + y, Vt[:, 0] + z], 1); k = 'tyre%d%d' % (i, sx > 0); meshes[k] = (Vt, Ft)
            parts.append(dict(name='wheel%d%s' % (i, 'L' if sx > 0 else 'R'), base={'type': 'mesh', 'key': k}, smooth=40, slot='MAT_V04_rubber_track', paint='project',
                              thr=dict(top=0.99, under=0.99, front=0.99, back=0.99, side=0.85), color=tyre_col * 0.7))
    # ---- appendages (wing, mirrors, roof gear): side x plan x front/back prisms
    n, lb, st, _ = cv2.connectedComponentsWithStats(app, 8); BIG = 4 * L; side_fn = lambda u, v: sh.side_m(u, v)
    top_poly = TM.outline(sh.v['top']['m'], lambda u, v: sh.top_m(u, v), 1.5, 5)
    fpoly = TM.outline(sh.v['front']['m'], lambda u, v: sh.front_m(u, v), 1.5, 5); kpoly = TM.outline(sh.v['back']['m'], lambda u, v: sh.front_m(u, v, 'back'), 1.5, 5)
    for i in range(1, n):
        if st[i, 4] < spec.get('app_min_frac', 0.012) * body.sum(): continue
        poly = TM.outline((lb == i).astype(np.uint8), side_fn, 1.0, 3)
        if not poly: continue
        zz = np.mean([p[0] for p in poly]); xp = kpoly if zz < 0 else fpoly
        if zz > -spec.get('app_rear_frac', 0.2) * L: continue
        hh_ = st[i, 3] * r.spx; ww_ = st[i, 2] * r.spx
        if hh_ > 0.25 * Hs or ww_ < 1.5 * hh_ or (y1 - (st[i, 1] + st[i, 3])) * r.spx < 0.45 * Hs: continue   # wings sit high; low bits are exhausts / tyre slivers                # wings are long and thin; tall slabs are mis-split body or bumpers      # only rear wings: forward bits (scoops, mirrors) would extrude across the whole front silhouette
        parts.append(dict(name='app%d' % i, base=TM.prism(poly, 'zy', -W / 2, W / 2), ops=[{'op': 'intersect', 'shape': TM.prism(top_poly, 'zx', -1, Hs + 1)}, {'op': 'intersect', 'shape': TM.prism(xp, 'xy', -BIG, BIG)}],
                          bevel=dict(w=0.004 * L, seg=2, angle=30), slot='MAT_V01_hull_paint', paint='project'))
    meas.update(appendages=sum(1 for p in parts if p['name'].startswith('app')), stations=nz, levels=K)
    return parts, meshes, meas

def refine(sh, spec, parts, P, P3, view_of, UV, atlas, slots, meas):
    """glass: sheet-painted body faces above the beltline whose colour is dark / bluish and unsaturated-to-blue; flat faces next to them follow by height"""
    AH, AW = atlas.shape[:2]; bi = [i for i, p in enumerate(parts) if p['name'] == 'body'][0]
    sel = np.nonzero((P == bi) & (view_of >= 0))[0]
    if not len(sel): return
    uv = UV[sel].mean(1); col = cv2.GaussianBlur(atlas, (0, 0), 2)[np.clip((uv[:, 1] * AH).astype(int), 0, AH - 1), np.clip((uv[:, 0] * AW).astype(int), 0, AW - 1)]
    hsv = cv2.cvtColor(col.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(float)
    belt = spec.get('beltline', 0.5) * sh.reg.H; y = P3[sel].mean(1)[:, 1]
    lowp = hsv[y < 0.6 * belt]; pV, pS = (np.median(lowp[:, 2]), np.median(lowp[:, 1])) if len(lowp) > 20 else (200, 0)
    glass = (y > belt) & (hsv[:, 2] < spec.get('glass_v', 95)) & ((hsv[:, 1] < 90) | ((hsv[:, 0] > 85) & (hsv[:, 0] < 130)))
    if pV < 120: glass &= (hsv[:, 1] < max(45, pS - 30)) | (hsv[:, 2] < 0.6 * pV)          # dark paint (navy, black): glass must be greyer or darker than the paint
    meas['paint_hsv'] = [int(pV), int(pS)]
    slots[sel[glass]] = 'MAT_V02_glass'
    # wheel-arch interiors (inside the well cutter radius, facing the axle): dark trim, flat tyre colour
    ti = [i for i, p in enumerate(parts) if p['name'].startswith('wheel')]; flat_t = np.nonzero(np.isin(P, ti) & (view_of < 0))[0]
    allb = np.nonzero(P == bi)[0]; C3 = P3[allb].mean(1); fnn = np.cross(P3[allb, 1] - P3[allb, 0], P3[allb, 2] - P3[allb, 0]); fnn /= np.maximum(np.linalg.norm(fnn, axis=1, keepdims=True), 1e-12)
    arch = np.zeros(len(allb), bool)
    for z, rr in zip(meas['wheel_z'], [meas['wheel_r']] * 2):
        d = np.stack([np.zeros(len(C3)), C3[:, 1] - meas['wheel_r'], C3[:, 2] - z], 1); dist = np.linalg.norm(d[:, 1:], axis=1)
        arch |= (dist < 1.16 * rr) & (np.abs(C3[:, 0]) > 0.15) & ((fnn[:, 1:] * d[:, 1:]).sum(1) < -0.3 * np.maximum(dist, 1e-6))
    a_ = allb[arch]; slots[a_] = 'MAT_V06_dark_trim'; view_of[a_] = -1
    if len(flat_t): UV[a_] = UV[flat_t[0]]
    meas['arch_tris'] = int(arch.sum())
