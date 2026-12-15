"""Jet / fighter template (also space fighters). Measurements from the sheet:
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

def parts(sh, spec):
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
    spine = np.median(top[(u > 0.3) & (u < 0.55)]); canopy = top[u > 0.45].max() if (u > 0.45).any() else spine
    cap = np.where(u > 0.45, canopy, spine + spec.get('spine_tol', 0.04) * (canopy - spine + 1e-6))
    yt = np.minimum(top, cap); yb = median_filter(bot, size=max(5, int(0.12 * n) | 1), mode='nearest'); yb = np.maximum(yb, bot)
    hmid = np.median((yt - yb)[(u > 0.3) & (u < 0.6)])
    yb = np.maximum(yb, yt - spec.get('fus_hmax', 1.15) * hmid)                       # belly stores / gear do not deepen the fuselage
    yt = _blur(median_filter(yt, size=5, mode='nearest'), 1.5); yb = _blur(yb, 2.0)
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
    Wf = float(np.clip(Wf, 0.35 * hmid, spec.get('fus_wmax', 1.3) * hmid))
    # ---- plan: half-width per station, capped at the fuselage half-width
    T = sh.v['top']; Tm = T['m']; tz = []; tw = []
    for c in range(T['x0'], T['x1'] + 1):
        rr = np.nonzero(Tm[:, c])[0]
        if len(rr):
            z_, xa = sh.top_m(c, rr.min()); _, xb = sh.top_m(c, rr.max()); tz.append(z_); tw.append(abs(xb - xa) / 2)
    tz = np.array(tz); tw = np.array(tw); o2 = np.argsort(tz); tz, tw = tz[o2], tw[o2]
    nz = spec.get('stations', 110); z0, z1 = max(zc.min(), tz.min()), min(zc.max(), tz.max()); uu = np.linspace(0, 1, nz)
    Z = z0 + (z1 - z0) * (0.6 * uu + 0.4 * (0.5 - 0.5 * np.cos(np.pi * uu)))
    YT = np.interp(Z, zc, yt); YB = np.interp(Z, zc, yb); HW = np.minimum(np.interp(Z, tz, tw), Wf)
    HW = np.minimum(HW, 0.75 * (YT - YB) + 0.02 * L * (Z < z0 + 0.15 * (z1 - z0)))  # no flat-plate fuselage where the wing roots make the plan wide
    HW = _blur(median_filter(HW, size=7, mode='nearest'), 1.5)
    # nose: ease to a point over the first few %; tail: keep the nozzle open-ish (rounded cap)
    dn = (Z - z0) / (z1 - z0); en = np.clip(dn / spec.get('nose_round', 0.03), 0, 1); en = 0.15 + 0.85 * np.sqrt(1 - (1 - en) ** 2)
    ln = (z1 - Z) / (z1 - z0); el = np.clip(ln / 0.015, 0, 1); el = 0.6 + 0.4 * np.sqrt(1 - (1 - el) ** 2)
    sc_ = np.where(Z < 0.5 * (z0 + z1), el, en) if not r.fl else np.where(Z > 0.5 * (z0 + z1), np.clip(((z1 - Z) / (z1 - z0)) / spec.get('nose_round', 0.03), 0, 1), 1.0)
    # (front_left sheets: nose at +Z) -> use one rule: nose = +Z end
    dnose = (z1 - Z) / (z1 - z0); dtail = (Z - z0) / (z1 - z0)
    e_n = np.sqrt(1 - (1 - np.clip(dnose / spec.get('nose_round', 0.03), 0, 1)) ** 2); e_t = np.sqrt(1 - (1 - np.clip(dtail / 0.015, 0, 1)) ** 2)
    sc_ = np.minimum(0.12 + 0.88 * e_n, 0.55 + 0.45 * e_t)
    YC = 0.5 * (YT + YB); HH = 0.5 * (YT - YB) * sc_; HW = HW * sc_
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
    # ---- airframe hull = side x plan x front silhouettes; anything well below the belly (ground shadow, gear) is clipped off: the model is gear-up
    BIG = 2 * L; yfl = float(np.min(YB)) - spec.get('belly_margin', 0.3) * hmid; S = S.copy(); Fm = Fm.copy()
    rows = np.arange(S.shape[0]); ym = np.array([sh.side_m(x0, q)[1] for q in rows]); S[ym < yfl, :] = 0
    fr = int(round(sh.front_row(yfl)))
    if 0 <= fr < Fm.shape[0]: Fm[fr:, :] = 0 if sh.front_row(yfl - 1.0) > fr else Fm[fr:, :]
    # wings / tailplanes: plan silhouette x a THIN front band (per front-view column the run nearest the wing plane, tracked outward from the
    # fuselage side); fins: side silhouette above the spine x front silhouette above the spine. Stores, gear, shadow are left off (clean, gear-up).
    rows_f = np.arange(Fm.shape[0]); xs_f = np.array([sh.front_m(c, F['y0'])[0] for c in range(Fm.shape[1])])
    Wt = np.zeros_like(Fm); xcm = sh.front_m(xc, F['y0'])[0]; ytop_f = int(round(sh.front_row(float(np.median(YT)) - 0.02 * hmid)))
    for side_ in (1, -1):
        prev = int(round(sh.front_row(float(np.median(YC)))))
        cs_ = range(xc, Fm.shape[1]) if side_ > 0 else range(xc, -1, -1)
        for c in cs_:
            if abs(xs_f[c] - xcm) < 0.5 * Wf: continue
            rr = _runs(Fm[:, c])
            if not rr: continue
            dist = lambda w: max(w[0] - prev, prev - w[1], 0); p, q = min(rr, key=dist)
            if dist((p, q)) > max(0.2 * hmid / r.sf, 4): continue
            if q - p > 0.15 * hmid / r.sf: m_ = int(round(np.clip(prev, p, q))); h_ = max(int(0.06 * hmid / r.sf), 2); p, q = max(p, m_ - h_), min(q, m_ + h_)
            Wt[p:q + 1, c] = 1; prev = 0.7 * prev + 0.3 * 0.5 * (p + q)
    Ffin = Fm.copy(); Ffin[max(ytop_f, 0):, :] = 0
    for row in range(Ffin.shape[0]):                                       # canopy / spine hump: wide runs above the spine are not fins
        for p, q in _runs(Ffin[row]):
            if (q - p + 1) * r.sf > spec.get('fin_wmax', 0.3) * hmid: Ffin[row, p:q + 1] = 0
    Ffin = cv2.morphologyEx(Ffin, cv2.MORPH_OPEN, np.ones((3, 1), np.uint8))
    if Ffin.sum() < 50:                                                    # thin light fin lost in the front view: a centre fin, thickness ~4 % of the fuselage height
        hw_ = max(int(round(0.04 * hmid / r.sf)), 2); Ffin[:max(ytop_f, 0), xc - hw_:xc + hw_ + 1] = 1
    Sfin = S.copy(); rows_s = np.arange(S.shape[0]); ys_ = np.array([sh.side_m(x0, q)[1] for q in rows_s]); Sfin[ys_ < float(np.median(YT)) - 0.05 * hmid, :] = 0
    tp = TM.outline(Tm, lambda u_, v_: sh.top_m(u_, v_), 1.0, 3); parts = [dict(name='fuselage', base={'type': 'mesh', 'key': 'fus'}, smooth=50, slot='MAT_V01_hull_paint', paint='project', best_facing=True,
                  min_dot=0.5, erode=5, second_min=0.6, view_bias={'front': -0.3, 'back': -0.3, 'side': 0.05}, thr=dict(side=0.4, top=0.4, under=0.4, front=0.5, back=0.5), flat_from='side')]
    pk = dict(slot='MAT_V01_hull_paint', paint='project', best_facing=True, min_dot=0.4, erode=3, second_min=0.6, view_bias={'front': -0.2, 'back': -0.2}, thr=dict(side=0.4, top=0.4, under=0.4, front=0.4, back=0.4), hole_tolerant=True)
    def comps(m, min_px=40):                                                # one prism per connected piece (left / right wing, each fin)
        n, lb, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8); return [(lb == i).astype(np.uint8) for i in range(1, n) if st[i, 4] >= min_px]
    wl = [w for w in comps(Wt) if w.sum() > 0.08 * Wt.sum() and np.nonzero(w)[0].mean() > ytop_f]   # no plate floating above the spine
    if wl:                                                                  # wings / tailplanes sit near one plane: a plate well below it is a pylon or tank
        ref = np.nonzero(max(wl, key=lambda w: w.sum()))[0].mean(); wl = [w for w in wl if abs(np.nonzero(w)[0].mean() - ref) < 0.3 * hmid / r.sf]
    for i, wm in enumerate(wl):
        wp = TM.outline(wm, lambda u_, v_: sh.front_m(u_, v_), 1.0, 2)
        parts.append(dict(name='wing%d' % i, base=TM.prism(tp, 'zx', -BIG, BIG), ops=[{'op': 'intersect', 'shape': TM.prism(wp, 'xy', -BIG, BIG)}], bevel=dict(w=0.0015 * L, seg=1, angle=35), **pk))
    if Sfin.sum() > 50:
        spf = TM.outline(Sfin, lambda u_, v_: sh.side_m(u_, v_), 1.0, 2)
        for i, fm_ in enumerate(comps(Ffin, 20)):
            fpf = TM.outline(fm_, lambda u_, v_: sh.front_m(u_, v_), 1.0, 2)
            parts.append(dict(name='fin%d' % i, base=TM.prism(spf, 'zy', -BIG, BIG), ops=[{'op': 'intersect', 'shape': TM.prism(fpf, 'xy', -BIG, BIG)}, {'op': 'intersect', 'shape': TM.prism(tp, 'zx', -BIG, BIG)}], bevel=dict(w=0.0015 * L, seg=1, angle=35), **pk))
    import os
    if os.environ.get('JET_DEBUG'): cv2.imwrite(os.environ['JET_DEBUG'], np.dstack([Fm * 120, Wt * 255, Ffin * 255]).astype(np.uint8)[F['y0'] - 5:F['y1'] + 5, F['x0'] - 5:F['x1'] + 5])
    meas.update(wing_px=int(Wt.sum()), fin_px=int(Ffin.sum()))
    meas.update(fus_w=round(Wf, 3), fus_h=round(float(hmid), 3), spine=round(float(spine), 3), canopy=round(float(canopy), 3), stations=nz)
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
