"""Hawk: the feathers had white cut-out outlines, the flank a hard brown and white line, the feet were two blobs, and in the Stoop the wing tips crossed
into a spiky disc. Outlines repaired, flank feathers added over the seam, real tucked feet with talons, a throat ruff, and a proper folded dive."""
import sys; sys.path.insert(0, "/home/claude/rig-motion-lab/src/review/passes")
from heroes_kit import *
m = Model('hawk'); a = m.image('base').astype(np.float32); u = m.used_mask(a.shape)
# ---- white halo at the feather edges: pale texels within a few pixels of the outline take the colour further in
L = a.mean(2); S = a.max(2) - a.min(2); near = cv2.distanceTransform(u.astype(np.uint8), cv2.DIST_L2, 5) < 7; core = cv2.erode(u.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=5) > 0
loc = cv2.GaussianBlur(L * core, (0, 0), 14) / np.maximum(cv2.GaussianBlur(core.astype(np.float32), (0, 0), 14), 1e-3); bad = near & (L > loc * 1.22 + 12) & (S < 70) | ~u; bad = cv2.dilate(bad.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
_, lb = cv2.distanceTransformWithLabels(bad.astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lb.max() + 1, int); fl = np.arange(lb.size); g = ~bad.ravel(); idx[lb.ravel()[g]] = fl[g]; f = a.reshape(-1, 3)[idx[lb]].reshape(a.shape); b = cv2.GaussianBlur(f, (0, 0), 1.2); a[bad] = b[bad]; m.set_image('base', a, q=88); print('halo', round(100 * (bad & u).sum() / u.sum(), 1), '%')
# ---- feet
m.delete(m.sel(parts=[74, 86])); B = dict(bone='body'); YE = dict(color=(.62, .33, .03), rough=.6, metal=0., wear=.25, **B); BK = dict(color=(.012, .011, .012), rough=.25, metal=0., wear=.1, **B); CR = dict(color=(.55, .44, .31), rough=.85, metal=0., wear=.35, **B)
for sx in (-1, 1):
    x = sx * .021; m.lathe([x, 1.064, -.052], [x * 1.02, 1.056, -.118], [(0, .009), (.2, .0155), (.5, .0145), (.85, .008), (1, .005)], 18, angle=60, **CR); m.tube([[x, 1.057, -.108], [x, 1.0555, -.128], [x, 1.054, -.146]], [.0052, .0046, .005], 12, **YE)
    for dx, up, L_ in ((-.0075, .000, .021), (0, -.0015, .025), (.0075, .000, .021)):
        p = np.array([[x, 1.054, -.143], [x + dx * .8, 1.0515 + up, -.151 - L_ * .1], [x + dx * 1.1, 1.0475 + up, -.150 - L_ * .55], [x + dx * 1.05, 1.0435 + up, -.150 - L_ * .75]]); m.tube(p, [.0036, .0037, .0033, .0026], 10, **YE)
        q = p[-1]; m.tube([q + [0, .001, .002], q + [0, -.003, -.004], q + [0, -.0075, -.0035], q + [0, -.0105, .001]], [.0022, .0019, .0012, .0003], 8, **BK)
    m.tube([[x, 1.053, -.142], [x - sx * .002, 1.047, -.139], [x - sx * .002, 1.0425, -.143]], [.0036, .0033, .0026], 10, **YE); m.tube([[x - sx * .002, 1.0435, -.142], [x - sx * .002, 1.039, -.146], [x - sx * .002, 1.036, -.152]], [.0021, .0014, .0003], 8, **BK)
# ---- contour feathers: over the flank seam, round the throat and over the root of the tail
bod = m.sel(parts=[68]); rs = np.random.default_rng(2)
def feather(p, n, d, L_, W, col, tip, bone='body', lift=.0012, streak=None):
    n = unit(n); d = unit(np.asarray(d, float) - n * (np.asarray(d, float) @ n)); s = np.cross(n, d); R = 7; C = 5; V = []; K = []
    for i in range(R):
        t = i / (R - 1); w = W * np.sin(np.pi * min(.18 + t * .82, .93)) ** .8 * (1 if i < R - 1 else .45)
        for j in range(C): v = (j - 2) / 2; V.append(p + d * (t * L_) + s * (v * w) + n * (lift + .0022 * t - .0016 * v * v)); K.append(np.asarray(tip) if (t > .8 or abs(v) == 1 and t > .3) else np.asarray(streak) if streak is not None and v == 0 else np.asarray(col))
    V = np.array(V); T = np.vstack([V, V - n * .0007]); F = []; N_ = R * C
    for i in range(R - 1):
        for j in range(C - 1): a_, b_, c_, d_ = i * C + j, i * C + j + 1, (i + 1) * C + j + 1, (i + 1) * C + j; F += [[a_, b_, c_], [a_, c_, d_], [N_ + a_, N_ + c_, N_ + b_], [N_ + a_, N_ + d_, N_ + c_]]
    F = np.array(F); f0 = F[0]; F = F if np.cross(V[f0[1]] - V[f0[0]], V[f0[2]] - V[f0[0]]) @ n > 0 else F[:, ::-1]; o = m.add(T, F, bone=bone, color=(1, 1, 1), rough=.8, metal=0., wear=.15, angle=80)
    q = next(p_ for p_ in m.P if p_.get('new') and p_['mat'] == m.newmat('Sculpt r0.80 m0.00', .8, 0.)); D, i = cKDTree(T).query(q['A']['POSITION']); h = D < 1e-7; q['A']['COLOR_0'][h, :3] *= np.vstack([K, K])[i[h]]
BR = (.20, .105, .045); DB = (.075, .036, .016); BU = (.46, .30, .15); CM = (.62, .54, .42)
for sx in (-1, 1):
    for row, (dy, col, tip, st) in enumerate(((-.018, CM, BU, DB), (-.007, BU, CM, DB), (.006, BR, BU, DB), (.018, BR, BU, None))):
        for i in range(9):
            z = .078 - i * .0195 - (row % 2) * .0097; q = m.ray([sx * .3, 1.08 + dy + rs.normal() * .001, z], [-sx, 0, 0], bod)
            if q is None or z < -.105: continue
            n = np.array([sx, dy * 9, -.12]); q2 = m.ray([sx * .3, q[1], z - .012], [-sx, 0, 0], bod); n = unit(np.array([.012, 0, sx * -(q[0] - q2[0]) * -1]) * [sx, 1, 1] + [0, dy * .25, 0]) if q2 is not None else n; feather(q, n, [0, -.1, -1], .029, .0078, col, tip, streak=st)
for i in range(13):                                             # throat ruff, head bone, over the join of head and body
    t = -2.3 + i * 4.6 / 12; q = m.ray([.2 * np.sin(t), 1.098 - .2 * np.cos(t), .088], [-np.sin(t), np.cos(t), 0], m.sel(parts=[73, 68]))
    if q is not None: feather(q, [np.sin(t), -np.cos(t), .15], [0, 0, -1], .027, .0075, CM if abs(t) < 1.35 else BR, BU, streak=DB if abs(t) < 1.35 else None, bone='head')
for i in range(-3, 4):
    q = m.ray([i * .009, 1.3, -.098 - abs(i) * -.002], [0, -1, 0], bod)
    if q is not None: feather(q, [i * .05, 1, -.1], [i * .06, 0, -1], .036, .0082, BR, BU, streak=DB)
# ---- the dive: the wings fold to a narrow delta, tips straight back
def fold(sg, peak, new, droop):
    def f(t, q):
        yaw = 2 * np.degrees(np.arcsin(np.clip(q[:, 1] * sg, -1, 1))); lim = np.max(yaw); w = np.clip(yaw / lim, 0, 1); w = w * w * (3 - 2 * w); out = []
        for w_, o in zip(w, q):
            y_, z_ = np.radians(sg * new * w_) / 2, np.radians(-sg * droop * w_) / 2; A = np.array([0, np.sin(y_), 0, np.cos(y_)]); C = np.array([0, 0, np.sin(z_), np.cos(z_)]); N_ = np.r_[A[3] * C[:3] + C[3] * A[:3] + np.cross(A[:3], C[:3]), A[3] * C[3] - A[:3] @ C[:3]]; o = o * np.sign(o @ N_ or 1); r = o * (1 - w_) + N_ * w_; out.append(r / np.linalg.norm(r))
        return np.array(out)
    return f
for sd, sg in (('L', 1), ('R', -1)):
    m.clip('Stoop', 'arm.' + sd, fold(sg, 35, 66, 7)); m.clip('Stoop', 'fore.' + sd, fold(sg, 60, -6, 2)); m.clip('Stoop', 'hand.' + sd, fold(sg, 30, 27, 0))
m.clip('Stoop', 'body', lambda t, q: np.array([[np.sin(np.arcsin(np.clip(v[0], -1, 1)) * 1.35), 0, 0, np.cos(np.arcsin(np.clip(v[0], -1, 1)) * 1.35)] for v in q]))
m.save()
