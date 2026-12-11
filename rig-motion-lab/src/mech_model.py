"""Hard-surface geometry for the hangar mech (IMG_3789), built from bevelled convex parts.

Every part is rigid (one bone). Units are metres, +Y up, +Z forward, +X is the robot's left.
Per-vertex data for the 'mech' shader:  colour (linear), detail = (hazard stripes, paint wear, glow, bare metal),
fold = stripe coordinate.
"""
import numpy as np
from scipy.spatial import ConvexHull

rng = np.random.default_rng(7)


def lin(r, g, b):
    return np.array([r, g, b], float) ** 2.2


# palette (picked from the photo, then lifted: the photo is dim and grimy; the shader adds the grime back)
YEL = lin(0.76, 0.53, 0.10)
YEL2 = lin(0.68, 0.47, 0.10)
DARK = lin(0.17, 0.18, 0.19)
GUN = lin(0.25, 0.26, 0.27)
STEEL = lin(0.36, 0.37, 0.38)
BLACK = lin(0.06, 0.06, 0.065)
RUBBER = lin(0.045, 0.045, 0.05)
REDH = lin(0.55, 0.10, 0.06)
GLASS = lin(0.03, 0.04, 0.05)
L_CYAN = np.array([0.15, 0.85, 1.0]); L_AMBER = np.array([1.0, 0.55, 0.08]); L_RED = np.array([1.0, 0.10, 0.06]); L_WARM = np.array([1.0, 0.72, 0.35])

PARTS = []   # dicts: V, N, T, C, D, F, bone


def euler(rx=0, ry=0, rz=0):
    a, b, c = np.radians([rx, ry, rz])
    Rx = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Ry = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    Rz = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


class Fr:
    """A placement frame: local points -> world rest pose, plus the bone the parts ride on."""
    def __init__(s, bone, o=(0, 0, 0), R=None):
        s.bone = bone; s.o = np.asarray(o, float); s.R = np.eye(3) if R is None else R

    @staticmethod
    def seg(bone, a, b):
        """Origin at a, local -Y runs from a to b, local X stays as close to world X as it can."""
        a = np.asarray(a, float); b = np.asarray(b, float)
        ey = (a - b) / np.linalg.norm(a - b)
        ex = np.array([1.0, 0, 0]); ex = ex - (ex @ ey) * ey; ex /= np.linalg.norm(ex)
        ez = np.cross(ex, ey)
        return Fr(bone, a, np.stack([ex, ey, ez], 1))

    def W(s, p):
        return s.o + np.asarray(p, float) @ s.R.T

    def D(s, d):
        return np.asarray(d, float) @ s.R.T


def _hull_tris(P):
    h = ConvexHull(P)
    T = h.simplices.copy(); n = h.equations[:, :3]
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    flip = (fn * n).sum(1) < 0
    T[flip] = T[flip][:, ::-1]
    return T, n, h


def _chamfer(P, bev):
    h = ConvexHull(P)
    eq = np.unique(np.round(h.equations, 5), axis=0)
    out = []
    for vi in h.vertices:
        v = P[vi]
        inc = eq[np.abs(eq[:, :3] @ v + eq[:, 3]) < 1e-4]
        if len(inc) < 2:
            out.append(v); continue
        for k in range(len(inc)):
            others = np.delete(inc[:, :3], k, 0)
            out.append(v - bev * others.sum(0))
    return np.array(out), eq[:, :3]


def emit(fr, P, col, bev=0.0, stripes=0.0, wear=0.3, glow=0.0, metal=0.0, fold=None, tint=0.05, smooth_axis=None, bevcol=None):
    """P: local convex point set. Chamfers it, triangulates flat-shaded, records shader attributes."""
    P = np.asarray(P, float)
    if bev > 0:
        Q, main_n = _chamfer(P, bev)
    else:
        Q = P; main_n = None
    T, n, _ = _hull_tris(Q)
    V = Q[T].reshape(-1, 3); N = np.repeat(n, 3, 0)
    nt = len(T)
    if main_n is not None:
        is_main = ((n @ main_n.T).max(1) > 0.9995)
    else:
        is_main = np.ones(nt, bool)
    if smooth_axis is not None:      # lathe-like part: smooth the side wall, keep caps flat, mid-angle = bevel
        a0, ax = smooth_axis
        d = np.abs(n @ ax)
        side = np.repeat(d < 0.3, 3)
        rad = (V - a0) - ((V - a0) @ ax)[:, None] * ax
        rad /= np.maximum(np.linalg.norm(rad, axis=1, keepdims=True), 1e-9)
        N = np.where(side[:, None], rad, N)
        is_main = (d < 0.3) | (d > 0.95)
    mainv = np.repeat(is_main, 3)
    c = np.asarray(col, float) * (1 + rng.uniform(-tint, tint))
    C = np.tile(c, (len(V), 1))
    if bevcol is not None:
        C[~mainv] = bevcol
    D = np.zeros((len(V), 4))
    D[:, 0] = stripes * mainv
    D[:, 1] = np.where(mainv, wear, 1.0)
    D[:, 2] = glow
    D[:, 3] = metal
    F = np.zeros(len(V)) if fold is None else fold(V)
    PARTS.append(dict(V=fr.W(V), N=fr.D(N), T=np.arange(len(V)).reshape(-1, 3), C=C, D=D, F=F, bone=fr.bone))
    return PARTS[-1]


def box(fr, c, s, col, bev=0.04, rot=(0, 0, 0), top=(1, 1), bot=(1, 1), shift=(0, 0), **kw):
    """Chamfered box. top/bot scale the +Y / -Y face in (x, z); shift slides the top face in (x, z)."""
    c = np.asarray(c, float); hx, hy, hz = np.asarray(s, float) / 2
    pts = []
    for sy, sc, sh in ((1, top, shift), (-1, bot, (0, 0))):
        for sx in (-1, 1):
            for sz in (-1, 1):
                pts.append([sx * hx * sc[0] + sh[0], sy * hy, sz * hz * sc[1] + sh[1]])
    pts = np.array(pts)
    R = euler(*rot)
    if kw.get('stripes') and 'fold' not in kw:
        Rc = R; cc = c; per = kw.pop('period', 0.42)
        kw['fold'] = lambda V: (((V - cc) @ Rc) @ np.array([1.0, 1.0, 1.0])) / per
    else:
        kw.pop('period', None)
    return emit(fr, c + pts @ R.T, col, bev, **kw)


def cyl(fr, a, b, r, col, r2=None, segs=20, bev=0.03, smooth=True, **kw):
    """Cylinder / cone frustum from a to b (local), bevelled rims, smooth wall."""
    a = np.asarray(a, float); b = np.asarray(b, float); r2 = r if r2 is None else r2
    ax = (b - a); L = np.linalg.norm(ax); ax /= L
    u = np.cross(ax, [0, 1, 0]);
    if np.linalg.norm(u) < 1e-6: u = np.cross(ax, [1, 0, 0])
    u /= np.linalg.norm(u); v = np.cross(ax, u)
    th = np.arange(segs) * 2 * np.pi / segs + (np.pi / segs)
    ring = np.cos(th)[:, None] * u + np.sin(th)[:, None] * v
    bv = min(bev, L * 0.45, r * 0.45, r2 * 0.45)
    pts = [a + ring * (r - bv), a + ax * bv + ring * r, b - ax * bv + ring * r2, b + ring * (r2 - bv)] if bv > 0 else [a + ring * r, b + ring * r2]
    return emit(fr, np.vstack(pts), col, 0.0, smooth_axis=(a, ax) if smooth else None, **kw)


def prism(fr, c, axis, r, h, col, n=6, rot0=0.0, bev=0.03, **kw):
    """n-sided flat-faced prism centred on c with its axis along `axis`."""
    c = np.asarray(c, float); ax = np.asarray(axis, float); ax /= np.linalg.norm(ax)
    u = np.cross(ax, [0, 1, 0]);
    if np.linalg.norm(u) < 1e-6: u = np.cross(ax, [1, 0, 0])
    u /= np.linalg.norm(u); v = np.cross(ax, u)
    th = np.arange(n) * 2 * np.pi / n + np.radians(rot0)
    ring = (np.cos(th)[:, None] * u + np.sin(th)[:, None] * v) * r
    return emit(fr, np.vstack([c - ax * h / 2 + ring, c + ax * h / 2 + ring]), col, bev, **kw)


def hub(fr, c, axis, layers, col=None, segs=24):
    """Stacked discs along an axis: layers = [(radius, thickness, colour)], starting at c."""
    c = np.asarray(c, float); ax = np.asarray(axis, float); ax /= np.linalg.norm(ax)
    t = 0.0
    for r, th, cl in layers:
        cyl(fr, c + ax * t, c + ax * (t + th), r, cl, segs=segs, bev=min(0.035, th * 0.3), metal=1.0 if cl is not YEL else 0.0, wear=0.5)
        t += th
    return c + ax * t


def bolts(fr, pts, normal, r=0.055, h=0.05, col=STEEL):
    n = np.asarray(normal, float); n /= np.linalg.norm(n)
    for p in pts:
        p = np.asarray(p, float)
        cyl(fr, p - n * 0.02, p + n * h, r, col, segs=6, bev=0.012, smooth=False, metal=1.0, tint=0.1)


def rect_bolts(fr, c, w, hgt, normal_axis=2, z=0.0, inset=0.1, **kw):
    """Four bolts at the corners of a w x hgt rectangle on the face whose normal is +normal_axis."""
    c = np.asarray(c, float); pts = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            p = c.copy()
            if normal_axis == 2: p += [sx * (w / 2 - inset), sy * (hgt / 2 - inset), z]
            elif normal_axis == 0: p += [z, sy * (hgt / 2 - inset), sx * (w / 2 - inset)]
            pts.append(p)
    nrm = [0, 0, 1] if normal_axis == 2 else [np.sign(z) or 1, 0, 0]
    if normal_axis == 2 and z < 0: nrm = [0, 0, -1]
    bolts(fr, pts, nrm, **kw)


def light(fr, c, s, colr, rot=(0, 0, 0), power=1.0):
    box(fr, c, s, colr, bev=0.01, rot=rot, glow=power, wear=0.0, tint=0.0)


def tube(fr, path, r, col, segs=10, n=28, metal=0.0, wear=0.15):
    """Hose / cable through control points (Catmull-Rom), smooth normals, open ends (buried in parts)."""
    P = np.asarray(path, float)
    P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2]); C_ = np.array(out)
    tan = np.gradient(C_, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True)
    u = np.cross(tan[0], [0, 1, 0]);
    if np.linalg.norm(u) < 1e-3: u = np.cross(tan[0], [1, 0, 0])
    u /= np.linalg.norm(u)
    V = []; N = []
    th = np.arange(segs) * 2 * np.pi / segs
    for k in range(len(C_)):
        u = u - (u @ tan[k]) * tan[k]; u /= np.linalg.norm(u); v = np.cross(tan[k], u)
        ring = np.cos(th)[:, None] * u + np.sin(th)[:, None] * v
        V.append(C_[k] + ring * r); N.append(ring)
    V = np.vstack(V); N = np.vstack(N); T = []
    for k in range(len(C_) - 1):
        for j in range(segs):
            a = k * segs + j; b = k * segs + (j + 1) % segs; c = a + segs; d = b + segs
            T += [[a, b, d], [a, d, c]]
    T = np.array(T)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    if (fn * N[T[:, 0]]).sum() < 0: T = T[:, ::-1]
    D = np.zeros((len(V), 4)); D[:, 1] = wear; D[:, 3] = metal
    PARTS.append(dict(V=fr.W(V), N=fr.D(N), T=T, C=np.tile(col, (len(V), 1)), D=D, F=np.zeros(len(V)), bone=fr.bone))


# ============================================================================ skeleton (rest pose)
LX = 1.95
J = {
    'root': (0, 0, 0), 'hips': (0, 5.35, 0), 'spine1': (0, 6.05, 0), 'head': (0, 8.95, 0.45),
    'upperarm.L': (2.95, 8.15, 0), 'forearm.L': (3.25, 5.95, 0.10), 'hand.L': (3.30, 3.95, 0.42), 'finger.L': (3.30, 3.30, 0.62),
    'thigh.L': (LX, 5.20, 0.0), 'shin.L': (LX, 3.02, 0.78), 'foot.L': (LX, 0.86, 0.0), 'toe.L': (LX, 0.30, 1.15),
}
PARENTS = {'root': None, 'hips': 'root', 'spine1': 'hips', 'head': 'spine1', 'upperarm.L': 'spine1', 'forearm.L': 'upperarm.L',
           'hand.L': 'forearm.L', 'finger.L': 'hand.L', 'thigh.L': 'hips', 'shin.L': 'thigh.L', 'foot.L': 'shin.L', 'toe.L': 'foot.L'}


def build():
    PARTS.clear()
    A = lambda n: np.array(J[n], float)

    # ------------------------------------------------------------------ pelvis (hips)
    f = Fr('hips')
    box(f, (0, 5.35, -0.05), (2.2, 1.05, 1.6), DARK, bev=0.08, metal=1)
    box(f, (0, 5.95, 0.0), (1.5, 0.35, 1.3), GUN, bev=0.05, metal=1)
    box(f, (0, 5.1, 0.9), (1.25, 1.45, 0.46), YEL, bev=0.07, bot=(0.62, 1), rot=(-6, 0, 0), wear=0.4)      # codpiece
    box(f, (0, 5.0, 1.15), (0.62, 0.68, 0.07), GUN, bev=0.02, rot=(-6, 0, 0), metal=1)
    rect_bolts(f, (0, 5.0, 1.15), 0.62, 0.68, z=0.04, inset=0.07, r=0.035)
    box(f, (0, 5.72, 0.95), (1.5, 0.32, 0.3), YEL2, bev=0.05, rot=(-12, 0, 0), wear=0.45)
    box(f, (0, 5.3, -0.95), (1.5, 0.95, 0.5), GUN, bev=0.07, metal=1)
    box(f, (0, 4.85, -0.3), (0.9, 0.5, 1.0), BLACK, bev=0.06, metal=1)
    cyl(f, (-1.3, 5.2, 0), (1.3, 5.2, 0), 0.5, BLACK, segs=20, metal=1)                                       # hip axle
    for sx in (-1, 1):
        box(f, (sx * 1.12, 5.7, 0.6), (1.15, 0.6, 0.62), YEL, bev=0.06, rot=(-10, 0, sx * -14), wear=0.4)   # hip skirts
        bolts(f, [(sx * 0.8, 5.76, 0.95), (sx * 1.45, 5.6, 0.92)], (0, 0.15, 1), r=0.045)
        cyl(f, (sx * 0.62, 5.75, 0.45), (sx * 0.75, 6.55, 0.62), 0.085, STEEL, segs=10, metal=1)              # waist pistons
        cyl(f, (sx * 0.62, 5.6, 0.45), (sx * 0.70, 6.15, 0.55), 0.13, BLACK, segs=10, metal=1)
        cyl(f, (sx * 0.7, 5.75, -0.55), (sx * 0.8, 6.5, -0.7), 0.085, STEEL, segs=10, metal=1)
        cyl(f, (sx * 0.7, 5.6, -0.55), (sx * 0.76, 6.1, -0.64), 0.13, BLACK, segs=10, metal=1)

    # ------------------------------------------------------------------ torso (spine1)
    f = Fr('spine1')
    hub(f, (0, 6.0, 0), (0, 1, 0), [(0.95, 0.14, BLACK), (0.82, 0.16, GUN), (0.95, 0.12, BLACK)], segs=28)    # waist bearing
    box(f, (0, 6.75, 0.05), (2.3, 0.8, 1.9), DARK, bev=0.1, bot=(0.75, 0.8), metal=1)                         # abdomen
    box(f, (0, 7.75, -0.15), (3.7, 2.1, 2.5), DARK, bev=0.14, metal=1)                                        # core
    box(f, (0, 8.82, -0.25), (3.3, 0.3, 2.2), GUN, bev=0.07, metal=1)                                         # top deck
    # chest prow: two angled plates meeting at the centre line, then lower plates
    for sx in (-1, 1):
        box(f, (sx * 1.0, 7.95, 1.12), (2.0, 1.25, 0.5), GUN, bev=0.08, rot=(-10, sx * 17, 0), metal=1, wear=0.5)
        box(f, (sx * 0.85, 7.02, 1.02), (1.55, 0.72, 0.55), DARK, bev=0.07, rot=(14, sx * 14, 0), metal=1)
        box(f, (sx * 1.82, 7.45, 0.35), (0.35, 1.9, 1.7), GUN, bev=0.08, rot=(0, 0, sx * -4), metal=1)        # flank
        bolts(f, [(sx * 0.3, 8.42, 1.5), (sx * 1.7, 8.42, 1.08), (sx * 1.75, 7.5, 1.2), (sx * 0.3, 7.45, 1.63)], (sx * 0.28, -0.17, 1), r=0.05)
        # shoulder bearing (the arm's own hub sits outside it)
        hub(f, (sx * 1.85, 8.15, 0), (sx, 0, 0), [(1.02, 0.22, BLACK), (0.9, 0.16, GUN), (1.0, 0.16, BLACK), (0.78, 0.2, DARK)], segs=28)
        # intake grilles on the flanks
        for k in range(4):
            box(f, (sx * 2.02, 7.15 + k * 0.17, 0.7), (0.06, 0.07, 0.8), BLACK, bev=0.01, metal=1)
    box(f, (0, 8.5, 1.02), (1.55, 0.6, 0.85), YEL, bev=0.09, rot=(-24, 0, 0), top=(0.8, 1), wear=0.45)        # collar plate
    box(f, (0, 8.05, 1.5), (0.5, 0.75, 0.3), YEL2, bev=0.05, rot=(-10, 0, 0), wear=0.5)                       # centre keel
    box(f, (-1.02, 8.05, 1.43), (1.25, 0.62, 0.06), YEL, bev=0.015, rot=(-10, -17, 0), stripes=1, period=0.36, wear=0.35)   # hazard panel
    box(f, (0.38, 7.28, 1.42), (0.95, 0.8, 0.5), GUN, bev=0.06, rot=(6, 6, 0), metal=1)                       # hatch block
    box(f, (0.38, 7.3, 1.69), (0.7, 0.5, 0.05), DARK, bev=0.012, rot=(6, 6, 0), metal=1)
    # chest lights
    light(f, (-1.32, 7.45, 1.33), (0.07, 0.3, 0.05), L_AMBER, rot=(-8, -17, 0), power=1.0)
    light(f, (-1.18, 7.45, 1.37), (0.07, 0.3, 0.05), L_AMBER, rot=(-8, -17, 0), power=1.0)
    box(f, (-1.25, 7.45, 1.30), (0.42, 0.46, 0.08), BLACK, bev=0.02, rot=(-8, -17, 0), metal=1)
    box(f, (-0.5, 7.12, 1.40), (0.62, 0.5, 0.16), BLACK, bev=0.03, rot=(12, -12, 0), metal=1)
    light(f, (-0.5, 7.22, 1.50), (0.34, 0.11, 0.05), L_CYAN, rot=(12, -12, 0), power=1.0)
    light(f, (-0.5, 7.04, 1.46), (0.34, 0.08, 0.05), L_AMBER, rot=(12, -12, 0), power=0.8)
    light(f, (0.38, 7.3, 1.73), (0.36, 0.07, 0.03), L_RED, rot=(6, 6, 0), power=0.9)
    for k in range(3):
        light(f, (1.02 + k * 0.16, 7.2, 1.33 - k * 0.04), (0.08, 0.08, 0.05), L_CYAN, rot=(12, 14, 0), power=0.9)
    for k in range(4):
        light(f, (1.2, 6.92 + k * 0.07, 1.2), (0.42, 0.03, 0.05), L_RED, rot=(14, 14, 0), power=0.55)
    # sensor pods either side of the head (amber on the robot's right, cyan on its left, as in the photo)
    for sx, lc in ((-1, L_AMBER), (1, L_CYAN)):
        box(f, (sx * 1.12, 9.2, 0.4), (0.85, 0.62, 1.05), GUN, bev=0.07, rot=(-6, sx * 8, 0), metal=1, wear=0.5)
        box(f, (sx * 1.12, 9.52, 0.32), (0.7, 0.1, 0.8), YEL2, bev=0.03, rot=(-6, sx * 8, 0), wear=0.5)
        box(f, (sx * 1.19, 9.18, 0.93), (0.56, 0.36, 0.08), BLACK, bev=0.02, rot=(-6, sx * 8, 0), metal=1)
        light(f, (sx * 1.2, 9.18, 0.97), (0.42, 0.24, 0.04), lc, rot=(-6, sx * 8, 0), power=0.9)
    # back: reactor pack, exhaust stacks, vents, hose sockets
    box(f, (0, 7.85, -1.55), (2.7, 2.1, 0.95), GUN, bev=0.12, metal=1)
    box(f, (0, 6.75, -1.25), (1.8, 0.6, 0.7), DARK, bev=0.08, metal=1)
    for k in range(6):
        box(f, (0, 7.15 + k * 0.24, -2.05), (1.5, 0.09, 0.08), BLACK, bev=0.015, metal=1)
    box(f, (0, 7.75, -2.0), (1.9, 1.7, 0.06), DARK, bev=0.015, metal=1)
    rect_bolts(f, (0, 7.75, -2.0), 1.9, 1.7, z=-0.03, inset=0.1)
    for sx in (-1, 1):
        cyl(f, (sx * 1.0, 8.6, -1.6), (sx * 1.05, 9.75, -1.75), 0.26, DARK, segs=16, metal=1)
        cyl(f, (sx * 1.05, 9.7, -1.75), (sx * 1.06, 9.95, -1.78), 0.31, BLACK, segs=16, metal=1)
        box(f, (sx * 1.02, 7.85, -2.02), (0.5, 1.5, 0.12), YEL, bev=0.03, stripes=1, period=0.3, wear=0.45)
        # hoses from the pack up over the shoulders
        tube(f, [(sx * 0.45, 8.85, -1.2), (sx * 0.6, 9.5, -0.9), (sx * 1.3, 9.55, -0.3), (sx * 1.75, 8.95, 0.05), (sx * 1.8, 8.3, 0.85)], 0.075, RUBBER)
        tube(f, [(sx * 0.25, 8.85, -1.3), (sx * 0.35, 9.35, -1.0), (sx * 0.5, 9.3, -0.2), (sx * 0.55, 8.9, 0.3)], 0.06, REDH if sx > 0 else RUBBER)
        cyl(f, (sx * 0.45, 8.8, -1.2), (sx * 0.45, 9.0, -1.2), 0.11, STEEL, segs=10, metal=1)
        cyl(f, (sx * 0.25, 8.8, -1.3), (sx * 0.25, 9.0, -1.3), 0.095, STEEL, segs=10, metal=1)
    tube(f, [(0.9, 7.6, 1.2), (1.5, 7.9, 1.35), (1.95, 7.7, 0.9), (2.02, 7.2, 0.3)], 0.055, RUBBER)
    tube(f, [(0.95, 7.45, 1.2), (1.55, 7.65, 1.3), (1.98, 7.4, 0.8), (2.02, 6.95, 0.2)], 0.045, REDH)

    # push the whole chest prow forward: the photo's torso overhangs the waist
    for p in PARTS:
        if p['bone'] == 'spine1':
            z = p['V'][:, 2]; y = p['V'][:, 1]
            t = np.clip((z - 0.6) / 0.6, 0, 1); t = t * t * (3 - 2 * t)
            k = np.clip((y - 6.5) / 0.6, 0, 1) * np.clip((9.05 - y) / 0.3, 0, 1)
            p['V'][:, 2] = z + 0.34 * t * k
    # ------------------------------------------------------------------ head
    f = Fr('head')
    cyl(f, (0, 8.8, 0.4), (0, 9.08, 0.42), 0.5, BLACK, segs=20, metal=1)
    box(f, (0, 9.52, 0.45), (1.25, 0.98, 1.36), YEL, bev=0.22, top=(0.72, 0.8), wear=0.42)                        # helmet
    box(f, (0, 10.0, 0.4), (0.32, 0.1, 1.0), DARK, bev=0.03, metal=1)                                          # dark crest stripe
    for sx in (-1, 1):
        box(f, (sx * 0.34, 9.96, 0.4), (0.1, 0.08, 0.85), DARK, bev=0.02, rot=(0, 0, sx * -12), metal=1)
        hub(f, (sx * 0.6, 9.4, 0.3), (sx, 0, 0), [(0.26, 0.08, BLACK), (0.18, 0.07, STEEL)], segs=14)          # ear discs
        box(f, (sx * 0.44, 9.2, 1.03), (0.34, 0.32, 0.32), YEL2, bev=0.06, rot=(0, sx * 20, 0), wear=0.5)         # cheek guards
    box(f, (0, 9.47, 1.07), (1.0, 0.32, 0.22), BLACK, bev=0.04, metal=1)                                        # visor housing
    box(f, (0, 9.47, 1.16), (0.84, 0.19, 0.08), GLASS, bev=0.02, metal=1, wear=0.0)
    light(f, (0.16, 9.47, 1.205), (0.18, 0.1, 0.02), L_WARM, power=1.0)
    light(f, (-0.22, 9.47, 1.205), (0.07, 0.07, 0.02), L_AMBER, power=0.6)
    box(f, (0, 9.16, 1.05), (0.46, 0.22, 0.32), GUN, bev=0.04, metal=1)                                           # chin
    cyl(f, (0.42, 9.85, -0.05), (0.5, 10.45, -0.2), 0.025, STEEL, segs=6, metal=1)                            # antenna

    # ------------------------------------------------------------------ left arm (mirrored later)
    sh, el, wr, fg = A('upperarm.L'), A('forearm.L'), A('hand.L'), A('finger.L')
    f = Fr('upperarm.L')
    hub(f, (2.6, 8.15, 0), (1, 0, 0), [(0.86, 0.2, GUN), (0.7, 0.3, BLACK)], segs=24)
    box(f, (3.55, 8.62, 0.0), (1.75, 1.75, 2.25), YEL, bev=0.16, rot=(0, 0, -9), top=(0.86, 0.84), wear=0.45)  # pauldron
    box(f, (3.5, 7.72, 0.0), (1.5, 0.3, 2.0), DARK, bev=0.07, rot=(0, 0, -9), metal=1)
    box(f, (3.58, 8.55, 1.13), (1.15, 0.26, 0.07), GUN, bev=0.02, rot=(0, 0, 38), metal=1)                     # diagonal dark bar
    box(f, (3.58, 8.55, -1.13), (1.15, 0.26, 0.07), GUN, bev=0.02, rot=(0, 0, -38), metal=1)
    box(f, (3.5, 7.98, 1.12), (1.3, 0.34, 0.06), YEL, bev=0.015, rot=(0, 0, -9), stripes=1, period=0.3, wear=0.35)
    box(f, (4.42, 8.45, 0.0), (0.08, 1.0, 1.5), GUN, bev=0.02, rot=(0, 0, -9), metal=1)                        # outer panel
    bolts(f, [(2.95, 9.05, 1.05), (4.05, 8.9, 1.05), (4.2, 8.05, 1.14), (2.95, 8.25, 1.14)], (0, 0, 1), r=0.075, h=0.07)
    bolts(f, [(2.95, 9.05, -1.05), (4.05, 8.9, -1.05), (4.2, 8.05, -1.14), (2.95, 8.25, -1.14)], (0, 0, -1), r=0.075, h=0.07)
    bolts(f, [(4.47, 8.8, 0.6), (4.47, 8.8, -0.6), (4.52, 8.1, 0.6), (4.52, 8.1, -0.6)], (1, 0.15, 0), r=0.06)
    ua = Fr.seg('upperarm.L', sh + [0.2, -0.45, 0], el)
    box(ua, (0, -0.85, 0), (0.95, 1.6, 1.05), DARK, bev=0.08, metal=1)
    box(ua, (0.5, -0.95, 0), (0.22, 1.15, 0.95), YEL2, bev=0.05, wear=0.5)
    box(ua, (0, -0.95, 0.52), (0.7, 0.9, 0.16), GUN, bev=0.04, metal=1)
    box(ua, (0, -0.62, 0.6), (0.34, 0.2, 0.06), BLACK, bev=0.015, metal=1)
    light(ua, (0, -0.62, 0.635), (0.24, 0.1, 0.02), L_AMBER, power=0.9)
    cyl(ua, (-0.3, -0.4, -0.5), (-0.3, -1.55, -0.45), 0.11, STEEL, segs=10, metal=1)
    cyl(ua, (-0.3, -0.3, -0.5), (-0.3, -1.0, -0.47), 0.16, BLACK, segs=10, metal=1)
    f = Fr('forearm.L')
    cyl(f, el + [-0.72, 0, 0], el + [0.72, 0, 0], 0.5, BLACK, segs=22, metal=1)                                # elbow
    for sx in (-1, 1):
        cyl(f, el + [sx * 0.72, 0, 0], el + [sx * 0.86, 0, 0], 0.36, GUN, segs=18, metal=1)
    cyl(f, el + [-0.55, 0.1, -0.55], el + [0.55, 0.1, -0.55], 0.2, GUN, segs=14, metal=1)
    fa = Fr.seg('forearm.L', el, wr)
    box(fa, (0, -0.32, 0), (0.95, 0.5, 1.0), DARK, bev=0.07, metal=1)
    box(fa, (0, -1.15, 0.03), (1.2, 1.55, 1.3), YEL, bev=0.11, bot=(0.9, 0.9), wear=0.45)                      # gauntlet
    box(fa, (0.61, -1.15, 0.03), (0.07, 1.1, 0.85), GUN, bev=0.02, metal=1)
    box(fa, (-0.61, -1.15, 0.03), (0.07, 1.1, 0.85), GUN, bev=0.02, metal=1)
    box(fa, (0, -1.1, 0.69), (0.8, 1.15, 0.07), YEL2, bev=0.02, wear=0.55)
    box(fa, (0, -0.52, 0.66), (1.0, 0.16, 0.1), GUN, bev=0.03, metal=1)
    rect_bolts(fa, (0, -1.1, 0.69), 0.8, 1.15, z=0.03, inset=0.09, r=0.04)
    rect_bolts(fa, (0, -1.15, 0.03), 0.85, 1.1, normal_axis=0, z=0.65, inset=0.09, r=0.04)
    box(fa, (0, -1.98, 0.0), (0.8, 0.22, 0.85), BLACK, bev=0.05, metal=1)                                      # cuff
    f = Fr('hand.L')
    cyl(f, wr + [0, 0.12, 0], wr + [0, -0.12, -0.02], 0.36, BLACK, segs=16, metal=1)                           # wrist
    hd = Fr.seg('hand.L', wr, fg)
    box(hd, (0, -0.4, 0), (0.95, 0.62, 0.5), DARK, bev=0.07, metal=1)                                          # palm
    box(hd, (0.05, -0.36, -0.28), (0.85, 0.6, 0.12), YEL2, bev=0.04, wear=0.55)                                # back-of-hand plate
    # thumb (rides the hand)
    th0 = Fr('hand.L', hd.W((-0.5, -0.35, 0.12)), hd.R @ euler(25, 0, 40))
    box(th0, (0, -0.2, 0), (0.24, 0.42, 0.26), GUN, bev=0.04, metal=1)
    cyl(th0, (-0.14, -0.42, 0), (0.14, -0.42, 0), 0.12, BLACK, segs=10, metal=1)
    th1 = Fr('hand.L', th0.W((0, -0.42, 0)), th0.R @ euler(35, 0, -20))
    box(th1, (0, -0.2, 0), (0.2, 0.38, 0.22), DARK, bev=0.04, bot=(0.6, 0.6), metal=1)
    # three fingers, two links each, slightly curled (ride finger.L)
    for k, fx in enumerate((-0.31, 0.0, 0.31)):
        k0 = Fr('finger.L', hd.W((fx, -0.72, 0.03)), hd.R @ euler(22, 0, 0))
        cyl(k0, (-0.13, 0, 0), (0.13, 0, 0), 0.13, BLACK, segs=10, metal=1)
        box(k0, (0, -0.25, 0), (0.25, 0.46, 0.27), GUN, bev=0.04, metal=1)
        box(k0, (0, -0.25, -0.15), (0.2, 0.3, 0.05), YEL2, bev=0.015, wear=0.6)
        k1 = Fr('finger.L', k0.W((0, -0.5, 0)), k0.R @ euler(38, 0, 0))
        cyl(k1, (-0.12, 0, 0), (0.12, 0, 0), 0.115, BLACK, segs=10, metal=1)
        box(k1, (0, -0.22, 0), (0.22, 0.42, 0.23), DARK, bev=0.04, bot=(0.65, 0.6), metal=1)

    # ------------------------------------------------------------------ left leg (mirrored later)
    hp, kn, an, to = A('thigh.L'), A('shin.L'), A('foot.L'), A('toe.L')
    f = Fr('thigh.L')
    hub(f, hp + [0.78, 0, 0], (1, 0, 0), [(0.86, 0.16, BLACK), (0.72, 0.1, GUN), (0.5, 0.09, BLACK), (0.24, 0.07, STEEL)], segs=28)
    hub(f, hp + [-0.72, 0, 0], (-1, 0, 0), [(0.7, 0.12, BLACK), (0.5, 0.08, GUN)], segs=22)
    cyl(f, hp + [-0.72, 0, 0], hp + [0.78, 0, 0], 0.62, DARK, segs=22, metal=1)
    th = Fr.seg('thigh.L', hp, kn)
    box(th, (0, -1.1, -0.05), (1.2, 2.0, 1.25), DARK, bev=0.09, metal=1)
    box(th, (0.02, -1.02, 0.62), (1.7, 1.9, 0.5), YEL, bev=0.1, top=(0.86, 1), bot=(0.94, 1), wear=0.42)      # front armour
    box(th, (0.02, -0.52, 0.88), (1.25, 0.62, 0.08), STEEL, bev=0.02, rot=(0, 0, 26), metal=1, wear=0.6)       # grey diagonal plate
    box(th, (0.8, -1.08, 0.0), (0.24, 1.7, 1.3), YEL2, bev=0.06, wear=0.5)
    box(th, (-0.74, -1.2, 0.0), (0.16, 1.4, 1.1), GUN, bev=0.04, metal=1)
    box(th, (0, -1.15, -0.74), (1.1, 1.5, 0.34), GUN, bev=0.07, metal=1)
    box(th, (0.02, -1.62, 0.9), (0.8, 0.36, 0.07), GUN, bev=0.015, metal=1)
    bolts(th, [(-0.58, -0.25, 0.88), (0.62, -0.25, 0.88), (-0.66, -1.82, 0.88), (0.68, -1.82, 0.88), (0.66, -1.15, 0.88), (-0.64, -1.15, 0.88)], (0, 0, 1), r=0.06)
    cyl(th, (0.0, -0.5, -0.86), (0.0, -1.9, -0.76), 0.11, STEEL, segs=10, metal=1)
    cyl(th, (0.0, -0.4, -0.86), (0.0, -1.2, -0.8), 0.17, BLACK, segs=10, metal=1)
    f = Fr('shin.L')
    cyl(f, kn + [-0.8, 0, 0], kn + [0.8, 0, 0], 0.55, BLACK, segs=24, metal=1)                                 # knee
    hub(f, kn + [0.8, 0, 0], (1, 0, 0), [(0.68, 0.13, BLACK), (0.54, 0.1, GUN), (0.3, 0.08, STEEL)], segs=24)
    hub(f, kn + [-0.8, 0, 0], (-1, 0, 0), [(0.6, 0.1, BLACK), (0.42, 0.08, GUN)], segs=22)
    sn = Fr.seg('shin.L', kn, an)
    box(sn, (0, 0.0, 0.7), (1.65, 1.3, 0.34), GUN, bev=0.09, rot=(10, 0, 0), top=(0.85, 1), bot=(0.92, 1), metal=1, wear=0.5)  # knee plate
    box(sn, (0, 0.0, 0.89), (1.25, 0.08, 0.03), YEL2, bev=0.008, rot=(10, 0, 40), wear=0.85)                    # worn X
    box(sn, (0, 0.0, 0.89), (1.25, 0.08, 0.03), YEL2, bev=0.008, rot=(10, 0, -40), wear=0.85)
    bolts(sn, [(-0.6, 0.5, 0.95), (0.6, 0.5, 0.95), (-0.66, -0.46, 0.8), (0.66, -0.46, 0.8)], (0, 0.17, 1), r=0.065)
    box(sn, (0, -1.05, -0.02), (1.1, 1.95, 1.2), DARK, bev=0.09, metal=1)
    box(sn, (0, -1.28, 0.6), (1.75, 1.55, 0.7), YEL, bev=0.12, top=(0.8, 0.78), wear=0.42)                      # shin armour
    box(sn, (0, -1.25, 0.97), (0.9, 0.95, 0.07), YEL2, bev=0.02, wear=0.55)
    rect_bolts(sn, (0, -1.25, 0.97), 0.9, 0.95, z=0.03, inset=0.09, r=0.045)
    prism(sn, (0.92, -0.95, 0.05), (1, 0, 0), 0.74, 0.24, YEL, n=6, bev=0.05, wear=0.5)                         # hex side plates
    prism(sn, (-0.9, -0.95, 0.05), (1, 0, 0), 0.64, 0.18, YEL2, n=6, bev=0.04, wear=0.5)
    cyl(sn, (1.03, -0.95, 0.05), (1.11, -0.95, 0.05), 0.24, GUN, segs=12, metal=1)
    box(sn, (0, -1.1, -0.72), (1.25, 1.55, 0.4), YEL2, bev=0.08, top=(0.8, 1), wear=0.5)                        # calf
    box(sn, (0, -1.98, 0.1), (1.4, 0.3, 1.4), GUN, bev=0.07, metal=1)                                           # ankle collar
    f = Fr('foot.L')
    cyl(f, an + [-0.9, 0, 0], an + [0.9, 0, 0], 0.46, BLACK, segs=22, metal=1)                                  # ankle
    hub(f, an + [0.9, 0, 0], (1, 0, 0), [(0.58, 0.1, BLACK), (0.44, 0.08, GUN), (0.22, 0.06, STEEL)], segs=22)
    hub(f, an + [-0.9, 0, 0], (-1, 0, 0), [(0.5, 0.08, BLACK), (0.34, 0.06, GUN)], segs=20)
    box(f, (LX, 0.46, 0.15), (1.95, 0.86, 2.0), GUN, bev=0.1, top=(0.78, 0.78), metal=1, wear=0.5)              # foot body
    box(f, (LX, 0.95, 0.45), (1.35, 0.24, 1.05), YEL2, bev=0.05, rot=(14, 0, 0), wear=0.55)                     # instep cover
    box(f, (LX, 0.38, -1.05), (1.45, 0.7, 0.8), DARK, bev=0.1, bot=(1, 0.75), shift=(0, 0.08), metal=1)         # heel
    box(f, (LX, 0.09, -0.2), (2.1, 0.18, 2.7), BLACK, bev=0.04, metal=1)                                        # sole
    cyl(f, (LX - 0.5, 0.75, -0.75), (LX - 0.5, 1.5, -0.5), 0.09, STEEL, segs=10, metal=1)                       # heel pistons
    cyl(f, (LX + 0.5, 0.75, -0.75), (LX + 0.5, 1.5, -0.5), 0.09, STEEL, segs=10, metal=1)
    f = Fr('toe.L')
    for sx in (-1, 1):
        box(f, (LX + sx * 0.53, 0.42, 1.85), (0.88, 0.72, 1.5), GUN, bev=0.08, top=(0.8, 0.5), shift=(0, -0.28), metal=1, wear=0.6)
        box(f, (LX + sx * 0.53, 0.74, 1.42), (0.6, 0.13, 0.55), YEL2, bev=0.03, rot=(13, 0, 0), wear=0.6)
        box(f, (LX + sx * 0.53, 0.08, 1.88), (0.92, 0.16, 1.45), BLACK, bev=0.04, metal=1)
        box(f, (LX + sx * 0.53, 0.3, 2.62), (0.5, 0.34, 0.22), STEEL, bev=0.05, top=(0.8, 0.6), metal=1, wear=0.7)   # toe cap
    cyl(f, to + [-1.0, 0.05, 0], to + [1.0, 0.05, 0], 0.3, BLACK, segs=16, metal=1)

    # ------------------------------------------------------------------ mirror the left limbs to the right
    left = [p for p in PARTS if p['bone'].endswith('.L')]
    for p in left:
        V = p['V'] * [-1, 1, 1]; N = p['N'] * [-1, 1, 1]
        PARTS.append(dict(V=V, N=N, T=p['T'][:, ::-1].copy(), C=p['C'].copy(), D=p['D'].copy(), F=p['F'].copy(), bone=p['bone'][:-1] + 'R'))
    return PARTS


def skeleton():
    names = ['root', 'hips', 'spine1', 'head']
    for S in 'LR':
        names += [n + S for n in ('upperarm.', 'forearm.', 'hand.', 'finger.')]
    for S in 'LR':
        names += [n + S for n in ('thigh.', 'shin.', 'foot.', 'toe.')]
    pos, par = [], []
    for n in names:
        base = n[:-1] + 'L' if n.endswith('.R') else n
        p = np.array(J[base], float)
        if n.endswith('.R'): p = p * [-1, 1, 1]
        pos.append(p)
        pp = PARENTS[base]
        if pp and n.endswith('.R') and pp.endswith('.L'): pp = pp[:-1] + 'R'
        par.append(pp)
    return names, np.array(pos), [names.index(p) if p else -1 for p in par]
