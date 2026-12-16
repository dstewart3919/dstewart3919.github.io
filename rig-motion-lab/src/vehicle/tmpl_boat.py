"""Boat template. Measurements from the sheet:
  front view: gunwale height (top of the rows that are near the full beam) and the hull's section shape below it (V / round bilge);
  side view: keel line and sheer line per station (the sheer follows the gunwale height amidships and the side outline at the bow);
  top view: deck outline (half-beam per station).
Parts: hull = loft of the front-view section between keel and sheer at each station, scaled to the deck outline (closed, smooth);
superstructure = exact intersection of the side silhouette above the sheer with the plan, front and back silhouettes (cabins, wheelhouse,
masts, engines over the transom), bevelled. Paint: the blended multi-view bake. Glass = dark faces on the superstructure."""
import numpy as np, cv2
from scipy.ndimage import median_filter
import tmpl as TM

def _blur(a, s): return cv2.GaussianBlur(np.asarray(a, np.float32).reshape(1, -1), (0, 0), s).ravel()

def _width_rows(sh, view):
    V = sh.v[view]; m = V['m']; xc = (V['x0'] + V['x1']) / 2; sc = sh.reg.sf if view == 'front' else sh.reg.sb
    rows = np.arange(V['y0'], V['y1'] + 1); w = np.array([(lambda c: max(c.max() - xc, xc - c.min()) if len(c) else 0)(np.nonzero(m[r])[0]) for r in rows]) * sc
    y = (V['y1'] + 0.5 - rows) * sc; return y[::-1], w[::-1]          # ascending height

def parts(sh, spec):
    import tmpl_hull as TH
    if spec.get('raw_views'): TH._raw_views(sh, spec)
    if spec.get('open_views'): spec = dict(spec, _cut=TH._open_views(sh, spec))          # thin members (gantries, masts, oars, struts) cut off; built as parts at the end
    r = sh.reg; L = r.L; Hs = r.H; V = sh.v['side']; S = V['m']; x0, x1 = V['x0'], V['x1']; meas = {}
    # ---- section from the front (and back) view: gunwale = top of the rows within 8 % of the full beam (lower half of the view)
    yF, wF = _width_rows(sh, 'front'); yK, wK = _width_rows(sh, 'back')
    def gunwale(y, w):
        lo = y < 0.75 * y.max(); wm = w[lo].max(); near = lo & (w >= spec.get('beam_f', 0.92) * wm); return float(y[near].max()), float(wm)
    gF, bF = gunwale(yF, wF); gK, bK = gunwale(yK, wK); yg = 0.5 * (gF + gK)
    # section shape below the gunwale, from the keel (t=0) to the gunwale (t=1), monotone (no tumble-in under the rubbing strake)
    def shape(y, w, g):
        keel = y[np.argmax(w > 0.02 * w.max())]; t = np.linspace(0, 1, 40); f = np.interp(keel + t * (g - keel), y, w) / max(w.max(), 1e-6)
        return np.maximum.accumulate(np.clip(f, 0.05, 1.0))
    fs = 0.5 * (shape(yF, wF, gF) + shape(yK, wK, gK)); fs = _blur(fs, 1.2); fs /= fs.max(); fs[0] = min(fs[0], spec.get('keel_f', 0.08))
    # ---- side: keel (bottom) and outline top per column
    cols = np.arange(x0, x1 + 1); zc = np.array([sh.side_m(c, 0)[0] for c in cols]); top = np.full(len(cols), np.nan); bot = np.full(len(cols), np.nan)
    for i, c in enumerate(cols):
        rr = np.nonzero(S[:, c])[0]
        if len(rr): top[i] = sh.side_m(0, rr.min())[1]; bot[i] = sh.side_m(0, rr.max())[1]
    ok = ~np.isnan(top); zc, top, bot = zc[ok], top[ok], bot[ok]; o = np.argsort(zc); zc, top, bot = zc[o], top[o], bot[o]
    # plan (deck outline)
    T = sh.v['top']; Tm = T['m']; tz = []; tw = []
    for c in range(T['x0'], T['x1'] + 1):
        rr = np.nonzero(Tm[:, c])[0]
        if len(rr): z_, xa = sh.top_m(c, rr.min()); _, xb = sh.top_m(c, rr.max()); tz.append(z_); tw.append(abs(xb - xa) / 2)
    tz = np.array(tz); tw = np.array(tw); o2 = np.argsort(tz); tz, tw = tz[o2], tw[o2]
    tw = np.minimum(tw, median_filter(tw, size=max(3, int(0.05 * len(tw)) | 1), mode='nearest')); tw = _blur(tw, 1.5)
    # hull extent along z: where the plan is at least a fifth of the beam (outboard engines / swim platforms past the transom are superstructure)
    bm = tw.max(); hz = tz[tw > spec.get('hull_min_w', 0.2) * bm]; z0, z1 = max(hz.min(), zc.min()), min(tz.max(), zc.max())     # the bow keeps its fine entry to the stem
    z0 = max(z0, tz.min() + spec.get('stern_cut', 0.0) * np.ptp(tz))      # outboards / drives hanging past the transom are not hull
    nz = spec.get('stations', 110); u = np.linspace(0, 1, nz); Z = z0 + (z1 - z0) * (0.6 * u + 0.4 * (0.5 - 0.5 * np.cos(np.pi * u)))
    KB = _blur(median_filter(np.interp(Z, zc, bot), size=5, mode='nearest'), 1.5); TOP = np.interp(Z, zc, top)
    # sheer: the gunwale height amidships, rising to the side outline over the bow (front 25 %) where no cabin sits
    wbow = np.clip((Z - (z1 - spec.get('bow_frac', 0.25) * (z1 - z0))) / (spec.get('bow_frac', 0.25) * (z1 - z0)), 0, 1)
    SH = np.minimum(TOP, yg + wbow ** 1.5 * np.maximum(TOP - yg, 0)); SH = np.where(TOP - SH < spec.get('crown_max', 0.0) * Hs, TOP, SH)          # a low deck crown / coaming belongs to the hull, not a cabin slab
    SH = median_filter(SH, size=5, mode='nearest'); SH = np.maximum(SH, KB + 0.15 * (yg - KB.min())); SH = _blur(SH, 2.0)
    HW = np.interp(Z, tz, tw)
    # ends: ease the beam at the stem to a narrow cutwater; the transom stays square-ish
    e_b = np.sqrt(np.clip((z1 - Z) / (0.01 * (z1 - z0)), 0, 1)); e_s = 0.85 + 0.15 * np.sqrt(np.clip((Z - z0) / (0.01 * (z1 - z0)), 0, 1)); HW = HW * np.minimum(0.15 + 0.85 * e_b, e_s)
    K = spec.get('levels', 24); t = np.linspace(1, 0, K + 1); Vh = []; ring_n = 2 * (K + 1)
    for z, kb, sh_, hw in zip(Z, KB, SH, HW):
        ys = kb + t * (sh_ - kb); f = np.interp(t, np.linspace(0, 1, len(fs)), fs); f[0] *= 0.98
        kf = spec.get('keel_f', 0.08); f = np.minimum(f, kf + (1 - kf) * t ** spec.get('vee', 0.6))          # a proper V below the chine, not a spoon
        wb_ = float(np.clip((z - (z1 - 0.3 * (z1 - z0))) / (0.3 * (z1 - z0)), 0, 1)); wb_ = wb_ * wb_ * (3 - 2 * wb_)
        f = (1 - wb_) * f + wb_ * np.minimum(f, t ** 1.4)                                                    # the entry sharpens toward the stem
        right = [(hw * fi, y, z) for fi, y in zip(f, ys)]; left = [(-hw * fi, y, z) for fi, y in zip(f[::-1], ys[::-1])]; Vh += right + left
    Vh = np.array(Vh, float); Fh = []
    for i in range(nz - 1):
        for j in range(ring_n): a = i * ring_n + j; b = i * ring_n + (j + 1) % ring_n; Fh.append((a, b, b + ring_n, a + ring_n))
    c0 = len(Vh); Vh = np.vstack([Vh, Vh[:ring_n].mean(0), Vh[-ring_n:].mean(0)])
    for j in range(ring_n): Fh.append((c0, (j + 1) % ring_n, j, -1)); Fh.append((c0 + 1, (nz - 1) * ring_n + j, (nz - 1) * ring_n + (j + 1) % ring_n, -1))
    meshes = {'hull': (Vh, np.array(Fh, int))}
    pk = dict(slot='MAT_V01_hull_paint', paint='project', best_facing=True, min_dot=0.4, erode=3, second_min=0.5, thr=dict(side=0.4, top=0.4, under=0.4, front=0.4, back=0.4), hole_tolerant=True)
    parts = [dict(name='hull', base={'type': 'mesh', 'key': 'hull'}, smooth=spec.get('smooth_deg', 50), flat_from='side', **pk)]
    # ---- superstructure: side silhouette minus the hull band (below the sheer inside the hull's length), x plan x front x back
    Ss = S.copy(); rows = np.arange(S.shape[0]); ym = np.array([sh.side_m(x0, q)[1] for q in rows])
    for c in range(x0, x1 + 1):
        z_ = sh.side_m(c, 0)[0]
        if z0 <= z_ <= z1: Ss[ym < np.interp(z_, Z, SH) - spec.get('sup_overlap', 0.02) * Hs, c] = 0
    kh = max(int(spec.get('sup_min_h', 0.07) * Hs / r.spx), 3)                      # rails / low bulwark strips along the deck are not cabins
    Ss = cv2.morphologyEx(Ss, cv2.MORPH_OPEN, np.ones((kh, 3), np.uint8)); BIG = 2 * L
    # plan limit for the superstructure: the hull's own (eased) outline inside its length, the sheet's plan outside it (engines, platforms)
    zs_out = tz[(tz < z0) | (tz > z1)]; pz = np.concatenate([tz[tz < z0], Z, tz[tz > z1]]); pw = np.concatenate([tw[tz < z0], spec.get('sup_inset', 0.94) * HW, tw[tz > z1]])
    tp = [(float(z_), float(w_)) for z_, w_ in zip(pz, pw)] + [(float(z_), float(-w_)) for z_, w_ in zip(pz[::-1], pw[::-1])]
    fp = TM.outline(sh.v['front']['m'], lambda u_, v_: sh.front_m(u_, v_), 1.0, 3)
    kp = TM.outline(sh.v['back']['m'], lambda u_, v_: sh.front_m(u_, v_, 'back'), 1.0, 3)
    if spec.get('aft_pods'):                                                              # outboards / drives past the transom: one part per plan piece, not one block
        zcol = np.array([sh.side_m(c, 0)[0] for c in range(S.shape[1])]); Ss[:, zcol < z0 + spec.get('aft_overlap', 0.01) * L] = 0
        Tz = np.array([sh.top_m(c, 0)[0] for c in range(Tm.shape[1])]); Ta = (Tm > 0).astype(np.uint8); Ta[:, Tz > z0 + spec.get('aft_overlap', 0.01) * L] = 0
        Sa = (S > 0).astype(np.uint8).copy(); Sa[:, zcol > z0 + 0.03 * L] = 0; sa = TM.outline(Sa, lambda u_, v_: sh.side_m(u_, v_), 1.0, 2)
        na, la, sta, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(Ta, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), 8); npod = 0
        for i in range(1, na):
            if sta[i, 4] < spec.get('aft_min_frac', 0.002) * Tm.size or not sa: continue
            pa = TM.outline((la == i).astype(np.uint8), lambda u_, v_: sh.top_m(u_, v_), 1.0, 2)
            if not pa: continue
            parts.append(dict(name='aft%d' % npod, base=TM.prism(sa, 'zy', -BIG, BIG), ops=[{'op': 'intersect', 'shape': TM.prism(pa, 'zx', -BIG, BIG)}, {'op': 'intersect', 'shape': TM.prism(kp, 'xy', -BIG, BIG)}],
                              bevel=dict(w=spec.get('bevel', 0.002) * L, seg=1, angle=35), **pk)); npod += 1
        meas['aft_pods'] = npod
    if spec.get('sup_plan_sheet'): sheet_plan = TM.outline(Tm, lambda u_, v_: sh.top_m(u_, v_), 1.0, 3)
    n, lb, st, _ = cv2.connectedComponentsWithStats(Ss, 8); ns = 0
    for i in range(1, n):
        if st[i, 4] < spec.get('sup_min_frac', 0.004) * S.sum(): continue
        sp = TM.outline((lb == i).astype(np.uint8), lambda u_, v_: sh.side_m(u_, v_), 1.0, 2)
        if not sp: continue
        parts.append(dict(name='sup%d' % ns, base=TM.prism(sp, 'zy', -BIG, BIG), ops=[{'op': 'intersect', 'shape': TM.prism(tp, 'zx', -BIG, BIG)}, {'op': 'intersect', 'shape': TM.prism(fp, 'xy', -BIG, BIG)},
                          {'op': 'intersect', 'shape': TM.prism(kp, 'xy', -BIG, BIG)}] + ([{'op': 'intersect', 'shape': TM.prism(sheet_plan, 'zx', -BIG, BIG)}] if spec.get('sup_plan_sheet') else []), bevel=dict(w=spec.get('bevel', 0.002) * L, seg=1, angle=35), **pk)); ns += 1
    meas.update(gunwale=round(yg, 3), beam=round(float(2 * bm), 3), hull_z=[round(float(z0), 2), round(float(z1), 2)], section=[round(float(np.interp(q, np.linspace(0, 1, len(fs)), fs)), 2) for q in (0.1, 0.3, 0.6, 0.9)], superstructure=ns, stations=nz)
    return TH._extras(sh, spec, parts, meshes, meas, Z, SH, KB, HW)

def refine(sh, spec, parts, P, P3, view_of, UV, atlas, slots, meas):
    """glass: superstructure faces that face sideways / fore-aft and are dark and greyish-blue in the sheet"""
    AH, AW = atlas.shape[:2]; si = [i for i, p in enumerate(parts) if p['name'].startswith('sup')]
    sel = np.nonzero(np.isin(P, si) & (view_of >= 0))[0]
    if not len(sel): return
    uv = UV[sel].mean(1); col = cv2.GaussianBlur(atlas, (0, 0), 1.5)[np.clip((uv[:, 1] * AH).astype(int), 0, AH - 1), np.clip((uv[:, 0] * AW).astype(int), 0, AW - 1)]
    hsv = cv2.cvtColor(col.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(float)
    fn = np.cross(P3[sel, 1] - P3[sel, 0], P3[sel, 2] - P3[sel, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    pv = np.median(hsv[:, 2]); glass = (np.abs(fn[:, 1]) < 0.5) & (hsv[:, 2] < min(spec.get('glass_v', 80), 0.6 * pv)) & (hsv[:, 1] < 110)
    slots[sel[glass]] = 'MAT_V02_glass'; meas['glass_tris'] = int(glass.sum())
