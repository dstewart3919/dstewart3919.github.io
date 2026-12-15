"""Prototype-class hypercar, modelled by hand against four reference pictures (top, front, side, back).

Workflow (see HYPERCAR-NOTES.md): the pictures go through Image to Statue once for a rough imprint; the top-view
cut-out and colour masks of the other views are MEASURED (work/prof.py, work/prof2.py) and those numbers set the
tables below. Nothing from the imprint mesh is used as geometry. The car itself is built from designed surfaces:
  - hull: every station is a closed section made from an upper surface top(x, s) and a floor bot(x, s). top() is a
    smooth union of hand-set volumes (nose and cockpit tub, engine cover, front and rear fender pontoons, decks,
    channels) with carved vents and intakes; bot() carries the wheel wells and the diffuser ramp
  - canopy, wing, flap, tyres: smooth lofts and lathes;  fin, end plates, strakes, fences: chamfered plates
  - ribbons: light blades and accent lines laid exactly on the surface (surface and normal queried analytically)
  - carbon weave: Parallax Texture Generator "Woven fabric" (twill) detail + normal + parallax height, tri-planar
Units metres, +Z forward, +Y up, +X the driver's left; s = distance back from the splitter tip (z = LEN/2 - s).
   python3 build_hypercar.py   (about 25 s)"""
import sys, json, struct, zlib, base64
import numpy as np
from scipy.interpolate import PchipInterpolator
sys.path.insert(0, '/home/claude/mech'); sys.path.insert(0, '/home/claude/ptool')
import mech_model as M
from mech_model import lin, PARTS, Fr, emit, box, cyl, tube, prism

OUT = '/home/claude/hyper/'; TWILL = '/home/claude/ptool/out_twill'
LEN = 4.75; Z0 = LEN / 2; S0, S1 = 0.05, 4.58; z_ = lambda s: Z0 - s
CARBON = lin(0.17, 0.175, 0.19); DARKC = lin(0.065, 0.065, 0.07); UNDER = lin(0.05, 0.05, 0.055); GREY = lin(0.33, 0.34, 0.37); BLUE = lin(0.08, 0.42, 0.95)
STEEL = lin(0.45, 0.46, 0.48); STEELD = lin(0.16, 0.16, 0.17); GLASS = lin(0.03, 0.035, 0.045); RUBBER = lin(0.07, 0.07, 0.07)
L_BLUE = np.array([0.05, 0.36, 1.0]); L_WHITE = np.array([0.72, 0.9, 1.0]); L_RED = np.array([0.9, 0.04, 0.02])
PHOTO = {}                                                   # set by a caller for a picture-projected material (see build_hawk.py)
GROUPS = {'carbon': [], 'glass': [], 'rubber': []}          # smooth meshes: dict(V, T, C, bone); hard parts go through mech_model.PARTS
sp = lambda c, p: np.sign(c) * np.abs(c) ** (2.0 / p)
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
bump = lambda v, a, b, e: sstep(a - e, a + e, v) * (1 - sstep(b - e, b + e, v))
def P(ss, vv):
    f = PchipInterpolator(np.asarray(ss, float), np.asarray(vv, float)); lo, hi = ss[0], ss[-1]; return lambda s: f(np.clip(s, lo, hi))
def sup(t, p): return np.clip(1 - np.abs(t) ** p, 0, None) ** (1 / p)
def smax(a, b, k=0.035):
    h = np.clip(0.5 + 0.5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)

# ------------------------------------------------------------------ measured / designed tables (s -> metres)
W = P([0.05, 0.10, 0.18, 0.30, 0.50, 1.00, 1.40, 1.80, 2.20, 2.60, 3.00, 3.50, 3.95, 4.30, 4.58], [0.70, 0.80, 0.88, 0.92, 0.95, 0.97, 0.95, 0.90, 0.88, 0.90, 0.93, 0.96, 0.98, 0.97, 0.95])   # plan half-width (top view)
Dk = P([0.05, 0.10, 0.16, 0.32, 0.46, 1.15, 1.45, 1.80, 3.00, 3.80, 4.58], [0.15, 0.23, 0.27, 0.27, 0.22, 0.24, 0.52, 0.62, 0.62, 0.60, 0.56])                                                # deck / channel floor
Ht = P([0.05, 0.10, 0.16, 0.50, 0.90, 1.20, 1.60, 2.20, 2.50, 2.75, 2.90, 3.20, 3.60, 4.00, 4.30, 4.58], [0.21, 0.36, 0.44, 0.50, 0.60, 0.78, 0.86, 0.88, 0.95, 1.08, 1.10, 1.02, 0.90, 0.80, 0.74, 0.70])  # nose, tub, engine cover
Wt = P([0.05, 0.30, 0.60, 0.90, 1.20, 1.50, 1.80, 2.40, 2.90, 3.30, 3.80, 4.30, 4.58], [0.30, 0.29, 0.25, 0.27, 0.40, 0.50, 0.52, 0.52, 0.42, 0.30, 0.22, 0.16, 0.14])
Pt = P([0.05, 1.0, 1.5, 2.8, 3.5, 4.58], [2.4, 2.4, 5.0, 5.0, 3.2, 3.0])
Hf = P([0.05, 0.10, 0.16, 0.30, 0.55, 0.85, 1.05, 1.30, 1.55, 1.80, 2.10, 2.40, 3.0], [0.20, 0.36, 0.47, 0.63, 0.82, 0.94, 0.96, 0.93, 0.84, 0.72, 0.52, 0.30, 0.0])                              # front fender crown (side view)
Wf = P([0.05, 0.5, 1.0, 1.5, 2.0], [0.24, 0.27, 0.28, 0.25, 0.22])
Hr = P([1.6, 2.0, 2.5, 3.0, 3.5, 3.95, 4.3, 4.58], [0.0, 0.50, 0.64, 0.74, 0.84, 0.88, 0.85, 0.79])                                                                                          # rear fender crown
XF, XR, WR, RF = 0.70, 0.70, 0.29, 0.07
FLOOR, SF, SR, XW, WY, RT, RA, XWELL = 0.055, 0.98, 3.95, 0.80, 0.36, 0.36, 0.415, 0.60       # wheels: stations, track half-width, axle height, tyre and arch radius

def carve(x, s):
    ax = np.abs(x)
    m1 = bump(s, 0.72, 1.30, 0.035) * bump(ax, 0.56, 0.86, 0.03)            # front fender louvre tray
    m2 = bump(s, 3.50, 4.08, 0.05) * bump(ax, 0.56, 0.85, 0.04)             # rear fender intake
    m3 = bump(s, 3.05, 3.50, 0.05) * bump(ax, 0.40, 0.50, 0.025)            # ducts beside the engine cover
    return 0.03 * m1 + 0.10 * m2 + 0.05 * m3, np.maximum(np.maximum(m1, m2), m3)
def bot(x, s):
    ax = np.abs(np.asarray(x, float)); s = np.asarray(s, float) + 0 * ax; y = np.full(ax.shape, FLOOR); well = sstep(XWELL - 0.02, XWELL + 0.02, ax)
    for sw in (SF, SR):
        d2 = RA ** 2 - (s - sw) ** 2; arch = np.where(d2 > 0, WY + np.sqrt(np.maximum(d2, 0)), 0)
        if sw == SR: arch = np.where(s > SR, np.maximum(arch, 0.47), arch)
        y = np.maximum(y, arch * well)
    return np.maximum(y, FLOOR + 0.27 * sstep(3.9, 4.62, s) ** 1.2 * (1 - sstep(0.52, 0.58, ax)))
def top(x, s):
    x = np.asarray(x, float); ax = np.abs(x); s = np.asarray(s, float) + 0 * x
    y = Dk(s) + 0 * x
    y = smax(y, Ht(s) * sup(x / Wt(s), Pt(s)))
    tf = (ax - XF) / Wf(s); y = smax(y, Hf(s) * np.where(tf > 0, 1 - 0.10 * np.minimum(tf, 1.6) ** 2, sup(tf, 2.2)))
    tr = (ax - XR) / WR; y = smax(y, Hr(s) * np.where(tr > 0, 1 - 0.10 * np.minimum(tr, 1.6) ** 2, sup(tr, 2.2)))
    y = y - carve(x, s)[0]
    e = np.clip((ax - (W(s) - RF)) / RF, 0, 1); y = y - RF * (1 - np.sqrt(1 - e * e))          # rolled shoulder at the plan outline
    return np.maximum(y, bot(x, s) + 0.03)
def rec(s, y): return 0.13 * bump(s, 1.56, 3.40, 0.12) * bump(y, 0.16, 0.50, 0.07)          # side scallop between the wheels
def normal(x, s, e=0.004):
    dx = (top(x + e, s) - top(x - e, s)) / (2 * e); ds = (top(x, s + e) - top(x, s - e)) / (2 * e); n = np.stack([-dx, np.ones_like(dx), ds], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)
def s_at(x, y, hi=0.32, lo=S0):
    """station on the nose face where the surface reaches height y at lateral position x."""
    for _ in range(40):
        m = (lo + hi) / 2
        if float(top(np.array([x]), m)[0]) < y: lo = m
        else: hi = m
    return (lo + hi) / 2

# ------------------------------------------------------------------ mesh tools
def earclip(Q):
    Q = np.asarray(Q, float); n = len(Q); idx = list(range(n)); x, y = Q[:, 0], Q[:, 1]
    if 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y) < 0: idx.reverse()
    T = []; guard = 0
    while len(idx) > 3 and guard < 5000:
        m = len(idx); done = False; guard += 1
        for k in range(m):
            i0, i1, i2 = idx[k - 1], idx[k], idx[(k + 1) % m]; a, b, c = Q[i0], Q[i1], Q[i2]
            if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 1e-12: continue
            R = Q[[j for j in idx if j not in (i0, i1, i2)]]; cr = lambda p, q: (q[0] - p[0]) * (R[:, 1] - p[1]) - (q[1] - p[1]) * (R[:, 0] - p[0])
            if np.any((cr(a, b) > 1e-12) & (cr(b, c) > 1e-12) & (cr(c, a) > 1e-12)): continue
            T.append([i0, i1, i2]); idx.pop(k); done = True; break
        if not done: idx.pop(0)
    if len(idx) == 3: T.append(idx)
    return np.array(T)
def loft(group, bone, rings, cols, caps=('fan', 'fan'), closed=False):
    """Skin through closed rings. Caps get their own vertices (crisp edge): 'fan' for convex ends, 'ear' for any outline."""
    rings = np.asarray(rings, float); ns, nr, _ = rings.shape; V = rings.reshape(-1, 3); C = np.broadcast_to(np.asarray(cols, float), (ns, nr, 3)).reshape(-1, 3) if np.ndim(cols) != 3 else np.asarray(cols, float).reshape(-1, 3)
    j = np.arange(nr); j1 = (j + 1) % nr; T = []
    for i in range(ns if closed else ns - 1):
        a = i * nr; b = ((i + 1) % ns) * nr; T += [np.stack([a + j, b + j, a + j1], 1), np.stack([a + j1, b + j, b + j1], 1)]
    T = np.vstack(T); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); rc = rings.mean(1)[T[:, 0] // nr]
    if (fn * (V[T].mean(1) - rc)).sum() < 0: T = T[:, ::-1]
    Vs = [V]; Ts = [T]; Cs = [C]; off = len(V)
    for end, other, mode in ((0, 1, caps[0]), (ns - 1, ns - 2, caps[1])):
        if closed or not mode: continue
        R = rings[end]; d = R.mean(0) - rings[other].mean(0); Cr = C.reshape(ns, nr, 3)[end]
        if mode == 'fan': Vc = np.vstack([R, R.mean(0)]); Cc = np.vstack([Cr, Cr.mean(0)]); Tc = np.stack([np.full(nr, nr), j, j1], 1)
        else: Vc = R; Cc = Cr; Tc = earclip(R[:, np.sort(np.argsort(np.abs(d))[:2])])
        if np.cross(Vc[Tc[:, 1]] - Vc[Tc[:, 0]], Vc[Tc[:, 2]] - Vc[Tc[:, 0]]).sum(0) @ d < 0: Tc = Tc[:, ::-1]
        Vs.append(Vc); Cs.append(Cc); Ts.append(Tc + off); off += len(Vc)
    GROUPS[group].append(dict(V=np.vstack(Vs), T=np.vstack(Ts), C=np.vstack(Cs), bone=bone))
def sheet(group, bone, grid, col, hint=(0, 1, 0)):
    grid = np.asarray(grid, float); ns, nr, _ = grid.shape; V = grid.reshape(-1, 3); j = np.arange(nr - 1); T = []
    for i in range(ns - 1):
        a = i * nr; T += [np.stack([a + j, a + nr + j, a + j + 1], 1), np.stack([a + j + 1, a + nr + j, a + nr + j + 1], 1)]
    T = np.vstack(T)
    if np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]).sum(0) @ np.asarray(hint, float) < 0: T = T[:, ::-1]
    GROUPS[group].append(dict(V=V, T=T, C=np.tile(col, (len(V), 1)), bone=bone))
def lathe(group, bone, c, prof, col, n=44):
    """prof: closed loop of (radius, offset along X); revolved about the X axis through c."""
    prof = np.asarray(prof, float); th = np.arange(n) * 2 * np.pi / n
    loft(group, bone, [np.stack([c[0] + prof[:, 1], c[1] + prof[:, 0] * np.cos(t), c[2] + prof[:, 0] * np.sin(t)], 1) for t in th], col, closed=True)
def path(pts, step=0.02):
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; t = np.linspace(0, d[-1], max(int(d[-1] / step), 2) + 1)
    return np.stack([(PchipInterpolator(d, pts[:, k])(t) if len(pts) > 2 else np.interp(t, d, pts[:, k])) for k in range(pts.shape[1])], 1)
def part(V, N, col, glow=0.0, metal=0.0, bone='body'):
    n = len(V) // 2; i = np.arange(n - 1); T = np.vstack([np.stack([i, i + 1, n + i], 1), np.stack([i + 1, n + i + 1, n + i], 1)])
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fl = (fn * N[T].mean(1)).sum(1) < 0; T[fl] = T[fl][:, ::-1]
    D = np.zeros((len(V), 4)); D[:, 2] = glow; D[:, 3] = metal
    PARTS.append(dict(V=V, N=N, T=T, C=np.tile(col, (len(V), 1)), D=D, F=np.zeros(len(V)), bone=bone))
def ribbon(pts, width, col, glow=0.0, lift=0.005, mirror=True, step=0.02):
    """A strip lying on the upper surface along a path of (s, x) points; true width in metres."""
    Q = path(pts, step); tg = np.gradient(Q, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); pn = np.stack([-tg[:, 1], tg[:, 0]], 1)
    for sx in ((1, -1) if mirror else (1,)):
        def up(q):
            x = q[:, 1] * sx; n = normal(x, q[:, 0]); return np.stack([x, top(x, q[:, 0]), Z0 - q[:, 0]], 1) + n * lift, n
        k = np.ones((len(Q), 1))
        for _ in range(2):
            A, NA = up(Q + pn * width / 2 * k); Bv, NB = up(Q - pn * width / 2 * k); k = k * width / np.maximum(np.linalg.norm(A - Bv, axis=1, keepdims=True), 1e-6)
        part(np.vstack([A, Bv]), np.vstack([NA, NB]), col, glow)
def wribbon(pts, width, col, glow=0.0, lift=0.006):
    """A strip on the body side along a path of (s, y) points, both sides of the car."""
    Q = path(pts); tg = np.gradient(Q, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); pn = np.stack([-tg[:, 1], tg[:, 0]], 1)
    for sx in (1, -1):
        def up(q): return np.stack([sx * (W(q[:, 0]) - rec(q[:, 0], q[:, 1]) + lift), q[:, 1], Z0 - q[:, 0]], 1)
        A = up(Q + pn * width / 2); Bv = up(Q - pn * width / 2); N = np.tile([sx, 0.0, 0.0], (2 * len(Q), 1)); part(np.vstack([A, Bv]), N, col, glow)
def bar(bone, a, b, w, h, col, **kw):
    a = np.asarray(a, float); b = np.asarray(b, float); L = np.linalg.norm(b - a); ey = (a - b) / L
    ex = np.array([1.0, 0, 0]) if abs(ey[0]) < 0.9 else np.array([0, 0, 1.0]); ex = ex - (ex @ ey) * ey; ex /= np.linalg.norm(ex)
    box(Fr(bone, a, np.stack([ex, ey, np.cross(ex, ey)], 1)), (0, -L / 2, 0), (w, L, h), col, bev=kw.pop('bev', min(w, h) * 0.25), **kw)
def plate(bone, poly, x0, th, col, **kw):
    """Convex plate standing in the side plane: poly = (s, y) corners."""
    emit(Fr(bone), [[x0 + d, y, Z0 - s] for d in (-th / 2, th / 2) for s, y in poly], col, min(th * 0.3, 0.004), **kw)
def gtube(bone, pts, r, col=L_BLUE, glow=0.35, n=6):
    tube(Fr(bone), pts, r, col, segs=6, n=n, wear=0.0); PARTS[-1]['D'][:, 2] = glow
PAINT = dict(wear=0.0, tint=0.0)            # painted / clear-coated carbon part: joins the woven carbon material
def GLOW(g): return dict(glow=g, wear=0.0, tint=0.0)

# ------------------------------------------------------------------ hull sections
NT, NW, NBT = 112, 12, 48
_v = np.linspace(-1, 1, NT + 1); UT = 0.55 * np.sin(np.pi * _v / 2) + 0.45 * _v; UB = np.linspace(1, -1, NBT + 1)
def ring(s):
    w = float(W(s)); xt = UT * w; ss = s + 0 * xt; yt = top(xt, ss); msk = carve(xt, ss)[1]; axt = np.abs(xt); ct = np.tile(CARBON, (len(xt), 1))
    ct[(msk > 0.45) | ((s < 1.38) & (yt < float(Dk(s)) + 0.02) & (axt < 0.62)) | ((s < 0.2) & (yt < 0.21))] = DARKC
    yb_e = float(bot(np.array([w]), s)[0]); yt_e = float(yt[-1]); yw = yt_e + (yb_e - yt_e) * np.arange(1, NW) / NW; rc = rec(s, yw); xw = w - rc
    cw = np.where(rc[:, None] > 0.03, DARKC, CARBON); xb = UB * w; yb = bot(xb, s + 0 * xb); cb = np.tile(UNDER, (len(xb), 1))
    X = np.concatenate([xt, xw, xb, -xw[::-1]]); Y = np.concatenate([yt, yw, yb, yw[::-1]])
    return np.stack([X, Y, np.full(len(X), Z0 - s)], 1), np.vstack([ct, cw, cb, cw[::-1]])

# ------------------------------------------------------------------ canopy
Cw = P([1.10, 1.25, 1.50, 1.80, 2.20, 2.50, 2.85], [0.06, 0.24, 0.37, 0.42, 0.42, 0.38, 0.28]); Ch = P([1.10, 1.30, 1.60, 2.00, 2.30, 2.60, 2.85], [0.76, 0.90, 1.04, 1.13, 1.155, 1.15, 1.12])
CPX = CPY = 2.3                                           # squareness of the canopy section (across, up)
def can(s, k=1.0, n=44, t0=0.0, t1=180.0):
    w = float(Cw(s)); yb = float(top(np.array([w]), s)[0]) - 0.03; h = float(Ch(s)); t = np.radians(np.linspace(t0, t1, n))
    return np.stack([k * w * sp(np.cos(t), CPX), yb + k * (h - yb) * sp(np.sin(t), CPY), np.full(n, Z0 - s)], 1), w, yb
canpt = lambda s, t, k=1.012: can(s, k, 1, t, t)[0][0]

def wheel(nm, sx, xw, sw, hw):
    c = np.array([sx * xw, WY, Z0 - sw]); f = Fr('wheel.' + nm); ph = np.arange(24) * 2 * np.pi / 24
    lathe('rubber', 'wheel.' + nm, c, np.stack([0.2975 + 0.0625 * sp(np.sin(ph), 4.5), hw * sp(np.cos(ph), 4.5)], 1), RUBBER)
    o = lambda d, y=0.0, z=0.0: (c[0] + sx * d, c[1] + y, c[2] + z)
    cyl(f, o(-hw + 0.02), o(hw - 0.015), 0.240, STEELD, segs=32, bev=0.008, metal=1)                             # barrel
    cyl(f, o(hw - 0.07), o(hw - 0.01), 0.236, DARKC, r2=0.215, segs=32, bev=0.004, **PAINT)                      # dished aero disc
    for k in range(10):
        a = k * 36.0; ar = np.radians(a); box(f, o(hw - 0.004, 0.125 * np.cos(ar), 0.125 * np.sin(ar)), (0.014, 0.16, 0.034), STEELD, bev=0.005, rot=(a, 0, 0), top=(1, 0.6), metal=1)
    th = np.linspace(0, 2 * np.pi, 25); gtube('wheel.' + nm, [o(hw + 0.002, 0.200 * np.cos(t), 0.200 * np.sin(t)) for t in th], 0.007, glow=0.4, n=3)   # blue ring
    cyl(f, o(hw - 0.03), o(hw + 0.02), 0.062, STEELD, segs=20, bev=0.008, metal=1); prism(f, o(hw + 0.026), (1, 0, 0), 0.034, 0.02, STEEL, n=6, bev=0.004, metal=1)
    cyl(Fr('hub.' + nm if nm[0] == 'F' else 'root'), o(-hw + 0.03), o(-hw - 0.06), 0.11, STEELD, segs=16, bev=0.01, metal=1)                             # upright stub

def build():
    PARTS.clear(); [g.clear() for g in GROUPS.values()]; B = 'body'; f = Fr(B)
    # ---------------------------------------------------------------- hull
    SS = np.unique(np.round(np.concatenate([np.linspace(S0, 0.24, 26), np.linspace(0.24, S1, 232), [sw + k * (RA + e) for sw in (SF, SR) for k in (-1, 1) for e in (-0.004, 0.004)]]), 4))
    RC = [ring(s) for s in SS]; loft('carbon', B, [r for r, c in RC], [c for r, c in RC], caps=('ear', 'ear'))
    # ---------------------------------------------------------------- floor: splitter, fences, dive planes, skirts
    Wsp = P([0.0, 0.06, 0.2, 0.56], [0.74, 0.90, 0.99, 1.0]); y0, y1 = 0.035, 0.062
    loft('carbon', B, [[(-w, y1, z_(s)), (w, y1, z_(s)), (w, y1, z_(s)), (w, y0, z_(s)), (w, y0, z_(s)), (-w, y0, z_(s)), (-w, y0, z_(s)), (-w, y1, z_(s))] for s in np.linspace(0, 0.56, 15) for w in [float(Wsp(s))]], CARBON)
    lip = [(sx * float(Wsp(s)), 0.066, z_(s) + 0.004) for sx, sl in ((-1, [0.5, 0.3, 0.15, 0.06, 0.02, 0.0]), (1, [0.0, 0.02, 0.06, 0.15, 0.3, 0.5])) for s in sl]
    gtube(B, lip[:6] + [(x, 0.066, Z0 + 0.004) for x in (-0.4, 0.0, 0.4)] + lip[6:], 0.009, glow=0.4)
    for x in (-0.38, -0.13, 0.13, 0.38): box(f, (x, 0.13, z_(0.085)), (0.014, 0.14, 0.10), DARKC, bev=0.004, **PAINT)
    for sx in (-1, 1):
        plate(B, [(0.14, 0.04), (0.56, 0.04), (0.56, 0.17), (0.24, 0.15)], sx * 1.0, 0.012, CARBON, **PAINT)
        for yy, ln in ((0.27, 0.30), (0.40, 0.24)): box(f, (sx * 0.955, yy, z_(0.30)), (0.11, 0.010, ln), CARBON, bev=0.003, rot=(-10, sx * -10, sx * -6), **PAINT)
        box(f, (sx * 0.93, 0.048, z_(2.47)), (0.14, 0.028, 2.1), CARBON, bev=0.008, **PAINT)
        gtube(B, [(sx * 1.0, 0.066, z_(s)) for s in (1.45, 2.0, 2.9, 3.5)], 0.006, glow=0.3)
    # ---------------------------------------------------------------- cockpit canopy, roof panel, frames, scoop
    cs = np.concatenate([np.linspace(1.10, 1.3, 8), np.linspace(1.34, 2.85, 40)]); rg = []
    for s in cs:
        d, w, yb = can(s); rg.append(np.vstack([d, [[-0.6 * w, yb - 0.07, Z0 - s], [0.6 * w, yb - 0.07, Z0 - s]]]))
    loft('glass', B, rg, GLASS)
    sheet('carbon', B, [can(s, 1.012, 15, 60, 120)[0] for s in np.linspace(1.92, 2.86, 22)], CARBON)                     # roof panel
    for sgn in (1, -1):
        tt = lambda t: t if sgn > 0 else 180 - t
        tube(f, [canpt(s, tt(t)) for s, t in ((1.16, 8), (1.30, 24), (1.55, 42), (1.92, 60), (2.3, 60), (2.86, 60))], 0.013, CARBON, segs=6, n=6, wear=0.0)   # A pillar and cant rail
        tube(f, [canpt(2.42, tt(t)) for t in (2, 20, 40, 60)], 0.008, DARKC, segs=6, n=5, wear=0.0)                         # door cut
        tube(f, [canpt(s, tt(1.0), 1.02) for s in np.linspace(1.2, 2.85, 12)], 0.012, CARBON, segs=6, n=4, wear=0.0)        # sill of the glass
    tube(f, [canpt(1.92, t) for t in np.linspace(60, 120, 7)], 0.012, CARBON, segs=6, n=4, wear=0.0)                        # windscreen header
    box(f, (0, 1.185, z_(2.62)), (0.22, 0.11, 0.64), CARBON, bev=0.03, top=(0.75, 0.9), **PAINT); box(f, (0, 1.19, z_(2.295)), (0.16, 0.06, 0.02), DARKC, bev=0.008, **PAINT)
    box(f, (0, 1.265, z_(2.46)), (0.02, 0.06, 0.08), DARKC, bev=0.006, top=(1, 0.5), **PAINT)
    gtube(B, [(0, 1.243, z_(s)) for s in (2.36, 2.6, 2.9)], 0.006, glow=0.5, n=3)
    a = canpt(1.17, 90, 1.02); b = canpt(1.66, 90, 1.03); bar('wiper', a, b, 0.012, 0.012, DARKC, **PAINT); bar('wiper', a + (b - a) * 0.3 + [0, 0.006, 0], b + [0, 0.006, 0], 0.03, 0.008, DARKC, **PAINT)
    # ---------------------------------------------------------------- accent lines and light blades on the surface
    ribbon([(0.22, 0.10), (0.9, 0.24), (1.25, 0.42), (1.9, 0.555), (2.6, 0.55), (3.2, 0.36)], 0.014, L_BLUE, 0.45)        # V from the nose round the cockpit
    ribbon([(0.36, 0.57), (0.7, 0.545), (1.1, 0.545), (1.45, 0.57)], 0.03, BLUE, 0.2)                                       # fender inner edge
    ribbon([(0.66, 0.535), (0.66, 0.88)], 0.03, BLUE, 0.2); ribbon([(0.66, 0.535), (1.33, 0.535)], 0.024, BLUE, 0.2)        # louvre tray frame
    for k in range(3): ribbon([(0.33 + 0.085 * k, 0.0), (0.33 + 0.085 * k + 0.15, 0.17)], 0.026, GREY, 0.0, lift=0.004)      # chevrons on the nose
    ribbon([(2.95, 0.13), (4.45, 0.07)], 0.012, L_BLUE, 0.45); ribbon([(3.1, 0.53), (3.6, 0.50), (4.5, 0.56)], 0.014, L_BLUE, 0.4)
    ribbon([(3.47, 0.55), (3.47, 0.86)], 0.022, BLUE, 0.2)
    for sx in (-1, 1):
        for k in range(5):                                                                                                # louvre slats
            sl = 0.80 + 0.105 * k; box(f, (sx * 0.71, float(top(np.array([0.71]), sl)[0]) + 0.016, z_(sl)), (0.27, 0.008, 0.075), CARBON, bev=0.002, rot=(-24, 0, 0), **PAINT)
        box(f, (sx * 0.705, float(top(np.array([0.705]), 3.8)[0]) + 0.05, z_(3.82)), (0.25, 0.01, 0.42), DARKC, bev=0.003, rot=(4, 0, 0), **PAINT)   # intake mesh floor
    hl = lambda x, y: (s_at(x, y, hi=0.6), x)
    ribbon([hl(0.705, y) for y in (0.25, 0.33, 0.42, 0.52, 0.61, 0.68)], 0.05, DARKC, 0.0, lift=0.003, step=0.006)             # lamp housing
    ribbon([hl(0.725, y) for y in (0.25, 0.33, 0.42, 0.52, 0.61, 0.68)], 0.02, L_WHITE, 1.0, lift=0.006, step=0.006)          # head-lamp signature: blade up the fender nose ...
    ribbon([hl(x, 0.25) for x in np.linspace(0.72, 0.36, 9)], 0.016, L_WHITE, 1.0, lift=0.006, step=0.01)  # ... and a blade reaching in over the mouth
    ribbon([hl(0.725, 0.25), hl(0.70, 0.19)], 0.018, L_WHITE, 0.9, lift=0.006, step=0.004)
    wribbon([(1.46, 0.64), (1.50, 0.45), (1.56, 0.28)], 0.022, BLUE, 0.2)
    wribbon([(1.42, 0.60), (1.62, 0.50), (1.86, 0.30), (2.2, 0.20), (3.2, 0.17), (3.46, 0.30)], 0.014, L_BLUE, 0.45)        # side: down the door and along the sill
    wribbon([(1.75, 0.50), (2.6, 0.515), (3.3, 0.50)], 0.03, BLUE, 0.2)
    cyl(f, (0.50, 0.79, z_(2.72)), (0.535, 0.79, z_(2.72)), 0.042, STEEL, segs=18, bev=0.006, metal=1); cyl(f, (0.53, 0.79, z_(2.72)), (0.54, 0.79, z_(2.72)), 0.026, STEELD, segs=14, bev=0.0, metal=1)
    # ---------------------------------------------------------------- mirrors, front suspension seen through the channels
    for sx in (-1, 1):
        yb = float(top(np.array([0.80]), 1.5)[0]); bar(B, (sx * 0.80, yb - 0.01, z_(1.50)), (sx * 0.87, 1.0, z_(1.52)), 0.014, 0.035, CARBON, **PAINT)
        box(f, (sx * 0.89, 1.02, z_(1.52)), (0.16, 0.075, 0.09), CARBON, bev=0.025, rot=(0, sx * -8, 0), **PAINT); box(f, (sx * 0.89, 1.02, z_(1.52) - 0.047), (0.13, 0.055, 0.006), np.array([0.92, 0.93, 0.95]), bev=0.002, rot=(0, sx * -8, 0), metal=1); PARTS[-1]['grp'] = 'mirror'
        for a_, b_ in (((0.22, 0.40, 0.92), (0.58, 0.47, 1.0)), ((0.24, 0.33, 0.76), (0.58, 0.34, 0.98)), ((0.24, 0.50, 1.12), (0.57, 0.30, 1.0))):
            cyl(f, (sx * a_[0], a_[1], z_(a_[2])), (sx * b_[0], b_[1], z_(b_[2])), 0.013, STEELD, segs=8, bev=0.0, metal=1)
    # ---------------------------------------------------------------- shark fin, rear wing, flap, end plates
    fs = np.r_[np.linspace(2.9, 4.45, 11), 4.56]; ft = np.r_[np.full(11, 1.19), 1.13]; fb = Ht(fs) - 0.03
    for k in range(len(fs) - 1): plate(B, [(fs[k], fb[k]), (fs[k], ft[k]), (fs[k + 1], ft[k + 1]), (fs[k + 1], fb[k + 1])], 0.0, 0.022, CARBON, **PAINT)
    bar(B, (0, 1.197, z_(2.93)), (0, 1.197, z_(4.44)), 0.026, 0.012, L_BLUE, **GLOW(0.5))
    def foil(c, tk, cam, aoa, n=14):
        u = (1 - np.cos(np.linspace(0, np.pi, n))) / 2; yt = 5 * tk * (0.2969 * np.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1036 * u ** 4); yc = -cam * 4 * u * (1 - u)
        zz = np.r_[u, u[-2:0:-1]] * c; yy = np.r_[yc + yt, (yc - yt)[-2:0:-1]]; a = np.radians(aoa); return zz * np.cos(a) - yy * np.sin(a), zz * np.sin(a) + yy * np.cos(a)
    yw = lambda x: 1.07 + 0.07 * sstep(0.42, 0.98, abs(x))
    for bone, (ds, dy), sle, yo in (('body', foil(0.40, 0.11, 0.035, 8), 4.30, 0.0), ('flap', foil(0.16, 0.10, 0.02, 26), 4.585, 0.078)):
        loft('carbon', bone, [np.stack([np.full(len(ds), x), yw(x) + yo + dy, Z0 - (sle + ds)], 1) for x in np.linspace(-0.992, 0.992, 37)], CARBON)
    for sx in (-1, 1):
        plate(B, [(4.26, 1.25), (4.77, 1.31), (4.77, 1.02), (4.60, 0.73), (4.46, 0.73), (4.33, 1.0)], sx * 1.0, 0.014, CARBON, **PAINT)
        bar(B, (sx * 1.0, 1.31, z_(4.775)), (sx * 1.0, 0.98, z_(4.775)), 0.018, 0.012, L_BLUE, **GLOW(0.5)); bar(B, (sx * 1.0, 1.253, z_(4.26)), (sx * 1.0, 1.313, z_(4.77)), 0.018, 0.01, BLUE, **GLOW(0.2))
        plate(B, [(4.34, 0.60), (4.50, 0.60), (4.55, 1.075), (4.44, 1.075)], sx * 0.33, 0.014, CARBON, **PAINT)                 # pylons
    # ---------------------------------------------------------------- tail: panel, light bar, exhaust, rain light, diffuser
    zt = z_(S1); box(f, (0, 0.605, zt - 0.006), (1.72, 0.30, 0.03), DARKC, bev=0.012, **PAINT)
    for sx in (-1, 1):
        box(f, (sx * 0.50, 0.615, zt - 0.026), (0.64, 0.016, 0.012), L_BLUE * [1.6, 1.5, 1], bev=0.004, **GLOW(1.0)); box(f, (sx * 0.845, 0.652, zt - 0.026), (0.11, 0.016, 0.012), L_BLUE * [1.6, 1.5, 1], bev=0.004, rot=(0, 0, sx * 48), **GLOW(1.0))
        box(f, (sx * 0.50, 0.585, zt - 0.024), (0.60, 0.012, 0.01), STEELD, bev=0.003, metal=1)
        cyl(f, (sx * 0.062, 0.60, zt - 0.02), (sx * 0.062, 0.60, zt - 0.075), 0.047, STEEL, segs=6, bev=0.006, metal=1); cyl(f, (sx * 0.062, 0.60, zt - 0.066), (sx * 0.062, 0.60, zt - 0.078), 0.036, lin(0.02, 0.02, 0.02), segs=6, bev=0.0, **PAINT)
        for x in (0.22, 0.44): plate(B, [(4.05, 0.058), (4.64, 0.058), (4.64, 0.33), (4.05, 0.09)], sx * x, 0.012, CARBON, **PAINT)
        plate(B, [(4.30, 0.05), (4.66, 0.05), (4.66, 0.41), (4.42, 0.39)], sx * 0.90, 0.014, CARBON, **PAINT)
        gtube(B, [(sx * 0.90, y, z_(4.665)) for y in (0.05, 0.2, 0.41)], 0.007, glow=0.4, n=3)
    box(f, (0, 0.60, zt - 0.03), (0.30, 0.14, 0.05), STEELD, bev=0.04, metal=1); box(f, (0, 0.40, zt - 0.02), (0.06, 0.085, 0.02), L_RED, bev=0.006, **GLOW(0.6))
    gtube(B, [(x, 0.41 - 0.02 * (abs(x) < 0.5), z_(4.655)) for x in (-0.90, -0.55, -0.45, 0.0, 0.45, 0.55, 0.90)], 0.007, glow=0.4, n=4)
    box(f, (0, 0.36, zt + 0.06), (1.0, 0.07, 0.10), DARKC, bev=0.02, **PAINT)                                             # crash structure
    # ---------------------------------------------------------------- wheels
    for nm, sx, sw, hw in (('FL', 1, SF, 0.15), ('FR', -1, SF, 0.15), ('RL', 1, SR, 0.165), ('RR', -1, SR, 0.165)): wheel(nm, sx, XW, sw, hw)
    return PARTS

NAMES = ['root', 'body', 'flap', 'wiper', 'hub.FL', 'hub.FR', 'wheel.FL', 'wheel.FR', 'wheel.RL', 'wheel.RR']
PARENT = [-1, 0, 1, 1, 0, 0, 4, 5, 0, 0]
HEAD = np.array([[0, 0, 0], [0, 0.34, 0], [0, 1.148, Z0 - 4.585], [0, 0.80, Z0 - 1.17], [XW, WY, Z0 - SF], [-XW, WY, Z0 - SF], [XW, WY, Z0 - SF], [-XW, WY, Z0 - SF], [XW, WY, Z0 - SR], [-XW, WY, Z0 - SR]], float)

AO_H = 0.022        # occlusion voxel size (m); small objects such as weapons set this lower
AO_DENSE = False    # and sample their triangles densely

def export(out_name='hypercar', js_key='HYPERCAR', generator='hypercar-builder', mesh_name='Hypercar', out_dir=OUT, mats=None, scale=18.0, clips=None):
    """Build, bake occlusion, animate and write <out_name>.glb / .js. Another car can reuse this module: override the tables,
    build, NAMES, PARENT, HEAD (and GROUPS keys) on the module, then call export(). clips = [(name, fn(t, dur) -> (rotations by bone,
    translation of bone 1 or a dict of offsets by bone), seconds, extras)]; extras may set fps and cyclic (a loop whose end pose only
    LOOKS like its start, such as a track that has moved on by whole links, so the last frame is not forced back to the first)."""
    parts = build(); IDX = {n: i for i, n in enumerate(NAMES)}; NB = len(NAMES)
    LOCAL_T = np.array([HEAD[i] - (HEAD[PARENT[i]] if PARENT[i] >= 0 else 0) for i in range(NB)])
    def normals(V, T):
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
        for k in range(3): np.add.at(N, T[:, k], fn)
        return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    G = {}
    for key in GROUPS:
        if not GROUPS[key]: continue
        V = []; N = []; T = []; C = []; Bn = []; off = 0
        for m in GROUPS[key]:
            fn = np.cross(m['V'][m['T'][:, 1]] - m['V'][m['T'][:, 0]], m['V'][m['T'][:, 2]] - m['V'][m['T'][:, 0]]); m['T'] = m['T'][np.linalg.norm(fn, axis=1) > 1e-12]
            V.append(m['V']); N.append(m['N'] if 'N' in m else normals(m['V'], m['T'])); T.append(m['T'] + off); C.append(m['C']); Bn.append(np.full(len(m['V']), IDX[m['bone']])); off += len(m['V'])
        N = np.vstack(N); ln = np.linalg.norm(N, axis=1, keepdims=True)    # vertices left only on dropped zero-area faces get a unit stand-in normal
        N = np.where(ln > 1e-6, N / np.maximum(ln, 1e-12), np.array([0.0, 0.0, 1.0]))
        G[key] = dict(V=np.vstack(V), N=N, T=np.vstack(T), C=np.vstack(C), B=np.concatenate(Bn), D=None,
                      UV=np.vstack([m['UV'] for m in GROUPS[key]]) if all('UV' in m for m in GROUPS[key]) else None)   # UV: picture-projected groups (PHOTO)
    hv = {'hard': []}                                     # painted parts take the woven carbon (or the group named in p['grp']); metal and lights are hardware
    for p in parts: hv.setdefault(p.get('grp') or ('carbon' if (p['D'][:, 3].max() < 0.5 and p['D'][:, 2].max() < 0.01) else 'hard'), []).append(p)
    def pack(ps):
        V = []; N = []; T = []; C = []; D = []; Bn = []; off = 0
        for p in ps:
            V.append(p['V']); N.append(p['N']); T.append(p['T'] + off); C.append(p['C']); D.append(p['D']); Bn.append(np.full(len(p['V']), IDX[p['bone']])); off += len(p['V'])
        return dict(V=np.vstack(V), N=np.vstack(N), T=np.vstack(T), C=np.vstack(C), D=np.vstack(D), B=np.concatenate(Bn))
    for key in [k for k in hv if k != 'hard' and hv[k]]:
        hp = pack(hv[key]); g = G.get(key) or dict(V=np.zeros((0, 3)), N=np.zeros((0, 3)), T=np.zeros((0, 3), int), C=np.zeros((0, 3)), B=np.zeros(0, int)); n0 = len(g['V'])
        G[key] = dict(V=np.vstack([g['V'], hp['V']]), N=np.vstack([g['N'], hp['N']]), T=np.vstack([g['T'], hp['T'] + n0]), C=np.vstack([g['C'], hp['C']]), B=np.concatenate([g['B'], hp['B']]), D=None)
    if hv['hard']: G['hard'] = pack(hv['hard'])
    for g in G.values():
        V, N, T = g['V'], g['N'], g['T']; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-12]
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fl = (fn * N[T].mean(1)).sum(1) < 0; T[fl] = T[fl][:, ::-1]; g['T'] = T
    # ---------------------------------------------------------------- ambient occlusion (voxel bake)
    allV = np.vstack([g['V'] for g in G.values()]); h = AO_H; K_ = AO_H / 0.022; lo = allV.min(0) - 0.4 * K_; dims = np.ceil((allV.max(0) + 0.4 * K_ - lo) / h).astype(int); occ = np.zeros(dims, bool)
    for g in G.values():
        tri = g['V'][g['T']]
        if AO_DENSE:                                                          # small objects: sample every triangle densely enough that no voxel is skipped
            ed = np.maximum.reduce([np.linalg.norm(tri[:, 1] - tri[:, 0], axis=1), np.linalg.norm(tri[:, 2] - tri[:, 1], axis=1), np.linalg.norm(tri[:, 0] - tri[:, 2], axis=1)])
            nn = np.clip(np.ceil(ed / h * 1.5).astype(int), 1, 60)
            for ns in np.unique(nn):
                tt = tri[nn == ns]
                for a_ in range(ns + 1):
                    for b_ in range(ns + 1 - a_):
                        u, v = a_ / ns, b_ / ns; Pp = tt[:, 0] * (1 - u - v) + tt[:, 1] * u + tt[:, 2] * v; ij = np.floor((Pp - lo) / h).astype(int); occ[ij[:, 0], ij[:, 1], ij[:, 2]] = True
        else:
            for (u, v) in [(a / 6, b / 6) for a in range(7) for b in range(7 - a)]:
                Pp = tri[:, 0] * (1 - u - v) + tri[:, 1] * u + tri[:, 2] * v; ij = np.floor((Pp - lo) / h).astype(int); occ[ij[:, 0], ij[:, 1], ij[:, 2]] = True
    dirs = np.random.default_rng(3).normal(size=(32, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    for g in G.values():
        V, N = g['V'], g['N']; ao = np.zeros(len(V)); ws = np.zeros(len(V))
        for d in dirs:
            cv = N @ d; dd = np.where(cv[:, None] < 0, -d, d); w = np.abs(cv) + 0.05; hit = np.zeros(len(V))
            for dist in (0.06 * K_, 0.1 * K_, 0.17 * K_, 0.27 * K_, 0.4 * K_):
                Pp = V + N * 0.04 * K_ + dd * dist; ij = np.clip(np.floor((Pp - lo) / h).astype(int), 0, dims - 1); hit = np.maximum(hit, occ[ij[:, 0], ij[:, 1], ij[:, 2]] * (1.0 - dist / (0.55 * K_)))
            ao += w * (1 - hit); ws += w
        g['ao'] = 0.42 + 0.58 * np.clip(ao / ws, 0, 1) ** 1.1
    print(' '.join('%s %d' % (k, len(g['T'])) for k, g in G.items()), 'tris; parts', len(parts), file=sys.stderr)

    # ---------------------------------------------------------------- clips
    def q_axis(ax, deg):
        a = np.radians(deg) / 2; ax = np.asarray(ax, float); return np.array([*(ax / np.linalg.norm(ax) * np.sin(a)), np.cos(a)])
    def q_mul(a, b):
        ax, ay, az, aw = a; bx, by, bz, bw = b
        return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
    QI = np.array([0, 0, 0, 1.0]); rx = lambda d: q_axis((1, 0, 0), d); ry = lambda d: q_axis((0, 1, 0), d); rz = lambda d: q_axis((0, 0, 1), d)
    def qm(*q):
        o = QI
        for k in q: o = q_mul(o, k)
        return o
    TRAPZ = getattr(np, "trapezoid", None) or np.trapz; ss = sstep; TAU = 2 * np.pi; sin = np.sin; GLASS_N = globals().get('WIPER_AXIS', (0, 0.74, 0.67))
    def pose(body=QI, tr=(0, 0, 0), spin=0.0, steer=0.0, flap=0.0, wiper=0.0):
        """spin = wheel angle in degrees (forward roll), steer = front wheels (left +), flap: + air brake / - DRS open."""
        R = {'body': body, 'flap': rx(flap), 'wiper': q_axis(GLASS_N, wiper), 'hub.FL': ry(steer), 'hub.FR': ry(steer)}
        for n in ('FL', 'FR', 'RL', 'RR'): R['wheel.' + n] = rx(spin)
        return R, np.asarray(tr, float)
    REV = 5.0                                            # wheel turns per second in the driving clips (11.3 m/s on a 0.36 m tyre)
    def idle(t, d):
        w = TAU * t / d; return pose(qm(rz(0.12 * sin(23 * w)), rx(0.05 * sin(17 * w))), (0, 0.0015 * sin(29 * w), 0))
    def drive(t, d):
        w = TAU * t / d; return pose(qm(rx(0.35 * sin(2 * w)), rz(0.3 * sin(w))), (0, 0.006 * sin(2 * w + 1), 0), 360 * REV * t, 1.5 * sin(w))
    def launch(t, d):
        go = ss(0.9, 1.5, t); sq = go * (1 - 0.6 * ss(1.6, 3.6, t)); tt = np.linspace(0, t, 120); ang = 360 * REV * TRAPZ(ss(0.9, 3.4, tt), tt)
        return pose(qm(rx(-1.5 * sq + 0.25 * sin(40 * t) * (1 - go) * ss(0.1, 0.5, t)), rz(0.2 * sin(31 * t) * (1 - go))), (0, -0.012 * sq, 0), ang)
    def corner(t, d):
        w = TAU * t / d; st = 11 * sin(w); return pose(qm(rz(-0.22 * st), rx(0.3 * abs(sin(w)))), (0, -0.004 * abs(sin(w)), 0), 360 * REV * t, st)
    def brake(t, d):
        k = ss(0.5, 0.9, t) * (1 - ss(d - 0.9, d - 0.3, t)); tt = np.linspace(0, t, 120); ang = 360 * REV * TRAPZ(1 - ss(0.6, d - 0.8, tt), tt)
        return pose(rx(1.5 * k), (0, -0.008 * k, 0), ang, 0, 42 * ss(0.45, 0.75, t) * (1 - ss(d - 0.8, d - 0.3, t)))
    def systems(t, d):
        drs = ss(0.4, 0.9, t) * (1 - ss(1.8, 2.3, t)); st = 12 * sin(TAU * ss(2.4, 4.6, t)); wp = 38 * sin(TAU * 1.5 * ss(4.7, 6.7, t))
        return pose(rz(0.1 * sin(60 * t)), (0, 0, 0), 0, st, -24 * drs, wp)
    CLIPS = [('Idle', idle, 3.0, dict(loop=True)), ('Drive', drive, 2.0, dict(loop=True, speed=11.3)), ('Launch', launch, 4.0, dict(loop=False)),
             ('Corner', corner, 4.0, dict(loop=True, speed=11.3)), ('Brake', brake, 3.6, dict(loop=False)), ('Systems Check', systems, 7.2, dict(loop=False))]

    # ---------------------------------------------------------------- GLB
    import pxset
    chunks = []; views = []; accs = []; F32, U8, U32 = 5126, 5121, 5125
    def view(data, target=None):
        o = sum(len(c) for c in chunks); chunks.append(data + b'\x00' * ((-len(data)) % 4)); v = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def acc(arr, ct, typ, norm=False, target=None, mm=False):
        arr = np.ascontiguousarray(arr); a = {'bufferView': view(arr.tobytes(), target), 'componentType': ct, 'count': len(arr), 'type': typ}
        if norm: a['normalized'] = True
        if mm: a['min'] = arr.reshape(len(arr), -1).min(0).tolist(); a['max'] = arr.reshape(len(arr), -1).max(0).tolist()
        accs.append(a); return len(accs) - 1
    SCALE = scale; images = []; textures = []; SRC = 'parallax-texture-generator: Woven fabric (twill)'
    if 'carbon' in G:
        det, nrm, orm, hgt = pxset.pack(TWILL, size=512, mean=0.84, contrast=0.38)
        images = [{'bufferView': view(b), 'mimeType': 'image/webp', 'name': 'carbon_' + n} for b, n in ((det, 'detail'), (nrm, 'normal'), (hgt, 'height'))]
        textures = [{'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(3)]
    MATS = {'carbon': {'name': 'Carbon fibre', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.34}, 'normalTexture': {'index': 1, 'scale': 0.3},
                       'extras': {'matScale': SCALE, 'source': SRC, 'parallax': {'texture': 2, 'depth': [0.02, 0.02], 'source': SRC}}},
            'glass': {'name': 'Canopy glass', 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.05}},
            'rubber': {'name': 'Tyres', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.86}},
            'paint': {'name': 'Paint', 'pbrMetallicRoughness': {'metallicFactor': 0.6, 'roughnessFactor': 0.3}},
            'mirror': {'name': 'Mirror', 'pbrMetallicRoughness': {'baseColorFactor': [0.95, 0.96, 0.97, 1], 'metallicFactor': 1.0, 'roughnessFactor': 0.02}, 'extras': {'reflect': {'type': 'mirror'}}},
            'chrome': {'name': 'Chrome', 'pbrMetallicRoughness': {'baseColorFactor': [0.9, 0.9, 0.92, 1], 'metallicFactor': 1.0, 'roughnessFactor': 0.07}, 'extras': {'reflect': {'type': 'chrome'}}},
            'hard': {'name': 'Hardware and lights', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.45}, 'extras': {'procedural': 'mech', 'matScale': 3.0}}}
    MATS.update(mats or {}); prims = []; materials = []
    def attach(m):
        """A material may carry its own WebP images: _baseImage, _normalImage, _heightImage (parallax, with _depth), _emisImage (glow map)."""
        out ={k: (json.loads(json.dumps(v)) if isinstance(v, (dict, list)) else v) for k, v in m.items() if not k.startswith('_')}
        for slot, field in (('_baseImage', 'base'), ('_normalImage', 'normal'), ('_heightImage', 'height'), ('_emisImage', 'emis')):
            if slot not in m: continue
            images.append({'bufferView': view(m[slot]), 'mimeType': 'image/webp', 'name': out.get('name', 'material') + ' ' + field}); textures.append({'extensions': {'EXT_texture_webp': {'source': len(images) - 1}}}); ti = len(textures) - 1
            if field == 'base': out.setdefault('pbrMetallicRoughness', {})['baseColorTexture'] = {'index': ti}
            elif field == 'normal': out['normalTexture'] = {'index': ti, 'scale': m.get('_normalScale', 0.5)}
            elif field == 'height': out.setdefault('extras', {})['parallax'] = {'texture': ti, 'depth': m.get('_depth', [0.02, 0.02]), 'source': m.get('_source', 'parallax-texture-generator')}
            else: out['emissiveTexture'] = {'index': ti}
        return out
    if PHOTO:                                           # a picture-projected material: colour, normal and height images (height from the Parallax Texture Generator)
        b0 = len(images)
        for nm, blob_ in zip(('photo_colour', 'photo_normal', 'photo_height', 'photo_glow'), PHOTO['images']): images.append({'bufferView': view(blob_), 'mimeType': 'image/webp', 'name': nm}); textures.append({'extensions': {'EXT_texture_webp': {'source': len(images) - 1}}})
        MATS['photo'] = {'name': PHOTO.get('name', 'Projected picture'), 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': b0}, 'metallicFactor': PHOTO.get('metal', 0.0), 'roughnessFactor': PHOTO.get('rough', 0.8)},
                         'normalTexture': {'index': b0 + 1, 'scale': PHOTO.get('normal', 0.4)}, 'extras': {'parallax': {'texture': b0 + 2, 'depth': PHOTO['depth'], 'source': PHOTO.get('source', 'parallax-texture-generator')}}}
        if len(PHOTO['images']) > 3:                    # optional glow map (4th image): emissive = map x factor x strength
            g_ = PHOTO.get('glow', 1.0); MATS['photo']['emissiveTexture'] = {'index': b0 + 3}; MATS['photo']['emissiveFactor'] = [min(g_, 1.0)] * 3
            if g_ > 1: MATS['photo']['extensions'] = {'KHR_materials_emissive_strength': {'emissiveStrength': g_}}
        if 'photo' in G: G['photo']['ao'] = 0.55 + 0.45 * G['photo']['ao']
    for mi, (key, g) in enumerate(G.items()):
        n = len(g['V']); Jv = np.zeros((n, 4), np.uint8); Jv[:, 0] = g['B']; Wv = np.zeros((n, 4), np.uint8); Wv[:, 0] = 255; proc = key == 'hard'
        col = np.concatenate([np.clip(g['C'] * (1 if proc else g['ao'][:, None]), 0, 1), g['ao'][:, None] if proc else np.ones((n, 1))], 1)
        at = {'POSITION': acc(g['V'].astype(np.float32), F32, 'VEC3', target=34962, mm=True), 'NORMAL': acc(g['N'].astype(np.float32), F32, 'VEC3', target=34962),
              'COLOR_0': acc(np.round(col * 255).astype(np.uint8), U8, 'VEC4', True, 34962), 'JOINTS_0': acc(Jv, U8, 'VEC4', target=34962), 'WEIGHTS_0': acc(Wv, U8, 'VEC4', True, 34962)}
        if g.get('UV') is not None: at['TEXCOORD_0'] = acc(g['UV'].astype(np.float32), F32, 'VEC2', target=34962)
        if proc: at['_DETAIL'] = acc(np.round(np.clip(g['D'], 0, 1) * 255).astype(np.uint8), U8, 'VEC4', True, 34962); at['_FOLD'] = acc(np.zeros(n, np.float32), F32, 'SCALAR', target=34962)
        prims.append({'attributes': at, 'indices': acc(g['T'].astype(np.uint32).ravel(), U32, 'SCALAR', target=34963), 'material': mi}); materials.append(attach(MATS[key]))
    nodes = []
    for i, name in enumerate(NAMES):
        nd = {'name': name, 'translation': LOCAL_T[i].tolist()}; chn = [k for k in range(NB) if PARENT[k] == i]
        if chn: nd['children'] = chn
        nodes.append(nd)
    ibm = np.tile(np.eye(4, dtype=np.float32), (NB, 1, 1)); ibm[:, :3, 3] = -HEAD; ibm_acc = acc(np.transpose(ibm, (0, 2, 1)).copy(), F32, 'MAT4')
    nodes.append({'name': mesh_name + 'Mesh', 'mesh': 0, 'skin': 0}); nodes.append({'name': mesh_name, 'children': [0, NB]})
    anims = []
    for cname, fn_, dur, extra in (clips or CLIPS):
        extra = dict(extra); times = np.unique(np.concatenate([np.linspace(0, dur, int(round(dur * extra.get('fps', 30))) + 1), np.asarray(extra.pop('breaks', []), float)])); n = len(times)      # breaks: extra key times, e.g. just before and at a snap
        R = np.tile(QI, (n, NB, 1)); Tr = np.tile(LOCAL_T, (n, 1, 1))
        for i, t in enumerate(times):
            r_, tr = fn_(t if not extra.get('loop') or extra.get('cyclic') or i < n - 1 else 0.0, dur)
            if isinstance(tr, dict):
                for b, v in tr.items(): Tr[i, IDX[b]] = LOCAL_T[IDX[b]] + v
            else: Tr[i, 1] = LOCAL_T[1] + tr
            for b, q in r_.items(): R[i, IDX[b]] = q / np.linalg.norm(q)
        for i in range(1, n):
            fl = (R[i] * R[i - 1]).sum(1) < 0; R[i][fl] *= -1
        ta = acc(times.astype(np.float32), F32, 'SCALAR'); accs[ta]['min'] = [0.0]; accs[ta]['max'] = [float(dur)]; sm = []; chs = []
        for b in range(1, NB):
            if np.abs(R[:, b] - QI).max() > 1e-5: sm.append({'input': ta, 'output': acc(R[:, b].astype(np.float32), F32, 'VEC4'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': b, 'path': 'rotation'}})
            if b == 1 or np.abs(Tr[:, b] - LOCAL_T[b]).max() > 1e-7: sm.append({'input': ta, 'output': acc(Tr[:, b].astype(np.float32), F32, 'VEC3'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': b, 'path': 'translation'}})
        anims.append({'name': cname, 'samplers': sm, 'channels': chs, 'extras': extra})
    blob = b''.join(chunks)
    ext_used = ['EXT_texture_webp'] + sorted({k for mt in materials for k in (mt.get('extensions') or {})})
    gltf = {'asset': {'version': '2.0', 'generator': generator}, 'extensionsUsed': ext_used, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': [{'name': mesh_name, 'primitives': prims}],
            'skins': [{'joints': list(range(NB)), 'inverseBindMatrices': ibm_acc, 'skeleton': 0}], 'materials': materials, 'images': images, 'textures': textures, 'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    for k in ('images', 'textures'):
        if not gltf[k]: del gltf[k]
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob
    open(out_dir + out_name + '.glb', 'wb').write(out)
    open(out_dir + out_name + '.js', 'w').write('window.' + js_key + '_GLB_DEFLATE_B64="' + base64.b64encode(zlib.compress(out, 9)).decode() + '";\n')
    print(out_name + '.glb %.2f MB, %d tris, %d bones, size %s' % (len(out) / 1e6, sum(len(g['T']) for g in G.values()), NB, np.round(allV.max(0) - allV.min(0), 2)), file=sys.stderr)

if __name__ == '__main__': export()
