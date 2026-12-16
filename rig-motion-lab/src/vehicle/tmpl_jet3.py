"""Jet template v3 (clean airframe): fuselage loft as v2; wings / tailplanes = thin plates cut from the plan view (outside the fuselage),
set on the dihedral line measured in the front view; fins = the side-view profile above the spine, extruded thin and canted to the lines
fitted to each fin in the back (or front) view (one, two or more fins). No stores / gear (clean, gear-up).
Jet / fighter template (also space fighters). Measurements from the sheet:
  side view: fuselage top / bottom line per station (fins, stores and gear clipped off: the top line is capped at the canopy / spine
             height, the bottom line is median-filtered), canopy span (dark, cool pixels above the spine);
  top view: fuselage half-width per station (plan width, capped at the fuselage width found in the front view);
  front view: fuselage width (narrowest central run between wing and belly), wing / fin / store silhouette.
Parts: fuselage = loft of superellipse sections (smooth, closed); airframe = exact intersection of the side, plan and front silhouettes
(wings, fins, tailplanes, intakes, nacelles, stores, gear) minus the fuselage's own box, bevelled. Glass = dark canopy faces."""
import numpy as np, cv2
from scipy.ndimage import median_filter
import tmpl as TM

def _runs(col):
    idx = np.nonzero(col)[0]
    if not len(idx): return []
    br = np.nonzero(np.diff(idx) > 1)[0]; st = np.r_[idx[0], idx[br + 1]]; en = np.r_[idx[br], idx[-1]]; return list(zip(st, en))

def _blur(a, s): return cv2.GaussianBlur(np.asarray(a, np.float32).reshape(1, -1), (0, 0), s).ravel()


def _band_width(sh, view, ylo, yhi, hmid):
    F = sh.v[view]; Fm = F['m']; r = sh.reg; sc = r.sf if view == 'front' else r.sb; xc = int(round((F['x0'] + F['x1']) / 2)); ws = []
    for y in np.linspace(ylo + 0.2 * (yhi - ylo), yhi - 0.15 * (yhi - ylo), 12):
        row = int(round(sh.front_row(y, view)))
        if not (F['y0'] <= row <= F['y1']) or not Fm[row, xc]: continue
        a = xc; b = xc
        while a > 0 and Fm[row, a - 1]: a -= 1
        while b < Fm.shape[1] - 1 and Fm[row, b + 1]: b += 1
        ws.append((b - a + 1) * sc / 2)
    return float(np.min(ws)) if ws else None

def _cr(a, b): return a[0] * b[1] - a[1] * b[0]

def _tri(P):
    """ear clipping of a simple polygon (list of 2D points, any orientation) -> index triangles"""
    P = np.asarray(P, float); n = len(P); idx = list(range(n))
    if 0.5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) < 0: idx = idx[::-1]
    T = []; guard = 0
    def inside(p, a, b, c):
        d1 = _cr(b - a, p - a); d2 = _cr(c - b, p - b); d3 = _cr(a - c, p - c); return d1 >= 0 and d2 >= 0 and d3 >= 0
    while len(idx) > 3 and guard < 10000:
        guard += 1; m = len(idx); ok = False
        for k in range(m):
            i0, i1, i2 = idx[(k - 1) % m], idx[k], idx[(k + 1) % m]; a, b, c = P[i0], P[i1], P[i2]
            if _cr(b - a, c - b) <= 1e-12: continue
            if any(inside(P[j], a, b, c) for j in idx if j not in (i0, i1, i2)): continue
            T.append((i0, i1, i2)); idx.pop(k); ok = True; break
        if not ok: idx.pop(0)                                     # degenerate: drop a vertex rather than loop
    if len(idx) == 3: T.append(tuple(idx))
    return T

def _slab(P2, lift, t):
    """closed thin slab over a 2D polygon P2 [(u, v)]: lift(u, v) -> 3D mid-surface point, offset +-t/2 along the slab normal axis"""
    P2 = np.asarray(P2, float); n = len(P2); T = _tri(P2)
    top = np.array([lift(u, v, +t / 2) for u, v in P2]); bot = np.array([lift(u, v, -t / 2) for u, v in P2]); V = np.vstack([top, bot]); F = []
    for a, b, c in T: F.append((a, b, c, -1)); F.append((n + c, n + b, n + a, -1))
    for i in range(n): j = (i + 1) % n; F.append((i, n + i, n + j, j))
    V = np.asarray(V, float); F = np.asarray(F, int)
    # orient outward: signed volume must be positive
    tri = [(f[0], f[1], f[2]) for f in F if f[3] < 0] + [x for f in F if f[3] >= 0 for x in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]
    vol = sum(np.dot(V[a], np.cross(V[b], V[c])) for a, b, c in tri)
    if vol < 0: F = np.array([(f[2], f[1], f[0], -1) if f[3] < 0 else (f[3], f[2], f[1], f[0]) for f in F], int)
    return V, F

def _poly(mask, eps):
    cs, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cs: return None
    c = max(cs, key=cv2.contourArea); a = cv2.approxPolyDP(c, eps, True)[:, 0, :].astype(float); return a if len(a) >= 3 else None

def span_px(M):
    ys = np.nonzero(M.any(1))[0]; return (ys.max() - ys.min() + 1) if len(ys) else 1

def _symm(V):
    """plan views of a symmetric craft: keep what both halves agree on (stores / leaks on one side drop out); centre = the body's mid line"""
    M = V['m']; cols = np.arange(V['x0'], V['x1'] + 1); mids = []
    for c in cols[len(cols) // 4: 3 * len(cols) // 4]:
        rr = np.nonzero(M[:, c])[0]
        if len(rr): mids.append(0.5 * (rr.min() + rr.max()))
    if not mids: return
    if V.get('_mirror'):                                                                 # one-sided plan: the mid line comes from the body-only columns (narrowest extents)
        ex_ = []; md_ = []
        for c in cols:
            rr = np.nonzero(M[:, c])[0]
            if len(rr) > 3: ex_.append(np.ptp(rr)); md_.append(0.5 * (rr.min() + rr.max()))
        ex_ = np.array(ex_); md_ = np.array(md_); mids = list(md_[(ex_ > 0) & (ex_ <= 1.25 * np.percentile(ex_[ex_ > 0], 25))])
    c2 = 2 * float(np.median(mids)); rows = np.arange(M.shape[0]); src = np.clip(np.round(c2 - rows).astype(int), 0, M.shape[0] - 1)
    Ms = (M | M[src]) if V.get('_mirror') else (M & M[src]); ys, xs = np.nonzero(Ms)
    if len(ys) > 0.6 * M.sum(): V['m'] = Ms.astype(M.dtype); V.update(y0=ys.min(), y1=ys.max())

def _unfill(sh, T, Tm, spec):
    """plan mask minus the plain backdrop that the hole fill closed (gaps between twin booms and the body)"""
    im_ = sh.img.astype(np.float32); ys0, ys1, xs0, xs1 = T['y0'], T['y1'], T['x0'], T['x1']; pad_ = 20
    box_ = im_[max(ys0 - pad_, 0):ys1 + pad_, max(xs0 - pad_, 0):xs1 + pad_]; bm_ = sh.fg[max(ys0 - pad_, 0):ys1 + pad_, max(xs0 - pad_, 0):xs1 + pad_] == 0
    bgc = np.median(box_[bm_], 0) if bm_.any() else np.median(box_.reshape(-1, 3), 0)
    g_ = cv2.GaussianBlur(cv2.cvtColor(sh.img, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.5); tex_ = cv2.blur(np.abs(cv2.Laplacian(g_, cv2.CV_32F)), (5, 5))
    bgpix = (np.abs(im_ - bgc).max(2) < spec.get('boom_bgthr', 14)) & (tex_ < spec.get('boom_tex', 1.5))
    if spec.get('wing_dump'): cv2.imwrite('/tmp/bgpix.png', np.dstack([bgpix * 255, (Tm > 0) * 120, (np.abs(im_ - bgc).max(2) < 40) * 255]).astype(np.uint8)); print('UNFILL bgc', bgc, im_.shape, float(np.median(tex_)))
    Tm = ((Tm > 0) & ~cv2.morphologyEx(bgpix.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)).astype(np.uint8)   # the gaps between booms and body are backdrop the hole fill closed
    if spec.get('unfill_symm', True): V2 = dict(T, m=Tm); _symm(V2); Tm = V2['m'].astype(np.uint8)   # the ground shadow fills one gap: keep what both halves agree on
    return Tm

def _pod(xc, yc, z0, z1, rad, ns=18, nl=16, boom=0.0):
    """lathed nacelle / store along z: rounded nose at z1 (front), straight barrel, tail eased to 70 % with a flat nozzle cap"""
    t = np.linspace(0, 1, nl); nose = 0.22
    rr = np.where(t < nose, 0.1 + 0.9 * np.sqrt(np.clip(1 - ((nose - t) / nose) ** 2, 0, 1)), np.where(t > 0.85, 1 - (t - 0.85) / 0.15 * 0.3, 1.0)) * rad
    if boom: nl = 24; t = np.linspace(0, 1, nl); rr = np.where(t < 0.1, 0.1 + 0.9 * np.sqrt(np.clip(1 - ((0.1 - t) / 0.1) ** 2, 0, 1)), np.where(t < boom, 1.0, 1.0 - 0.55 * np.clip((t - boom) / (1 - boom) * 1.6, 0, 1))) * rad   # nacelle then a thinner boom back to the tail
    zs = z1 - t * (z1 - z0); th = np.linspace(0, 2 * np.pi, ns, endpoint=False)
    V = [(xc + r_ * np.cos(a), yc + r_ * np.sin(a), z) for z, r_ in zip(zs, rr) for a in th]; F = []
    for i in range(nl - 1):
        for j in range(ns): a = i * ns + j; b = i * ns + (j + 1) % ns; F.append((a, a + ns, b + ns, b))
    c0 = len(V); V += [(xc, yc, zs[0]), (xc, yc, zs[-1])]
    for j in range(ns): F.append((c0, j, (j + 1) % ns, -1)); F.append((c0 + 1, (nl - 1) * ns + (j + 1) % ns, (nl - 1) * ns + j, -1))
    return np.array(V, float), np.array(F, int)

def _blade(cx, cy, cz, ang, r0, r1, w, th):
    """a flat rotor blade from r0 to r1 along angle ang in the x-z plane at height cy"""
    d = np.array([np.cos(ang), 0, np.sin(ang)]); n = np.array([-np.sin(ang), 0, np.cos(ang)]); c = np.array([cx, cy, cz]); V = []
    for r_, ww in ((r0, w), (r1, 0.6 * w)):
        for s_ in (-1, 1):
            for h_ in (-1, 1): V.append(c + d * r_ + n * s_ * ww / 2 + np.array([0, h_ * th / 2, 0]))
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return np.array(V, float), np.array(F, int)

def parts(sh, spec):
    if spec.get('plan_mirror'): sh.v['top']['_mirror'] = True                              # one wing lost to the plan's shadow / backdrop: the craft is symmetric, take the union with its mirror
    if spec.get('symm', True): _symm(sh.v['top'])
    r = sh.reg; L = r.L; V = sh.v['side']; S = V['m']; x0, x1, y0, y1 = V['x0'], V['x1'], V['y0'], V['y1']; meas = {}
    # ---- side profile: per column the longest run is the fuselage (stores / gear hang below as their own runs)
    cols = np.arange(x0, x1 + 1); top = np.full(len(cols), np.nan); bot = np.full(len(cols), np.nan)
    for i, c in enumerate(cols):
        rr = _runs(S[:, c])
        if rr:
            while len(rr) > 1 and rr[-1][0] - rr[-2][1] < 0.03 * (y1 - y0): rr = rr[:-2] + [(rr[-2][0], rr[-1][1])]
            a, b = max(rr, key=lambda q: q[1] - q[0]); top[i] = sh.side_m(0, a)[1] + 0.5 * r.spx; bot[i] = sh.side_m(0, b)[1] - 0.5 * r.spx
    ok = ~np.isnan(top); zc = np.array([sh.side_m(c, 0)[0] for c in cols])[ok]; top = top[ok]; bot = bot[ok]; o = np.argsort(zc); zc, top, bot = zc[o], top[o], bot[o]
    n = len(zc); u = (zc - zc.min()) / max(np.ptp(zc), 1e-6)            # 0 = tail, 1 = nose
    if spec.get('hump_u'):                                                             # a nacelle / mast standing on the body in the side view: bridge the top line under it
        h0_, h1_ = spec['hump_u']; m_ = (u > h0_) & (u < h1_)
        if spec.get('lift_fan') and m_.any(): meas['fan'] = [float(zc[m_].min()), float(zc[m_].max()), float(top[m_].max())]   # fan housing: z range and top before the bridge
        if m_.any() and (u <= h0_).any() and (u >= h1_).any():
            i0_ = np.nonzero(u <= h0_)[0][-1]; i1_ = np.nonzero(u >= h1_)[0][0]; tb_ = np.interp(u[m_], [u[i0_], u[i1_]], [top[i0_], top[i1_]])
            if spec.get('hump_pods'):                                                   # engine nacelles on the rear body: what stands clear of the bridge is the pod's upper part
                ex_ = top[m_] - tb_; on_ = ex_ > 0.25 * max(ex_.max(), 1e-6); zz_ = zc[m_][on_]
                meas['hpod'] = [float(zz_.min()), float(zz_.max()), float(top[m_].max()), float(np.median(tb_[on_]))]
            top[m_] = tb_
    spine = np.median(top[(u > 0.3) & (u < 0.55)]); canopy = top[u > 0.45].max() if (u > 0.45).any() else spine
    cap = np.where(u > 0.45, canopy, spine + spec.get('spine_tol', 0.04) * (canopy - spine + 1e-6))
    yt = np.minimum(top, cap); yb = median_filter(bot, size=max(5, int(0.12 * n) | 1), mode='nearest'); yb = np.maximum(yb, bot)
    ends = np.clip(np.maximum((u - 0.82) / 0.1, (0.06 - u) / 0.05), 0, 1); yb = ends * np.maximum(median_filter(bot, size=5, mode='nearest'), yb - 0.1 * np.median(top - yb)) + (1 - ends) * yb   # chin guns / probes do not hang a blade   # nose / tail follow the real profile
    if spec.get('belly_env', False):                                                  # landing gear / stores merged into the belly: the belly is the upper envelope
        from scipy.ndimage import maximum_filter1d
        env = median_filter(maximum_filter1d(bot, size=max(5, int(spec.get('belly_win', 0.22) * n) | 1), mode='nearest'), size=max(5, int(0.06 * n) | 1), mode='nearest')
        mid_ = (u > spec.get('belly_u', (0.12, 0.88))[0]) & (u < spec.get('belly_u', (0.12, 0.88))[1]); yb[mid_] = np.maximum(yb[mid_], np.minimum(env[mid_], top[mid_] - 0.2 * np.median(top - bot)))
    if spec.get('belly_env', False) and spec.get('belly_u'): yb[mid_] = np.maximum(yb[mid_], np.minimum(env[mid_], top[mid_] - 0.2 * np.median(top - bot)))
    hmid = np.median((yt - yb)[(u > 0.3) & (u < 0.6)])
    if spec.get('fus_from_plan'):                                                     # gear / stores / nacelles swell the side and front views: the forward fuselage in plan sets the body
        T_ = sh.v['top']; Tm_ = T_['m']; pz, pw_ = [], []
        for c in range(T_['x0'], T_['x1'] + 1):
            rr = np.nonzero(Tm_[:, c])[0]
            if len(rr): z_, xa = sh.top_m(c, rr.min()); _, xb = sh.top_m(c, rr.max()); pz.append(z_); pw_.append(abs(xb - xa))
        pz = np.array(pz); pw_ = np.array(pw_); up_ = (pz - pz.min()) / max(np.ptp(pz), 1e-6); lo_, hi_ = spec.get('fus_plan_u', (0.62, 0.8))
        fw = float(np.median(pw_[(up_ > lo_) & (up_ < hi_)])); meas['fus_plan_w'] = round(fw, 3)
        hmid = min(hmid, spec['fus_from_plan'] * fw); spec = dict(spec, fus_wmax=min(spec.get('fus_wmax', 1.3), 0.58 * fw / max(hmid, 1e-6)), fus_wmax_rear=min(spec.get('fus_wmax_rear', 2.2), 0.62 * fw / max(hmid, 1e-6)))
    yb = np.maximum(yb, yt - spec.get('fus_hmax', 1.15) * hmid)                       # belly stores / gear do not deepen the fuselage
    yt = _blur(median_filter(yt, size=max(5, int(spec.get('yt_med', 0.05) * n) | 1), mode='nearest'), spec.get('yt_blur', 2.5)); yb = _blur(median_filter(yb, size=max(9, int(spec.get('yb_med', 0.0) * n) | 1), mode='nearest'), spec.get('yb_blur', 2.5))
    if spec.get('axis_straight') or spec.get('belly_env'): yb = np.minimum(yb, yt - 0.3 * hmid)   # the belly envelope can cross the capped top line at the tail: never an inside-out ring
    if spec.get('axis_straight'):                                                      # thin plan-based bodies hung from a sloping top line droop like a banana: straighten the body axis, keep its local shape
        c_ = 0.5 * (yt + yb); h_ = 0.5 * (yt - yb); w_ = (u > 0.15) & (u < 0.85); k_ = np.polyfit(u[w_], c_[w_], 1); cf_ = np.polyval(k_, u)
        a_ = float(spec['axis_straight']); hm_ = float(np.median(h_[w_])); c2_ = cf_ + np.clip(a_ * (c_ - cf_), -0.35 * hm_, 0.35 * hm_)
        yt, yb = c2_ + h_, c2_ - h_; meas['axis_shift_max'] = round(float(np.abs(c2_ - c_).max()), 3)
    # ---- front view: fuselage width = narrowest central run inside the fuselage height band
    F = sh.v['front']; Fm = F['m']; xc = int(round((F['x0'] + F['x1']) / 2)); yc_lo, yc_hi = np.median(yb), np.median(yt)
    widths = []
    for y in np.linspace(yc_lo + 0.2 * (yc_hi - yc_lo), yc_hi - 0.15 * (yc_hi - yc_lo), 12):
        row = int(round(sh.front_row(y)))
        if not (F['y0'] <= row <= F['y1']) or not Fm[row, xc]: continue
        a = xc; b = xc
        while a > 0 and Fm[row, a - 1]: a -= 1
        while b < Fm.shape[1] - 1 and Fm[row, b + 1]: b += 1
        widths.append((b - a + 1) * r.sf / 2)
    Wf = float(np.min(widths)) if widths else 0.5 * hmid
    Wf_raw = Wf
    Wf = float(np.clip(Wf, 0.35 * hmid, spec.get('fus_wmax', 1.3) * hmid))
    Wb = _band_width(sh, 'back', yc_lo, yc_hi, hmid) or Wf; Wb = float(np.clip(Wb, Wf, spec.get('fus_wmax_rear', 2.2) * hmid)); meas['fus_w_rear'] = round(Wb, 3)
    # ---- plan: half-width per station, capped at the fuselage half-width
    T = sh.v['top']; Tm = T['m']; tz = []; tw = []
    for c in range(T['x0'], T['x1'] + 1):
        rr = np.nonzero(Tm[:, c])[0]
        if len(rr):
            z_, xa = sh.top_m(c, rr.min()); _, xb = sh.top_m(c, rr.max()); tz.append(z_); tw.append(abs(xb - xa) / 2)
    tz = np.array(tz); tw = np.array(tw); o2 = np.argsort(tz); tz, tw = tz[o2], tw[o2]
    nz = spec.get('stations', 110); z0, z1 = max(zc.min(), tz.min()), min(zc.max(), tz.max()); uu = np.linspace(0, 1, nz)
    Z = z0 + (z1 - z0) * (0.6 * uu + 0.4 * (0.5 - 0.5 * np.cos(np.pi * uu)))
    YT = np.interp(Z, zc, yt); YB = np.interp(Z, zc, yb); HW = np.minimum(np.interp(Z, tz, tw), Wf + (Wb - Wf) * np.clip((0.55 - (Z - z0) / (z1 - z0)) / 0.25, 0, 1) * (1 if not r.fl else 1))
    HW = np.minimum(HW, 0.75 * (YT - YB) + 0.02 * L * (Z < z0 + 0.15 * (z1 - z0)))  # no flat-plate fuselage where the wing roots make the plan wide
    HW = _blur(median_filter(HW, size=max(7, int(spec.get('hw_med', 0.0) * len(HW)) | 1), mode='nearest'), spec.get('hw_blur', 1.5))
    # nose: ease to a point over the first few %; tail: keep the nozzle open-ish (rounded cap)
    dn = (Z - z0) / (z1 - z0); en = np.clip(dn / spec.get('nose_round', 0.03), 0, 1); en = 0.15 + 0.85 * np.sqrt(1 - (1 - en) ** 2)
    ln = (z1 - Z) / (z1 - z0); el = np.clip(ln / 0.015, 0, 1); el = 0.6 + 0.4 * np.sqrt(1 - (1 - el) ** 2)
    sc_ = np.where(Z < 0.5 * (z0 + z1), el, en) if not r.fl else np.where(Z > 0.5 * (z0 + z1), np.clip(((z1 - Z) / (z1 - z0)) / spec.get('nose_round', 0.03), 0, 1), 1.0)
    # (front_left sheets: nose at +Z) -> use one rule: nose = +Z end
    dnose = (z1 - Z) / (z1 - z0); dtail = (Z - z0) / (z1 - z0)
    e_n = np.sqrt(1 - (1 - np.clip(dnose / spec.get('nose_round', 0.03), 0, 1)) ** 2); e_t = np.sqrt(1 - (1 - np.clip(dtail / 0.015, 0, 1)) ** 2)
    sc_ = np.minimum(0.12 + 0.88 * e_n, 0.55 + 0.45 * e_t)
    YC = 0.5 * (YT + YB); HH = 0.5 * (YT - YB) * sc_; HW = HW * sc_
    wn = np.clip(1 - dnose / spec.get('nose_circ', 0.15), 0, 1) ** 0.7; gm = np.sqrt(np.maximum(HW * HH, 1e-9))   # nose cone: round, not a blade / beak
    HW = HW * (1 - wn) + wn * gm; HH = HH * (1 - wn) + wn * gm
    if spec.get('tail_taper'):                                                         # tailplanes / fin roots swell the last stations: the jet pipe narrows to the nozzle instead of a ball
        tt_ = float(spec['tail_taper']); m_ = dtail < tt_
        if m_.any() and (~m_).any():
            i_ = np.argmin(np.where(m_, np.inf, dtail)); f_ = 0.6 + 0.4 * np.clip(dtail / tt_, 0, 1)
            HW = np.where(m_, HW[i_] * f_, HW); HH = np.where(m_, HH[i_] * f_, HH); YC = np.where(m_, YC[i_], YC)   # a smooth cone to the nozzle
    for d_, lim_ in ((dnose, 0.07), (dtail, 0.04)):                     # the tip / tail cap keeps the centre line of the body just inside it
        m_ = d_ < lim_
        if m_.any() and (~m_).any(): ref = YC[~m_][np.argmin(d_[~m_])]; w_ = np.clip(1 - d_ / lim_, 0, 1); YC = YC * (1 - w_) + ref * w_
    meas['prof'] = [[round(float(a), 2) for a in (z, y, h, w)] for z, y, h, w in zip(Z[::6], YC[::6], HH[::6], HW[::6])]
    ns = spec.get('ring', 40); th = np.linspace(0, 2 * np.pi, ns, endpoint=False); pe = 2.0 / spec.get('superellipse', 2.6)
    cx_, sy_ = np.sign(np.cos(th)) * np.abs(np.cos(th)) ** pe, np.sign(np.sin(th)) * np.abs(np.sin(th)) ** pe
    Vf = []
    for z, yc, hh, hw in zip(Z, YC, HH, HW): Vf += [(hw * a, yc + hh * b, z) for a, b in zip(cx_, sy_)]
    Vf = np.array(Vf, float); Ff = []
    for i in range(nz - 1):
        for j in range(ns): a = i * ns + j; b = i * ns + (j + 1) % ns; Ff.append((a, b, b + ns, a + ns))
    c0 = len(Vf); Vf = np.vstack([Vf, Vf[:ns].mean(0), Vf[-ns:].mean(0)])
    for j in range(ns): Ff.append((c0, (j + 1) % ns, j, -1)); Ff.append((c0 + 1, (nz - 1) * ns + j, (nz - 1) * ns + (j + 1) % ns, -1))
    meshes = {'fus': (Vf, np.array(Ff, int))}
    # fuselage box (what the airframe hull gives up to the loft): the same stations, rectangular, a hair inside the loft's extents
    Vb = []
    for z, yt_, yb_, hw in zip(Z, YC + HH, YC - HH, HW): Vb += [(hw * 0.97, yt_ * 1.0 - 0.0, z), (-hw * 0.97, yt_, z), (-hw * 0.97, yb_, z), (hw * 0.97, yb_, z)]
    Vb = np.array(Vb, float); Fb = []
    for i in range(nz - 1):
        for j in range(4): a = i * 4 + j; b = i * 4 + (j + 1) % 4; Fb.append((a, b, b + 4, a + 4))
    Fb.append((3, 2, 1, 0)); k = (nz - 1) * 4; Fb.append((k, k + 1, k + 2, k + 3)); meshes['fusbox'] = (Vb, np.array(Fb, int))
    # ---- clean airframe (v3): wings / tailplanes from the plan, fins from side profile x back-view lines
    Fm = sh.v['front']['m']; F = sh.v['front']; BK = sh.v['back']; Bm = BK['m']
    pk = dict(slot='MAT_V01_hull_paint', paint='project', best_facing=True, min_dot=0.3, erode=3, second_min=0.6, thr=dict(side=0.3, top=0.3, under=0.3, front=0.3, back=0.3), hole_tolerant=True)
    parts = [dict(name='fuselage', base={'type': 'mesh', 'key': 'fus'}, smooth=50, slot='MAT_V01_hull_paint', paint='project', best_facing=True,
                  min_dot=0.5, erode=5, second_min=0.6, view_bias={'front': -0.3, 'back': -0.3, 'side': 0.05}, thr=dict(side=0.4, top=0.4, under=0.4, front=0.5, back=0.5), flat_from='side')]
    # dihedral: per front-view column outside the fuselage, centre of the run nearest the wing plane (tracked outward), fitted per side
    xs_f = np.array([sh.front_m(c, F['y0'])[0] for c in range(Fm.shape[1])]); xc = int(round((F['x0'] + F['x1']) / 2)); yw0 = float(np.median(YC) - 0.15 * hmid)
    fits = {}
    for side_ in (1, -1):
        prev = sh.front_row(yw0); pts = []
        for c in (range(xc, Fm.shape[1]) if side_ > 0 else range(xc, -1, -1)):
            if abs(xs_f[c]) < 1.05 * Wf: continue
            rr = _runs(Fm[:, c])
            if not rr: continue
            p, q = min(rr, key=lambda w: max(w[0] - prev, prev - w[1], 0))
            if max(p - prev, prev - q, 0) > max(0.25 * hmid / r.sf, 4) or (q - p) * r.sf > 0.5 * hmid: continue
            prev = 0.7 * prev + 0.3 * 0.5 * (p + q); pts.append((abs(xs_f[c]), sh.front_m(c, 0.5 * (p + q))[1]))
        if len(pts) > 8:
            pts = np.array(pts); A = np.c_[np.ones(len(pts)), pts[:, 0]]; cf = np.linalg.lstsq(A, pts[:, 1], rcond=None)[0]
            cf[1] = float(cf[1]) if abs(cf[1]) < spec.get('dih_max', 0.2) else 0.0; fits[side_] = cf          # an implausible slope means the tracker wandered: flat
    if not fits: fits = {1: np.array([yw0, 0.0]), -1: np.array([yw0, 0.0])}
    for s_ in (1, -1):
        if s_ not in fits: fits[s_] = fits[-s_]
    if spec.get('dihedral') is not None:                                               # blades whose front view the tracker cannot follow (steep anhedral): slope set by hand
        for s_ in (1, -1): fits[s_] = np.array([fits[s_][0], float(spec['dihedral'])])
    yw_root = 0.5 * (fits[1][0] + fits[-1][0] + Wf * (fits[1][1] + fits[-1][1]))
    yw_root = float(np.clip(yw_root, float(np.median(YB)) + 0.1 * hmid, float(np.median(YT)) - 0.1 * hmid))
    if spec.get('wing_y') is not None: yw_root = float(np.median(YB) + spec['wing_y'] * (np.median(YT) - np.median(YB)))   # high / low wing set by hand when the front view tracker is fooled
    for s_ in (1, -1): fits[s_][0] = yw_root - fits[s_][1] * Wf
    tilt = []
    if spec.get('tiltrotor'):                                                          # tilt-rotor: tall nacelles at the wing tips in the front view, rotors on top
        Fm2 = F['m'] > 0; colx = np.array([sh.front_m(c, 0)[0] for c in range(Fm2.shape[1])]); rowy = np.array([sh.front_m(0, q)[1] for q in range(Fm2.shape[0])])
        hgt = np.zeros(Fm2.shape[1]); lo_r = np.zeros(Fm2.shape[1], int); hi_r = np.zeros(Fm2.shape[1], int)
        for c in range(Fm2.shape[1]):
            rr = _runs(Fm2[:, c])
            if rr: a_, b_ = max(rr, key=lambda q: q[1] - q[0]); hgt[c] = (b_ - a_) * r.sf; lo_r[c], hi_r[c] = a_, b_
        for sd in (1, -1):
            sdm_ = (sd * colx > 1.6 * Wf); ok_ = sdm_ & (hgt > spec.get('tilt_h', 0.5) * (hgt[sdm_].max() if sdm_.any() else 1e9))
            rr = _runs(ok_)
            if not rr: continue
            a_, b_ = max(rr, key=lambda q: q[1] - q[0]); cs_ = np.arange(a_, b_ + 1)
            core = cs_[hgt[cs_] > spec.get('tilt_core', 0.6) * hgt[cs_].max()]; xc_ = float(np.mean(colx[core])); rad_ = 0.5 * float(np.ptp(colx[core]) + r.sf) * spec.get('tilt_rad', 0.9)
            ylo_ = float(np.median(rowy[hi_r[core]])); yhi_ = float(np.median(rowy[lo_r[core]])); ylo_ = max(ylo_, yhi_ - spec.get('tilt_len', 3.2) * 2 * rad_)
            top_rows = rowy > yhi_ - 0.08 * (yhi_ - ylo_); yy_, xx_ = np.nonzero(Fm2 & top_rows[:, None] & (sd * colx > Wf)[None, :])
            rb_ = float(np.max(np.abs(colx[xx_] - xc_))) if len(xx_) else 2 * rad_
            tilt.append(dict(sd=sd, xc=abs(xc_), rad=rad_, ylo=ylo_, yhi=yhi_, rb=float(np.clip(rb_, 1.5 * rad_, 0.9 * (abs(xc_) - Wf)))))
        if len(tilt) == 2: xa_ = 0.5 * (tilt[0]['xc'] + tilt[1]['xc']); rb2_ = max(d_['rb'] for d_ in tilt); ra_ = 0.5 * (tilt[0]['rad'] + tilt[1]['rad']); [d_.update(xc=xa_, rb=rb2_, rad=ra_, ylo=min(e_['ylo'] for e_ in tilt), yhi=max(e_['yhi'] for e_ in tilt)) for d_ in tilt]
        if len(tilt) == 2: tilt = tilt[:1]   # one pair, mirrored
        meas['tilt'] = [{k_: round(float(v_), 2) for k_, v_ in d_.items()} for d_ in tilt]
    # plan pieces outside the fuselage
    T = sh.v['top']; Tm = T['m'].copy(); H_, W_ = Tm.shape; ys_, xs_ = np.nonzero(Tm)
    zz = np.array([sh.top_m(u, 0)[0] for u in range(W_)]); xx = np.array([sh.top_m(T['x0'], v)[1] for v in range(H_)])
    HWp = np.interp(zz, Z, HW, left=0, right=0)
    if spec.get('booms_plan') or spec.get('unfill'): Tm = _unfill(sh, T, Tm, spec)
    if spec.get('wing_band'):                                                          # plan-based thin bodies: cut the wings off at the plan's own fuselage edge, about the plan body's mid line
        mids_ = [0.5 * (xx[np.nonzero(Tm[:, c])[0]].min() + xx[np.nonzero(Tm[:, c])[0]].max()) for c in range(W_) if Tm[:, c].any() and np.ptp(xx[np.nonzero(Tm[:, c])[0]]) < 1.5 * meas.get('fus_plan_w', 2 * Wf)]
        if mids_: xx = xx - float(np.median(mids_)); meas['plan_mid'] = round(float(np.median(mids_)), 3)
        HWp = np.interp(zz, Z, HW, left=HW[0], right=HW[-1]); HWp = np.maximum(HWp, float(spec['wing_band']) * 0.5 * meas.get('fus_plan_w', 2 * Wf) / 0.8)
    out = Tm & (np.abs(xx)[:, None] > 0.8 * HWp[None, :]); out = cv2.morphologyEx(out.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    ks = max(int(0.035 * span_px(Tm)), 5); out = cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((ks, 1), np.uint8))   # stores / pylons: narrow across the span
    if tilt: out[np.abs(xx) > min(d_['xc'] - 0.9 * d_['rad'] for d_ in tilt), :] = 0     # nacelles and rotor discs are their own parts
    if spec.get('wing_cut_strips'): cnt_ = out.sum(0); out[:, cnt_ < spec['wing_cut_strips'] * cnt_.max()] = 0   # boom strips joining wing and tailplane: cut so the tailplane is its own piece
    span = max(np.ptp(xx[ys_]), 1e-6); tot = out.sum(); wings = []
    if spec.get('wing_dump'): cv2.imwrite('/tmp/wingdump_%s.png' % spec.get('_id', 'x'), np.dstack([Tm.astype(np.uint8) * 120, out.astype(np.uint8) * 255, (np.abs(xx)[:, None] < 0.05 * np.ones((1, W_))).astype(np.uint8) * 255]))
    n_, lb, st, _ = cv2.connectedComponentsWithStats(out, 8)
    for i in range(1, n_):
        meas.setdefault('wing_all', []).append([int(st[i, 4]), int(st[i, 3]), round(float(st[i, 3] * r.st / span), 2)])
        if st[i, 4] < spec.get('wing_min', 0.04) * max(tot, 1): continue
        w_m = st[i, 3] * r.st                                        # extent across the span (m)
        if w_m < 0.06 * span: continue                               # a thin strip along the body is a canted fin's plan or a strake
        pm = cv2.morphologyEx(cv2.morphologyEx((lb == i).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8)), cv2.MORPH_OPEN, np.ones((spec.get('wing_open', 7),) * 2, np.uint8)) > 0
        if spec.get('wing_fill_body', True):                         # run the plate in to the centre line so it roots inside the fuselage
            rows_ = np.nonzero(pm.any(1))[0]; ctr = int(round(np.interp(0.0, xx[::-1], np.arange(H_)[::-1]))) if xx[0] > xx[-1] else int(round(np.interp(0.0, xx, np.arange(H_))))
            for c in np.nonzero(pm.any(0))[0]:
                rr = np.nonzero(pm[:, c])[0]; lo, hi = rr.min(), rr.max()
                if abs(ctr - lo) < abs(ctr - hi): pm[min(ctr, lo):lo + 1, c] = True
                else: pm[hi:max(ctr, hi) + 1, c] = True
        P = _poly(pm, spec.get('wing_eps', 3.0))
        if P is None: continue
        zx = [sh.top_m(u, v) for u, v in P]; side_ = 1 if np.mean([x for _, x in zx]) > 0 else -1; cf = fits[side_]
        zmid = np.mean([z for z, _ in zx]); is_tail = (zmid - z0) / (z1 - z0) < 0.3 if not r.fl else (zmid - z0) / (z1 - z0) < 0.3
        dy = 0.0
        if is_tail:                                                   # tailplane: at the side-view thin band height near the tail, else the wing height
            dy = spec.get('tail_dy', 0.0) * hmid
            meas['tail_xmax'] = max(meas.get('tail_xmax', 0.0), float(np.max(np.abs([x for _, x in zx]))))
        tw_ = spec.get('wing_t', 0.045) * hmid * (0.7 if is_tail else 1.0)
        V_, F_ = _slab([(z, x) for z, x in zx], lambda z, x, o, cf=cf, dy=dy: (x, cf[0] + cf[1] * abs(x) + dy + o, z), tw_)
        meas.setdefault('wing_poly', []).append([[round(float(z), 1), round(float(x), 1)] for z, x in zx])
        meas.setdefault('wing_dbg', []).append([round(float(zmid), 1), round(float(np.mean([x for _, x in zx])), 1), int(st[i, 4]), bool(is_tail)])
        k = 'wing%d' % len(wings); meshes[k] = (V_, F_); wings.append(k)
        parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, bevel=dict(w=0.25 * tw_, seg=1, angle=35), **pk))
        if spec.get('xwing') and not is_tail:                         # X-wing: the plan piece holds two lobes (upper and lower panel): split at the notch between them
            ext = np.array([np.ptp(np.nonzero(pm[:, c])[0]) if pm[:, c].any() else 0 for c in range(pm.shape[1])], float); cs_ = np.nonzero(ext > 0)[0]
            ca, cb = cs_.min(), cs_.max(); mid = np.arange(ca + int(0.3 * (cb - ca)), ca + int(0.7 * (cb - ca)) + 1); cut = int(mid[np.argmin(ext[mid])])
            lobes = []
            for sl_, (c0_, c1_) in ((1, (0, cut)), (-1, (cut, pm.shape[1]))):
                pm2 = pm.copy(); pm2[:, :c0_] = False; pm2[:, c1_:] = False; P2_ = _poly(pm2, spec.get('wing_eps', 3.0))
                if P2_ is not None: lobes.append((sl_, [sh.top_m(u, v) for u, v in P2_]))
            for j_, (sl_, zx2) in enumerate(lobes):
                kk = k if j_ == 0 else 'wing%d' % len(wings)
                meshes[kk] = _slab([(z, x) for z, x in zx2], lambda z, x, o, sl=sl_ * spec['xwing']: (x, yw_root + sl * max(abs(x) - Wf, 0.0) + o, z), tw_)
                if j_: wings.append(kk); parts.append(dict(name=kk, base={'type': 'mesh', 'key': kk}, bevel=dict(w=0.25 * tw_, seg=1, angle=35), **pk))
    # ---- pods (engine nacelles, drop tanks, stores): round blobs in the front view outside the fuselage; length from the under view
    pods = []
    if spec.get('pods', True):
        Fo = cv2.morphologyEx(Fm.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); nc_ = Fo.shape[1]
        if spec.get('pod_dump'): cv2.imwrite('/tmp/podfront_%s.png' % sh.vid, Fo * 255)
        colh = np.zeros(nc_); colt = np.full(nc_, np.nan); colb = np.full(nc_, np.nan)
        for c in range(nc_):
            if abs(xs_f[c]) < spec.get('pod_xmin', 1.08) * max(Wf, Wf_raw): continue
            rr = _runs(Fo[:, c])
            if not rr: continue
            a, b = max(rr, key=lambda w: w[1] - w[0]); colh[c] = (b - a + 1) * r.sf; colt[c] = sh.front_m(0, a)[1]; colb[c] = sh.front_m(0, b)[1]
        base_ = np.percentile(colh[colh > 0], 15) if (colh > 0).sum() > 5 else 0.0      # the wing band seen end-on
        meas['pod_thr'] = [round(float(base_), 2), round(float(max(spec.get('pod_hmin', 0.16) * hmid, 4 * spec.get('wing_t', 0.045) * hmid, spec.get('pod_base', 1.7) * base_)), 2), round(float(max(Wf, Wf_raw)), 2)]
        isp = colh > max(spec.get('pod_hmin', 0.16) * hmid, 4 * spec.get('wing_t', 0.045) * hmid, spec.get('pod_base', 1.7) * base_); cand = []
        segs = []
        for a, b in _runs(isp):                                                       # split where the end-on height jumps (pod against a body side / skirt)
            cuts = [c for c in range(a, b) if abs(colh[c + 1] - colh[c]) > 0.35 * max(colh[c], colh[c + 1])]; s0 = a
            for c in cuts: segs.append((s0, c)); s0 = c + 1
            segs.append((s0, b))
        for a, b in segs:
            w = (b - a + 1) * r.sf
            if w < spec.get('pod_dmin', 0.08) * hmid: continue
            x_ = float(np.mean(xs_f[a:b + 1])); top_ = float(np.nanmedian(colt[a:b + 1])); bot_ = float(np.nanmedian(colb[a:b + 1])); h_ = top_ - bot_
            if (a > 0 and colh[a - 1] == 0 and abs(xs_f[a]) < abs(x_)) or (b + 1 < nc_ and colh[b + 1] == 0 and abs(xs_f[b]) < abs(x_)): continue   # runs against the fuselage cut-off: body side, not a pod
            if not (0.6 < h_ / w < spec.get('pod_hw', 2.6)): continue                 # gear legs / fins: tall and thin
            sd = 1 if x_ > 0 else -1; yw_ = fits[sd][0] + fits[sd][1] * abs(x_); d = min(w, h_)
            yc_ = (bot_ + d / 2) if (yw_ - bot_) > (top_ - yw_) else (top_ - d / 2)
            if spec.get('pod_top'): yc_ = top_ - d / 2                                # nacelles carried high on the rear body (stores / wing hang below them in the same column)
            if spec.get('pod_on_wing') and bot_ < yw_ < top_: yc_ = max(bot_ + d / 2, min(top_ - d / 2, yw_))   # nacelle threaded on the wing (gear legs below do not pull it down)
            cand.append([abs(x_), yc_, d, sd])
            meas.setdefault('pod_dbg2', []).append([round(float(q), 2) for q in (x_, top_, bot_, yw_, w, h_)])
        used = set()
        for i, p_ in enumerate(cand):                                                 # pair across the centre line (else mirror)
            if i in used: continue
            j = next((j for j, q in enumerate(cand) if j not in used and j != i and q[3] != p_[3] and abs(q[0] - p_[0]) < 0.6 * max(p_[2], q[2])), None)
            if j is not None: used.add(j); p_ = [0.5 * (p_[0] + cand[j][0]), 0.5 * (p_[1] + cand[j][1]), 0.5 * (p_[2] + cand[j][2]), 1]
            used.add(i); pods.append(p_)
        pods = sorted(pods, key=lambda q: -q[2])[:spec.get('pod_max', 3)]
        U = sh.v['under']; Um = U['m'] > 0; zz_u = np.array([sh.top_m(u, 0, 'under')[0] for u in range(Um.shape[1])]); xx_u = np.array([sh.top_m(U['x0'], v, 'under')[1] for v in range(Um.shape[0])])
        for k_, (ax, yc_, d, _) in enumerate(pods):
            rows_ = np.abs(np.abs(xx_u) - ax) < 0.3 * d
            if not rows_.any(): continue
            cov = Um[rows_].mean(0) > 0.5; rr = _runs(cov)
            if not rr: continue
            rr_f = rr if spec.get('pod_boom') else [w for w in rr if (0.5 * (zz_u[w[0]] + zz_u[w[1]]) - z0) / (z1 - z0) > 0.3] or rr   # tailplanes share the row: keep the runs ahead of the tail
            a, b = max(rr_f, key=lambda w: w[1] - w[0]); za, zb = sorted((zz_u[a], zz_u[b])); lp = min(zb - za, spec.get('pod_len', 4.0) * d)
            za = zb - lp
            for sd in (1, -1):
                k = 'pod%d%s' % (k_, 'r' if sd > 0 else 'l'); meshes[k] = _pod(sd * ax, yc_, za, zb, 0.5 * d, boom=spec.get('pod_boom', 0.0))
                parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=40, **pk))
    if spec.get('booms_plan'):                                                         # twin-boom craft: in plan the booms are long narrow strips either side of the body behind the wing
        uz_ = (zz - z0) / max(z1 - z0, 1e-6); cand_ = []
        if spec.get('wing_dump'): cv2.imwrite('/tmp/boomdump.png', Tm * 255)
        lo_b, hi_b = spec.get('boom_u', (0.12, 0.4))
        for c in np.nonzero((uz_ > lo_b) & (uz_ < hi_b))[0]:
            for p, q in _runs(Tm[:, c] > 0):
                xm_ = 0.5 * (xx[p] + xx[q]); wd_ = abs(xx[q] - xx[p])
                if abs(xm_) > 1.3 * max(HWp[c], 1e-6) + 0.5 * wd_ and wd_ < 0.12 * span: cand_.append((abs(xm_), wd_))
        meas['boom_cand'] = len(cand_)
        if len(cand_) > 5:
            cand_ = np.array(cand_); xb_ = float(np.median(cand_[:, 0])); wb_ = float(np.median(cand_[:, 1]))
            rows_b = np.abs(np.abs(xx) - xb_) < 0.25 * wb_
            cov_ = (Tm[rows_b] > 0).mean(0) > 0.5; rr_b = _runs(cov_)
            cmid = int(np.nonzero((uz_ > lo_b) & (uz_ < hi_b))[0].mean())
            rr_b = [w for w in rr_b if w[0] - 3 <= cmid <= w[1] + 3] or rr_b
            a_, b_ = max(rr_b, key=lambda w: w[1] - w[0]); za_, zb_ = sorted((zz[a_], zz[b_]))
            wcol = np.array([np.ptp(xx[np.nonzero(Tm[:, c] > 0)[0][np.abs(np.abs(xx[np.nonzero(Tm[:, c] > 0)[0]]) - xb_) < 1.5 * wb_]]) if (np.abs(np.abs(xx[np.nonzero(Tm[:, c] > 0)[0]]) - xb_) < 1.5 * wb_).sum() > 1 else 0 for c in range(min(a_, b_), max(a_, b_) + 1)])
            rad_n = float(np.clip(0.5 * np.percentile(wcol, 90), 0.5 * wb_, 1.6 * wb_)); frac = float(spec.get('boom_frac', 0.4))
            ybm = yw_root + spec.get('boom_dy', 0.0) * rad_n; meas['boom_xb'] = xb_; meas['boom_top'] = float(ybm + 0.4 * rad_n)
            for sd in (1, -1):
                k = 'boom%s' % ('r' if sd > 0 else 'l'); meshes[k] = _pod(sd * xb_, ybm, za_, zb_, rad_n, nl=24, boom=frac)
                parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=40, **pk))
            meas['booms'] = [round(xb_, 2), round(wb_, 2), round(rad_n, 2), round(float(za_), 2), round(float(zb_), 2)]
    if tilt:
        T3 = sh.v['top']; Tm3 = T3['m'] > 0; zz3 = np.array([sh.top_m(u, 0)[0] for u in range(Tm3.shape[1])]); xx3 = np.array([sh.top_m(T3['x0'], v)[1] for v in range(Tm3.shape[0])])
        for d_ in tilt:
            rows3 = np.abs(np.abs(xx3) - d_['xc']) < 0.5 * d_['rad']; cols3 = np.nonzero(Tm3[rows3].any(0))[0]
            zc_ = float(np.median(zz3[cols3])) if len(cols3) else 0.5 * (z0 + z1); d_['zc'] = zc_
            for sd in (1, -1):
                x_ = sd * d_['xc']; Vp, Fp = _pod(0.0, 0.0, d_['ylo'], d_['yhi'], d_['rad'])
                Vp = np.c_[x_ + Vp[:, 0], Vp[:, 2], zc_ + Vp[:, 1]]; k = 'nac%s' % ('r' if sd > 0 else 'l'); meshes[k] = (Vp, Fp)
                parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=40, **pk))
                yb_ = d_['yhi'] + 0.05 * d_['rad']
                for j_ in range(3):
                    k = 'blade%s%d' % ('r' if sd > 0 else 'l', j_); meshes[k] = _blade(x_, yb_, zc_, np.pi / 2 + j_ * 2 * np.pi / 3 + (0.3 if sd > 0 else -0.3), 0.15 * d_['rad'], d_['rb'], 0.14 * d_['rb'], 0.03 * d_['rb'])
                    parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, **pk))
        meas['tilt'] = [{k_: round(float(v_), 2) for k_, v_ in d_.items()} for d_ in tilt]
    if spec.get('lift_fan') and meas.get('fan'):                                       # lift fan housing on the spine: a short drum, domed top
        fz0, fz1, ftop = meas['fan']; rf = 0.5 * (fz1 - fz0) * spec.get('fan_r', 0.9); zf = 0.5 * (fz0 + fz1); ybase = float(np.interp(zf, Z, YC + HH)) - 0.25 * rf * 0.5
        Vp, Fp = _pod(0.0, 0.0, ybase - 0.1 * rf, max(ftop, ybase + 0.2 * rf), rf, nl=8); meshes['fan'] = (np.c_[Vp[:, 0], Vp[:, 2], zf + Vp[:, 1]], Fp)
        parts.append(dict(name='fan', base={'type': 'mesh', 'key': 'fan'}, smooth=40, **pk)); meas['fan_r'] = round(rf, 2)
    if spec.get('hump_pods') and meas.get('hpod'):                                      # nacelles beside the rear spine (side-view hump): diameter from how far they stand clear of the body top
        za_, zb_, pt_, tb_ = meas['hpod']; d_ = float(np.clip(spec.get('hpod_k', 1.7) * (pt_ - tb_), 0.25 * hmid, 0.9 * hmid)); zm_ = 0.5 * (za_ + zb_)
        hw_ = float(np.interp(zm_, Z, HW)); ax_ = hw_ + spec.get('hpod_x', 0.35) * d_; yc_ = pt_ - 0.5 * d_
        for sd in (1, -1):
            k = 'hpod%s' % ('r' if sd > 0 else 'l'); meshes[k] = _pod(sd * ax_, yc_, za_, zb_, 0.5 * d_, boom=0.0)
            parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=40, **pk))
        pods.append([ax_, yc_, d_, 1])
    meas['pods'] = [[round(float(v_), 2) for v_ in q[:3]] for q in pods]
    # fins: back-view mask above the fuselage top at the tail; one line per connected piece
    ytail = float(np.max(YT[(Z - z0) / (z1 - z0) < 0.35])) if ((Z - z0) / (z1 - z0) < 0.35).any() else float(np.median(YT))
    finviews = []
    for vw, M_ in (('back', Bm), ('front', Fm)):
        rows_ = np.arange(M_.shape[0]); yrow = np.array([sh.front_m(0, q, vw)[1] for q in rows_]); A_ = M_.copy(); A_[yrow < ytail + 0.05 * hmid, :] = 0
        V_ = sh.v[vw]; xcv = int(round((V_['x0'] + V_['x1']) / 2)); sc = r.sf if vw == 'front' else r.sb
        for row in range(A_.shape[0]):                               # wide runs above the tail top are a hump / canopy, not fins
            for p, q in _runs(A_[row]):
                if (q - p + 1) * sc > spec.get('fin_wmax', 0.35) * hmid: A_[row, p:q + 1] = 0
        A_ = cv2.morphologyEx(A_, cv2.MORPH_OPEN, np.ones((3, 1), np.uint8))
        if spec.get('fin_dump'): meas.setdefault('fin_dbg', []).append([vw, round(ytail, 2), round(float(hmid), 2), round(float(yrow[np.nonzero(M_.any(1))[0]].max()), 2), round(float(np.median(YT)), 2)])
        if spec.get('fin_dump'): cv2.imwrite('/tmp/fin_%s_%s.png' % (sh.vid, vw), np.vstack([M_ * 255, A_ * 255]).astype(np.uint8))
        n2, l2, s2, _ = cv2.connectedComponentsWithStats(A_, 8); fl = []
        for i in range(1, n2):
            if s2[i, 3] * sc < 0.15 * hmid or s2[i, 4] < 20: continue
            yy_, xx_ = np.nonzero(l2 == i); pts = np.array([sh.front_m(u, v, vw) for u, v in zip(xx_, yy_)])
            A2 = np.c_[np.ones(len(pts)), pts[:, 1]]; cf2 = np.linalg.lstsq(A2, pts[:, 0], rcond=None)[0]
            wid = np.median([(q - p + 1) * sc for row in np.unique(yy_) for p, q in _runs(l2[row] == i)])
            fl.append((cf2, float(wid), float(pts[:, 1].max())))
        finviews.append(fl)
    fins = finviews[0] if finviews[0] else finviews[1]
    if spec.get('fin_view') == 'front' and finviews[1]: fins = finviews[1]
    if not fins: fins = [(np.array([0.0, 0.0]), 0.05 * hmid, float(np.median(YT)) + hmid)]
    if len(fins) > spec.get('fin_max', 2): fins = sorted(fins, key=lambda f: -f[2])[:spec.get('fin_max', 2)]
    if spec.get('fin_tips'):                                                           # twin fins canted outward: the back view loses the grey blades but keeps the tips (bumps on the
        M_ = Bm if spec.get('fin_tips') != 'front' else Fm; vw = 'back' if spec.get('fin_tips') != 'front' else 'front'   # top outline either side of the centre); root on the spine at fin_root x body half-width
        cols_ = np.nonzero(M_.any(0))[0]; topr = np.array([np.nonzero(M_[:, c])[0].min() for c in cols_]); xs_t = np.array([sh.front_m(c, 0, vw)[0] for c in cols_]); ys_t = np.array([sh.front_m(0, q, vw)[1] for q in topr])
        from scipy.signal import find_peaks
        wv_ = np.ptp(xs_t); pk_, _ = find_peaks(-topr.astype(float), prominence=spec.get('fin_prom', 3)); tips = []
        for sd in (1, -1):                                                           # highest top-outline peak each side, off the centre line, inside the wing tips
            c_ = [i for i in pk_ if 0.1 * wv_ < sd * xs_t[i] < 0.33 * wv_]
            if c_:
                i_ = min(c_, key=lambda i: topr[i]); bw_ = (sd * xs_t > 0) & (sd * xs_t < sd * xs_t[i_]); j_ = int(np.nonzero(bw_)[0][np.argmin(ys_t[bw_])]) if bw_.any() else i_   # the valley inboard of the tip = fin root
                tips.append((abs(float(xs_t[i_])), float(ys_t[i_] - ys_t[j_])))                 # tip x, tip height over the body shoulder (back view's own scale)
        if len(tips) == 2:
            xt_ = float(np.mean([q[0] for q in tips])); w0_ = 0.05 * hmid; meas['fin_tip_x'] = round(xt_, 2); meas['fin_tip_dy'] = round(max(float(np.mean([q[1] for q in tips])), 0.2 * hmid), 2)
            fins = [(np.array([sd * xt_, 0.0]), w0_, float(spine) + hmid) for sd in (1, -1)]; spec = dict(spec, fin_center=False)
    if spec.get('fin_x_tail') and meas.get('tail_xmax'): w0_ = fins[0][1]; yt0_ = max(f[2] for f in fins); fins = [(np.array([sd * spec['fin_x_tail'] * meas['tail_xmax'], 0.0]), w0_, yt0_) for sd in (1, -1)]   # end-plate fins at the tailplane tips (plan)
    if spec.get('boom_fins') and meas.get('boom_xb'): w0_ = fins[0][1]; yt0_ = max(f[2] for f in fins); fins = [(np.array([sd * meas['boom_xb'], 0.0]), w0_, yt0_) for sd in (1, -1)]; spec = dict(spec, fin_center=False)   # twin booms: a fin on each boom
    # side profile above the tail top, rear half of the craft (no canopy)
    S2 = S.copy(); rows_s = np.arange(S2.shape[0]); ys2 = np.array([sh.side_m(x0, q)[1] for q in rows_s]); S2[ys2 < ytail - 0.12 * hmid, :] = 0
    zs2 = np.array([sh.side_m(c, 0)[0] for c in range(S2.shape[1])]); S2[:, (zs2 - z0) / (z1 - z0) > 0.5] = 0
    if spec.get('hump_u') and spec.get('hump_nofin', True): S2[:, ((zs2 - z0) / (z1 - z0) > spec['hump_u'][0] - 0.05) & ((zs2 - z0) / (z1 - z0) < spec['hump_u'][1] + 0.05)] = 0   # the nacelle is not a fin
    S2 = cv2.morphologyEx(S2, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    hcol = np.array([((ys2 > ytail + 0.25 * hmid)[:, None] & (S2[:, [c]] > 0)).any() for c in range(S2.shape[1])])   # fin columns: tall above the tail
    if hcol.any():
        cc = np.nonzero(hcol)[0]; rr_ = _runs(hcol); a_, b_ = max(rr_, key=lambda w: w[1] - w[0]); pad = int(0.25 * (b_ - a_)) + 2
        S2[:, :max(a_ - pad, 0)] = 0; S2[:, b_ + pad + 1:] = 0
    n3, l3, s3, _ = cv2.connectedComponentsWithStats(S2, 8)
    if n3 > 1:
        pc = (l3 == 1 + int(np.argmax(s3[1:, 4]))).astype(np.uint8); cs_, _ = cv2.findContours(pc, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        hullp = cv2.convexHull(max(cs_, key=cv2.contourArea)); Pf = cv2.approxPolyDP(hullp, spec.get('fin_eps', 1.6), True)[:, 0, :].astype(float)   # fins are near-trapezoids
        if Pf is not None:
            zy = [sh.side_m(u, v) for u, v in Pf]
            if spec.get('boom_fins') and meas.get('boom_top') is not None:      # fins on the booms: stretch the side-view fin down onto the boom top (keep its tip)
                ys_f = np.array([y for _, y in zy]); yt_f, yb_f = ys_f.max(), ys_f.min(); bt_ = min(meas['boom_top'], yb_f)
                zy = [(z, yt_f - (yt_f - y) * (yt_f - bt_) / max(yt_f - yb_f, 1e-6)) for z, y in zy]
            for i, (cf2, wid, ytop) in enumerate(fins):
                t_ = float(np.clip(wid, 0.03 * hmid, 0.09 * hmid)); b_ = float(np.clip(cf2[1], -0.7, 0.7))
                if spec.get('fin_center'): cf2 = np.array([0.0, 0.0]); b_ = 0.0
                zy_i = zy
                if meas.get('fin_tip_x') and spec.get('fin_tips'):                # canted pair: root on the spine at fin_root x half-width, tip (side-profile top) out at the back-view peak
                    sd_ = 1.0 if cf2[0] > 0 else -1.0; yr_ = float(spine); xr_ = spec.get('fin_root', 0.6) * Wf
                    ys_f = np.array([y for _, y in zy]); yb_f, yt_f = ys_f.min(), ys_f.max(); yt_s = yr_ + (meas['fin_tip_x'] - xr_) / np.tan(np.radians(spec['fin_cant_deg'])) if spec.get('fin_cant_deg') else yr_ + meas['fin_tip_dy']   # perspective back views squash the fin: a set cant gives its height from the tip's x
                    zy_i = [(z, yb_f + (y - yb_f) * (yt_s - yb_f) / max(yt_f - yb_f, 1e-6)) for z, y in zy]   # side-profile shape, back-view height
                    b_ = sd_ * float(np.clip((meas['fin_tip_x'] - xr_) / max(yt_s - yr_, 1e-3), 0.0, 1.2)); cf2 = np.array([sd_ * xr_ - b_ * yr_, b_]); meas.setdefault('fin_b', []).append(round(b_, 2))
                if spec.get('fin_to_tail') and abs(cf2[0]) > 1.2 * Wf:          # end-plate fins on the tailplane tips: stretch them down onto the tailplane
                    ty_ = yw_root + spec.get('tail_dy', 0.0) * hmid; ys_f = np.array([y for _, y in zy]); yt_f, yb_f = ys_f.max(), ys_f.min(); bt_ = min(ty_, yb_f)
                    zy_i = [(z, yt_f - (yt_f - y) * (yt_f - bt_) / max(yt_f - yb_f, 1e-6)) for z, y in zy]
                k = 'fin%d' % i; meshes[k] = _slab(zy_i, lambda z, y, o, cf2=cf2, b_=b_: (cf2[0] + b_ * y + o, y, z), t_)
                parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, bevel=dict(w=0.25 * t_, seg=1, angle=35), **pk))
    meas.update(wings=len(wings), fins=len(fins), fin_cant=[round(float(f[0][1]), 2) for f in fins], dihedral=[round(float(fits[s][1]), 3) for s in (1, -1)])
    meas.update(fus_w=round(Wf, 3), fus_h=round(float(hmid), 3), spine=round(float(spine), 3), canopy=round(float(canopy), 3), stations=nz)
    import json; json.dump(meas, open('/tmp/jet3_meas_%s.json' % sh.vid, 'w'), default=lambda o: o.tolist() if hasattr(o, 'tolist') else str(o))
    return parts, meshes, meas

def refine(sh, spec, parts, P, P3, view_of, UV, atlas, slots, meas):
    """canopy glass: fuselage faces above the spine, dark and cool in the sheet"""
    AH, AW = atlas.shape[:2]; fi = [i for i, p in enumerate(parts) if p['name'] == 'fuselage'][0]
    sel = np.nonzero((P == fi) & (view_of >= 0))[0]
    if not len(sel): return
    uv = UV[sel].mean(1); col = cv2.GaussianBlur(atlas, (0, 0), 1.5)[np.clip((uv[:, 1] * AH).astype(int), 0, AH - 1), np.clip((uv[:, 0] * AW).astype(int), 0, AW - 1)]
    hsv = cv2.cvtColor(col.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(float)
    y = P3[sel].mean(1)[:, 1]; pv = np.median(hsv[:, 2])
    glass = (y > meas['spine'] - 0.1 * meas['fus_h']) & (hsv[:, 2] < spec.get('glass_v', min(90, 0.55 * pv)))
    slots[sel[glass]] = 'MAT_V02_glass'; meas['glass_tris'] = int(glass.sum())
