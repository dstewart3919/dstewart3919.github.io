"""capital-ship hull: a longitudinal loft. Side view -> keel / top line per station; plan -> half-width per station; front view -> the
cross-section shape (hull below the deck line, scaled into each station). Towers / bridges above the deck line become their own lofts."""
import numpy as np, cv2
from scipy.ndimage import median_filter
from tmpl_jet3 import _blur, _symm, _runs, _slab

def _sm(a, k=5, b=1.5): return _blur(median_filter(np.asarray(a, float), size=max(3, int(k) | 1), mode='nearest'), b)

def _loft(Z, rings, ns):
    nz = len(Z); V = np.array([p for g in rings for p in g], float); F = []
    for i in range(nz - 1):
        for j in range(ns): a = i * ns + j; b = i * ns + (j + 1) % ns; F.append((a, b, b + ns, a + ns))
    c0 = len(V); V = np.vstack([V, V[:ns].mean(0), V[-ns:].mean(0)])
    for j in range(ns): F.append((c0, (j + 1) % ns, j, -1)); F.append((c0 + 1, (nz - 1) * ns + j, (nz - 1) * ns + (j + 1) % ns, -1))
    return V, np.array(F, int)

def _plan_slab(sh, spec, Z, TOP, BOT, HW, meas):
    """flat craft (delta, manta, claws): the plan outline as a lens-section slab. Thickness per station from the side view, falling from the
    centre line to a thin wing (slab_core, slab_wing) and rounded off at the plan edge (distance to the outline); contoured with marching cubes"""
    from skimage import measure
    from scipy import ndimage
    r = sh.reg; L = r.L; Tm = sh.v['top']['m'] > 0; h = spec.get('slab_h', 0.006) * L; xmax = 0.55 * r.Wt
    zs = np.arange(Z.min() - 2 * h, Z.max() + 2 * h, h); xs = np.arange(-xmax, xmax + h, h); ZZ, XX = np.meshgrid(zs, xs, indexing='ij')
    uv = r.px('top', np.stack([XX.ravel(), np.zeros(XX.size), ZZ.ravel()], 1)); u = np.round(uv[:, 0]).astype(int); v = np.round(uv[:, 1]).astype(int)
    ok = (u >= 0) & (u < Tm.shape[1]) & (v >= 0) & (v < Tm.shape[0]); M = np.zeros(XX.size, bool); M[ok] = Tm[v[ok], u[ok]]; M = M.reshape(ZZ.shape)
    M = ndimage.binary_opening(M, iterations=spec.get('slab_open', 1)); lb, n = ndimage.label(M)
    if n > 1: sz_ = ndimage.sum(M, lb, range(1, n + 1)); M = np.isin(lb, 1 + np.nonzero(sz_ > spec.get('slab_keep', 0.02) * sz_.max())[0])
    dist = ndimage.distance_transform_edt(np.pad(M, 1))[1:-1, 1:-1] * h
    top_ = np.interp(zs, Z, TOP); bot_ = np.interp(zs, Z, BOT); mid = (0.5 * (top_ + bot_))[:, None]; hz = (0.5 * (top_ - bot_))[:, None]
    xc = spec.get('slab_core', 0.3) * xmax; wt = spec.get('slab_wing', 0.25); pr = np.clip(1 - (XX / xc) ** 2, 0, 1)
    th = hz * (wt + (1 - wt) * np.sqrt(pr)) * np.sqrt(np.clip(dist / (spec.get('slab_edge', 0.03) * L), 0, 1))
    if spec.get('slab_front'):                                                          # wing droop / rise: the front view's top run per column, off the centre line
        F = sh.v['front']; Fm = F['m'] > 0; fx, fyc = [], []
        for c in range(F['x0'], F['x1'] + 1):
            rr = [w for w in _runs(Fm[:, c])]
            if rr: a_, b_ = rr[0]; b_ = min(b_, a_ + int(spec.get('slab_run', 0.25) * (F['y1'] - F['y0']))); fx.append(sh.front_m(c, 0)[0]); fyc.append(sh.front_m(0, 0.5 * (a_ + b_))[1])
        fx = np.array(fx); o = np.argsort(fx); fx = fx[o]; fyc = _sm(np.array(fyc)[o], 7, 1.5); e_ = np.abs(fx) < spec.get('slab_fx', 0.93) * np.abs(fx).max(); fx, fyc = fx[e_], fyc[e_]; fyc = 0.5 * (fyc + np.interp(-fx, fx, fyc))
        k_ = r.Wt / max(np.ptp(fx), 1e-6); dy = (np.interp(XX / k_, fx, fyc) - np.interp(xc / k_, fx, fyc)) * k_ * spec.get('slab_front', 1.0)
        mid = mid + dy * (1 - np.sqrt(pr)); meas['slab_tip_dy'] = round(float(dy[:, [0, -1]].mean()), 2)
    th = np.where(M, np.maximum(th, 0.7 * h), 0); hv = 0.5 * h; mid = np.broadcast_to(mid, th.shape); ys = np.arange(float((mid - th).min()) - 3 * hv, float((mid + th).max()) + 3 * hv, hv)
    occ = (np.abs(ys[None, None, :] - mid[:, :, None]) < th[:, :, None]).astype(np.float32)
    sg_ = spec.get('slab_blur', 0.7); f = ndimage.gaussian_filter(occ, (sg_, sg_, 1.4 * sg_)); V, F, _, _ = measure.marching_cubes(np.pad(f, 1), 0.5, spacing=(h, h, hv))
    V = V - np.array([h, h, hv]); V = np.stack([xs[0] + V[:, 1], ys[0] + V[:, 2], zs[0] + V[:, 0]], 1); F = F[:, ::-1]
    meas['slab_tris_raw'] = int(len(F)); meshes = {'slab': (V, np.c_[F, -np.ones(len(F), int)])}
    pk = dict(slot='MAT_V01_hull_paint', paint='project', best_facing=True, min_dot=0.3, erode=3, second_min=0.6, thr=dict(dict(side=0.4, top=0.3, under=0.3, front=0.5, back=0.5), **spec.get('paint_thr', {})))
    parts = [dict(name='slab', base={'type': 'mesh', 'key': 'slab'}, smooth=spec.get('smooth', 40), decimate=min(1.0, spec.get('slab_tris', 8000) / max(len(F), 1)), **pk)]
    return parts, meshes, meas

def parts(sh, spec):
    if spec.get('symm', True): _symm(sh.v['top'])
    r = sh.reg; L = r.L; meas = {}
    # side: outer top / keel per column
    SV = sh.v['side']; Sm = SV['m'] > 0; sz, st, sb = [], [], []
    for c in range(SV['x0'], SV['x1'] + 1):
        rr = np.nonzero(Sm[:, c])[0]
        if len(rr): sz.append(sh.side_m(c, 0)[0]); st.append(sh.side_m(0, rr.min())[1] + 0.5 * r.spx); sb.append(sh.side_m(0, rr.max())[1] - 0.5 * r.spx)
    sz = np.array(sz); o = np.argsort(sz); sz = sz[o]; st = np.array(st)[o]; sb = np.array(sb)[o]
    st = _sm(st, spec.get('top_med', 0.02) * len(st), 1.5); sb = _sm(sb, spec.get('keel_med', 0.04) * len(sb), 2.0)
    # plan: half-width per column
    T = sh.v['top']; Tm = T['m'] > 0; pz, pw = [], []
    for c in range(T['x0'], T['x1'] + 1):
        rr = np.nonzero(Tm[:, c])[0]
        if len(rr): z_, xa = sh.top_m(c, rr.min()); _, xb = sh.top_m(c, rr.max()); pz.append(z_); pw.append(0.5 * abs(xb - xa))
    pz = np.array(pz); o = np.argsort(pz); pz = pz[o]; pw = _sm(np.array(pw)[o], spec.get('hw_med', 0.02) * len(pw), 1.5)
    # front: half-width per height
    F = sh.v['front']; Fm = F['m'] > 0; fy, fw = [], []
    for q in range(F['y0'], F['y1'] + 1):
        cc = np.nonzero(Fm[q])[0]
        if spec.get('front_core') and len(cc) > 1:                                      # sails / fins beside the hull in the front view: only the run through the centre line
            xc_ = int(round((F['x0'] + F['x1']) / 2)); rr_ = [w for w in _runs(Fm[q] > 0) if w[0] - 2 <= xc_ <= w[1] + 2]
            cc = np.arange(rr_[0][0], rr_[0][1] + 1) if rr_ else cc[:0]
        if len(cc) > 1: fy.append(sh.front_m(0, q)[1]); fw.append(0.5 * abs(sh.front_m(cc.max(), 0)[0] - sh.front_m(cc.min(), 0)[0]))
    fy = np.array(fy); o = np.argsort(fy); fy = fy[o]; fw = _sm(np.array(fw)[o], 5, 1.0)
    fk = float(np.clip(np.ptp(st.max() - sb.min()) if False else (st.max() - sb.min()) / max(np.ptp(fy), 1e-6), 0.5, 2.0))   # front height onto the side height
    fy_raw0 = float(fy.min()); fy = sb.min() + (fy - fy.min()) * fk; fw = fw * fk; meas['front_k'] = round(fk, 3)
    im = int(np.argmax(fw)); wmax = fw[im]; above = np.nonzero((np.arange(len(fy)) > im) & (fw < spec.get('deck_frac', 0.55) * wmax))[0]
    yd = float(fy[above[0]]) if len(above) else float(fy.max()); yd = float(spec.get('deck_y', yd)); meas['deck_y'] = round(yd, 2)
    hm_ = fy <= yd; fyh = fy[hm_]; fwh = fw[hm_] / max(fw[hm_].max(), 1e-6)
    # stations
    nz = spec.get('stations', 120); z0, z1 = max(sz.min(), pz.min()), min(sz.max(), pz.max()); uu = np.linspace(0, 1, nz)
    Z = z0 + (z1 - z0) * (0.5 - 0.5 * np.cos(np.pi * uu)); TOP = np.interp(Z, sz, st); BOT = np.interp(Z, sz, sb); HW = np.maximum(np.interp(Z, pz, pw), 0.004 * L)
    if spec.get('plan_slab'): return _plan_slab(sh, spec, Z, TOP, BOT, HW, meas)
    sails = []
    if spec.get('sail_u'):                                                              # solar sails / canted fins standing on the hull: bridge the top line under them, keep their side outline
        a_, b_ = spec['sail_u']; m_ = (uu > a_) & (uu < b_); i0 = np.nonzero(m_)[0]
        lo_, hi_ = max(i0[0] - 1, 0), min(i0[-1] + 1, nz - 1); TOPb = TOP.copy(); TOPb[m_] = np.interp(Z[m_], [Z[lo_], Z[hi_]], [TOP[lo_], TOP[hi_]])
        if spec.get('sail_top') is not None: TOPb[m_] = np.minimum(TOPb[m_], BOT[m_] + spec['sail_top'] * (TOP[hi_] - BOT[hi_]))
        P = np.zeros_like(Sm, np.uint8)
        for c in range(SV['x0'], SV['x1'] + 1):
            z_ = sh.side_m(c, 0)[0]
            if not (Z[i0[0]] <= z_ <= Z[i0[-1]]): continue
            yb_ = float(np.interp(z_, Z, TOPb)); rr = np.nonzero(Sm[:, c])[0]
            for q in rr:
                if sh.side_m(0, q)[1] > yb_ - 0.01 * L: P[q, c] = 1
        P = cv2.morphologyEx(P, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); n_, l_, s_, _ = cv2.connectedComponentsWithStats(P, 8)
        if n_ > 1:
            pc = (l_ == 1 + int(np.argmax(s_[1:, 4]))).astype(np.uint8); cs, _ = cv2.findContours(pc, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
            ap = cv2.approxPolyDP(max(cs, key=cv2.contourArea), spec.get('sail_eps', 2.0), True)[:, 0, :]
            sails = [sh.side_m(u_, v_) for u_, v_ in ap]; meas['sail_pts'] = len(sails)
        TOP = TOPb
        if spec.get('sail_hw', True): HW[m_] = np.minimum(HW[m_], np.interp(Z[m_], [Z[lo_], Z[hi_]], [HW[lo_], HW[hi_]]))   # the plan sees the sails as hull width: bridge it too
    if spec.get('end_taper'):                                                           # round off a blunt stern / bow: width and height ease in over the last share of the length
        et_ = spec['end_taper']; e0_, e1_ = (et_, et_) if np.isscalar(et_) else et_; k_ = np.ones(nz)
        if e0_: k_ = np.minimum(k_, np.clip(uu / e0_, 0, 1))
        if e1_: k_ = np.minimum(k_, np.clip((1 - uu) / e1_, 0, 1))
        k_ = spec.get('end_min', 0.45) + (1 - spec.get('end_min', 0.45)) * np.sin(0.5 * np.pi * k_); HW = HW * k_; mid_ = 0.5 * (TOP + BOT); TOP = mid_ + (TOP - mid_) * k_; BOT = mid_ + (BOT - mid_) * k_
    HT = np.maximum(np.minimum(TOP, yd), BOT + 0.01 * L)
    ne = spec.get('ring_h', 14); eta = 0.5 - 0.5 * np.cos(np.pi * np.linspace(0, 1, ne)); sec = np.interp(fyh.min() + eta * np.ptp(fyh), fyh, fwh); sec = np.maximum(sec, 0.05)
    sec[0] = max(sec[0], 0.15); sec[-1] = max(sec[-1], 0.3)
    rings = []
    for z, b_, t_, w_ in zip(Z, BOT, HT, HW):
        ys = b_ + eta * (t_ - b_); xs = w_ * sec; rings.append([(x, y, z) for x, y in zip(xs, ys)] + [(-x, y, z) for x, y in zip(xs[::-1], ys[::-1])])
    meshes = {'hull': _loft(Z, rings, 2 * ne)}
    if spec.get('hulls'):                                                               # multi-hull craft: each hull its own loft; the plan's runs across each station give hull centre + half-width
        N = int(spec['hulls']); runs_ = []
        for c in range(T['x0'], T['x1'] + 1):
            for a, b in _runs(Tm[:, c]):
                if b - a < 3: continue
                z_, xa = sh.top_m(c, a); _, xb = sh.top_m(c, b); runs_.append((c, z_, 0.5 * (xa + xb), 0.5 * abs(xb - xa)))
        R_ = np.array(runs_); byc = {}
        for r_ in runs_: byc.setdefault(r_[0], []).append(r_)
        full = [sorted(v, key=lambda q: q[2]) for v in byc.values() if len(v) == N]
        if len(full) >= 5:
            ctr = np.median(np.array([[q[2] for q in v] for v in full]), 0); ctr = 0.5 * (ctr - ctr[::-1])     # symmetric about the centre line
            sp_ = float(np.min(np.diff(np.sort(ctr)))) if N > 1 else L; meshes = {}; parts_h = []; meas['hull_x'] = [round(float(c_), 2) for c_ in ctr]
            for i, xc_ in enumerate(ctr):
                own = R_[(np.abs(R_[:, 2] - xc_) < 0.35 * sp_) & (R_[:, 3] < 0.75 * sp_)]
                if len(own) < 5: continue
                o_ = np.argsort(own[:, 1]); zi, hi = own[o_, 1], _sm(own[o_, 3], 0.03 * len(own), 1.5)
                Zi = zi.min() + (zi.max() - zi.min()) * (0.5 - 0.5 * np.cos(np.pi * np.linspace(0, 1, nz))); HWi = np.maximum(np.interp(Zi, zi, hi), 0.004 * L)
                xs_c = [c for c in range(F['x0'], F['x1'] + 1) if abs(sh.front_m(c, 0)[0] - xc_) < 0.6 * float(np.median(hi))]
                rows_ = np.nonzero(Fm[:, xs_c].any(1))[0] if xs_c else np.array([F['y0'], F['y1']])
                yt_i = sb.min() + (sh.front_m(0, rows_.min())[1] - fy_raw0) * fk; yb_i = sb.min() + (sh.front_m(0, rows_.max())[1] - fy_raw0) * fk
                Ti = np.minimum(np.interp(Zi, Z, TOP), yt_i); Bi = np.maximum(np.interp(Zi, Z, BOT), yb_i); Ti = np.maximum(Ti, Bi + 0.01 * L)
                se = np.maximum(np.sin(np.pi * eta) ** spec.get('hull_round', 0.5), 0.12); rg = []
                for z, b_, t_, w_ in zip(Zi, Bi, Ti, HWi):
                    ys = b_ + eta * (t_ - b_); xs = w_ * se; rg.append([(xc_ + x, y, z) for x, y in zip(xs, ys)] + [(xc_ - x, y, z) for x, y in zip(xs[::-1], ys[::-1])])
                k = 'hull%d' % i; meshes[k] = _loft(Zi, rg, 2 * ne); parts_h.append(k)
            pk = dict(slot='MAT_V01_hull_paint', paint='project', best_facing=True, min_dot=0.3, erode=3, second_min=0.6, thr=dict(side=0.4, top=0.3, under=0.3, front=0.5, back=0.5))
            parts = [dict(name=k, base={'type': 'mesh', 'key': k}, smooth=spec.get('smooth', 35), **pk) for k in parts_h]
            meas.update(hulls=len(parts_h), hull_w=round(float(2 * HW.max()), 2), hull_h=round(float((HT - BOT).max()), 2), top=round(float(TOP.max()), 2), fus_h=float((HT - BOT).max()), spine=float(yd))
            return parts, meshes, meas
        meas['hulls_fail'] = len(full)
    pk = dict(slot='MAT_V01_hull_paint', paint='project', best_facing=True, min_dot=0.3, erode=3, second_min=0.6, thr=dict(side=0.4, top=0.3, under=0.3, front=0.5, back=0.5))
    parts = [dict(name='hull', base={'type': 'mesh', 'key': 'hull'}, smooth=spec.get('smooth', 35), **pk)]
    if sails:                                                                           # the sail pair: side outline, root on the hull's upper shoulder, canted out by sail_cant degrees
        ys_ = np.array([y for _, y in sails]); y0_ = ys_.min(); zm_ = float(np.mean([z for z, _ in sails])); xr_ = spec.get('sail_root', 0.5) * float(np.interp(zm_, Z, HW))
        ct_ = np.radians(spec.get('sail_cant', 40)); ts_ = spec.get('sail_t', 0.006) * L
        for sd in (1, -1):                                    # the side view shows the sail's height foreshortened by cos(cant): stretch it back along the cant
            k = 'sail%s' % ('r' if sd > 0 else 'l'); meshes[k] = _slab(sails, lambda z, y, o, sd=sd: (sd * (xr_ + np.tan(ct_) * (y - y0_)) + o, y, z), ts_)
            parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, bevel=dict(w=0.25 * ts_, seg=1, angle=35), **pk))
    # superstructure above the deck line
    up = TOP > yd + spec.get('sup_min', 0.012) * L; ks = 0
    for a, b in _runs(up):
        if b - a < 2: continue
        idx = np.arange(max(a - 1, 0), min(b + 1, nz - 1) + 1); base = yd - 0.01 * L; rs = []
        for i in idx:
            t_ = max(TOP[i], base + 0.01 * L); ys = base + eta * (t_ - base); ws = np.minimum(np.interp(ys, fy, fw), spec.get('sup_wmax', 0.95) * HW[i]) * np.linspace(1.0, spec.get('sup_taper', 1.0), len(ys)); ws = np.maximum(ws, 0.02 * HW[i] + 0.002 * L)
            if i in (idx[0], idx[-1]): ws = ws * 0.6
            rs.append([(x, y, Z[i]) for x, y in zip(ws, ys)] + [(-x, y, Z[i]) for x, y in zip(ws[::-1], ys[::-1])])
        k = 'sup%d' % ks; meshes[k] = _loft(Z[idx], rs, 2 * ne); parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=spec.get('smooth', 35), **pk)); ks += 1
    meas.update(sup=ks, hull_w=round(float(2 * HW.max()), 2), hull_h=round(float((HT - BOT).max()), 2), top=round(float(TOP.max()), 2), fus_h=float((HT - BOT).max()), spine=float(yd))
    return parts, meshes, meas
