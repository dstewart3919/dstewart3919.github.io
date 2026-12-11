"""Starfighter, hand-modelled from hard-surface parts (same approach as the hangar mech).

The four reference pictures and their Image to Statue impressions are used only to MEASURE:
  top impression  -> length/span ratio, wing planform corners, fuselage and nacelle widths, engine spacing
  side impression -> fuselage top and belly lines, canopy position, fin outline, wing height
  front / back    -> intake shape, fin cant, nozzle size and glow, weapon layout
Nothing is meshed from the images. Every surface below is an authored loft, wedge or bevelled part.
Units metres, +Z forward (nose at +9), +Y up, +X the pilot's left.   python3 build_fighter.py   (about 10 s)
"""
import sys, json, struct, zlib, base64
import numpy as np
from scipy.interpolate import PchipInterpolator
sys.path.insert(0, '/home/claude/mech')
import mech_model as M
from mech_model import lin, PARTS, Fr, emit, box, cyl, prism, bolts, light

HOVER = 2.4                                    # belly reference line above the deck
HULL = lin(0.72, 0.74, 0.77); HULL2 = lin(0.61, 0.63, 0.67); MID = lin(0.41, 0.43, 0.47); DGREY = lin(0.27, 0.28, 0.31)
BLACK = lin(0.06, 0.06, 0.07); STEEL = lin(0.36, 0.37, 0.39); GLASS = lin(0.035, 0.05, 0.065)
L_CYAN = np.array([0.15, 0.85, 1.0]); L_AMBER = np.array([1.0, 0.55, 0.08]); L_RED = np.array([1.0, 0.1, 0.06]); L_BLUE = np.array([0.2, 0.55, 1.0]); L_CORE = np.array([0.65, 0.85, 1.0])
rng = np.random.default_rng(11)
O = np.array([0.0, HOVER, 0.0])


def raw(bone, V, N, T, C, wear=0.15, metal=0.0, glass=0.0, glow=0.0):
    V = np.asarray(V, float); D = np.zeros((len(V), 4)); D[:, 0] = glass; D[:, 1] = wear; D[:, 2] = glow; D[:, 3] = metal
    C = np.tile(C, (len(V), 1)) if np.ndim(C) == 1 else np.asarray(C, float)
    PARTS.append(dict(V=V + O, N=np.asarray(N, float), T=np.asarray(T, int), C=C, D=D, F=np.zeros(len(V)), bone=bone))


def loft(bone, rings, colfn, wear=0.15, metal=0.0, glass=0.0, caps=(None, None), skip=()):
    """rings (stations, points, 3). Each strip between neighbouring ring points is its own facet band:
    crisp along the chines, smooth along the length. colfn(strip, station) -> colour."""
    rings = np.asarray(rings, float); ns, nr, _ = rings.shape; ctr = rings.mean(1)
    for j in range(nr):
        if j in skip: continue
        A = rings[:, j]; B = rings[:, (j + 1) % nr]
        t = (np.gradient(A, axis=0) + np.gradient(B, axis=0)) / 2
        n = np.cross(B - A, t); ln = np.linalg.norm(n, axis=1, keepdims=True)
        n = np.where(ln > 1e-9, n / np.maximum(ln, 1e-9), 0)
        out = ((A + B) / 2 - ctr); n = np.where(((n * out).sum(1) < 0)[:, None], -n, n)
        for i in range(ns):                                   # degenerate rows borrow a neighbour's normal
            if not n[i].any(): n[i] = n[i - 1] if i and n[i - 1].any() else n[min(i + 1, ns - 1)]
        V = np.vstack([A, B]); N = np.vstack([n, n])
        T = np.array([[i, i + 1, ns + i] for i in range(ns - 1)] + [[i + 1, ns + i + 1, ns + i] for i in range(ns - 1)])
        C = np.array([colfn(j, i) for i in range(ns)]); raw(bone, V, N, T, np.vstack([C, C]), wear, metal, glass)
    for end, col in ((0, caps[0]), (-1, caps[1])):
        if col is None: continue
        R = rings[end]; c = R.mean(0); nz = np.array([0, 0, 1.0 if end == 0 else -1.0])
        V = np.vstack([R, c]); T = np.array([[nr, k, (k + 1) % nr] for k in range(nr)])
        raw(bone, V, np.tile(nz, (nr + 1, 1)), T, col, 0.1, 1.0)


def wedge(bone, pts, col, bev=0.0, **kw):
    return emit(Fr(bone, O), np.asarray(pts, float), col, bev, **kw)


def bar(bone, a, b, w, h, col, **kw):
    """A bevelled bar from a to b (used for frames, rails and pylons)."""
    a = np.asarray(a, float); b = np.asarray(b, float); L = np.linalg.norm(b - a)
    ey = (a - b) / L; ex = np.array([1.0, 0, 0]) if abs(ey[0]) < 0.9 else np.array([0, 0, 1.0])
    ex = ex - (ex @ ey) * ey; ex /= np.linalg.norm(ex); ez = np.cross(ex, ey)
    f = Fr(bone, a + O, np.stack([ex, ey, ez], 1)); box(f, (0, -L / 2, 0), (w, L, h), col, bev=min(w, h) * 0.2, **kw)


def foil(x, y, zle, zte, t, fr=(0.3, 0.65)):
    """Six points of a diamond-ish wing section at span position x."""
    z1 = zle + fr[0] * (zte - zle); z2 = zle + fr[1] * (zte - zle)
    return [(x, y, zle), (x, y, zte), (x, y + t / 2, z1), (x, y + t / 2, z2), (x, y - t / 2, z1), (x, y - t / 2, z2)]


# ============================================================================ fuselage (measured stations)
FT = np.array([  # z, half-width, top, belly, chine height        (heights are above the belly reference line)
    [9.00, 0.05, 0.84, 0.76, 0.80], [8.60, 0.22, 0.98, 0.66, 0.81], [8.00, 0.46, 1.16, 0.58, 0.83], [7.00, 0.78, 1.46, 0.46, 0.86],
    [5.90, 1.00, 1.74, 0.40, 0.88], [4.00, 1.20, 1.98, 0.30, 0.90], [2.00, 1.36, 2.12, 0.22, 0.92], [0.50, 1.42, 2.30, 0.16, 0.95],
    [-1.50, 1.40, 2.52, 0.12, 1.00], [-3.50, 1.25, 2.56, 0.12, 1.00], [-6.00, 1.20, 2.25, 0.20, 1.00], [-8.00, 1.10, 1.90, 0.45, 1.10], [-8.55, 1.05, 1.80, 0.50, 1.10]])
_f = [PchipInterpolator(-FT[:, 0], FT[:, k]) for k in (1, 2, 3, 4)]
fus = lambda z: tuple(float(f(-z)) for f in _f)        # -> w, top, bot, chine


def fus_ring(z):
    w, top, bot, ch = fus(z)
    half = [(0.36 * w, top), (0.80 * w, top - 0.38 * (top - ch)), (w, ch + 0.10 * (top - ch)), (0.97 * w, ch - 0.20 * (ch - bot)), (0.78 * w, bot + 0.25 * (ch - bot)), (0.42 * w, bot)]
    return [(x, y, z) for x, y in half] + [(-x, y, z) for x, y in half[::-1]]


def build():
    PARTS.clear()
    H = 'hull'
    zs = np.concatenate([9.0 - 0.9 * np.linspace(0, 1, 10) ** 1.6, np.linspace(8.0, -8.55, 70)])
    rings = np.array([fus_ring(z) for z in zs])
    def fcol(j, i):
        z = zs[i]
        if z > 8.25: return DGREY                                  # radome
        if j in (2, 8): return MID                                 # chine band
        if j in (3, 4, 5, 6, 7): return HULL2                      # underside
        return HULL
    loft(H, rings, fcol, wear=0.12, caps=(None, DGREY))
    # pitot, nose strakes, chin sensor
    cyl(Fr(H, O), (0, 0.80, 8.95), (0, 0.80, 9.75), 0.025, STEEL, r2=0.008, segs=8, metal=1)
    box(Fr(H, O), (0, 0.50, 6.6), (0.34, 0.16, 0.7), DGREY, bev=0.05, metal=1, wear=0.2)
    light(Fr(H, O), (0, 0.42, 6.75), (0.16, 0.02, 0.22), L_CYAN, power=0.6)

    # ------------------------------------------------------------------ canopy (opens on the 'canopy' bone)
    czs = np.linspace(5.85, 0.95, 26)
    cw = PchipInterpolator([-5.85, -5.2, -3.8, -2.2, -0.95], [0.10, 0.46, 0.63, 0.60, 0.40]); chh = PchipInterpolator([-5.85, -5.2, -3.8, -2.2, -0.95], [0.03, 0.40, 0.70, 0.72, 0.30])
    def can_ring(z, k=1.0):
        w = float(cw(-z)) * k; h = float(chh(-z)) * k; s = fus(z)[1] - 0.05
        return [(w, s, z), (0.86 * w, s + 0.55 * h, z), (0.40 * w, s + h, z), (-0.40 * w, s + h, z), (-0.86 * w, s + 0.55 * h, z), (-w, s, z)]
    loft('canopy', np.array([can_ring(z) for z in czs]), lambda j, i: GLASS, wear=0.0, metal=1.0, glass=1.0, skip=(5,))
    for zb in (4.75, 2.75, 1.0):                                    # frame bows
        R = can_ring(zb, 1.02)
        for k in range(5): bar('canopy', R[k], R[k + 1], 0.09, 0.05, MID, wear=0.2)
    for sx in (-1, 1):                                              # sill rails and a centre spine
        for k in range(len(czs) - 1):
            a = can_ring(czs[k], 1.03)[0 if sx > 0 else 5]; b = can_ring(czs[k + 1], 1.03)[0 if sx > 0 else 5]
            bar('canopy', a, b, 0.10, 0.07, MID, wear=0.2, tint=0.0)
    box(Fr(H, O), (0, fus(0.6)[1] + 0.05, 0.55), (0.9, 0.22, 0.9), HULL, bev=0.07, wear=0.12)        # fairing behind the canopy
    # dorsal spine and its details
    for z0, z1 in ((0.0, -2.2), (-2.4, -5.2)):
        box(Fr(H, O), (0, (fus(z0)[1] + fus(z1)[1]) / 2 + 0.06, (z0 + z1) / 2), (0.62, 0.14, abs(z1 - z0)), HULL2, bev=0.04, wear=0.12)
    box(Fr(H, O), (0, fus(-3.0)[1] + 0.16, -3.0), (0.30, 0.10, 0.9), MID, bev=0.03, wear=0.2)
    for k in range(5): box(Fr(H, O), (0, fus(-4.4)[1] + 0.14, -4.0 - k * 0.2), (0.44, 0.04, 0.09), BLACK, bev=0.01, metal=1)
    light(Fr(H, O), (0, fus(-1.0)[1] + 0.15, -1.0), (0.10, 0.03, 0.18), L_RED, power=0.8)

    left0 = len(PARTS)      # ---------------- everything from here is built for the left side and mirrored ----------------
    # ------------------------------------------------------------------ engine nacelle with raked intake
    NT_ = np.array([  # z, centre x, half-width, top, bottom
        [1.35, 1.72, 0.56, 1.62, 0.46], [0.60, 1.76, 0.66, 1.74, 0.40], [-1.00, 1.86, 0.80, 1.90, 0.32], [-4.00, 1.92, 0.88, 2.00, 0.28],
        [-6.60, 1.92, 0.84, 1.98, 0.32], [-7.30, 1.92, 0.78, 1.94, 0.38], [-7.75, 1.92, 0.70, 1.88, 0.50]])
    nf = [PchipInterpolator(-NT_[:, 0], NT_[:, k]) for k in (1, 2, 3, 4)]
    nac = lambda z: tuple(float(f(-z)) for f in nf)
    def nac_ring(z, rake=0.0):
        cx, hw, top, bot = nac(z); c = 0.3; wst = 0.5 * (top + bot) - 0.12
        pts = [(cx + hw - c, top), (cx + hw, top - c), (cx + hw + 0.07, wst), (cx + hw, bot + c * 0.7), (cx + hw - c, bot), (cx - hw + c, bot), (cx - hw, bot + c), (cx - hw, top - c), (cx - hw + c, top)]
        return [(x, y, z + rake * (y - bot) / (top - bot)) for x, y in pts]
    nzs = np.concatenate([[1.35, 1.2], np.linspace(1.0, -7.75, 40)])
    nr_ = np.array([nac_ring(z, 0.55 * max(0.0, (z - 0.2) / 1.15)) for z in nzs])
    loft(H, nr_, lambda j, i: MID if i < 2 else (MID if j == 2 and -6.9 < nzs[i] < -0.6 else (HULL2 if j in (2, 3, 4, 5) else HULL)), wear=0.12, caps=(BLACK, DGREY))
    cx, hw, top, bot = nac(1.2)
    box(Fr(H, O), (cx, (top + bot) / 2, 0.75), (2 * hw - 0.18, top - bot - 0.18, 0.9), BLACK, bev=0.02, metal=1, wear=0)       # duct
    box(Fr(H, O), (cx - hw + 0.03, (top + bot) / 2, 1.5), (0.05, top - bot - 0.2, 0.7), MID, bev=0.015, rot=(0, 0, 0), wear=0.2)  # splitter plate
    for k in range(4): box(Fr(H, O), (cx, bot + 0.3 + k * 0.26, 0.95), (2 * hw - 0.3, 0.035, 0.05), DGREY, bev=0.01, metal=1)  # intake vanes
    light(Fr(H, O), (cx + hw + 0.09, 1.0, -0.2), (0.03, 0.07, 0.5), L_CYAN, power=0.9)
    # top of the nacelle: auxiliary intake grille, hatches, lights
    for k in range(6): box(Fr(H, O), (1.92, nac(-2.6)[2] + 0.02, -2.2 - k * 0.17), (0.9, 0.05, 0.08), BLACK, bev=0.012, metal=1)
    box(Fr(H, O), (1.92, nac(-2.6)[2] + 0.005, -2.62), (1.1, 0.04, 1.25), MID, bev=0.012, wear=0.2)
    box(Fr(H, O), (1.92, nac(-5.2)[2] + 0.012, -5.2), (0.95, 0.03, 1.5), HULL2, bev=0.01, wear=0.15)
    bolts(Fr(H, O), [(1.92 + sx * 0.4, nac(-5.2)[2] + 0.03, -5.2 + sz * 0.65) for sx in (-1, 1) for sz in (-1, 1)], (0, 1, 0), r=0.03, h=0.02)
    light(Fr(H, O), (1.55, nac(-0.6)[2] + 0.02, -0.6), (0.07, 0.03, 0.2), L_AMBER, power=0.8)
    for k in range(5): box(Fr(H, O), (1.92 + 0.92, 1.22 + k * 0.11, -5.6), (0.05, 0.05, 1.0), BLACK, bev=0.01, metal=1)          # side louvres
    box(Fr(H, O), (1.92, nac(-3.2)[3] - 0.012, -3.2), (1.2, 0.03, 2.6), HULL2, bev=0.01, wear=0.15)
    box(Fr(H, O), (1.92 + 0.9, 1.5, -2.9), (0.04, 0.34, 1.3), HULL2, bev=0.01, wear=0.15)                                         # flank access panel
    box(Fr(H, O), (2.72, 0.87, -3.5), (0.3, 0.42, 5.6), HULL, bev=0.1, top=(1, 0.9), bot=(1, 0.9), wear=0.12)                  # wing-root fairing                                             # gear door outline below

    # ------------------------------------------------------------------ wing: strake, main panel, trailing-edge pieces, elevon
    AN = np.tan(np.radians(4.0)); wy = lambda x: 0.88 - AN * max(x - 2.55, 0.0); wt = lambda x: 0.32 - 0.20 * (x - 2.55) / 3.4
    zle = lambda x: -0.9 - 3.0 * (x - 2.55) / 3.4; zte = lambda x: -6.2 + 0.7 * (x - 2.55) / 3.4
    zh = lambda x: zle(x) + 0.76 * (zte(x) - zle(x))                                                  # elevon hinge line
    wedge(H, [(1.25, 1.14, 2.45), (1.25, 0.92, 2.45), (2.62, 1.02, -0.85), (2.62, 0.74, -0.85), (2.62, 1.02, -3.2), (2.62, 0.74, -3.2), (1.25, 1.18, -3.2), (1.25, 0.8, -3.2)], HULL, bev=0.03, wear=0.15)   # strake
    def main_pts(x):
        y, t = wy(x), wt(x); p = foil(x, y, zle(x), zh(x), t, fr=(0.38, 0.8)); p[1] = (x, y + 0.33 * t, zh(x)); p.append((x, y - 0.33 * t, zh(x))); return p
    wedge(H, main_pts(2.5) + main_pts(5.95), HULL, bev=0.012, wear=0.15)
    def te_piece(bone, x0, x1, col):
        pts = []
        for x in (x0, x1):
            y, t = wy(x), wt(x); pts += [(x, y + 0.33 * t, zh(x) - 0.03), (x, y - 0.33 * t, zh(x) - 0.03), (x, y, zte(x))]
        wedge(bone, pts, col, bev=0.008, wear=0.2)
    te_piece(H, 2.5, 2.98, HULL); te_piece('flap.L', 3.02, 5.48, HULL2); te_piece(H, 5.52, 5.95, HULL)
    # raised skin panels on the flat mid-chord facet (dark grey like the reference), leading-edge strip
    def top_pt(x, f): return (x, wy(x) + wt(x) / 2 + 0.012, zle(x) + f * (zh(x) - zle(x)))
    def skin(x0, x1, f0, f1, col):
        a, b, c, d = top_pt(x0, f0), top_pt(x1, f0), top_pt(x1, f1), top_pt(x0, f1)
        wedge(H, [a, b, c, d] + [(p[0], p[1] - 0.03, p[2]) for p in (a, b, c, d)], col, bev=0.004, wear=0.25)
    skin(4.3, 5.85, 0.42, 0.78, MID); skin(2.75, 3.5, 0.40, 0.56, HULL2); skin(3.7, 4.15, 0.60, 0.78, DGREY)
    for x0 in (2.9, 3.6, 4.3, 5.0): bolts(Fr(H, O), [top_pt(x0, 0.39)], (0, 1, 0), r=0.025, h=0.012)
    le = [(2.52, wy(2.52), zle(2.52) + 0.02), (5.95, wy(5.95), zle(5.95) + 0.02)]
    bar(H, le[0], le[1], 0.05, 0.16, MID, wear=0.3)
    light(Fr(H, O), (3.3, wy(3.3) + 0.01, zle(3.3) + 0.09), (0.3, 0.04, 0.05), L_CYAN, rot=(0, -41, 0), power=0.9)
    # wing-tip rail, cannon, nav lights
    ty = wy(6.1)
    wedge(H, [(6.08 + sx * 0.17, ty + sy * 0.15, z) for sx in (-1, 1) for sy in (-1, 1) for z in (-3.75, -5.65)] + [(6.08, ty, -3.25), (6.08, ty, -6.0)], HULL, bev=0.03, wear=0.2)
    cyl(Fr(H, O), (6.08, ty, -3.4), (6.08, ty, -1.75), 0.085, DGREY, segs=12, metal=1, wear=0.2)
    cyl(Fr(H, O), (6.08, ty, -3.5), (6.08, ty, -2.8), 0.12, STEEL, segs=12, metal=1, wear=0.2)
    cyl(Fr(H, O), (6.08, ty, -1.95), (6.08, ty, -1.72), 0.11, BLACK, segs=12, metal=1)
    light(Fr(H, O), (6.26, ty, -5.2), (0.02, 0.07, 0.3), L_CYAN, power=1.0)
    light(Fr(H, O), (6.08, ty + 0.16, -5.75), (0.07, 0.02, 0.12), L_AMBER, power=0.8)
    # under-wing pylons with missiles, and the cheek cannon under the strake
    for px_, pz in ((3.45, -2.6), (4.55, -3.45)):
        y0 = wy(px_) - wt(px_) / 2
        box(Fr(H, O), (px_, y0 - 0.17, pz), (0.10, 0.36, 1.1), MID, bev=0.03, top=(1, 1), bot=(1, 0.7), wear=0.2)
        ym = y0 - 0.48
        cyl(Fr(H, O), (px_, ym, pz - 1.15), (px_, ym, pz + 0.75), 0.13, HULL, segs=14, wear=0.1)
        cyl(Fr(H, O), (px_, ym, pz + 0.75), (px_, ym, pz + 1.2), 0.13, HULL2, r2=0.035, segs=14, wear=0.1)
        cyl(Fr(H, O), (px_, ym, pz - 1.25), (px_, ym, pz - 1.15), 0.10, BLACK, segs=14, metal=1)
        cyl(Fr(H, O), (px_, ym, pz + 0.45), (px_, ym, pz + 0.55), 0.135, DGREY, segs=14, metal=1)
        for a in (45, 135, 225, 315):
            ca, sa = np.cos(np.radians(a)), np.sin(np.radians(a))
            box(Fr(H, O), (px_ + ca * 0.2, ym + sa * 0.2, pz - 0.9), (0.26, 0.02, 0.34), MID, bev=0.006, rot=(0, 0, a), wear=0.2)
    box(Fr(H, O), (2.05, 0.72, 1.2), (0.3, 0.26, 1.5), HULL2, bev=0.07, wear=0.15)
    cyl(Fr(H, O), (2.05, 0.72, 1.9), (2.05, 0.72, 3.1), 0.06, DGREY, segs=10, metal=1, wear=0.2)
    cyl(Fr(H, O), (2.05, 0.72, 2.9), (2.05, 0.72, 3.12), 0.085, BLACK, segs=10, metal=1)

    # ------------------------------------------------------------------ canted fin (outline from the side impression)
    CANT = np.radians(30); fx0, fy0 = 2.36, 1.84
    def fin_pt(z, h, off=0.0):          # point at height h up the canted fin, off = half thickness along its normal
        return (fx0 + h * np.sin(CANT) + off * np.cos(CANT), fy0 + h * np.cos(CANT) - off * np.sin(CANT), z)
    FH = 1.36 / np.cos(CANT)
    fin = []
    for z, h, t in ((-3.55, 0.0, 0.02), (-5.0, 0.0, 0.09), (-6.6, 0.0, 0.09), (-7.55, 0.0, 0.02), (-5.3, FH, 0.012), (-6.2, FH, 0.035), (-7.1, FH, 0.035), (-7.45, FH, 0.012)):
        fin += [fin_pt(z, h, t), fin_pt(z, h, -t)]
    wedge(H, fin, HULL, bev=0.006, wear=0.15)
    def fin_skin(pts, col):
        wedge(H, [fin_pt(z, h, 0.1 - 0.065 * h / FH + 0.004) for z, h in pts] + [fin_pt(z, h, 0.0) for z, h in pts], col, bev=0.003, wear=0.25)
        wedge(H, [fin_pt(z, h, -(0.1 - 0.065 * h / FH + 0.004)) for z, h in pts] + [fin_pt(z, h, 0.0) for z, h in pts], col, bev=0.003, wear=0.25)
    fin_skin([(-4.6, 0.12), (-5.0, 0.12), (-5.85, FH - 0.1), (-5.55, FH - 0.1)], DGREY)       # dark leading band
    fin_skin([(-6.7, 0.25), (-7.2, 0.25), (-7.2, FH * 0.7), (-6.85, FH * 0.7)], MID)           # rudder panel
    light(Fr(H, O), fin_pt(-6.6, FH + 0.02), (0.05, 0.04, 0.3), L_RED, power=0.8)
    # stabilator (pivots on 'stab.L')
    st = []
    for x, z0, z1, t in ((2.72, -6.45, -8.55, 0.14), (4.3, -7.65, -8.65, 0.05)):
        y = 0.62 - 0.05 * (x - 2.72); st += foil(x, y, z0, z1, t)
    wedge('stab.L', st, HULL2, bev=0.008, wear=0.2)
    cyl(Fr('stab.L', O), (2.55, 0.62, -7.45), (2.85, 0.62, -7.45), 0.11, DGREY, segs=12, metal=1)

    # ------------------------------------------------------------------ nozzle (vectors on 'nozzle.L')
    ny = 1.27; f = Fr('nozzle.L', O); x = 1.92
    cyl(f, (x, ny, -7.55), (x, ny, -7.95), 0.80, DGREY, segs=32, metal=1, wear=0.2)
    cyl(f, (x, ny, -7.9), (x, ny, -8.8), 0.76, STEEL, r2=0.63, segs=32, metal=1, wear=0.25)
    for k in range(16):                                                                                 # petals
        a = k * np.pi / 8
        box(f, (x + np.cos(a) * 0.715, ny + np.sin(a) * 0.715, -8.38), (0.22, 0.045, 0.9), DGREY, bev=0.01, rot=(0, 0, np.degrees(a) + 90), metal=1, wear=0.25)
    cyl(f, (x, ny, -8.78), (x, ny, -9.0), 0.64, BLACK, r2=0.58, segs=32, metal=1)
    for r_ in (0.8, 0.79):
        cyl(f, (x, ny, -8.05 - (0.8 - r_) * 30), (x, ny, -8.1 - (0.8 - r_) * 30), r_, BLACK, segs=32, metal=1)
    cyl(f, (x, ny, -9.0), (x, ny, -9.03), 0.56, L_BLUE, segs=32, bev=0.0, glow=0.55, wear=0, tint=0)   # burner
    cyl(f, (x, ny, -9.02), (x, ny, -9.06), 0.26, L_CORE, segs=24, bev=0.0, glow=0.9, wear=0, tint=0)
    cyl(f, (x, ny, -9.05), (x, ny, -9.6), 0.2, L_CORE, r2=0.02, segs=14, bev=0.0, glow=0.75, wear=0, tint=0)

    # ---------------- mirror the left side ----------------
    for p in PARTS[left0:]:
        b = p['bone']; b = b[:-1] + 'R' if b.endswith('.L') else b
        PARTS.append(dict(V=p['V'] * [-1, 1, 1], N=p['N'] * [-1, 1, 1], T=p['T'][:, ::-1].copy(), C=p['C'].copy(), D=p['D'].copy(), F=p['F'].copy(), bone=b))

    # ------------------------------------------------------------------ tail box between the engines, belly details
    f = Fr(H, O)
    box(f, (0, 1.2, -8.6), (1.5, 1.0, 0.5), DGREY, bev=0.07, metal=1, wear=0.2)
    for k in range(5): box(f, (0, 0.88 + k * 0.16, -8.87), (1.1, 0.07, 0.06), BLACK, bev=0.012, metal=1)
    light(f, (0, 1.78, -8.82), (0.5, 0.05, 0.04), L_RED, power=0.9)
    box(f, (0, fus(3.0)[2] - 0.012, 3.0), (0.8, 0.03, 2.0), HULL, bev=0.008, wear=0.15)            # nose gear door
    box(f, (0, fus(-2.5)[2] - 0.012, -2.5), (1.5, 0.03, 3.4), MID, bev=0.008, wear=0.2)            # weapons bay
    for sx in (-1, 1):
        box(f, (sx * 0.38, fus(-2.5)[2] - 0.025, -2.5), (0.04, 0.02, 3.3), DGREY, bev=0.004, metal=1)
        cyl(f, (sx * 0.55, fus(5.0)[1] - 0.2, 6.05), (sx * 0.55, fus(5.0)[1] - 0.2, 6.5), 0.04, DGREY, segs=8, metal=1)   # nose guns
    return PARTS


NAMES = ['root', 'hull', 'canopy', 'flap.L', 'flap.R', 'stab.L', 'stab.R', 'nozzle.L', 'nozzle.R']
PARENT = [-1, 0, 1, 1, 1, 1, 1, 1, 1]
AN_ = np.tan(np.radians(4.0))
_zh = lambda x: (-0.9 - 3.0 * (x - 2.55) / 3.4) + 0.76 * ((-6.2 + 0.7 * (x - 2.55) / 3.4) - (-0.9 - 3.0 * (x - 2.55) / 3.4))
HINGE_A = np.array([3.02, 0.88 - AN_ * 0.47, _zh(3.02)]); HINGE_B = np.array([5.48, 0.88 - AN_ * 2.93, _zh(5.48)])
HEAD = np.array([[0, 0, 0], [0, HOVER + 1.2, -1.0], [0, HOVER + fus(0.95)[1] + 0.1, 0.95],
                 (HINGE_A + HINGE_B) / 2 + [0, HOVER, 0], ((HINGE_A + HINGE_B) / 2) * [-1, 1, 1] + [0, HOVER, 0],
                 [2.72, HOVER + 0.62, -7.45], [-2.72, HOVER + 0.62, -7.45], [1.92, HOVER + 1.27, -7.75], [-1.92, HOVER + 1.27, -7.75]], float)
HINGE_L = (HINGE_B - HINGE_A) / np.linalg.norm(HINGE_B - HINGE_A); HINGE_R = HINGE_L * [-1, 1, 1]

if __name__ == '__main__':
    parts = build()
    IDX = {n: i for i, n in enumerate(NAMES)}; NB = len(NAMES)
    LOCAL_T = np.array([HEAD[i] - (HEAD[PARENT[i]] if PARENT[i] >= 0 else 0) for i in range(NB)])
    V = []; N = []; T = []; C = []; D = []; B = []; off = 0
    for p in parts:
        V.append(p['V']); N.append(p['N']); T.append(p['T'] + off); C.append(p['C']); D.append(p['D']); B.append(np.full(len(p['V']), IDX[p['bone']])); off += len(p['V'])
    V, N, T, C, D, B = np.vstack(V), np.vstack(N), np.vstack(T), np.vstack(C), np.vstack(D), np.concatenate(B)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-10]
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); flip = (fn * N[T].mean(1)).sum(1) < 0; T[flip] = T[flip][:, ::-1]
    print('parts %d, raw tris %d' % (len(parts), len(T)), file=sys.stderr)

    def subdivide(V, N, T, C, D, B, maxlen):
        e = np.stack([np.linalg.norm(V[T[:, a]] - V[T[:, b]], axis=1) for a, b in ((0, 1), (1, 2), (2, 0))], 1); big = e.max(1) > maxlen
        if not big.any(): return V, N, T, C, D, B, False
        Tb = T[big]; nb = len(Tb); n0 = len(V); nv = []; nn = []; nc = []; nd = []; nbn = []
        for a, b in ((0, 1), (1, 2), (2, 0)):
            a, b = Tb[:, a], Tb[:, b]; nv.append((V[a] + V[b]) / 2); m = N[a] + N[b]; nn.append(m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9))
            nc.append((C[a] + C[b]) / 2); nd.append((D[a] + D[b]) / 2); nbn.append(B[a])
        m01 = n0 + np.arange(nb); m12 = m01 + nb; m20 = m12 + nb
        T2 = np.vstack([T[~big], np.stack([Tb[:, 0], m01, m20], 1), np.stack([m01, Tb[:, 1], m12], 1), np.stack([m20, m12, Tb[:, 2]], 1), np.stack([m01, m12, m20], 1)])
        return np.vstack([V] + nv), np.vstack([N] + nn), T2, np.vstack([C] + nc), np.vstack([D] + nd), np.concatenate([B] + nbn), True
    for _ in range(3):
        V, N, T, C, D, B, ch = subdivide(V, N, T, C, D, B, 0.5)
        if not ch: break
    key = np.round(np.hstack([V, N, C, D, B[:, None]]), 4)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    V, N, C, D, B = V[first], N[first], C[first], D[first], B[first]; T = inv.reshape(-1)[T]
    T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]

    # ambient occlusion from a surface voxel grid
    h = 0.06; lo = V.min(0) - 1.0; dims = np.ceil((V.max(0) + 1.0 - lo) / h).astype(int); occ = np.zeros(dims, bool); tri = V[T]
    for (u, v) in [(a / 6, b / 6) for a in range(7) for b in range(7 - a)]:
        Pp = tri[:, 0] * (1 - u - v) + tri[:, 1] * u + tri[:, 2] * v; ij = np.floor((Pp - lo) / h).astype(int); occ[ij[:, 0], ij[:, 1], ij[:, 2]] = True
    dirs = np.random.default_rng(3).normal(size=(40, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True); ao = np.zeros(len(V)); ws = np.zeros(len(V))
    for d in dirs:
        cv = N @ d; dd = np.where(cv[:, None] < 0, -d, d); w = np.abs(cv) + 0.05; hit = np.zeros(len(V))
        for dist in (0.14, 0.26, 0.45, 0.75, 1.1):
            Pp = V + N * 0.08 + dd * dist; ij = np.clip(np.floor((Pp - lo) / h).astype(int), 0, dims - 1); hit = np.maximum(hit, occ[ij[:, 0], ij[:, 1], ij[:, 2]] * (1.0 - dist / 1.5))
        ao += w * (1 - hit); ws += w
    ao = 0.3 + 0.7 * np.clip(ao / ws, 0, 1) ** 1.2
    print('verts %d tris %d, ao mean %.2f' % (len(V), len(T), ao.mean()), file=sys.stderr)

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
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    TAU = 2 * np.pi; sin = np.sin; cos = np.cos
    def surfaces(p, roll=0.0, pitch=0.0, vec=0.0, canopy=0.0):
        """roll > 0 rolls left wing down: left elevon up, right down. pitch > 0 = nose up."""
        p['flap.L'] = q_axis(HINGE_L, -(pitch * 0.6 + roll)); p['flap.R'] = q_axis(HINGE_R, (pitch * 0.6 - roll))
        p['stab.L'] = rx(-(pitch + 0.5 * roll)); p['stab.R'] = rx(-(pitch - 0.5 * roll))
        p['nozzle.L'] = rx(-vec); p['nozzle.R'] = rx(-vec); p['canopy'] = rx(-canopy)
        return p
    def hover(t, dur):
        w = TAU * t / dur; r = 2.2 * sin(w); pt = 1.2 * sin(2 * w + 0.6)
        return surfaces({'hull': qm(rz(r), rx(pt))}, roll=-4 * cos(w), pitch=3 * cos(2 * w + 0.6), vec=4 * sin(2 * w)), np.array([0.06 * sin(w + 1), 0.16 * sin(2 * w), 0])
    def cruise(t, dur):
        w = TAU * t / dur
        return surfaces({'hull': qm(ry(2.5 * sin(w)), rz(-7 * sin(w)), rx(-1.5 + sin(2 * w)))}, roll=9 * cos(w), pitch=2 * cos(2 * w)), np.array([0.5 * sin(w), 0.9 + 0.12 * sin(2 * w), 0])
    def barrel(t, dur):
        u = ss(0.25, dur - 0.35, t); env = sin(np.pi * u)
        return surfaces({'hull': qm(rz(-360 * u), rx(-3 * env))}, roll=-22 * env, pitch=4 * env), np.array([1.4 * sin(TAU * u) * env, 1.2 * env + 0.45 * (1 - cos(TAU * u)), 0])
    def bank(t, dur):
        r = ss(0.2, 1.0, t) * (1 - ss(dur - 1.2, dur - 0.3, t)); dr = ss(0.2, 0.6, t) * (1 - ss(0.8, 1.2, t)) - ss(dur - 1.3, dur - 0.9, t) * (1 - ss(dur - 0.6, dur - 0.2, t))
        return surfaces({'hull': qm(ry(24 * r), rz(-58 * r), rx(-6 * r))}, roll=-20 * dr, pitch=10 * r, vec=6 * r), np.array([-1.2 * r, 0.8 * r, 0])
    def climb(t, dur):
        r = ss(0.2, 1.1, t) * (1 - ss(dur - 1.3, dur - 0.2, t))
        return surfaces({'hull': rx(-34 * r)}, pitch=18 * r * (1 - 0.5 * r), vec=14 * r), np.array([0, 2.6 * r, -0.8 * r])
    def systems(t, dur):
        """Pre-flight check on the deck: canopy cycles, every control surface and both nozzles sweep through their travel."""
        can = ss(0.3, 1.6, t) * (1 - ss(4.2, 5.4, t))
        s1 = sin(TAU * (t - 1.2) / 1.4) * ss(1.2, 1.5, t) * (1 - ss(3.7, 4.0, t)); s2 = sin(TAU * (t - 2.0) / 1.2) * ss(2.0, 2.3, t) * (1 - ss(4.1, 4.4, t))
        s3 = sin(TAU * (t - 5.2) / 1.0) * ss(5.2, 5.5, t) * (1 - ss(6.9, 7.2, t))
        return surfaces({'hull': rx(0.6 * s3)}, roll=24 * s1, pitch=20 * s2, vec=16 * s3, canopy=46 * can), np.array([0, 0.05 * sin(TAU * t / dur * 2), 0])
    CLIPS = [('Hover', hover, 5.0, dict(loop=True)), ('Cruise', cruise, 4.0, dict(loop=True, speed=26.0)), ('Barrel Roll', barrel, 2.6, dict(loop=False, sound='whoosh', soundAt=0.3)),
             ('Bank Turn', bank, 4.0, dict(loop=False)), ('Climb', climb, 3.6, dict(loop=False)), ('Systems Check', systems, 7.5, dict(loop=False))]

    # ---------------------------------------------------------------- GLB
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
    Jv = np.zeros((len(V), 4), np.uint8); Jv[:, 0] = B; Wv = np.zeros((len(V), 4), np.uint8); Wv[:, 0] = 255
    at = {'POSITION': acc(V.astype(np.float32), F32, 'VEC3', target=34962, mm=True), 'NORMAL': acc(N.astype(np.float32), F32, 'VEC3', target=34962),
          'COLOR_0': acc(np.round(np.concatenate([np.clip(C, 0, 1), ao[:, None]], 1) * 255).astype(np.uint8), U8, 'VEC4', True, 34962),
          'JOINTS_0': acc(Jv, U8, 'VEC4', target=34962), 'WEIGHTS_0': acc(Wv, U8, 'VEC4', True, 34962),
          '_DETAIL': acc(np.round(np.clip(D, 0, 1) * 255).astype(np.uint8), U8, 'VEC4', True, 34962), '_FOLD': acc(np.zeros(len(V), np.float32), F32, 'SCALAR', target=34962)}
    prims = [{'attributes': at, 'indices': acc(T.astype(np.uint32).ravel(), U32, 'SCALAR', target=34963), 'material': 0}]
    materials = [{'name': 'Hull', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.5}, 'extras': {'procedural': 'hull'}}]
    nodes = []
    for i, name in enumerate(NAMES):
        nd = {'name': name, 'translation': LOCAL_T[i].tolist()}; chn = [k for k in range(NB) if PARENT[k] == i]
        if chn: nd['children'] = chn
        nodes.append(nd)
    ibm = np.tile(np.eye(4, dtype=np.float32), (NB, 1, 1)); ibm[:, :3, 3] = -HEAD; ibm_acc = acc(np.transpose(ibm, (0, 2, 1)).copy(), F32, 'MAT4')
    nodes.append({'name': 'FighterMesh', 'mesh': 0, 'skin': 0}); nodes.append({'name': 'Fighter', 'children': [0, NB]})
    anims = []
    for name, fn_, dur, extra in CLIPS:
        n = int(round(dur * 30)) + 1; times = np.linspace(0, dur, n); R = np.tile(QI, (n, NB, 1)); Tr = np.zeros((n, 3))
        for i, t in enumerate(times):
            pose, tr = fn_(t if not extra.get('loop') or i < n - 1 else 0.0, dur); Tr[i] = LOCAL_T[1] + tr
            for b, q in pose.items(): R[i, IDX[b]] = q / np.linalg.norm(q)
        for i in range(1, n):
            fl = (R[i] * R[i - 1]).sum(1) < 0; R[i][fl] *= -1
        ta = acc(times.astype(np.float32), F32, 'SCALAR'); accs[ta]['min'] = [0.0]; accs[ta]['max'] = [float(dur)]; sm = []; chs = []
        for b in range(1, NB):
            if np.abs(R[:, b] - QI).max() > 1e-5:
                sm.append({'input': ta, 'output': acc(R[:, b].astype(np.float32), F32, 'VEC4'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': b, 'path': 'rotation'}})
        sm.append({'input': ta, 'output': acc(Tr.astype(np.float32), F32, 'VEC3'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': 1, 'path': 'translation'}})
        anims.append({'name': name, 'samplers': sm, 'channels': chs, 'extras': extra})
    blob = b''.join(chunks)
    gltf = {'asset': {'version': '2.0', 'generator': 'fighter-builder'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': [{'name': 'Fighter', 'primitives': prims}],
            'skins': [{'joints': list(range(NB)), 'inverseBindMatrices': ibm_acc, 'skeleton': 0}], 'materials': materials, 'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob
    open('/home/claude/fighter/fighter.glb', 'wb').write(out)
    open('/home/claude/fighter/fighter.js', 'w').write('window.FIGHTER_GLB_DEFLATE_B64="' + base64.b64encode(zlib.compress(out, 9)).decode() + '";\n')
    print('fighter.glb %.2f MB, %d verts, %d tris, %d bones, size %s' % (len(out) / 1e6, len(V), len(T), NB, np.round(V.max(0) - V.min(0), 2)), file=sys.stderr)
