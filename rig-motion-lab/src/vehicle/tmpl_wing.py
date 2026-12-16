"""flying wing / blended body: one spanwise loft. Plan view -> leading / trailing edge per span station; front view -> top / bottom
envelope per span station (thickness + dihedral); side view -> the centre-line section, blended outward into a thin aerofoil."""
import numpy as np, cv2
from scipy.ndimage import median_filter
from tmpl_jet3 import _blur, _symm

def _foil(u):
    t = 2.969 * np.sqrt(u) - 1.26 * u - 3.516 * u ** 2 + 2.843 * u ** 3 - 1.015 * u ** 4
    return np.clip(t / t.max(), 0, 1)

def _half(xs, ys, s):
    """symmetric half-span curve: average of the + side and the mirrored - side, sampled at s >= 0"""
    out = []
    for sg in (1, -1):
        m = xs * sg > 0
        if m.sum() < 3: continue
        a = np.abs(xs[m]); o = np.argsort(a); out.append(np.interp(s, a[o], ys[m][o]))
    return np.mean(out, 0)

def _sm(a, k=5, b=1.5): return _blur(median_filter(a, size=k, mode='nearest'), b)

def parts(sh, spec):
    if spec.get('symm', True): _symm(sh.v['top'])
    r = sh.reg; L = r.L; meas = {}
    T = sh.v['top']; Tm = T['m'] > 0; H_, W_ = Tm.shape
    zz = np.array([sh.top_m(u, 0)[0] for u in range(W_)]); xx = np.array([sh.top_m(T['x0'], v)[1] for v in range(H_)])
    px, zl_, zt_ = [], [], []
    for v in range(H_):
        c = np.nonzero(Tm[v])[0]
        if len(c) >= 3: px.append(xx[v]); zl_.append(zz[c].max()); zt_.append(zz[c].min())
    px = np.array(px); zl_ = np.array(zl_); zt_ = np.array(zt_)
    S = 0.995 * min(px.max(), -px.min()) if (px > 0).any() and (px < 0).any() else 0.995 * np.abs(px).max()
    N = spec.get('span_st', 64); s = S * np.sin(0.5 * np.pi * np.linspace(0, 1, N))          # denser toward the tips
    ZL = _sm(_half(px, zl_, s), 3, 0.7); ZT = _sm(_half(px, zt_, s), 3, 0.7)
    # front envelope
    F = sh.v['front']; Fm = F['m'] > 0; fx, ft, fb = [], [], []
    for c in range(Fm.shape[1]):
        rr = np.nonzero(Fm[:, c])[0]
        if len(rr): fx.append(sh.front_m(c, 0)[0]); ft.append(sh.front_m(0, rr.min())[1]); fb.append(sh.front_m(0, rr.max())[1])
    fx = np.array(fx); ft = np.array(ft); fb = np.array(fb)
    fS = 0.995 * min(fx.max(), -fx.min()); sf = s * fS / S                                  # front span scaled onto the plan span
    YT = _sm(_half(fx, ft, sf)); YB = _sm(_half(fx, fb, sf)); YT = np.maximum(YT, YB + 0.008 * L)
    # side centre section
    SV = sh.v['side']; Sm = SV['m'] > 0; sz, st_, sb_ = [], [], []
    for c in range(Sm.shape[1]):
        rr = np.nonzero(Sm[:, c])[0]
        if len(rr): sz.append(sh.side_m(c, 0)[0]); st_.append(sh.side_m(0, rr.min())[1]); sb_.append(sh.side_m(0, rr.max())[1])
    sz = np.array(sz); o = np.argsort(sz); sz = sz[o]; st_ = _sm(np.array(st_)[o], 7, 2.0); sb_ = _sm(np.array(sb_)[o], 7, 2.0)
    if not spec.get('wing_tc'):                                                             # front views are often drawn taller than the side: the side sets the centre depth
        k_ = float(np.clip((st_ - sb_).max() / max(YT[0] - YB[0], 1e-3), 0.2, 1.5)); top0 = float(st_.max()); f0 = YT[0]
        YT = top0 + k_ * (YT - f0); YB = top0 + k_ * (YB - f0); YT = np.maximum(YT, YB + 0.008 * L); meas['front_k'] = round(k_, 3)
    M = spec.get('chord_st', 36); u = 0.5 - 0.5 * np.cos(np.pi * np.linspace(0, 1, M))
    zc = sz.max() - u * np.ptp(sz); ctop = np.interp(zc, sz, st_); cbot = np.interp(zc, sz, sb_)
    if spec.get('wing_tc'):                                                                 # leaky side / front masks: a set thickness / chord, flat
        ch_ = np.maximum(ZL - ZT, 0.01 * L); w_ = np.exp(-(s / (spec.get('centre_w', 0.22) * S)) ** 2)
        th_ = ch_ * (w_ * spec['wing_tc'] + (1 - w_) * spec.get('tip_tc', 0.05)); tipm = np.abs(fx) > 0.9 * fS; yc_ = float(np.median(0.5 * (ft[tipm] + fb[tipm]))) if tipm.sum() > 3 else spec.get('wing_y', 0.15) * L
        YT = yc_ + 0.6 * th_; YB = yc_ - 0.4 * th_; st_ = np.full_like(st_, YT[0]); sb_ = np.full_like(sb_, YB[0])
        ctop = YT[0] - 0 * u; cbot = YB[0] - 0 * u
    yr0 = 0.5 * (YT[0] + YB[0]); ht0 = max(YT[0] - yr0, 1e-3); hb0 = max(yr0 - YB[0], 1e-3)
    nt_c = np.clip((ctop - yr0) / ht0, 0.02, 1.2); nb_c = np.clip((yr0 - cbot) / hb0, 0.02, 1.2)
    a = 0.04 + 0.96 * _foil(u); a[-1] = max(a[-1], 0.04)
    if spec.get('wing_tc'): nt_c = a.copy(); nb_c = a.copy()
    nt_c = np.minimum(nt_c, 4 * a); nb_c = np.minimum(nb_c, 4 * a)
    wc = spec.get('centre_w', 0.22)
    rings = []
    for i in list(range(N - 1, 0, -1)) + list(range(N)):
        sg = -1 if len(rings) < N - 1 else 1
        w = np.exp(-(s[i] / (wc * S)) ** 2); yr = 0.5 * (YT[i] + YB[i]); ht = max(YT[i] - yr, 0.003 * L); hb = max(yr - YB[i], 0.003 * L)
        tp = yr + ht * (w * nt_c + (1 - w) * a); bt = yr - hb * (w * nb_c + (1 - w) * a)
        ch = max(ZL[i] - ZT[i], 0.01 * L); z_ = ZL[i] - u * ch
        ring = [(sg * s[i], tp[j], z_[j]) for j in range(M)] + [(sg * s[i], bt[j], z_[j]) for j in range(M - 1, -1, -1)]
        rings.append(ring)
    ns = 2 * M; nr = len(rings); V = np.array([p for g in rings for p in g], float); Fq = []
    for i in range(nr - 1):
        for j in range(ns): a0 = i * ns + j; b0 = i * ns + (j + 1) % ns; Fq.append((a0, b0, b0 + ns, a0 + ns))
    c0 = len(V); V = np.vstack([V, V[:ns].mean(0), V[-ns:].mean(0)])
    for j in range(ns): Fq.append((c0, (j + 1) % ns, j, -1)); Fq.append((c0 + 1, (nr - 1) * ns + j, (nr - 1) * ns + (j + 1) % ns, -1))
    meshes = {'fus': (V, np.array(Fq, int))}
    parts = [dict(name='fuselage', base={'type': 'mesh', 'key': 'fus'}, smooth=50, slot='MAT_V01_hull_paint', paint='project', best_facing=True,
                  min_dot=0.3, erode=4, second_min=0.6, view_bias={'top': 0.1, 'under': 0.1, 'front': -0.3, 'back': -0.3}, thr=dict(side=0.4, top=0.3, under=0.3, front=0.5, back=0.5), flat_from='top')]
    meas.update(span=round(float(2 * S), 3), root_chord=round(float(ZL[0] - ZT[0]), 3), centre_h=round(float(YT[0] - YB[0]), 3), tip_h=round(float(YT[-1] - YB[-1]), 3),
                dihedral=round(float((0.5 * (YT[-1] + YB[-1]) - yr0) / S), 3), spine=float(YT[0]), fus_h=float(YT[0] - YB[0]))
    return parts, meshes, meas
