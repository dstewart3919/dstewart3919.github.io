"""capital-ship hull: a longitudinal loft. Side view -> keel / top line per station; plan -> half-width per station; front view -> the
cross-section shape (hull below the deck line, scaled into each station). Towers / bridges above the deck line become their own lofts."""
import numpy as np, cv2
from scipy.ndimage import median_filter
from tmpl_jet3 import _blur, _symm, _runs, _slab, _poly, _pod

def _sm(a, k=5, b=1.5): return _blur(median_filter(np.asarray(a, float), size=max(3, int(k) | 1), mode='nearest'), b)

def _loft(Z, rings, ns):
    nz = len(Z); V = np.array([p for g in rings for p in g], float); F = []
    for i in range(nz - 1):
        for j in range(ns): a = i * ns + j; b = i * ns + (j + 1) % ns; F.append((a, b, b + ns, a + ns))
    c0 = len(V); V = np.vstack([V, V[:ns].mean(0), V[-ns:].mean(0)])
    for j in range(ns): F.append((c0, (j + 1) % ns, j, -1)); F.append((c0 + 1, (nz - 1) * ns + j, (nz - 1) * ns + (j + 1) % ns, -1))
    return V, np.array(F, int)

PK = dict(slot='MAT_V01_hull_paint', paint='project', best_facing=True, min_dot=0.3, erode=3, second_min=0.6, thr=dict(side=0.4, top=0.3, under=0.3, front=0.5, back=0.5))

def _front_arms(sh, lo=0.5, hi=0.85):
    """front view: slopes (dy/dx) of the topmost and bottommost runs across the outer columns (X-wing arms, wing droop)"""
    F = sh.v['front']; Fm = F['m'] > 0; xc = 0.5 * (F['x0'] + F['x1']); hs = 0.5 * (F['x1'] - F['x0']); pts = {1: [], -1: []}
    for c in range(F['x0'], F['x1'] + 1):
        d = abs(c - xc) / hs
        if not (lo < d < hi): continue
        rr = _runs(Fm[:, c])
        if len(rr) < 1: continue
        x_ = abs(sh.front_m(c, 0)[0]); pts[1].append((x_, sh.front_m(0, 0.5 * (rr[0][0] + rr[0][1]))[1])); pts[-1].append((x_, sh.front_m(0, 0.5 * (rr[-1][0] + rr[-1][1]))[1]))
    out = {}
    for k, P in pts.items():
        P = np.array(P)
        if len(P) > 4: out[k] = float(np.polyfit(P[:, 0], P[:, 1], 1)[0])
    return out

def _xwing(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW):
    """X-wing: the plan holds two blade lobes per side (one is the upper wing, one the lower). Each lobe's outline (minus its tip pylon)
    becomes a thin slab, rising / falling at the front view's arm slope; the long thin run at the tip becomes a lathed pylon"""
    from scipy import ndimage
    o = dict(spec['xwing']) if isinstance(spec['xwing'], dict) else {}; r = sh.reg; L = r.L; T = sh.v['top']; Tm = T['m'] > 0
    vv, cc = np.nonzero(Tm); zz, xx = sh.top_m(cc, vv); hw = np.interp(zz, Z, HW) * o.get('core_k', 1.1)
    side = 1.0                                                                          # one side's lobes (the plan is symmetrised), mirrored
    wm = np.zeros(Tm.shape, np.uint8); s_ = (xx * side) > hw; wm[vv[s_], cc[s_]] = 1
    n, lb, st, _ = cv2.connectedComponentsWithStats(wm, 8)
    if n < 2: meas['xwing_fail'] = 0; return
    m0 = lb == 1 + int(np.argmax(st[1:, 4])); v_, c_ = np.nonzero(m0); z_, x_ = sh.top_m(c_, v_); x_ = np.abs(x_)
    xr0 = float(np.median(HW)); xo = x_ > xr0 + o.get('split_at', 0.45) * (x_.max() - xr0)       # outer pixels: the two blades are apart there
    zs_ = np.sort(z_[xo]); g_ = np.argmax(np.diff(zs_)); zc_ = 0.5 * (zs_[g_] + zs_[g_ + 1]); fits = []
    for sel in (xo & (z_ < zc_), xo & (z_ >= zc_)): fits.append(np.polyfit(x_[sel], z_[sel], 1))          # each blade's centre line z(x)
    d0 = np.abs(z_ - np.polyval(fits[0], x_)); d1 = np.abs(z_ - np.polyval(fits[1], x_)); lobes = []
    for kk_, sel in enumerate((d0 <= d1, d0 > d1)):
        m_ = np.zeros_like(m0); m_[v_[sel], c_[sel]] = True; m_ = cv2.morphologyEx(m_.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
        vq, cq = np.nonzero(m_); zq, xq = sh.top_m(cq, vq); lobes.append((float(np.mean(zq)), m_, zq, np.abs(xq)))
    meas['xwing_split_z'] = round(float(zc_), 2)
    lobes.sort(key=lambda q: q[0]); sl = _front_arms(sh); su = abs(sl.get(1, 0.6)); sd_ = abs(sl.get(-1, 0.6))
    if sd_ < 0.6 * su: sd_ = su                                                         # legs / gear under the body spoil the lower arms: mirror the upper slope
    if o.get('deg') is not None: su = sd_ = np.tan(np.radians(o['deg']))
    meas['xwing_slope'] = [round(su, 2), round(sd_, 2)]; tw = o.get('t', 0.012) * L
    up_rear = o.get('upper', 'rear') == 'rear'
    for k_, (zm, m_, z_, x_) in enumerate(lobes):
        upper = (k_ == 0) == up_rear; slope = su if upper else -sd_
        xr_ = float(np.interp(zm, Z, HW)); yr_ = float(np.interp(zm, Z, 0.5 * (TOP + BOT))) + (0.15 if upper else -0.15) * float(np.interp(zm, Z, TOP - BOT))
        xmax = float(x_.max()); xb = np.round((xmax - x_) / (r.st)).astype(int); ext = np.bincount(xb, minlength=xb.max() + 1)     # z extent per row from the tip inward
        chord = float(np.median(ext[len(ext) // 3: 2 * len(ext) // 3])); pr = 0
        hi_ = np.nonzero(ext[:min(len(ext), int(o.get('pylon_rows', 25)))] > o.get('pylon_k', 1.4) * chord)[0]; pr = int(hi_.max()) + 1 if len(hi_) >= 3 else 0   # the pod rows at the tip
        bm = m_.copy()
        if pr >= 2:
            pz_ = z_[xb < pr]; prad = max(0.5 * pr * r.st, 0.006 * L); xp = xmax - 0.5 * pr * r.st
            for sd in (1, -1):
                kk = 'pyl%d%s' % (k_, 'r' if sd > 0 else 'l'); meshes[kk] = _pod(sd * xp, yr_ + slope * (xp - xr_), float(pz_.min()), float(pz_.max()), prad)
                parts.append(dict(name=kk, base={'type': 'mesh', 'key': kk}, smooth=40, **PK))
                if o.get('barrel'):                                                   # gun barrel ahead of the pod (thin, often lost by the segmenter)
                    kb = kk + 'b'; z1_ = float(pz_.max()); meshes[kb] = _pod(sd * xp, yr_ + slope * (xp - xr_), z1_ - 0.2 * prad, z1_ + o['barrel'] * L, o.get('barrel_r', 0.3) * prad, ns=10, nl=6)
                    parts.append(dict(name=kb, base={'type': 'mesh', 'key': kb}, smooth=40, **PK))
            vb, cb = np.nonzero(m_); bm[vb[xb < pr], cb[xb < pr]] = False
        P = _poly(bm, o.get('eps', 1.5))
        if P is None: continue
        zx = [sh.top_m(u, v) for u, v in P]; zx = [(z, max(abs(x), xr_ * 0.6)) for z, x in zx]
        for sd in (1, -1):
            kk = 'xw%d%s' % (k_, 'r' if sd > 0 else 'l')
            meshes[kk] = _slab(zx, lambda z, x, oo, sd=sd, slope=slope: (sd * x, yr_ + slope * (x - xr_) + oo, z), tw)
            parts.append(dict(name=kk, base={'type': 'mesh', 'key': kk}, bevel=dict(w=0.3 * tw, seg=1, angle=35), **PK))
        meas.setdefault('xwing_lobes', []).append(dict(z=round(zm, 2), upper=upper, pylon_rows=int(pr), chord_px=round(chord, 1)))

def _tube(P, R, ns=10):
    """swept circle along a polyline P (N,3) with radii R (N,): closed tube with end caps"""
    P = np.asarray(P, float); N = len(P); V = []; F = []
    u = None
    for i in range(N):                                                                  # frame carried along the path (no twist)
        d = P[min(i + 1, N - 1)] - P[max(i - 1, 0)]; d = d / max(np.linalg.norm(d), 1e-9)
        if u is None: a = np.array([0, 1.0, 0]) if abs(d[1]) < 0.9 else np.array([1.0, 0, 0]); u = np.cross(d, a)
        else: u = u - np.dot(u, d) * d
        u /= max(np.linalg.norm(u), 1e-9); w = np.cross(d, u)
        for k in range(ns): th = 2 * np.pi * k / ns; V.append(P[i] + R[i] * (np.cos(th) * u + np.sin(th) * w))
    for i in range(N - 1):
        for k in range(ns): a = i * ns + k; b = i * ns + (k + 1) % ns; F.append((a, b, b + ns, a + ns))
    c0 = len(V); V += [list(P[0]), list(P[-1])]
    for k in range(ns): F.append((c0, (k + 1) % ns, k, -1)); F.append((c0 + 1, (N - 1) * ns + k, (N - 1) * ns + (k + 1) % ns, -1))
    return np.array(V, float), np.array(F, int)

def _raw_views(sh, spec):
    """see-through frames (gantries, A-frames, rigging): inside a box of a view (u0..u1 tail->nose for side / top, left->right otherwise;
    rows above the top fraction yf), keep only what the plain segmenter sees (no grabcut, no hole fill), so the frame's openings stay open"""
    import tmpl as TM
    sh2 = TM.Sheet(sh.vid, dict(spec, fill_holes=False, grabcut=False, raw_views=None, open_views=None))
    for k, (u0, u1, yf) in spec['raw_views'].items():
        V = sh.v[k]; R_ = sh2.v[k]['m'] > 0; W_ = V['x1'] - V['x0']; H_ = V['y1'] - V['y0']
        if k in ('side', 'top', 'under') and spec.get('front_left', True): ca, cb = int(V['x1'] - u1 * W_), int(V['x1'] - u0 * W_)
        else: ca, cb = int(V['x0'] + u0 * W_), int(V['x0'] + u1 * W_)
        rb = int(V['y0'] + yf * H_); sub = V['m'][V['y0']:rb, ca:cb + 1]; V['m'][V['y0']:rb, ca:cb + 1] = np.where(R_[V['y0']:rb, ca:cb + 1], sub, 0)

def _open_views(sh, spec):
    """thin legs / claws / spikes off a body: open each listed view with a disc (they are cut from the body's outline), keep what was cut"""
    cut = {}
    for k, px in (spec.get('open_views') or {}).items():
        V = sh.v[k]; m = (V['m'] > 0).astype(np.uint8); ke = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(px), int(px)))
        mo = cv2.morphologyEx(m, cv2.MORPH_OPEN, ke); n, lb, st, _ = cv2.connectedComponentsWithStats(mo, 8)
        if n > 1: mo = (lb == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8)
        if spec.get('open_u') and k in ('top', 'under', 'side'):                     # only pieces in this share of the length are cut off (0 = tail, 1 = nose); others go back on the body
            c_ = ((m > 0) & ~(mo > 0)).astype(np.uint8); n2, l2, s2, ce = cv2.connectedComponentsWithStats(c_, 8)
            for j in range(1, n2):
                uq = (V['x1'] - ce[j][0]) / max(V['x1'] - V['x0'], 1) if spec.get('front_left', True) else (ce[j][0] - V['x0']) / max(V['x1'] - V['x0'], 1)
                if not (spec['open_u'][0] <= uq <= spec['open_u'][1]): mo[l2 == j] = 1
        cut[k] = (m > 0) & ~(cv2.dilate(mo, np.ones((3, 3), np.uint8)) > 0); V['m_full'] = V['m'].copy(); V['m'] = mo * (V['m'].max() if V['m'].max() > 0 else 1)
    return cut

def _legs(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW):
    """legs / claws: each thin plan piece cut off the body (open_views) becomes a tube from its root on the body (low on the flank) out
    to its tip, which sits on the side view's lowest point at the tip's station (the ground for legs, the claw tip for claws); arched up"""
    o = dict(spec['legs']) if isinstance(spec['legs'], dict) else {}; cut = spec.get('_cut', {}); r = sh.reg; L = r.L
    if 'top' not in cut: meas['legs_fail'] = 'no cut'; return
    S = sh.v['side']; Sf = (S.get('m_full', S['m']) > 0); T = sh.v['top']; yc_img = 0.5 * (T['y0'] + T['y1'])
    m = cut['top'].astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8)
    mn = o.get('min_px', 0.0025) * (T['x1'] - T['x0'] + 1) * (T['y1'] - T['y0'] + 1); kk = 0; info = []
    for i in range(1, n):
        if st[i, 4] < mn: continue
        v_, c_ = np.nonzero(lb == i); z_, x_ = sh.top_m(c_, v_)
        if o.get('u_range'):                                                          # only pieces whose centre sits in this share of the length (0 = tail, 1 = nose)
            uz_ = (np.mean(z_) - Z.min()) / np.ptp(Z)
            if not (o['u_range'][0] <= uz_ <= o['u_range'][1]): continue
        if o.get('one_side', True) and np.mean(x_) < 0: continue                     # build one side, mirror it
        hw_ = np.interp(z_, Z, HW); dd = np.abs(x_) - hw_                              # root: the piece's pixels nearest the body outline
        if o.get('front_root'): dd = -(z_)                                             # claws ahead of the nose: root at the rear-most pixels
        j0 = np.argsort(dd)[:max(3, len(dd) // 20)]; P0 = np.array([np.mean(z_[j0]), np.mean(x_[j0])])
        dist = np.hypot(z_ - P0[0], x_ - P0[1]); ln = float(dist.max())
        if ln < o.get('min_len', 0.06) * L: continue
        nseg = 8; pts = []; rad = []
        for tq in np.linspace(0, 1, nseg + 1):
            s_ = np.abs(dist - tq * ln) < max(0.6 * ln / nseg, 1.5 * r.st)
            if not s_.any(): continue
            zq, xq = float(np.mean(z_[s_])), float(np.mean(x_[s_])); pts.append((zq, xq))
            wq = float(np.ptp(np.r_[zq, z_[s_]]) + np.ptp(np.r_[xq, x_[s_]])) * 0.5; rad.append(wq)
        pts = np.array(pts); rad = np.clip(_sm(np.array(rad), 3, 1.0) * 0.5 * o.get('rk', 0.8), 0.004 * L, o.get('rmax', 0.03) * L)
        zr, zt = pts[0, 0], pts[-1, 0]; yr_ = float(np.interp(zr, Z, BOT + o.get('root_h', 0.35) * (TOP - BOT)))
        ct = int(round(r._len(S, zt, r.spx))); rows = np.nonzero(Sf[:, max(min(ct, Sf.shape[1] - 1), 0)])[0]
        if o.get('ground'): rows = np.nonzero(Sf.any(1))[0]                            # legs: every foot on the ground line
        yt_ = (sh.side_m(0, rows.max())[1] if len(rows) else 0.0) + rad[-1] + o.get('tip_dy', 0.0) * L
        if o.get('tip_y') is not None: yt_ = float(o['tip_y'])                          # hand-set tip height (claws whose tips the side view hides)
        tq = np.linspace(0, 1, len(pts)); y_ = yr_ + (yt_ - yr_) * tq ** o.get('drop_pow', 1.6) + o.get('arch', 0.15) * ln * np.sin(np.pi * tq) * (1 - tq)
        P3 = [(xq, yq, zq) for (zq, xq), yq in zip(pts, y_)]; P3[0] = (P3[0][0] - np.sign(P3[0][0]) * 0.5 * rad[0], P3[0][1], P3[0][2])
        for sd in ((1, -1) if o.get('one_side', True) else (1,)):
            k = 'leg%d%s' % (kk, 'r' if sd > 0 else 'l'); meshes[k] = _tube([(sd * abs(a) if o.get('one_side', True) else a, b, c) for a, b, c in P3], np.r_[rad[:-1], rad[-1] * o.get('tip_k', 0.5)], 10)
            parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=45, **PK))
        info.append(dict(z=round(float(zr), 2), len=round(ln, 2), r=round(float(rad.mean()), 3), yt=round(float(yt_), 2))); kk += 1
    meas['legs'] = info

def _spikes(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW):
    """hull spikes: thin pieces opened off the side outline (dorsal / ventral, on the centre line) and off the plan outline (flank, mirrored)
    become cones from their root on the body to their tip"""
    o = dict(spec['spikes']) if isinstance(spec['spikes'], dict) else {}; cut = spec.get('_cut', {}); r = sh.reg; L = r.L; n_ = 0; cones = []
    for vk in ('side', 'top'):
        if vk not in cut: continue
        V = sh.v[vk]; body = (V['m'] > 0).astype(np.uint8); dt = cv2.distanceTransform(1 - body, cv2.DIST_L2, 3)
        m = cut[vk].astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8); mn = o.get('min_px', 0.0006) * (V['x1'] - V['x0'] + 1) * (V['y1'] - V['y0'] + 1)
        for i in range(1, n):
            if st[i, 4] < mn: continue
            v_, c_ = np.nonzero(lb == i); d_ = dt[v_, c_]; j0 = np.argsort(d_)[:max(2, len(d_) // 10)]; vr, cr = v_[j0].mean(), c_[j0].mean()
            dd = np.hypot(v_ - vr, c_ - cr); jt = int(np.argmax(dd)); ln = float(dd[jt])
            if ln < o.get('min_len_px', 6): continue
            w_ = st[i, 4] / max(ln, 1); r0 = o.get('rk', 0.9) * w_ * (r.spx if vk == 'side' else r.st)
            if vk == 'side':
                zr, yr_ = sh.side_m(cr, vr); zt, yt_ = sh.side_m(c_[jt], v_[jt])
                if yt_ < float(np.interp(zr, Z, 0.5 * (TOP + BOT))) and not o.get('ventral'): continue
                ins = 0.5 * float(np.interp(zr, Z, TOP - BOT)) * 0.15; yr_ = yr_ - ins if yt_ > yr_ else yr_ + ins
                cones.append(((0.0, yr_, zr), (0.0, yt_, zt), r0, False))
            else:
                zr, xr_ = sh.top_m(cr, vr); zt, xt_ = sh.top_m(c_[jt], v_[jt])
                if xr_ < 0: continue
                ym = float(np.interp(zr, Z, BOT + o.get('flank_h', 0.55) * (TOP - BOT))); xr_ = xr_ - 0.1 * float(np.interp(zr, Z, HW))
                cones.append(((xr_, ym, zr), (xt_, ym + o.get('rise', 0.15) * abs(xt_ - xr_), zt), r0, True))
    for (a, b, r0, mir) in cones[:int(o.get('max', 80))]:
        a = np.array(a); b = np.array(b); P = [a, a + 0.35 * (b - a), a + 0.7 * (b - a), b]; R = [r0, 0.65 * r0, 0.33 * r0, 0.02 * r0 + 0.002 * L]
        for sd in ((1, -1) if mir else (1,)):
            k = 'spk%d%s' % (n_, 'l' if sd < 0 else ''); meshes[k] = _tube([(sd * p[0], p[1], p[2]) for p in P], R, 8)
            parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=30, **PK))
        n_ += 1
    meas['spikes'] = n_

def _wheels(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW):
    """wheeled underside: Hough circles standing on the side view's ground line -> a tyre pair per station (vbuild's car wheels)"""
    import vbuild as VB
    o = dict(spec['wheels_side']) if isinstance(spec['wheels_side'], dict) else {}; r = sh.reg; L = r.L
    ws = VB.find_wheels(r, dict(spec, wheels=True, _img=sh.img, wheel_r=o.get('r', (0.05, 0.16)), wheel_same=True, wheel_lift=o.get('lift', 0.08), wheel_acc=o.get('acc', 30)))
    ws = ws[:int(o.get('max', 4))]; meas['wheels'] = [(round(z, 2), round(rr, 2)) for z, _, rr in ws]
    for i, (z, y, rr) in enumerate(ws):
        xi = o.get('x_in', 0.55) * float(np.interp(z, Z, HW)); wd = o.get('w', 0.6) * rr
        for sd in (1, -1):
            V_, T_ = VB.wheel_mesh(z, y, rr, sd * xi, sd * (xi + wd), 24); k = 'whl%d%s' % (i, 'r' if sd > 0 else 'l')
            meshes[k] = (V_, np.c_[T_, -np.ones(len(T_), int)]); parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=40, slot='MAT_V01_hull_paint', paint='flat', color=(40, 38, 36)))

def _scythes(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW):
    """upright scythe wings: the front view's outer lobes (|x| > x0) carved against the side silhouette (a two-view visual hull),
    above a cut height; the plan cell is ignored for them (sheets whose plan shows the same wings laid flat)"""
    from skimage import measure
    from scipy import ndimage
    o = dict(spec['scythes']) if isinstance(spec['scythes'], dict) else {}; r = sh.reg; L = r.L; h = o.get('h', 0.008) * L
    F = sh.v['front']; Fm = F['m'] > 0; S = sh.v['side']; Sm = S['m'] > 0; fcx = 0.5 * (F['x0'] + F['x1']); fyg = F.get('yg', F['y1'])
    xmax = 0.5 * (F['x1'] - F['x0'] + 1) * r.sf; ytop = (fyg + 0.5 - F['y0']) * r.sf; x0 = o.get('x0', 0.35) * xmax; y0 = o.get('y0', 0.4) * ytop
    xs = np.arange(x0, xmax + h, h); ys = np.arange(y0, ytop + h, h); zs = np.arange(Z.min() - h, Z.max() + h, h)
    XX, YY, ZZ = np.meshgrid(xs, ys, zs, indexing='ij')
    fu = np.round(fcx + XX / r.sf).astype(int); fv = np.round(fyg + 0.5 - YY / r.sf).astype(int)
    su = np.round(S['x0'] + ((L / 2 - ZZ) if r.fl else (ZZ + L / 2)) / r.spx).astype(int); sv = np.round(S['y1'] + 0.5 - YY / r.spx).astype(int)
    def samp(M, u, v): ok = (u >= 0) & (u < M.shape[1]) & (v >= 0) & (v < M.shape[0]); out = np.zeros(u.shape, bool); out[ok] = M[v[ok], u[ok]]; return out
    occ = samp(Fm, fu, fv) & samp(Sm, su, sv)
    if o.get('mirror_front', True): occ |= samp(Fm, np.round(fcx - XX / r.sf).astype(int), fv) & samp(Sm, su, sv)
    if o.get('plan'):                                                                   # three-view hull: the plan outline too (wings canted up, planform seen from above)
        Tm = sh.v['top']['m'] > 0; uv = r.px('top', np.stack([XX.ravel(), YY.ravel(), ZZ.ravel()], 1)); u_ = np.round(uv[:, 0]).astype(int).reshape(XX.shape); v_ = np.round(uv[:, 1]).astype(int).reshape(XX.shape)
        occ &= samp(Tm, u_, v_)
    zc = o.get('z_range')
    if zc: u_ = (ZZ - Z.min()) / np.ptp(Z); u_ = 1 - u_ if r.fl else u_; occ &= (u_ >= zc[0]) & (u_ <= zc[1])
    lb, n = ndimage.label(occ)
    if n > 1: sz_ = ndimage.sum(occ, lb, range(1, n + 1)); occ = lb == (1 + int(np.argmax(sz_)))
    meas['scythe_vox'] = int(occ.sum())
    if occ.sum() < 50: return
    f = ndimage.gaussian_filter(occ.astype(np.float32), o.get('blur', 0.9)); V, Fc, _, _ = measure.marching_cubes(np.pad(f, 1), 0.5, spacing=(h, h, h))
    V = V - h; V = np.stack([xs[0] + V[:, 0], ys[0] + V[:, 1], zs[0] + V[:, 2]], 1)
    for sd in (1, -1):
        k = 'scy' + ('r' if sd > 0 else 'l'); VV = V * np.array([sd, 1, 1]); FF = Fc if sd < 0 else Fc[:, ::-1]
        meshes[k] = (VV, np.c_[FF, -np.ones(len(FF), int)])
        parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=40, decimate=min(1.0, o.get('tris', 2500) / max(len(FF), 1)), **PK))
    meas['scythe_tris_raw'] = int(len(Fc))

def _box(c, h):
    """axis-aligned box: centre c (x, y, z), half sizes h"""
    c = np.asarray(c, float); h = np.asarray(h, float); s_ = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], float); V = c + s_ * h
    F = np.array([(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], int); return V, F

def _xs_at(sh, cut, ya, yb, beam):
    """|x| of the thin pieces cut off the front / back views between heights ya..yb: [] (on the centre line) or [x] (a mirrored pair)"""
    xs = []
    for vk in ('front', 'back'):
        if vk not in cut: continue
        V = sh.v[vk]; sc = sh.reg.sf if vk == 'front' else sh.reg.sb; yg = V.get('yg', V['y1']); xc = 0.5 * (V['x0'] + V['x1'])
        r0 = int(max(yg + 0.5 - max(ya, yb) / sc, 0)); r1 = int(yg + 0.5 - min(ya, yb) / sc) + 1
        v_, c_ = np.nonzero(cut[vk][r0:r1]); xs += list(np.abs(c_ - xc) * sc)
    if len(xs) < 4: return [0.0]
    x = float(np.median(xs)); return [0.0] if x < 0.08 * beam else [x]

def _rods(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW):
    """thin members (gantries, masts, booms, struts, stays): pieces opened off the side view, skeletonised and fitted with straight
    segments (Hough); each becomes a tube, on the centre line or as a mirrored pair where the front / back views show thin pieces off it"""
    from skimage.morphology import skeletonize
    o = dict(spec['rods']) if isinstance(spec['rods'], dict) else {}; cut = spec.get('_cut', {}); r = sh.reg; L = r.L
    if 'side' not in cut: meas['rods_fail'] = 'no side cut'; return
    S = sh.v['side']; m = cut['side'].astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(m, 8); keep = np.zeros_like(m)
    for i in range(1, n):
        if st[i, 4] >= o.get('min_px', 25): keep[lb == i] = 1
    dt = cv2.distanceTransform(keep, cv2.DIST_L2, 3); sk = skeletonize(keep > 0).astype(np.uint8) * 255; W = S['x1'] - S['x0'] + 1
    segs = cv2.HoughLinesP(sk, 1, np.pi / 180, int(o.get('hthr', 10)), minLineLength=int(o.get('min_len', 0.03) * W), maxLineGap=int(o.get('gap', 5)))
    segs = [] if segs is None else sorted(list(np.asarray(segs).reshape(-1, 4)), key=lambda q: -np.hypot(q[2] - q[0], q[3] - q[1])); acc = []; beam = 2 * float(np.max(HW))
    for (u1, v1, u2, v2) in segs:
        d = np.array([u2 - u1, v2 - v1], float); ln = np.linalg.norm(d); d /= max(ln, 1e-9); mid = np.array([u1 + u2, v1 + v2]) / 2; dup = False
        for (a, b, dd, ll) in acc:
            if abs(np.dot(d, dd)) > 0.97 and abs(np.cross(dd, mid - a)) < 4 and np.dot(mid - a, dd) > -3 and np.dot(mid - a, dd) < ll + 3: dup = True; break
        if dup: continue
        acc.append((np.array([u1, v1], float), np.array([u2, v2], float), d, ln))
        if len(acc) >= o.get('max', 40): break
    k = 0
    for (a, b, d, ln) in acc:
        uu = np.linspace(a[0], b[0], 12).astype(int); vv = np.linspace(a[1], b[1], 12).astype(int); rad = max(float(np.median(dt[vv, uu])) * r.spx * o.get('rk', 1.0), o.get('rmin', 0.004) * L)
        z1, y1 = sh.side_m(a[0], a[1]); z2, y2 = sh.side_m(b[0], b[1])
        for x in _xs_at(sh, cut, y1, y2, beam) if o.get('pairs', True) else [0.0]:
            for sd in ((1, -1) if x > 0 else (1,)):
                key = 'rod%d%s' % (k, 'l' if sd < 0 else ''); meshes[key] = _tube([(sd * x, y1, z1), (sd * x, y2, z2)], [rad, rad], 8)
                parts.append(dict(name=key, base={'type': 'mesh', 'key': key}, smooth=50, **dict(PK, **o.get('pk', {}))))
        k += 1
    meas['rods'] = k

def _foils(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW):
    """hydrofoils / fins: wide-and-flat pieces opened off the front view become plates; span and height from the front view, chord from
    the side view's thin pieces at that height"""
    o = dict(spec['foils']) if isinstance(spec['foils'], dict) else {}; cut = spec.get('_cut', {}); r = sh.reg
    if 'front' not in cut: meas['foils_fail'] = 'no front cut'; return
    F = sh.v['front']; m = cut['front'].astype(np.uint8); n, lb, st, ce = cv2.connectedComponentsWithStats(m, 8); S = sh.v['side']; Sc = cut.get('side'); k = 0; info = []
    xc = 0.5 * (F['x0'] + F['x1'])
    for i in range(1, n):
        x_, y_, w_, h_, a_ = st[i]
        if a_ < o.get('min_px', 30) or w_ < o.get('aspect', 2.5) * h_: continue
        xa, ya = sh.front_m(x_, y_ + h_); xb, yb = sh.front_m(x_ + w_, y_); ym = 0.5 * (ya + yb); th = max(0.5 * abs(yb - ya), o.get('t', 0.01) * r.L)
        if (x_ + w_ / 2) < xc and o.get('mirror', True): continue
        zr = o.get('z')
        if zr is None and Sc is not None:
            rr = int(round(sh.side_row(ym))); band = Sc[max(rr - 3, 0):rr + 4]; cc = np.nonzero(band.any(0))[0]
            zr = [sh.side_m(cc.min(), 0)[0], sh.side_m(cc.max(), 0)[0]] if len(cc) else None
        if zr is None: continue
        zr = sorted(zr); xa, xb = sorted([xa, xb])
        for sd in ((1, -1) if o.get('mirror', True) else (1,)):
            key = 'foil%d%s' % (k, 'l' if sd < 0 else ''); V_, F_ = _box((sd * 0.5 * (xa + xb), ym, 0.5 * (zr[0] + zr[1])), (0.5 * (xb - xa), th, 0.5 * (zr[1] - zr[0])))
            meshes[key] = (V_, np.c_[F_[:, ::-1] if sd < 0 else F_]); parts.append(dict(name=key, base={'type': 'mesh', 'key': key}, smooth=30, **PK))
        info.append((round(xa, 2), round(xb, 2), round(ym, 2), [round(q, 2) for q in zr])); k += 1
    meas['foils'] = info

def _extras(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW):
    if spec.get('xwing'): _xwing(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW)
    if spec.get('legs'): _legs(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW)
    if spec.get('spikes'): _spikes(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW)
    if spec.get('wheels_side'): _wheels(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW)
    if spec.get('scythes'): _scythes(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW)
    if spec.get('rods'): _rods(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW)
    if spec.get('foils'): _foils(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW)
    return parts, meshes, meas

def _bridge(A, Z, a, b):
    u = (Z - Z.min()) / np.ptp(Z); m = (u > a) & (u < b); i0 = np.nonzero(m)[0]
    if not len(i0): return A
    lo, hi = max(i0[0] - 1, 0), min(i0[-1] + 1, len(Z) - 1); A = A.copy(); A[m] = np.interp(Z[m], [Z[lo], Z[hi]], [A[lo], A[hi]]); return A

def _plan_slab(sh, spec, Z, TOP, BOT, HW, meas):
    """flat craft (delta, manta, claws): the plan outline as a lens-section slab. Thickness per station from the side view, falling from the
    centre line to a thin wing (slab_core, slab_wing) and rounded off at the plan edge (distance to the outline); contoured with marching cubes"""
    from skimage import measure
    from scipy import ndimage
    r = sh.reg; L = r.L; Tm = sh.v['top']['m'] > 0; h = spec.get('slab_h', 0.006) * L; xmax = 0.55 * r.Wt
    zs = np.arange(Z.min() - 2 * h, Z.max() + 2 * h, h); xs = np.arange(-xmax, xmax + h, h); ZZ, XX = np.meshgrid(zs, xs, indexing='ij')
    uv = r.px('top', np.stack([XX.ravel(), np.zeros(XX.size), ZZ.ravel()], 1)); u = np.round(uv[:, 0]).astype(int); v = np.round(uv[:, 1]).astype(int)
    ok = (u >= 0) & (u < Tm.shape[1]) & (v >= 0) & (v < Tm.shape[0]); M = np.zeros(XX.size, bool); M[ok] = Tm[v[ok], u[ok]]; M = M.reshape(ZZ.shape)
    if spec.get('slab_xcut'): M &= np.abs(XX) < spec['slab_xcut'] * xmax                 # wings handled as separate parts: keep the body strip only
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
    if spec.get('plan_from_under'):                                                     # the sheet's plan cell disagrees with the side + underside: take the underside outline as the plan
        sh.v['top'] = dict(sh.v['under']); sh.reg.st = sh.reg.su
    if spec.get('symm', True): _symm(sh.v['top'])
    if spec.get('open_views'): spec = dict(spec, _cut=_open_views(sh, spec))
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
    if spec.get('plan_core'):                                                           # wings joined to the body in plan: the centre run only, wing-root columns bridged
        pc = []; yc_ = 0.5 * (T['y0'] + T['y1'])
        for c in range(T['x0'], T['x1'] + 1):
            rr_ = [w for w in _runs(Tm[:, c]) if w[0] - 2 <= yc_ <= w[1] + 2]
            if rr_: z_, xa = sh.top_m(c, rr_[0][0]); _, xb = sh.top_m(c, rr_[0][1]); pc.append((z_, 0.5 * abs(xb - xa)))
        pc = np.array(sorted(pc)); ok_ = pc[:, 1] < spec['plan_core'] * np.median(pc[:, 1]); bi_ = np.nonzero(~ok_)[0]
        if len(bi_): ok_[bi_.min():bi_.max() + 1] = False                              # the whole wing-root span
        pz = pc[:, 0]; pw = _sm(np.interp(pz, pz[ok_], pc[ok_, 1]), 5, 1.5)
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
    for k_, A_ in (('bridge_top', 'T'), ('bridge_bot', 'B')):
        for ab in (spec.get(k_) or []):
            if A_ == 'T': TOP = _bridge(TOP, Z, *ab)
            else: BOT = _bridge(BOT, Z, *ab)
    uq_ = (Z - Z.min()) / np.ptp(Z)                                                     # hand-set keel floor / roof caps over a u range (gear, pylons, wings in the side view)
    for a_, b_, y_ in (spec.get('clamp_bot') or []): m_ = (uq_ >= a_) & (uq_ <= b_); BOT[m_] = np.maximum(BOT[m_], y_)
    for a_, b_, y_ in (spec.get('clamp_top') or []): m_ = (uq_ >= a_) & (uq_ <= b_); TOP[m_] = np.minimum(TOP[m_], y_)
    if spec.get('clamp_bot') or spec.get('clamp_top'): TOP = _sm(TOP, 5, 1.5); BOT = _sm(BOT, 5, 1.5)
    if spec.get('plan_slab'): return _extras(sh, spec, *_plan_slab(sh, spec, Z, TOP, BOT, HW, meas), Z, TOP, BOT, HW)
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
    return _extras(sh, spec, parts, meshes, meas, Z, TOP, BOT, HW)
