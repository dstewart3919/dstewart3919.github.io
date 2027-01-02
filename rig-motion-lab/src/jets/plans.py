"""Measures of the two aircraft (metres, front +Z, up +Y, left +X): plan outline, cut lines, and how the template's height maps are cleaned."""
import numpy as np
from airframe import *
def template(mid, base='438fd25'):
    import io, contextlib; from sculpt import Model
    c = f'/tmp/jets_{mid}_{base}.npz'
    if os.path.exists(c): d = np.load(c); return d['U'], d['L']
    with contextlib.redirect_stdout(io.StringIO()): m = Model(mid, base)
    U, L = maps(np.vstack([p['A']['POSITION'][p['F']].reshape(-1, 9) for p in m.P]).reshape(-1, 3, 3)); np.savez_compressed(c, U=U, L=L); return U, L
x_ = np.abs((np.arange(NX) + .5) * S + X0)[None]; z_ = ((np.arange(NZ) + .5) * S + Z0)[:, None]
st = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(np.clip((t - a) / (b - a), 0, 1))
def noseline(U, z1, z0, n):
    """half width of the body over a stretch of the nose, from the template's own outline"""
    zs = z0 + (z1 - z0) * np.linspace(1, 0, n) ** 1.25; ok = (U > -5); xs = []
    for z in zs: r = rows(z, z)[0]; k = np.where(ok[r - 2:r + 3].any(0))[0]; xs.append((x_[0, k[0]] + x_[0, k[-1]]) / 2)
    q = z0 + (z1 - z0) * np.linspace(0, 1, 200); y = [(lambda k: (x_[0, k[0]] + x_[0, k[-1]]) / 2)(np.where(ok[rows(z, z)[0] - 2:rows(z, z)[0] + 3].any(0))[0]) for z in q]; c = np.polyfit(q - z0, y, 5); xs = np.polyval(c, zs - z0); return list(zip((xs - .006).round(4).tolist(), zs.round(4).tolist()))
def f22():
    U, L = template('v102_f22raptor_single'); ou, ol = U > -5, L < 50; no = noseline(U, 9.32, 4.56, 24); U, L = clean(U, ou, 1), clean(L, ol, -1); U0 = U.copy()
    for A in (U, L, U0): a, b = rows(-6.7, -5.86); A[a:b] = np.where(x_ > 2.6, A[b:b + 4].mean(0)[None], A[a:b])
    bridge_x(U, 1.52, 3.5, -8.6, -3.5); U = U0 * (q := st(-4.3, -3.6, z_)) + U * (1 - q); bridge_z(U, -.9, .25, .6); bridge_z(U, -2.3, -1.2, 2.3, 1.4); U[rows(-8.6, -6.2)[0]:rows(-8.6, -6.2)[1]] = np.where((x_ > 1.36), 2.5, U[rows(-8.6, -6.2)[0]:rows(-8.6, -6.2)[1]])
    bridge_z(L, -4.95, .25, 4.2, soft=1.7); bridge_z(L, 2.75, 4.95, .74); L = np.where((x_ > 1.36) & (z_ < -6.35), 2.1 - .1 * st(-6.4, -8.3, z_) * 0, L)
    q = np.clip((-6.7 - z_) / 1.7, 0, 1); U, L = np.where(x_ > 1.38, U * (1 - q) + 2.40 * q, U), np.where(x_ > 1.38, L * (1 - q) + 2.31 * q, L); U, L = flow(soften(U, g=4), .16, 3.2, -6.6, 9.2), flow(soften(L), .14, 2.3, -6.6, 3.0); L = flow(L, .25, 1.6, 4.6, 9.2); U = flow(U, .25, 1.6, 4.6, 9.2); L = flow(L, .35, 2.9, .5, 3.3); U = flow(U, .35, 2.9, .5, 3.7)
    # ahead of the intake lip: the flank of the nose and the flat underside of the shoulder; behind it: the trunk, carried forward from a clean section
    r = rows(4.62, 4.62)[0]; nose = L[r - 2:r + 2].mean(0)[None]; roof = np.minimum(U - .05, 2.36 - .02 * (x_ - 1)); fr = np.where(z_ > 4.6, L, np.where(x_ < 1.0, np.minimum(nose, roof), roof)); r = rows(3.22, 3.22)[0]; tr = L[r - 2:r + 2].mean(0)[None]; back = np.where(z_ > 3.24, tr, L); c = st(.70, .92, x_); mid = L * 1.; Lt = mid * (1 - c) + back * c; Lf = mid * (1 - c) + fr * c; Lt = cv2.GaussianBlur(Lt.astype(np.float32), (0, 0), 1.5); Lf = np.where(z_ > 4.6, L, cv2.GaussianBlur(Lf.astype(np.float32), (0, 0), 1.5))
    out = [(0, 9.46, 's'), (.10, 9.39, 's')] + [(x, z, 's') for x, z in no] + [(1.06, 4.47, 's')] + [(2.16, 3.72, 's'), (2.33, .60, 's'), (2.64, .29, 's'), (6.96, -3.41, 's'), (6.95, -4.33, 's'), (6.42, -5.17, 's'), (3.24, -6.31, 'c'), (2.42, -6.31, 'c'), (2.14, -6.95, 'c'), (2.02, -8.42, 'c'), (1.46, -8.42, 'c'), (1.36, -6.68, 'c'), (.14, -6.68, 'c'), (0, -6.68, 'm')]
    return U, Lt, Lf, out
def f35():
    U, L = template('v104_f35a_single'); ou, ol = U > -5, L < 50; no = noseline(U, 7.68, 3.68, 22); U, L = clean(U, ou, 1), clean(L, ol, -1); bridge_z(U, -4.0, -2.9, 1.8, 1.2); c = cols(1.2, 1.2)[0]; e = U[:, c - 2:c + 2].mean(1, keepdims=True); q = np.clip((x_ - 1.2) / .56, 0, 1); v = st(-3.95, -4.5, z_); U = np.where(x_ > 1.2, U * (1 - v) + (e * (1 - q) + 2.13 * q) * v, U)
    bridge_z(L, -3.3, -.1, 3.9, soft=1.6); bridge_z(L, 3.05, 6.15, .62); L = np.where((x_ > 1.62) & (z_ < -4.35), np.minimum(L, 1.98), L); L = np.where((x_ > .66) & (z_ < -5.75), np.where(x_ > 1.62, 1.98, np.maximum(L, 1.66)), L); U = np.where((x_ > .66) & (z_ < -5.75), np.minimum(U, 2.2), U); q = np.clip((-5.9 - z_) / 1.5, 0, 1) * (x_ > .7); U, L = U * (1 - q) + 2.05 * q, L * (1 - q) + 1.93 * q; U, L = flow(soften(U, g=3.5), .14, 2.6, -5.5, 7.6), flow(soften(L), .14, 1.9, -5.5, 2.6); L = flow(L, .25, 1.5, 3.5, 7.6); U = flow(U, .25, 1.5, 3.4, 7.6); L = flow(L, .35, 2.4, .5, 2.8); U = flow(U, .35, 2.4, .5, 3.0)
    r = rows(2.55, 2.55)[0]; tr, tu = L[r - 2:r + 2].mean(0)[None], U[r - 2:r + 2].mean(0)[None]; r = rows(3.62, 3.62)[0]; nose = L[r - 2:r + 2].mean(0)[None]; c = st(.70, .86, x_); back = np.where(z_ > 2.6, tr, L); Lt = L * (1 - c) + back * c; Lf = L * (1 - c) + np.where(z_ > 3.62, L, nose) * c; cu = st(.95, 1.15, x_); U = U * (1 - cu * (z_ > 2.6)) + tu * cu * (z_ > 2.6); f = lambda A: cv2.GaussianBlur(A.astype(np.float32), (0, 0), 1.5)
    out = [(0, 7.83, 's'), (.06, 7.77, 's')] + [(x, z, 's') for x, z in no] + [(.90, 3.5, 's'), (1.03, 3.16, 'o'), (1.58, 3.60, 's'), (1.72, 2.31, 's'), (1.74, .71, 's'), (1.83, .46, 's'), (2.47, -.16, 's'), (5.35, -1.93, 's'), (5.35, -3.08, 's'), (5.04, -3.60, 's'), (2.02, -4.14, 'c'), (1.76, -4.42, 'c'), (1.76, -6.3, 'c'), (1.62, -7.42, 'c'), (.74, -7.42, 'c'), (.68, -5.68, 'c'), (0, -5.68, 'm')]
    return f(U), np.minimum(f(Lt), f(U) - .02), np.minimum(f(Lf), f(U) - .02), out
