"""Placement aid of the propsC glass pass: orthographic picture of a model with a coordinate grid (metres)."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
def ortho(m, view='side', w=1500, lo=None, hi=None, step=.05, sel=None, ss=1):
    """view: side (from +X, front left), right (from -X), top (from +Y, front left), front (from +Z), rear (from -Z). lo, hi: model box shown."""
    L, H = m.bounds(); lo = L.copy() if lo is None else np.array([l if v is None else v for v, l in zip(lo, L)], float); hi = H.copy() if hi is None else np.array([h if v is None else v for v, h in zip(hi, H)], float)
    ax = dict(side=(2, -1, 1, 0, 1), right=(2, 1, 1, 0, -1), top=(2, -1, 0, 1, 1), front=(0, 1, 1, 2, 1), rear=(0, -1, 1, 2, -1))[view]; a, sa, b, d, sd = ax; sb = -1 if view == 'top' else 1
    e = (hi[a] - lo[a]) / w; h = max(4, int((hi[b] - lo[b]) / e)); Z = np.full(h * w, -1e9); C = np.zeros((h * w, 3), np.float32)
    lt = unit([.35, .8, .5] if view != 'top' else [.3, 1, .4]); lt = lt * [1 if view != 'right' else -1, 1, -1 if view == 'rear' else 1]
    for p, k in zip(m.P, sel or m.sel()):
        F = p['F'][k[p['F']].all(1)]
        if not len(F): continue
        V, N = p['A']['POSITION'], p['A']['NORMAL']; T = V[F]; q = np.ptp(T[:, :, [a, b]], 1).max(1) / e; ins = ((T.max(1) >= lo) & (T.min(1) <= hi)).all(1); F, T, q = F[ins], T[ins], q[ins]; mt = m.J['materials'][p['mat']]; img = m.image('base', p['mat']) if m._slot(mt, 'base') and 'TEXCOORD_0' in p['A'] else None
        X = (T[:, :, a] - lo[a]) / e; X = w - 1 - X if sa < 0 else X; Y = (T[:, :, b] - lo[b]) / e; Y = h - 1 - Y if sb > 0 else Y; D = (X[:, 1] - X[:, 0]) * (Y[:, 2] - Y[:, 0]) - (X[:, 2] - X[:, 0]) * (Y[:, 1] - Y[:, 0]); NN = N[F]; cc = p['A'].get('COLOR_0'); UV = p['A']['TEXCOORD_0'][F] if img is not None else None
        for t in np.where((np.abs(D) > 1e-9) & (NN[:, :, d].mean(1) * sd > -.2))[0]:
            x, y = X[t], Y[t]; x0, x1, y0, y1 = max(0, int(np.ceil(x.min()))), min(w - 1, int(x.max())), max(0, int(np.ceil(y.min()))), min(h - 1, int(y.max()))
            if x1 < x0 or y1 < y0: continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); l1 = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / D[t]; l2 = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / D[t]; k_ = (l1 >= -1e-6) & (l2 >= -1e-6) & (l1 + l2 <= 1 + 1e-6)
            if not k_.any(): continue
            B = np.stack([1 - l1[k_] - l2[k_], l1[k_], l2[k_]], 1); ii = gy[k_] * w + gx[k_]; P = B @ T[t]; dz = P[:, d] * sd; g = (dz > Z[ii]) & (P[:, d] >= lo[d] - 1e-6) & (P[:, d] <= hi[d] + 1e-6)
            if not g.any(): continue
            B, ii = B[g], ii[g]; Z[ii] = dz[g]; nn = unit(B @ NN[t])
            if img is not None: q_ = B @ UV[t]; c = img[(q_[:, 1] * img.shape[0]).astype(int) % img.shape[0], (q_[:, 0] * img.shape[1]).astype(int) % img.shape[1]].astype(np.float32)
            else: c = np.clip(B @ cc[F[t], :3], 0, 1)[:, ::-1] ** .45 * 255 if cc is not None else np.full((len(B), 3), 128.)
            C[ii] = c * (.45 + .75 * np.clip(nn @ lt, 0, 1))[:, None] + 12
    I = C.reshape(h, w, 3); I[Z.reshape(h, w) < -1e8] = (70, 60, 55); I = np.clip(I * 1.25, 0, 255).astype(np.uint8).copy()
    for ax_, s_, L_, hor in ((a, sa, w, 1), (b, sb, h, 0)):
        for t in np.arange(np.ceil(lo[ax_] / step) * step, hi[ax_], step):
            r = int((t - lo[ax_]) / e); r = (w - 1 - r) if (hor and s_ < 0) else (h - 1 - r) if (not hor and s_ > 0) else r
            r = min(max(r, 0), (w if hor else h) - 1)
            if hor: I[:, r] = (I[:, r] * .7 + np.array([0, 255, 255]) * .3); cv2.putText(I, '%.3g' % t, (r + 2, h - 4), 0, .38, (0, 255, 255), 1)
            else: I[r] = (I[r] * .7 + np.array([0, 255, 0]) * .3); cv2.putText(I, '%.3g' % t, (2, r - 2), 0, .38, (0, 255, 0), 1)
    cv2.putText(I, m.id + ' ' + view, (w - 330, 14), 0, .5, (255, 255, 255), 1); return I
def stack(rows, f): W = max(r.shape[1] for r in rows); cv2.imwrite(f, np.vstack([cv2.copyMakeBorder(r, 0, 4, 0, W - r.shape[1], cv2.BORDER_CONSTANT) for r in rows]), [cv2.IMWRITE_JPEG_QUALITY, 90])
