"""Carapace raider: a biomechanical crescent-wing ship, modelled by hand against the user's five pictures (top, bottom, side,
front, rear). Plan from the top picture (wing leading and trailing edges, body width), profile from the side picture, wing
arch and engine layout from the front and rear pictures. Parts: a lofted carapace body with a spine trough and segmented
vertebrae, two wavy tusk ridges that rise into horns at the head and blades at the tail, six glass eyes, mandible prongs,
crescent wings (forward-swept tips, gull arch) ending in pods with muzzles and glowing nozzles, shoulder intakes front and back,
four rear engines, ventral blades, and twin-gun turrets under the wings.
Skin: each picture is projected onto the faces that look its way (up -> top, down -> bottom, sideways -> side, fore -> front,
aft -> rear); the orange lights are a glow map, and the Parallax Texture Generator turns the five-view atlas into normal and
height maps.   python3 build_raider.py   (needs atlas.png, glow.png, regions.json from prep_raider.py, and pmat_fine/ from run_parallax_tool.py on atlas_sq.png with Fine detail 1.3, Medium 0.45, Large shapes 0, Smoothing 0.3)"""
import sys, io, glob, json, numpy as np
from PIL import Image
sys.path.insert(0, '/home/claude/hyper'); sys.path.insert(0, '/home/claude/mech')
import build_hypercar as H
from build_hypercar import P
from mech_model import lin, PARTS, Fr, box, cyl

OUT = '/home/claude/raider/'; S = 0.014; XC, YC = 671.0, 384.5        # metres per top-picture pixel; centre line and mid-length in the top picture
SK, FK = 0.5276, 0.93                                                  # top-picture pixels per side-picture / front-picture pixel
RG = json.load(open(OUT + 'regions.json')); AW, AH = RG['size']; POD_X, POD_H, POD_Z0, POD_Z1 = 7.55, -1.0, 2.51, 0.26
def to_atlas(view, x, y):
    (x0, y0, x1, y1), (ox, oy, w, h) = RG['regions'][view]['crop'], RG['regions'][view]['place']
    return np.stack([(ox + (x - x0) * w / (x1 - x0)) / AW, (oy + (y - y0) * h / (y1 - y0)) / AH], 1)
def uv_view(view, V):
    X, Y, Z = V[:, 0], V[:, 1], V[:, 2]
    if view == 'top': return to_atlas('top', XC - X / S, YC - Z / S)
    if view == 'bottom': return to_atlas('bottom', XC + X / S, YC - Z / S)
    if view == 'front': return to_atlas('front', 671.5 + X / (FK * S), 400 - Y / (FK * S))
    if view == 'rear': return to_atlas('rear', 671.5 - X / (FK * S), 404 - Y / (FK * S))
    if view == 'side': return to_atlas('side', 203 + ((YC - Z / S) - 131) / SK, 375 - Y / (SK * S))
    return to_atlas('side', 470 + (POD_Z0 - Z) / (POD_Z0 - POD_Z1) * 305, 533 - (Y - POD_H) * 110)          # 'pod': the near pod in the side picture
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def add(group, bone, V, T, col=(1, 1, 1), ref=None, kind='body'):
    V = np.asarray(V, float); T = np.asarray(T, int); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); nrm = np.linalg.norm(f, axis=1); keep = nrm > 1e-12; T, f, nrm = T[keep], f[keep], nrm[keep]
    if ref is not None:
        flip = (f * ref(V[T].mean(1))).sum(1) < 0; T[flip] = T[flip][:, ::-1]; f[flip] *= -1
    if group == 'photo':                                   # each face takes the picture that looks at it
        n_ = f / nrm[:, None]; cls = np.argmax(np.stack([n_[:, 1], -n_[:, 1], 0.85 * np.abs(n_[:, 0]), 0.9 * n_[:, 2], -0.9 * n_[:, 2]], 1), 1)
        views = ['top', 'bottom', {'body': 'side', 'pod': 'pod'}.get(kind, 'top'), 'front', 'rear']; n = len(V)
        T2 = T + cls[:, None] * n; UV = np.vstack([uv_view(v, V) for v in views]); V5 = np.vstack([V] * 5)
        used = np.unique(T2); remap = np.full(5 * n, -1); remap[used] = np.arange(len(used))
        H.GROUPS['photo'].append(dict(V=V5[used], T=remap[T2], C=np.ones((len(used), 3)), bone=bone, UV=UV[used])); return
    C = np.tile(np.asarray(col, float), (len(V), 1)); H.GROUPS[group].append(dict(V=V, T=T, C=C, bone=bone))
def grid(Pg, group='photo', bone='hull', col=(1, 1, 1), ref=None, kind='body'):
    n, m = Pg.shape[:2]; idx = np.arange(n * m).reshape(n, m); a, b, c, d = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
    add(group, bone, Pg.reshape(-1, 3), np.vstack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), col, ref, kind)
def cap(ring, tip, group='photo', bone='hull', ref=None, kind='body', col=(1, 1, 1)):
    n = len(ring); add(group, bone, np.vstack([ring, tip[None]]), [(i, (i + 1) % n, n) for i in range(n)], col, ref, kind)
def AWAY(p): return lambda c: c - np.asarray(p, float)
def AXIS_OUT(a, b):                                        # outward from the segment a-b
    a = np.asarray(a, float); d = np.asarray(b, float) - a; d /= np.linalg.norm(d)
    return lambda c: (c - a) - ((c - a) @ d)[:, None] * d
def tube(path, rx, ry, m=16, bone='hull', kind='body', group='photo', col=(1, 1, 1), caps=True, up=(0, 1, 0)):
    """Elliptic tube along a path of points; rx, ry: radius per point (sideways, up)."""
    path = np.asarray(path, float); n = len(path); rings = []; th = np.linspace(0, 2 * np.pi, m + 1)
    for i in range(n):
        t = path[min(i + 1, n - 1)] - path[max(i - 1, 0)]; t /= np.linalg.norm(t); u = np.asarray(up, float); s_ = np.cross(u, t); s_ /= np.linalg.norm(s_); u = np.cross(t, s_)
        rings.append(path[i] + np.outer(np.cos(th) * rx[i], s_) + np.outer(np.sin(th) * ry[i], u))
    rings = np.array(rings); grid(rings, group, bone, col, lambda c: c - path[np.argmin(((c[:, None, :] - path[None]) ** 2).sum(2), 1)], kind)
    if caps:
        cap(rings[0][:-1], path[0] - (path[1] - path[0]) * 0.15, group, bone, AWAY(path[1]), kind, col); cap(rings[-1][:-1], path[-1] + (path[-1] - path[-2]) * 0.15, group, bone, AWAY(path[-2]), kind, col)

# ------------------------------------------------------------------ body: half-width from the top picture, top and bottom from the side picture
ZN, ZT = 3.15, -3.5
WB = P([-3.5, -3.3, -3.05, -2.9, -2.7, -2.5, -2.2, -1.5, -0.5, 0.5, 1.4, 1.8, 2.0, 2.3, 2.6, 2.8, 3.0, 3.15], [0.15, 0.42, 0.65, 1.15, 1.35, 1.6, 1.72, 1.8, 1.85, 1.85, 1.75, 1.58, 1.46, 1.36, 1.2, 1.0, 0.78, 0.35])
TB = P([-3.5, -3.3, -3.0, -2.6, -2.0, -1.0, 0.7, 1.4, 1.8, 2.1, 2.4, 2.8, 3.0, 3.15], [0.12, 0.32, 0.5, 0.66, 0.74, 0.78, 0.78, 0.74, 0.68, 0.76, 0.72, 0.54, 0.35, 0.06])
BB = P([-3.5, -3.2, -2.9, -2.4, -1.5, 0.0, 2.2, 2.7, 3.0, 3.15], [-0.05, -0.34, -0.52, -0.64, -0.76, -0.82, -0.80, -0.70, -0.50, -0.24])
NX, NT, NB_ = 2.6, 2.4, 2.2                                            # superellipse exponents: sides, top, bottom
def trough(z): return ss(-2.75, -2.45, z) * (1 - ss(1.55, 1.85, z))
def body_top(X, z):
    X = np.abs(np.asarray(X, float)); w = WB(z); u = np.clip(X / w, 0, 1)
    return TB(z) * (1 - u ** NX) ** (1 / NT) - 0.06 * np.exp(-(u / 0.1) ** 2) * trough(z)
def body_sec(z, m=96):
    th = np.linspace(0, 2 * np.pi, m + 1); c, s = np.cos(th), np.sin(th); w = WB(z)
    x = w * np.sign(c) * np.abs(c) ** (2 / NX); u = np.abs(x) / w
    y = np.where(s >= 0, TB(z) * np.abs(s) ** (2 / NT) - 0.06 * np.exp(-(u / 0.1) ** 2) * trough(z) * np.abs(s) ** 0.5, BB(z) * np.abs(s) ** (2 / NB_))
    return np.stack([x, y, np.full_like(x, z)], 1)
def body():
    zs = np.r_[np.linspace(ZN, 2.4, 30), np.linspace(2.4, -2.6, 100)[1:], np.linspace(-2.6, ZT, 30)[1:]]
    rings = np.array([body_sec(z) for z in zs]); ref = lambda c: c * [1, 1, 0] - [0, 0.0, 0]
    grid(rings, ref=ref); cap(rings[0][:-1], np.array([0, -0.08, ZN + 0.06]), ref=AWAY([0, 0, 2.5])); cap(rings[-1][:-1], np.array([0, 0.02, ZT - 0.04]), ref=AWAY([0, 0, -3.0]))
    for k, z in enumerate(np.linspace(1.62, -2.55, 16)):                 # vertebrae in the spine trough
        w = 0.15 * (0.65 + 0.35 * np.sin(np.pi * (k + 0.5) / 16)); l = 0.12; h0 = float(body_top(0, z)); rings = []
        for v in np.linspace(-np.pi / 2, np.pi / 2, 7):
            rings.append(np.array([[w * np.cos(v) * np.cos(a), h0 - 0.02 + 0.10 * np.sin(v) * (1 if v > 0 else 0.3), z + l * np.cos(v) * np.sin(a)] for a in np.linspace(0, 2 * np.pi, 15)]))
        grid(np.array(rings), ref=AWAY([0, h0, z]))
    for sd in (1, -1):                                                 # tusk ridges: horns at the head, low and wavy along the back, blades at the tail
        zs = np.linspace(3.3, -3.4, 90)
        X = sd * P([-3.4, -2.8, -2.0, -1.0, 0.0, 1.0, 1.8, 2.6, 3.0, 3.3], [0.55, 0.72, 0.98, 1.08, 0.92, 0.84, 0.98, 1.02, 0.86, 0.62])(zs)
        top = P([-3.4, -3.1, -2.6, -2.0, -1.0, 0.0, 1.0, 1.8, 2.2, 2.6, 3.0, 3.3], [0.52, 0.80, 0.94, 0.90, 0.86, 0.86, 0.84, 0.98, 1.24, 1.30, 0.90, 0.28])(zs)
        wd = P([-3.4, -2.6, 0.0, 2.4, 3.3], [0.05, 0.14, 0.16, 0.19, 0.05])(zs); lean = sd * P([-3.4, 1.8, 2.5, 3.3], [0.0, 0.0, 0.28, 0.08])(zs)
        bot = np.array([float(body_top(x, z)) for x, z in zip(X, zs)]) - 0.06; bot = np.minimum(bot, top - 0.05)
        prof = [(-1, 0), (-0.85, 0.45), (-0.45, 0.85), (0.0, 1.0), (0.45, 0.85), (0.85, 0.45), (1, 0)]
        Pg = np.stack([np.array([[x + wd_ * a + lean_ * b, bt + (tp - bt) * b, z] for a, b in prof]) for x, z, tp, bt, wd_, lean_ in zip(X, zs, top, bot, wd, lean)])
        cl = np.stack([X, bot - 0.1, zs], 1)
        grid(Pg, kind='wing', ref=lambda c, cl=cl: c - cl[np.argmin(np.abs(c[:, 2:3] - cl[None, :, 2]), 1)])   # sides taken from the top picture: the horns stand above what the side picture shows
        cap(Pg[0], Pg[0].mean(0) + [0, 0, 0.05], ref=AWAY(Pg[3].mean(0)), kind='wing'); cap(Pg[-1], Pg[-1].mean(0) - [0, 0, 0.05], ref=AWAY(Pg[-4].mean(0)), kind='wing')
    for sd in (1, -1):                                                 # mandible prongs under the nose
        for x0, z0, x1, z1, r in ((0.2, 2.85, 0.13, 3.58, 0.07), (0.5, 2.7, 0.58, 3.28, 0.06)):
            path = [[sd * x0, -0.32, z0], [sd * (x0 * 0.6 + x1 * 0.4), -0.40, z0 * 0.5 + z1 * 0.5], [sd * x1, -0.37, z1]]
            tube(path, [r, r * 0.7, r * 0.15], [r, r * 0.7, r * 0.15], m=10)
    for x, z, rx, rz, ry in ((0, 2.83, 0.16, 0.2, 0.1), (0.44, 2.64, 0.15, 0.18, 0.1), (-0.44, 2.64, 0.15, 0.18, 0.1), (0.38, 2.25, 0.15, 0.19, 0.1), (-0.38, 2.25, 0.15, 0.19, 0.1), (0, 1.94, 0.24, 0.34, 0.14)):
        h0 = float(body_top(x, z)); rings = []                         # glass eyes
        for v in np.linspace(-0.25, np.pi / 2, 8):
            rings.append(np.array([[x + rx * np.cos(v) * np.cos(a), h0 - 0.03 + ry * np.sin(v), z + rz * np.cos(v) * np.sin(a)] for a in np.linspace(0, 2 * np.pi, 21)]))
        rings = np.array(rings); grid(rings, group='glass', col=(0.03, 0.035, 0.045), ref=AWAY([x, h0 - 0.1, z])); cap(rings[-1][:-1], rings[-1][:-1].mean(0), group='glass', col=(0.03, 0.035, 0.045), ref=AWAY([x, h0 - 0.1, z]))

# ------------------------------------------------------------------ wings: plan from the top picture, arch from the front picture
SW = [1.2, 1.75, 2.2, 2.65, 3.09, 3.54, 3.99, 4.44, 4.89, 5.33, 5.78, 6.23, 6.68, 7.15]
LE = P(SW, [1.75, 1.67, 1.41, 1.20, 1.09, 1.02, 0.75, 0.75, 0.80, 0.91, 1.12, 1.26, 1.45, 1.78])
TE = P(SW, [-2.62, -2.54, -2.42, -2.0, -1.52, -1.38, -1.23, -1.04, -0.86, -0.61, -0.33, 0.0, 0.38, 0.72])
HC = P([1.2, 2.0, 2.6, 3.0, 3.8, 4.3, 5.1, 5.9, 6.4, 6.8, 7.2], [0.12, 0.22, 0.30, 0.32, 0.28, 0.20, 0.0, -0.32, -0.55, -0.78, -0.97])
TH = P([1.2, 2.0, 2.6, 3.2, 4.5, 6.0, 7.2], [1.25, 0.86, 0.70, 0.52, 0.40, 0.33, 0.30])
def yt(u): return 5 * (0.2969 * np.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1036 * u ** 4)
def wing_pt(s, u, up):
    z = LE(s) + (TE(s) - LE(s)) * u; rib = 0.035 * np.exp(-((u - 0.07) / 0.05) ** 2) * (1 - ss(6.6, 7.1, s))
    return HC(s) + (1.2 * yt(u) * TH(s) + rib if up else -0.8 * yt(u) * TH(s)), z
def wings():
    ss_ = np.r_[np.linspace(1.2, 6.2, 72), np.linspace(6.2, 7.15, 16)[1:]]; uu = 0.5 * (1 - np.cos(np.linspace(0, np.pi, 40)))
    for sd, bone, gb in ((1, 'hull', 'gun.L'), (-1, 'hull', 'gun.R')):          # the wings are fixed structure, part of the hull mesh: no wing bones
        rings = []
        for s in ss_:
            pts = [(s, *wing_pt(s, u, True)) for u in uu[::-1]] + [(s, *wing_pt(s, u, False)) for u in uu[1:]]
            rings.append(np.array([[sd * a, b, c] for a, b, c in pts]))
        grid(np.array(rings), bone=bone, kind='wing', ref=lambda c, sd=sd: np.stack([np.zeros(len(c)), c[:, 1] - HC(np.abs(c[:, 0])), np.zeros(len(c))], 1) + np.stack([np.zeros(len(c)), np.zeros(len(c)), (c[:, 2] - 0.5 * (LE(np.abs(c[:, 0])) + TE(np.abs(c[:, 0])))) * 0.05], 1))
        # pod: egg-shaped nacelle at the tip, muzzle in front, glowing nozzle behind
        zs = np.linspace(POD_Z0, POD_Z1, 40); k = np.sin(np.clip((POD_Z0 - zs) / 0.38, 0, 1) * np.pi / 2) ** 0.6 * (1 - 0.25 * ss(0.9, POD_Z1, zs))
        th = np.linspace(0, 2 * np.pi, 41); rings = np.array([np.stack([sd * POD_X + 0.40 * kk * np.cos(th), POD_H + 0.48 * kk * np.sin(th), np.full_like(th, z)], 1) for z, kk in zip(zs, k)])
        grid(rings, bone=bone, kind='pod', ref=lambda c, sd=sd: c - np.stack([np.full(len(c), sd * POD_X), np.full(len(c), POD_H), c[:, 2]], 1)); cap(rings[-1][:-1], np.array([sd * POD_X, POD_H, POD_Z1 - 0.02]), bone=bone, kind='pod', ref=AWAY([sd * POD_X, POD_H, 1.0]))
        f = Fr(bone); DRK = lin(0.03, 0.028, 0.03); GUN = lin(0.09, 0.08, 0.085); OR = np.array([1.0, 0.34, 0.04]); OR2 = np.array([1.0, 0.5, 0.1])
        cyl(f, (sd * POD_X, POD_H + 0.05, POD_Z0 - 0.05), (sd * POD_X, POD_H + 0.05, POD_Z0 + 0.04), 0.11, GUN, segs=16, bev=0.0, metal=0.8)
        cyl(f, (sd * POD_X, POD_H + 0.05, POD_Z0 + 0.035), (sd * POD_X, POD_H + 0.05, POD_Z0 + 0.045), 0.07, DRK, segs=14, bev=0.0)
        cyl(f, (sd * POD_X, POD_H, POD_Z1 + 0.05), (sd * POD_X, POD_H, POD_Z1 - 0.08), 0.27, GUN, r2=0.25, segs=24, bev=0.0, metal=0.7)
        cyl(f, (sd * POD_X, POD_H, POD_Z1 - 0.06), (sd * POD_X, POD_H, POD_Z1 - 0.085), 0.21, OR * 0.5, segs=24, bev=0.0, glow=0.14, wear=0.0)
        cyl(f, (sd * POD_X, POD_H, POD_Z1 - 0.08), (sd * POD_X, POD_H, POD_Z1 - 0.095), 0.12, OR2, segs=20, bev=0.0, glow=0.3, wear=0.0)
        # gun turret under the wing (own bone): pylon, housing, twin barrels
        g = Fr(gb); gx = sd * 3.75; lo = float(wing_pt(3.75, (LE(3.75) - 0.45) / (LE(3.75) - TE(3.75)), False)[0])
        box(f, (gx, (lo - 0.10) / 2 + 0.0, 0.42), (0.12, lo + 0.14, 0.34), GUN, bev=0.03, metal=0.6, wear=0.2)
        box(g, (gx, -0.2, 0.45), (0.34, 0.26, 0.6), GUN, bev=0.06, metal=0.7, wear=0.25, top=(0.85, 0.9))
        for dx in (-0.075, 0.075):
            cyl(g, (gx + dx, -0.2, 0.7), (gx + dx, -0.2, 1.72), 0.035, DRK, segs=10, bev=0.0, metal=0.9)
            cyl(g, (gx + dx, -0.2, 1.58), (gx + dx, -0.2, 1.74), 0.05, GUN, segs=10, bev=0.01, metal=0.9)

# ------------------------------------------------------------------ intakes, engines, ventral blades
def scoop(c, rx, ry, z0, z1, face_z, inward):
    """Elliptic cowl from z0 to z1 with a recessed face (the grille in the front/rear picture) at face_z."""
    th = np.linspace(0, 2 * np.pi, 29); zs = np.linspace(z0, z1, 6); sg = np.sign(z1 - z0)
    rings = np.array([np.stack([c[0] + rx * (1 + 0.15 * np.sin(np.pi * t)) * np.cos(th), c[1] + ry * (1 + 0.15 * np.sin(np.pi * t)) * np.sin(th), np.full_like(th, z)], 1) for t, z in zip(np.linspace(0, 1, 6), zs)])
    grid(rings, ref=lambda cc: cc - np.stack([np.full(len(cc), c[0]), np.full(len(cc), c[1]), cc[:, 2]], 1))
    lip = np.array([np.stack([c[0] + rx * f * np.cos(th), c[1] + ry * f * np.sin(th), np.full_like(th, z)], 1) for f, z in ((1.0, z1), (0.82, z1), (0.8, face_z))])
    grid(lip, ref=lambda cc: -(cc - np.stack([np.full(len(cc), c[0]), np.full(len(cc), c[1]), cc[:, 2]], 1)) * [1, 1, 0] + [0, 0, sg * 0.3])
    cap(lip[-1][:-1], np.array([c[0], c[1], face_z]), ref=lambda cc: np.tile([0, 0, sg], (len(cc), 1)))
def rear():
    for sd in (1, -1):
        scoop((sd * 2.05, 0.18), 0.46, 0.27, 0.95, 1.62, 1.5, True)                 # forward shoulder intakes
        scoop((sd * 2.05, 0.22), 0.42, 0.24, -1.9, -2.55, -2.45, True)              # aft shoulder intakes
        f = Fr('hull'); GUN = lin(0.08, 0.07, 0.075); OR = np.array([1.0, 0.34, 0.04]); OR2 = np.array([1.0, 0.5, 0.1])
        for x, y, r, z0, z1 in ((1.02, 0.02, 0.36, -1.7, -3.02), (1.58, -0.40, 0.25, -1.9, -2.86)):
            zs = np.linspace(z0, z1, 14); k = np.sin(np.clip((zs - z0) / (z1 - z0) / 0.25, 0, 1) * np.pi / 2) * (1 - 0.1 * ss(z0 + 0.6 * (z1 - z0), z1, zs))
            th = np.linspace(0, 2 * np.pi, 29); rings = np.array([np.stack([sd * x + r * kk * np.cos(th), y + r * kk * np.sin(th), np.full_like(th, z)], 1) for z, kk in zip(zs, k)])
            grid(rings, ref=lambda c, x=x, y=y: c - np.stack([np.full(len(c), sd * x), np.full(len(c), y), c[:, 2]], 1))
            cyl(f, (sd * x, y, z1 + 0.03), (sd * x, y, z1 - 0.06), r * 0.92, GUN, r2=r * 0.85, segs=24, bev=0.0, metal=0.7)
            cyl(f, (sd * x, y, z1 - 0.04), (sd * x, y, z1 - 0.065), r * 0.68, OR * 0.5, segs=24, bev=0.0, glow=0.14, wear=0.0)
            cyl(f, (sd * x, y, z1 - 0.06), (sd * x, y, z1 - 0.075), r * 0.4, OR2, segs=20, bev=0.0, glow=0.3, wear=0.0)
        # ventral blade: root along the belly, tip out, down and back
        a0, a1, tip = np.array([sd * 1.15, -0.55, -1.25]), np.array([sd * 1.3, -0.5, -2.35]), np.array([sd * 2.55, -1.02, -2.72])
        nrm = np.cross(a1 - a0, tip - a0); nrm /= np.linalg.norm(nrm); th_ = 0.045
        V = np.array([a0 + nrm * th_, a1 + nrm * th_, tip + nrm * 0.01, a0 - nrm * th_, a1 - nrm * th_, tip - nrm * 0.01, (a0 + a1) / 2 + [0, -0.06, 0]])
        add('photo', 'hull', V, [(0, 1, 2), (3, 5, 4), (0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5), (2, 5, 0), (0, 5, 3)], ref=AWAY((a0 + a1 + tip) / 3))
    OR = np.array([1.0, 0.34, 0.04]); OR2 = np.array([1.0, 0.5, 0.1]); f = Fr('hull'); box(f, (0, -0.48, -2.98), (0.12, 0.22, 0.05), OR, bev=0.02, glow=0.32, wear=0.0)

# ------------------------------------------------------------------ fine detail pass
from mech_model import tube as hose
def blade(a0, a1, tip, th, bone='hull'):
    """Thin fin: base edge a0-a1, point tip, thickness th at the base (photo-projected)."""
    a0, a1, tip = (np.asarray(v, float) for v in (a0, a1, tip)); nrm = np.cross(a1 - a0, tip - a0); nrm /= np.linalg.norm(nrm)
    V = np.array([a0 + nrm * th, a1 + nrm * th, tip + nrm * th * 0.2, a0 - nrm * th, a1 - nrm * th, tip - nrm * th * 0.2])
    add('photo', bone, V, [(0, 1, 2), (3, 5, 4), (0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5), (2, 5, 0), (0, 5, 3)], ref=AWAY((a0 + a1 + tip) / 3))
def ring(fr, c, rx, ry, axis, r, col, n=28, **kw):
    """Torus-like rim: an ellipse of radii rx (sideways) and ry around centre c, in the plane across axis 'z' or 'y'."""
    a = np.linspace(0, 2 * np.pi, n + 1); c = np.asarray(c, float)
    pts = c + (np.stack([rx * np.cos(a), ry * np.sin(a), 0 * a], 1) if axis == 'z' else np.stack([rx * np.cos(a), 0 * a, ry * np.sin(a)], 1))
    hose(fr, pts, r, col, segs=6, n=1, **kw)
def fine():
    f = Fr('hull'); GUN = lin(0.07, 0.062, 0.068); DRK = lin(0.025, 0.022, 0.025); OR = np.array([1.0, 0.34, 0.04]); OR2 = np.array([1.0, 0.5, 0.1])
    # spine fins on the vertebrae behind the head (the row of ridges in the side picture)
    for z in np.linspace(1.62, -2.55, 16):
        if -0.15 < z < 1.3:
            h = float(body_top(0, z)) + 0.05; blade((0, h, z + 0.09), (0, h, z - 0.09), (0, h + 0.17, z - 0.13), 0.018)
    # eye bezels: dark rims round each glass eye
    for x, z, rx_, rz_ in ((0, 2.83, 0.16, 0.2), (0.44, 2.64, 0.15, 0.18), (-0.44, 2.64, 0.15, 0.18), (0.38, 2.25, 0.15, 0.19), (-0.38, 2.25, 0.15, 0.19), (0, 1.94, 0.24, 0.34)):
        a = np.linspace(0, 2 * np.pi, 25); px = x + rx_ * 1.04 * np.cos(a); pz = z + rz_ * 1.04 * np.sin(a)
        pts = np.stack([px, np.array([float(body_top(u, v)) for u, v in zip(px, pz)]) - 0.005, pz], 1); hose(f, pts, 0.022, GUN, segs=6, n=1, metal=0.8, wear=0.1)
    for sd in (1, -1):
        # intake slats: horizontal bars and a centre divider across each shoulder intake, front and back
        for (cx, cy), rx_, ry_, fz, dz in (((sd * 2.05, 0.18), 0.46, 0.27, 1.5, 0.05), ((sd * 2.05, 0.22), 0.42, 0.24, -2.45, -0.05)):
            for k in np.linspace(-0.66, 0.66, 5):
                w = 2 * rx_ * 0.8 * np.sqrt(max(1 - k * k, 0)) * 0.97; box(f, (cx, cy + k * ry_ * 0.8, fz + dz), (w, 0.03, 0.09), GUN, bev=0.008, metal=0.7, wear=0.1)
            box(f, (cx, cy, fz + dz), (0.03, 2 * ry_ * 0.78, 0.09), GUN, bev=0.008, metal=0.7, wear=0.1)
        # rear engines and pod nozzles: lip rim, eight vanes across the dim ring
        for x, y, r, z1, bone in ((sd * 1.02, 0.02, 0.36, -3.02, 'hull'), (sd * 1.58, -0.40, 0.25, -2.86, 'hull'), (sd * POD_X, POD_H, 0.30, POD_Z1 - 0.03, 'hull')):
            fb = Fr(bone); ring(fb, (x, y, z1 - 0.055), r * 0.9, r * 0.9, 'z', r * 0.07, GUN, metal=0.8, wear=0.1)
            for k in range(8):
                ang = k * 45 + 22.5; cxy = np.array([np.cos(np.radians(ang)), np.sin(np.radians(ang))]) * r * 0.55
                box(fb, (x + cxy[0], y + cxy[1], z1 - 0.07), (r * 0.26, r * 0.045, 0.03), DRK, bev=0.004, rot=(0, 0, ang), metal=0.6, wear=0.0)
        # pod fins with a light at the tip, as in the front and rear pictures
        wb = 'hull'; blade((sd * POD_X, POD_H + 0.44, 1.75), (sd * POD_X, POD_H + 0.46, 0.75), (sd * (POD_X + 0.05), POD_H + 0.78, 0.6), 0.03, bone=wb)
        box(Fr(wb), (sd * (POD_X + 0.05), POD_H + 0.74, 0.62), (0.04, 0.05, 0.08), OR2, bev=0.01, glow=0.3, wear=0.0)
        # turrets: cooling rings on the barrels and a small sensor dome
        g = Fr('gun.' + ('L' if sd > 0 else 'R')); gx = sd * 3.75
        for dx in (-0.075, 0.075):
            for zz in (0.9, 1.05, 1.2): cyl(g, (gx + dx, -0.2, zz), (gx + dx, -0.2, zz + 0.04), 0.048, GUN, segs=10, bev=0.006, metal=0.9)
        cyl(g, (gx, -0.07, 0.3), (gx, -0.03, 0.3), 0.07, lin(0.02, 0.02, 0.025), r2=0.05, segs=14, bev=0.01); PARTS[-1]['grp'] = 'glass'

def build():
    PARTS.clear(); [g.clear() for g in H.GROUPS.values()]
    body(); wings(); rear(); fine()
    for p in PARTS: p.setdefault('grp', 'hard')
    return PARTS

H.GROUPS.clear(); H.GROUPS.update({k: [] for k in ('photo', 'glass')}); H.build = build
H.NAMES = ['root', 'hull', 'gun.L', 'gun.R']; H.PARENT = [-1, 0, 1, 1]
H.HEAD = np.array([[0, 0, 0], [0, 0, 0], [3.75, -0.2, 0.45], [-3.75, -0.2, 0.45]], float)
def q_axis(ax, deg):
    a = np.radians(deg) / 2; ax = np.asarray(ax, float); return np.array([*(ax / np.linalg.norm(ax) * np.sin(a)), np.cos(a)])
def q_mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
def qm(*q):
    o = np.array([0, 0, 0, 1.0])
    for k in q: o = q_mul(o, k)
    return o
rx = lambda d: q_axis((1, 0, 0), d); ry = lambda d: q_axis((0, 1, 0), d); rz = lambda d: q_axis((0, 0, 1), d); TAU = 2 * np.pi; sin = np.sin
def idle(t, d):
    w = TAU * t / d                                                     # the whole ship tilts slowly side to side and settles, the wings do not move on their own
    return {'hull': qm(ry(1.2 * sin(w + 0.8)), rz(3.2 * sin(w)), rx(1.2 * sin(2 * w + 0.4))), 'gun.L': ry(18 * sin(w)), 'gun.R': ry(18 * sin(w + 0.6))}, {'hull': np.array([0.06 * sin(w + 1.6), 0.08 * sin(2 * w), 0])}
def cruise(t, d):
    w = TAU * t / d
    return {'hull': qm(rx(4 + 0.6 * sin(2 * w)), rz(0.8 * sin(w))), 'gun.L': ry(0), 'gun.R': ry(0)}, {'hull': np.array([0, 0.35 + 0.03 * sin(2 * w), 0])}
def bank(t, d):
    w = TAU * t / d; a = sin(w)
    return {'hull': qm(ry(12 * a), rz(-30 * a), rx(2)), 'gun.L': ry(20 * a), 'gun.R': ry(20 * a)}, {'hull': np.array([0, 0.3, 0])}
CLIPS = [('Idle', idle, 6.0, dict(loop=True)), ('Cruise', cruise, 3.0, dict(loop=True, speed=30.0)), ('Banking Turn', bank, 6.0, dict(loop=True, speed=20.0))]

if __name__ == '__main__':
    def webp(im, q=90):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    a_ = np.asarray(Image.open(OUT + 'atlas.png').convert('RGB'), np.float32) / 255; g_ = np.asarray(Image.open(OUT + 'glow.png').convert('L'), np.float32)[..., None] / 255
    lin_ = a_ ** 2.2; lum_ = (lin_ @ [0.2126, 0.7152, 0.0722])[..., None]; t_ = np.clip(((lin_ - lum_) * 1.1 + lum_) * 0.42, 0, 1) ** (1 / 2.2)   # darker, as the dark lacquered carapace in the pictures
    at = Image.fromarray((np.clip(t_ * (1 - np.clip(g_ * 3, 0, 1)) + a_ * np.clip(g_ * 3, 0, 1), 0, 1) * 255).astype(np.uint8)); pm = lambda k: Image.open(glob.glob(OUT + 'pmat_fine/*_' + k + '.png')[0]).crop((0, 0, AW, AH))   # the tool ran on the atlas padded to a square (atlas_sq.png)
    at = Image.fromarray(np.clip(np.asarray(at, np.float32) * 1.6 - np.asarray(at.filter(__import__('PIL.ImageFilter', fromlist=['x']).GaussianBlur(1.6)), np.float32) * 0.6, 0, 255).astype(np.uint8))   # fine pass: light unsharp mask on the colour
    hgt = np.asarray(pm('height16'), np.float32); hgt = hgt / (65535 if hgt.max() > 255 else 255); hgt = Image.fromarray((np.clip(hgt, 0, 1) * 255).astype(np.uint8)).convert('RGB')
    H.PHOTO.update(images=[webp(at, 93), webp(pm('normal_gl').convert('RGB'), 92), webp(hgt), webp(Image.open(OUT + 'glow.png').convert('RGB'))],
                   depth=[0.008 / (AW * S), 0.008 / (AH * S)], normal=0.6, rough=0.55, metal=0.3, glow=2.6,
                   name='Carapace (projected pictures)', source='parallax-texture-generator (photo of the five-view atlas, padded to a square)')
    MATS = {'glass': {'name': 'Eye glass', 'pbrMetallicRoughness': {'baseColorFactor': [0.03, 0.035, 0.045, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.04}}}
    H.export(out_name='raider', js_key='RAIDER', generator='raider-builder', mesh_name='Carapace raider', out_dir=OUT, mats=MATS, scale=10.0, clips=CLIPS)
