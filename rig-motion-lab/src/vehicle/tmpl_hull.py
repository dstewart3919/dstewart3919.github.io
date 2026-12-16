"""capital-ship hull: a longitudinal loft. Side view -> keel / top line per station; plan -> half-width per station; front view -> the
cross-section shape (hull below the deck line, scaled into each station). Towers / bridges above the deck line become their own lofts."""
import numpy as np, cv2
from scipy.ndimage import median_filter
from tmpl_jet3 import _blur, _symm, _runs

def _sm(a, k=5, b=1.5): return _blur(median_filter(np.asarray(a, float), size=max(3, int(k) | 1), mode='nearest'), b)

def _loft(Z, rings, ns):
    nz = len(Z); V = np.array([p for g in rings for p in g], float); F = []
    for i in range(nz - 1):
        for j in range(ns): a = i * ns + j; b = i * ns + (j + 1) % ns; F.append((a, b, b + ns, a + ns))
    c0 = len(V); V = np.vstack([V, V[:ns].mean(0), V[-ns:].mean(0)])
    for j in range(ns): F.append((c0, (j + 1) % ns, j, -1)); F.append((c0 + 1, (nz - 1) * ns + j, (nz - 1) * ns + (j + 1) % ns, -1))
    return V, np.array(F, int)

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
        if len(cc) > 1: fy.append(sh.front_m(0, q)[1]); fw.append(0.5 * abs(sh.front_m(cc.max(), 0)[0] - sh.front_m(cc.min(), 0)[0]))
    fy = np.array(fy); o = np.argsort(fy); fy = fy[o]; fw = _sm(np.array(fw)[o], 5, 1.0)
    fk = float(np.clip(np.ptp(st.max() - sb.min()) if False else (st.max() - sb.min()) / max(np.ptp(fy), 1e-6), 0.5, 2.0))   # front height onto the side height
    fy = sb.min() + (fy - fy.min()) * fk; fw = fw * fk; meas['front_k'] = round(fk, 3)
    im = int(np.argmax(fw)); wmax = fw[im]; above = np.nonzero((np.arange(len(fy)) > im) & (fw < spec.get('deck_frac', 0.55) * wmax))[0]
    yd = float(fy[above[0]]) if len(above) else float(fy.max()); yd = float(spec.get('deck_y', yd)); meas['deck_y'] = round(yd, 2)
    hm_ = fy <= yd; fyh = fy[hm_]; fwh = fw[hm_] / max(fw[hm_].max(), 1e-6)
    # stations
    nz = spec.get('stations', 120); z0, z1 = max(sz.min(), pz.min()), min(sz.max(), pz.max()); uu = np.linspace(0, 1, nz)
    Z = z0 + (z1 - z0) * (0.5 - 0.5 * np.cos(np.pi * uu)); TOP = np.interp(Z, sz, st); BOT = np.interp(Z, sz, sb); HW = np.maximum(np.interp(Z, pz, pw), 0.004 * L)
    HT = np.maximum(np.minimum(TOP, yd), BOT + 0.01 * L)
    ne = spec.get('ring_h', 14); eta = 0.5 - 0.5 * np.cos(np.pi * np.linspace(0, 1, ne)); sec = np.interp(fyh.min() + eta * np.ptp(fyh), fyh, fwh); sec = np.maximum(sec, 0.05)
    sec[0] = max(sec[0], 0.15); sec[-1] = max(sec[-1], 0.3)
    rings = []
    for z, b_, t_, w_ in zip(Z, BOT, HT, HW):
        ys = b_ + eta * (t_ - b_); xs = w_ * sec; rings.append([(x, y, z) for x, y in zip(xs, ys)] + [(-x, y, z) for x, y in zip(xs[::-1], ys[::-1])])
    meshes = {'hull': _loft(Z, rings, 2 * ne)}
    pk = dict(slot='MAT_V01_hull_paint', paint='project', best_facing=True, min_dot=0.3, erode=3, second_min=0.6, thr=dict(side=0.4, top=0.3, under=0.3, front=0.5, back=0.5))
    parts = [dict(name='hull', base={'type': 'mesh', 'key': 'hull'}, smooth=spec.get('smooth', 35), **pk)]
    # superstructure above the deck line
    up = TOP > yd + spec.get('sup_min', 0.012) * L; ks = 0
    for a, b in _runs(up):
        if b - a < 2: continue
        idx = np.arange(max(a - 1, 0), min(b + 1, nz - 1) + 1); base = yd - 0.01 * L; rs = []
        for i in idx:
            t_ = max(TOP[i], base + 0.01 * L); ys = base + eta * (t_ - base); ws = np.minimum(np.interp(ys, fy, fw), 0.95 * HW[i]); ws = np.maximum(ws, 0.02 * HW[i] + 0.002 * L)
            if i in (idx[0], idx[-1]): ws = ws * 0.6
            rs.append([(x, y, Z[i]) for x, y in zip(ws, ys)] + [(-x, y, Z[i]) for x, y in zip(ws[::-1], ys[::-1])])
        k = 'sup%d' % ks; meshes[k] = _loft(Z[idx], rs, 2 * ne); parts.append(dict(name=k, base={'type': 'mesh', 'key': k}, smooth=spec.get('smooth', 35), **pk)); ks += 1
    meas.update(sup=ks, hull_w=round(float(2 * HW.max()), 2), hull_h=round(float((HT - BOT).max()), 2), top=round(float(TOP.max()), 2), fus_h=float((HT - BOT).max()), spine=float(yd))
    return parts, meshes, meas
