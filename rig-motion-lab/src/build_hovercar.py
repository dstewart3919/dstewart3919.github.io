"""Hover car, built by hand with the enhanced modelling tools (modelkit ideas, used here for the first time):
  - smooth section lofts: every station is a closed curve from measured profile tables (width, top, belly), with
    fender crowns and tumblehome, shaded smooth instead of faceted
  - surface queries (side_x, top_y): trim lines, lights, blades and vents are placed ON the body surface
  - material groups: clear-coated paint, glass, and a hardware/lights group with emissive parts
  - bones with scale tracks: thruster flames grow and shrink with throttle
The three reference pictures (top, back, side) were used to measure proportions and place features only.
Units metres, +Z forward, +Y up, +X the driver's left.   python3 build_hovercar.py   (about 10 s)"""
import sys, json, struct, zlib, base64
import numpy as np
from scipy.interpolate import PchipInterpolator
sys.path.insert(0, '/home/claude/mech')
import mech_model as M
from mech_model import lin, PARTS, Fr, emit, box, cyl, tube

HOVER = 0.52
WHITE = lin(0.86, 0.87, 0.88); RED = lin(0.55, 0.05, 0.06); CARBON = lin(0.07, 0.07, 0.08); DARK = lin(0.12, 0.12, 0.13); GLASS = lin(0.03, 0.035, 0.04); STEEL = lin(0.4, 0.41, 0.43)
L_RED = np.array([0.9, 0.04, 0.02]); L_WHITE = np.array([0.8, 0.95, 1.0]); L_BLUE = np.array([0.05, 0.2, 0.9]); L_VIOLET = np.array([0.3, 0.12, 0.8]); L_ORANGE = np.array([0.9, 0.3, 0.05])
O = np.array([0, HOVER, 0.0])
GROUPS = {'paint': [], 'glass': []}                 # smooth meshes: dict(V, T, C, bone); hard parts go through mech_model.PARTS
sp = lambda c, p: np.sign(c) * np.abs(c) ** (2.0 / p)
P = lambda z, v: PchipInterpolator(-np.asarray(z, float), np.asarray(v, float))

# ------------------------------------------------------------------ measured profiles (heights above the underside)
ZS = [2.36, 2.30, 2.15, 1.90, 1.45, 0.90, 0.30, -0.50, -1.35, -1.95, -2.25, -2.36]
_W = P(ZS, [0.42, 0.62, 0.80, 0.90, 0.985, 0.955, 0.93, 0.955, 1.005, 0.98, 0.93, 0.86])
_TOP = P(ZS, [0.27, 0.33, 0.40, 0.47, 0.60, 0.66, 0.70, 0.74, 0.79, 0.77, 0.74, 0.70])
_BOT = P(ZS, [0.15, 0.10, 0.05, 0.02, 0.0, 0.0, 0.0, 0.0, 0.02, 0.08, 0.13, 0.16])
_FEN = P([2.36, 2.0, 1.45, 0.9, 0.3, -0.6, -1.35, -2.0, -2.36], [0.0, 0.03, 0.085, 0.03, 0.0, 0.02, 0.07, 0.03, 0.0])      # fender crown
_VAL = P([2.36, 2.0, 1.45, 0.9, 0.3, -0.6, -1.35, -2.0, -2.36], [0.0, 0.03, 0.06, 0.03, 0.0, 0.0, 0.03, 0.04, 0.0])       # hood / deck valley
NT = 96
def section(z, n=NT):
    w, top, bot = float(_W(-z)), float(_TOP(-z)), float(_BOT(-z)); yc = (top + bot) / 2; hh = (top - bot) / 2
    t = (np.arange(n) + 0.5) * 2 * np.pi / n; x = w * sp(np.cos(t), 3.4); y = yc + hh * sp(np.sin(t), 2.7)
    up = np.clip(np.sin(t), 0, 1); fx = np.abs(x) / w
    y = y + float(_FEN(-z)) * up * np.exp(-((fx - 0.74) / 0.2) ** 2) - float(_VAL(-z)) * up * np.clip(1 - (fx / 0.55) ** 2, 0, 1)
    x = x * (1 - 0.07 * np.clip((y - yc) / hh, 0, 1) ** 2)                      # tumblehome
    y = y + 0.05 * (1 - fx ** 2) * np.clip(-np.sin(t), 0, 1) * 0                # (flat floor)
    return np.stack([x, y, np.full(n, z)], 1), t
def side_x(z, y, sgn=1):
    """x of the body side at height y."""
    S, t = section(z, 240); m = S[:, 0] > 0; o = np.argsort(S[m, 1]); return sgn * float(np.interp(y, S[m, 1][o], S[m, 0][o]))
def top_y(z, x):
    """height of the upper surface at lateral position x."""
    S, t = section(z, 240); m = np.sin(t) > 0; o = np.argsort(S[m, 0]); return float(np.interp(x, S[m, 0][o], S[m, 1][o]))
def slope(z, x): return np.degrees(np.arctan2(top_y(z + 0.05, x) - top_y(z - 0.05, x), 0.1))

def loft(group, bone, rings, cols, caps=(True, True)):
    rings = np.asarray(rings, float); ns, nr, _ = rings.shape; V = rings.reshape(-1, 3); C = np.asarray(cols, float).reshape(-1, 3); T = []
    for i in range(ns - 1):
        for j in range(nr):
            a = i * nr + j; b = i * nr + (j + 1) % nr; T += [[a, a + nr, b], [b, a + nr, b + nr]]
    for end, on in ((0, caps[0]), (ns - 1, caps[1])):
        if not on: continue
        c = len(V); V = np.vstack([V, rings[end].mean(0)]); C = np.vstack([C, C[end * nr]]); T += [[c, end * nr + j, end * nr + (j + 1) % nr] for j in range(nr)]
    T = np.array(T); ctr = V.mean(0)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    cen = V[T].mean(1); axis = np.stack([np.zeros(len(cen)), np.full(len(cen), ctr[1]), cen[:, 2]], 1)
    if ((fn * (cen - axis)).sum(1) < 0).mean() > 0.5: T = T[:, ::-1]
    # end caps must face outward along the car's length (nose +Z, tail -Z), whatever the side walls needed
    ncap = nr * (int(caps[0]) + int(caps[1]))
    if ncap:
        Tc = T[-ncap:]; fz = np.cross(V[Tc[:, 1]] - V[Tc[:, 0]], V[Tc[:, 2]] - V[Tc[:, 0]])[:, 2]; want = np.sign(V[Tc].mean(1)[:, 2] - V[:, 2].mean())
        bad = fz * want < 0; Tc[bad] = Tc[bad][:, ::-1]; T[-ncap:] = Tc
    GROUPS[group].append(dict(V=V + O, T=T, C=C, bone=bone))

def hard(fn, *a, **k):
    fn(*a, **k)
def onbar(bone, a, b, w, h, col, **kw):
    a = np.asarray(a, float); b = np.asarray(b, float); L = np.linalg.norm(b - a); ey = (a - b) / L
    ex = np.array([1.0, 0, 0]) if abs(ey[0]) < 0.9 else np.array([0, 0, 1.0]); ex = ex - (ex @ ey) * ey; ex /= np.linalg.norm(ex)
    box(Fr(bone, a + O, np.stack([ex, ey, np.cross(ex, ey)], 1)), (0, -L / 2, 0), (w, L, h), col, bev=min(w, h) * 0.25, **kw)
def trim(bone, pts, r, col, **kw):
    tube(Fr(bone, O), pts, r, col, segs=6, n=6, **kw)
def glow(bone, c, s, col, rot=(0, 0, 0), power=1.0):
    box(Fr(bone, O), c, s, col, bev=min(s) * 0.2, rot=rot, glow=power, wear=0.0, tint=0.0)

def build():
    PARTS.clear(); GROUPS['paint'].clear(); GROUPS['glass'].clear(); B = 'body'; f = Fr(B, O)
    # ---------------------------------------------------------------- body shell
    zs = np.concatenate([2.36 - 0.36 * np.linspace(0, 1, 14) ** 1.5, np.linspace(1.95, -1.95, 70), -2.0 - 0.36 * np.linspace(0, 1, 14)[1:] ** 0.7])
    rings = []; cols = []
    for z in zs:
        S, t = section(z); rings.append(S); s_ = np.sin(t); c = np.tile(WHITE, (NT, 1))
        low = (S[:, 1] - float(_BOT(-z))) < 0.085
        c[low & (np.abs(np.cos(t)) > 0.25)] = RED; c[s_ < -0.93] = CARBON                 # red sills, carbon floor
        cols.append(c)
    loft('paint', B, rings, cols)
    # ---------------------------------------------------------------- glass canopy and roof
    CZ = [1.02, 0.85, 0.45, -0.10, -0.80, -1.40, -1.80]
    cw = P(CZ, [0.30, 0.56, 0.70, 0.71, 0.66, 0.50, 0.24]); ch = P(CZ, [0.02, 0.14, 0.34, 0.41, 0.36, 0.20, 0.02])
    def can(z, k=1.0, n=40):
        w, h = float(cw(-z)) * k, float(ch(-z)) * k; yb = top_y(z, 0.0) - 0.03
        t = np.linspace(0, np.pi, n); up = np.stack([w * sp(np.cos(t), 2.5), yb + (h + 0.03) * sp(np.sin(t), 2.1), np.full(n, z)], 1)
        return np.vstack([up, [[-w * 0.6, yb - 0.08, z], [w * 0.6, yb - 0.08, z]]])
    czs = np.linspace(1.02, -1.80, 44)
    loft('glass', B, [can(z) for z in czs], [np.tile(GLASS, (42, 1)) for z in czs])
    for sx in (-1, 1):                                                                     # cant rails and roof spine in body colour
        for a0, col, r in ((13, WHITE, 0.011),):
            pts = [can(z, 1.012)[a0 if sx > 0 else 39 - a0] for z in np.linspace(0.92, -1.72, 16)]; trim(B, pts, r, col, wear=0.0)
    trim(B, [can(z, 1.01)[20] + [0, 0.004, 0] for z in np.linspace(0.5, -1.2, 10)], 0.03, CARBON, metal=1.0)
    for zb in (0.42, -0.72):                                                                # roof bows
        R = can(zb, 1.012); trim(B, [R[k] for k in range(2, 38, 3)], 0.016, CARBON, metal=1.0)
    # ---------------------------------------------------------------- shut lines, side blades, arch rims (all on the surface)
    for sx in (-1, 1):
        for zc in (0.78, -0.58):                                                            # door cuts
            trim(B, [(side_x(zc, y, sx) + sx * 0.002, y, zc + 0.10 * (y - 0.35)) for y in np.linspace(0.10, float(_TOP(-zc)) - 0.03, 9)], 0.006, DARK, metal=1.0)
        trim(B, [(side_x(z, float(_TOP(-z)) - 0.035, sx) + sx * 0.002, float(_TOP(-z)) - 0.035, z) for z in np.linspace(0.78, -0.58, 8)], 0.006, DARK, metal=1.0)
        for za, r_ in ((1.42, 0.40), (-1.38, 0.42)):                                         # covered wheel arches: rim and seam
            arc = [(za + r_ * np.cos(a), 0.14 + r_ * np.sin(a)) for a in np.linspace(np.radians(4), np.radians(176), 30)]
            trim(B, [(side_x(z, min(y, float(_TOP(-z)) - 0.02), sx) + sx * 0.004, min(y, float(_TOP(-z)) - 0.02), z) for z, y in arc], 0.011, DARK, metal=1.0)
        # red blades slashing down the door and the rear quarter, light strip ahead of the door
        for (z0, y0, z1, y1, w) in ((0.95, 0.50, 0.30, 0.24, 0.07), (-0.62, 0.62, -0.92, 0.36, 0.06)):
            trim(B, [(side_x(z0 + (z1 - z0) * u, y0 + (y1 - y0) * u, sx) + sx * 0.004, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u) for u in np.linspace(0, 1, 6)], w * 0.3, RED, wear=0.0)
        glow(B, (side_x(1.1, 0.5, sx) + sx * 0.004, 0.5, 1.1), (0.012, 0.018, 0.34), L_RED, power=0.8)
        box(f, (side_x(1.1, 0.5, sx) - sx * 0.002, 0.5, 1.12), (0.016, 0.04, 0.46), CARBON, bev=0.006, metal=1)
        # mirror on a stalk
        mx = sx * (float(cw(-0.62)) + 0.16); my = top_y(0.62, mx * 0.9) + 0.07
        onbar(B, (sx * (float(cw(-0.62)) - 0.04), my - 0.03, 0.64), (mx, my, 0.62), 0.016, 0.03, CARBON, metal=1)
        box(f, (mx + sx * 0.05, my, 0.6), (0.13, 0.06, 0.09), RED, bev=0.022, top=(0.8, 0.8), wear=0.0)
        box(f, (mx + sx * 0.05, my, 0.6 - 0.0465), (0.112, 0.046, 0.004), np.array([0.9, 0.9, 0.92]), bev=0.0015, metal=1); PARTS[-1]['grp'] = 'mirror'   # mirror glass
        # head lamp: a thin running-light blade and a projector slot on the nose corner
        for k, (zz, yy, ln) in enumerate(((2.02, 0.345, 0.34), (2.06, 0.30, 0.2))):
            xx = side_x(zz, yy, sx) * 0.93; glow(B, (xx, yy, zz), (0.02, 0.016, ln), L_WHITE, rot=(0, sx * 26, 0), power=1.0 - 0.3 * k)
        box(f, (side_x(2.0, 0.32, sx) * 0.93, 0.32, 2.03), (0.05, 0.085, 0.42), CARBON, bev=0.012, rot=(0, sx * 26, 0), metal=1)
        # hood vent and front fender louvres (top view), rear deck intake
        xv = sx * 0.4; zv = 1.55; box(f, (xv, top_y(zv, xv) - 0.002, zv), (0.18, 0.016, 0.4), CARBON, bev=0.006, rot=(-slope(zv, xv), sx * -14, 0), metal=1)
        for k in range(4): box(f, (xv, top_y(zv - 0.15 + k * 0.1, xv) + 0.006, zv - 0.15 + k * 0.1), (0.14, 0.008, 0.025), DARK, bev=0.003, rot=(-slope(zv, xv) - 20, sx * -14, 0), metal=1)
        xi = sx * 0.78; zi = -0.72; box(f, (xi, top_y(zi, xi) - 0.004, zi), (0.16, 0.02, 0.4), CARBON, bev=0.008, rot=(-slope(zi, xi), sx * 10, sx * -10), metal=1)
        # front corner intake and rear corner outlet (dark mesh with a red frame)
        box(f, (sx * 0.66, 0.17, 2.2), (0.3, 0.13, 0.1), CARBON, bev=0.02, rot=(0, sx * 24, 0), metal=1); box(f, (sx * 0.66, 0.095, 2.21), (0.34, 0.03, 0.12), RED, bev=0.008, rot=(0, sx * 24, 0), wear=0.0)
        box(f, (sx * 0.82, 0.42, -2.24), (0.16, 0.3, 0.1), CARBON, bev=0.025, rot=(0, sx * -20, sx * 8), metal=1); onbar(B, (sx * 0.93, 0.28, -2.27), (sx * 0.9, 0.58, -2.25), 0.02, 0.03, RED, wear=0.0)
        # sill blade and rear side fin
        box(f, (sx * 0.93, 0.02, 0.02), (0.06, 0.04, 1.9), RED, bev=0.012, wear=0.0); box(f, (sx * 1.0, 0.085, -2.05), (0.025, 0.2, 0.42), RED, bev=0.008, rot=(8, 0, 0), wear=0.0)
        # engine bay surround under the rear glass
        box(f, (sx * 0.5, top_y(-1.85, sx * 0.5) + 0.006, -1.9), (0.3, 0.03, 0.5), RED, bev=0.01, rot=(-slope(-1.9, sx * 0.5), sx * 8, 0), wear=0.0)
    # ---------------------------------------------------------------- nose splitter, tail: light bar, diffuser, exhaust, wing
    box(f, (0, 0.045, 2.24), (1.5, 0.035, 0.34), CARBON, bev=0.01, metal=1); box(f, (0, 0.075, 2.3), (1.0, 0.03, 0.16), RED, bev=0.008, wear=0.0)
    box(f, (0, 0.36, 2.345), (0.5, 0.05, 0.03), CARBON, bev=0.01, metal=1)
    box(f, (0, 0.64, -2.33), (1.5, 0.075, 0.06), CARBON, bev=0.02, metal=1); glow(B, (0, 0.645, -2.36), (1.42, 0.026, 0.02), L_RED, power=1.0)
    for sx in (-1, 1): glow(B, (sx * 0.74, 0.62, -2.33), (0.1, 0.02, 0.02), L_RED, rot=(0, sx * -35, sx * 12), power=1.0)
    box(f, (0, 0.2, -2.24), (1.4, 0.14, 0.26), CARBON, bev=0.03, top=(1, 0.7), metal=1)                         # diffuser
    for k in range(-3, 4):
        if k: box(f, (k * 0.2, 0.15, -2.32), (0.016, 0.11, 0.2), RED, bev=0.005, wear=0.0)
    box(f, (0, 0.36, -2.36), (0.5, 0.13, 0.08), DARK, bev=0.03, metal=1)
    for sx in (-1, 1):
        cyl(f, (sx * 0.11, 0.36, -2.33), (sx * 0.11, 0.36, -2.42), 0.075, STEEL, segs=20, metal=1); cyl(f, (sx * 0.11, 0.36, -2.415), (sx * 0.11, 0.36, -2.43), 0.058, L_VIOLET, segs=20, bev=0.0, glow=0.5, wear=0, tint=0)
        cyl(f, (sx * 0.11, 0.36, -2.42), (sx * 0.11, 0.36, -2.435), 0.03, L_BLUE, segs=14, bev=0.0, glow=0.7, wear=0, tint=0)
        onbar(B, (sx * 0.52, 0.72, -2.02), (sx * 0.52, 0.95, -2.1), 0.02, 0.07, CARBON, metal=1)                 # wing struts
    fw = Fr('wing', O); box(fw, (0, 0.965, -2.12), (1.72, 0.03, 0.3), RED, bev=0.012, top=(1, 0.8), rot=(-6, 0, 0), wear=0.0)
    for sx in (-1, 1): box(fw, (sx * 0.87, 0.97, -2.12), (0.02, 0.1, 0.34), RED, bev=0.006, wear=0.0)
    # ---------------------------------------------------------------- thrusters and flames
    for nm, tx, tz in (('FL', 0.68, 1.42), ('FR', -0.68, 1.42), ('RL', 0.70, -1.38), ('RR', -0.70, -1.38)):
        ft = Fr('thr.' + nm, O)
        cyl(ft, (tx, 0.06, tz), (tx, -0.01, tz), 0.30, RED, segs=28, bev=0.012, wear=0.0, tint=0)
        cyl(ft, (tx, -0.0, tz), (tx, -0.11, tz), 0.275, DARK, r2=0.24, segs=28, metal=1)
        for k in range(14):
            a = k * 2 * np.pi / 14; box(ft, (tx + 0.262 * np.cos(a), -0.06, tz + 0.262 * np.sin(a)), (0.022, 0.08, 0.08), STEEL, bev=0.006, rot=(0, -np.degrees(a), 0), metal=1)
        cyl(ft, (tx, -0.09, tz), (tx, -0.105, tz), 0.21, L_BLUE, segs=28, bev=0.0, glow=0.6, wear=0, tint=0)
        ff = Fr('flame.' + nm, O)
        cyl(ff, (tx, -0.1, tz), (tx, -0.44, tz), 0.13, L_BLUE, r2=0.03, segs=16, bev=0.0, glow=0.45, wear=0, tint=0)
        cyl(ff, (tx, -0.11, tz), (tx, -0.3, tz), 0.06, L_WHITE, r2=0.015, segs=12, bev=0.0, glow=0.6, wear=0, tint=0)
        cyl(ff, (tx, -0.34, tz), (tx, -0.5, tz), 0.045, L_ORANGE, r2=0.01, segs=12, bev=0.0, glow=0.5, wear=0, tint=0)
    return PARTS

NAMES = ['root', 'body', 'wing'] + ['thr.' + n for n in ('FL', 'FR', 'RL', 'RR')] + ['flame.' + n for n in ('FL', 'FR', 'RL', 'RR')]
PARENT = [-1, 0, 1, 1, 1, 1, 1, 3, 4, 5, 6]
TP = {'FL': (0.68, 1.42), 'FR': (-0.68, 1.42), 'RL': (0.70, -1.38), 'RR': (-0.70, -1.38)}
HEAD = np.array([[0, 0, 0], [0, HOVER + 0.4, 0], [0, HOVER + 0.95, -2.05]] + [[TP[n][0], HOVER + 0.02, TP[n][1]] for n in ('FL', 'FR', 'RL', 'RR')] + [[TP[n][0], HOVER - 0.12, TP[n][1]] for n in ('FL', 'FR', 'RL', 'RR')], float)

if __name__ == '__main__':
    parts = build(); IDX = {n: i for i, n in enumerate(NAMES)}; NB = len(NAMES)
    LOCAL_T = np.array([HEAD[i] - (HEAD[PARENT[i]] if PARENT[i] >= 0 else 0) for i in range(NB)])
    def normals(V, T):
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
        for k in range(3): np.add.at(N, T[:, k], fn)
        return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    G = {}
    for key in ('paint', 'glass'):
        V = []; N = []; T = []; C = []; B = []; off = 0
        for m in GROUPS[key]:
            V.append(m['V']); N.append(normals(m['V'], m['T'])); T.append(m['T'] + off); C.append(m['C']); B.append(np.full(len(m['V']), IDX[m['bone']])); off += len(m['V'])
        G[key] = dict(V=np.vstack(V), N=np.vstack(N), T=np.vstack(T), C=np.vstack(C), B=np.concatenate(B), D=None)
    # hard parts: painted (red / white, wear 0, not metal, no glow) join the paint group; the rest are hardware and lights
    hv = {'paint': [], 'hard': [], 'mirror': []}
    for p in parts:
        k = p.get('grp') or ('paint' if (p['D'][:, 3].max() < 0.5 and p['D'][:, 2].max() < 0.01) else 'hard'); hv[k].append(p)
    def pack(ps):
        V = []; N = []; T = []; C = []; D = []; B = []; off = 0
        for p in ps:
            V.append(p['V']); N.append(p['N']); T.append(p['T'] + off); C.append(p['C']); D.append(p['D']); B.append(np.full(len(p['V']), IDX[p['bone']])); off += len(p['V'])
        return dict(V=np.vstack(V), N=np.vstack(N), T=np.vstack(T), C=np.vstack(C), D=np.vstack(D), B=np.concatenate(B))
    hp = pack(hv['paint']); g = G['paint']; n0 = len(g['V'])
    G['paint'] = dict(V=np.vstack([g['V'], hp['V']]), N=np.vstack([g['N'], hp['N']]), T=np.vstack([g['T'], hp['T'] + n0]), C=np.vstack([g['C'], hp['C']]), B=np.concatenate([g['B'], hp['B']]), D=None)
    G['hard'] = pack(hv['hard'])
    if hv['mirror']: G['mirror'] = dict(pack(hv['mirror']), D=None)          # mirror glass: its own reflective material
    for g in G.values():
        V, N, T = g['V'], g['N'], g['T']; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-12]
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fl = (fn * N[T].mean(1)).sum(1) < 0; T[fl] = T[fl][:, ::-1]; g['T'] = T
    # the smooth shells: make sure normals point away from the car's centre line
    for key in ('paint', 'glass'):
        g = G[key]; ctr = np.array([0, HOVER + 0.4, 0]); out = g['V'] - ctr * [1, 1, 0] - g['V'] * [0, 0, 1] * 0
    allV = np.vstack([g['V'] for g in G.values()]); h = 0.025; lo = allV.min(0) - 0.4; dims = np.ceil((allV.max(0) + 0.4 - lo) / h).astype(int); occ = np.zeros(dims, bool)
    for g in G.values():
        tri = g['V'][g['T']]
        for (u, v) in [(a / 8, b / 8) for a in range(9) for b in range(9 - a)]:
            Pp = tri[:, 0] * (1 - u - v) + tri[:, 1] * u + tri[:, 2] * v; ij = np.floor((Pp - lo) / h).astype(int); occ[ij[:, 0], ij[:, 1], ij[:, 2]] = True
    dirs = np.random.default_rng(3).normal(size=(36, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    for g in G.values():
        V, N = g['V'], g['N']; ao = np.zeros(len(V)); ws = np.zeros(len(V))
        for d in dirs:
            cv = N @ d; dd = np.where(cv[:, None] < 0, -d, d); w = np.abs(cv) + 0.05; hit = np.zeros(len(V))
            for dist in (0.06, 0.1, 0.17, 0.27, 0.4):
                Pp = V + N * 0.04 + dd * dist; ij = np.clip(np.floor((Pp - lo) / h).astype(int), 0, dims - 1); hit = np.maximum(hit, occ[ij[:, 0], ij[:, 1], ij[:, 2]] * (1.0 - dist / 0.55))
            ao += w * (1 - hit); ws += w
        g['ao'] = 0.45 + 0.55 * np.clip(ao / ws, 0, 1) ** 1.1
    print(' '.join('%s %d tris' % (k, len(g['T'])) for k, g in G.items()), 'parts', len(parts), file=sys.stderr)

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
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); TAU = 2 * np.pi; sin = np.sin; cos = np.cos
    def pose(body=QI, tr=(0, 0, 0), wing=0.0, vec=(0, 0), thr=1.0, t=0.0):
        """vec = thruster tilt (pitch, roll) in degrees; thr = flame length (0 off, 1 hover, 2 full)."""
        R = {'body': body, 'wing': rx(-wing)}; Sc = {}
        for i, n in enumerate(('FL', 'FR', 'RL', 'RR')):
            R['thr.' + n] = qm(rx(vec[0]), rz(vec[1])); fl = max(thr * (1 + 0.12 * sin(37 * t + i * 1.7) + 0.06 * sin(91 * t + i)), 0.02); Sc['flame.' + n] = np.array([0.75 + 0.25 * min(thr, 1.5), fl, 0.75 + 0.25 * min(thr, 1.5)])
        return R, np.asarray(tr, float), Sc
    def hover(t, d):
        w = TAU * t / d; return pose(qm(rz(1.6 * sin(w)), rx(0.9 * sin(2 * w + 0.5))), (0.02 * sin(w + 1), 0.045 * sin(2 * w), 0), 0, (0, 0), 1.0 + 0.1 * sin(2 * w), t)
    def cruise(t, d):
        w = TAU * t / d; return pose(qm(rx(3.5 + 0.6 * sin(2 * w)), rz(-2.5 * sin(w)), ry(1.2 * sin(w))), (0.12 * sin(w), 0.16 + 0.03 * sin(2 * w), 0), 8, (22, 0), 1.5, t)
    def launch(t, d):
        sq = ss(0.2, 0.9, t) * (1 - ss(1.0, 1.25, t)); go = ss(1.05, 1.5, t) * (1 - ss(d - 1.1, d - 0.2, t))
        return pose(rx(2.5 * sq - 6.5 * go), (0, -0.2 * sq + 0.3 * go, 0.9 * go), 14 * go, (26 * go, 0), 0.6 * (1 - sq) + 0.5 + 1.4 * go, t)
    def drift(t, d):
        k = ss(0.2, 0.9, t) * (1 - ss(d - 1.2, d - 0.3, t)); s = sin(np.pi * ss(0.2, d - 0.3, t))
        return pose(qm(ry(38 * k), rz(-9 * k), rx(2 * k)), (-0.5 * s, 0.1 * k, 0), 10 * k, (10 * k, -18 * k), 1.0 + 0.6 * k, t)
    def park(t, d):
        dn = ss(0.3, 2.0, t) * (1 - ss(d - 2.0, d - 0.4, t)); off = ss(1.6, 2.2, t) * (1 - ss(d - 2.4, d - 1.9, t))
        return pose(rx(0.5 * sin(TAU * t / d * 3) * (1 - dn)), (0, -(HOVER - 0.17) * dn, 0), 0, (0, 0), max(1.0 - 1.2 * dn, 0) * (1 - off), t)
    CLIPS = [('Hover', hover, 4.0, dict(loop=True)), ('Cruise', cruise, 3.0, dict(loop=True, speed=22.0)), ('Launch', launch, 4.0, dict(loop=False, sound='whoosh', soundAt=1.05)),
             ('Drift Turn', drift, 4.2, dict(loop=False)), ('Park', park, 7.0, dict(loop=False))]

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
    MATS = {'paint': {'name': 'Clear-coat paint', 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.16}},
            'glass': {'name': 'Glass', 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.04}},
            'mirror': {'name': 'Mirror', 'pbrMetallicRoughness': {'baseColorFactor': [0.95, 0.96, 0.97, 1], 'metallicFactor': 1.0, 'roughnessFactor': 0.02}, 'extras': {'reflect': {'type': 'mirror'}}},
            'hard': {'name': 'Carbon, hardware and lights', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.5}, 'extras': {'procedural': 'mech', 'matScale': 3.0}}}
    prims = []; materials = []
    for mi, (key, g) in enumerate(G.items()):
        n = len(g['V']); Jv = np.zeros((n, 4), np.uint8); Jv[:, 0] = g['B']; Wv = np.zeros((n, 4), np.uint8); Wv[:, 0] = 255; proc = key == 'hard'
        col = np.concatenate([np.clip(g['C'] * (1 if proc else g['ao'][:, None]), 0, 1), g['ao'][:, None] if proc else np.ones((n, 1))], 1)
        at = {'POSITION': acc(g['V'].astype(np.float32), F32, 'VEC3', target=34962, mm=True), 'NORMAL': acc(g['N'].astype(np.float32), F32, 'VEC3', target=34962),
              'COLOR_0': acc(np.round(col * 255).astype(np.uint8), U8, 'VEC4', True, 34962), 'JOINTS_0': acc(Jv, U8, 'VEC4', target=34962), 'WEIGHTS_0': acc(Wv, U8, 'VEC4', True, 34962)}
        if proc: at['_DETAIL'] = acc(np.round(np.clip(g['D'], 0, 1) * 255).astype(np.uint8), U8, 'VEC4', True, 34962); at['_FOLD'] = acc(np.zeros(n, np.float32), F32, 'SCALAR', target=34962)
        prims.append({'attributes': at, 'indices': acc(g['T'].astype(np.uint32).ravel(), U32, 'SCALAR', target=34963), 'material': mi}); materials.append(MATS[key])
    nodes = []
    for i, name in enumerate(NAMES):
        nd = {'name': name, 'translation': LOCAL_T[i].tolist()}; chn = [k for k in range(NB) if PARENT[k] == i]
        if chn: nd['children'] = chn
        nodes.append(nd)
    ibm = np.tile(np.eye(4, dtype=np.float32), (NB, 1, 1)); ibm[:, :3, 3] = -HEAD; ibm_acc = acc(np.transpose(ibm, (0, 2, 1)).copy(), F32, 'MAT4')
    nodes.append({'name': 'HoverCarMesh', 'mesh': 0, 'skin': 0}); nodes.append({'name': 'HoverCar', 'children': [0, NB]})
    anims = []
    for cname, fn_, dur, extra in CLIPS:
        n = int(round(dur * 30)) + 1; times = np.linspace(0, dur, n); R = np.tile(QI, (n, NB, 1)); Tr = np.zeros((n, 3)); Sc = np.ones((n, NB, 3))
        for i, t in enumerate(times):
            r_, tr, sc = fn_(t if not extra.get('loop') or i < n - 1 else 0.0, dur); Tr[i] = LOCAL_T[1] + tr
            for b, q in r_.items(): R[i, IDX[b]] = q / np.linalg.norm(q)
            for b, s in sc.items(): Sc[i, IDX[b]] = s
        for i in range(1, n):
            fl = (R[i] * R[i - 1]).sum(1) < 0; R[i][fl] *= -1
        ta = acc(times.astype(np.float32), F32, 'SCALAR'); accs[ta]['min'] = [0.0]; accs[ta]['max'] = [float(dur)]; sm = []; chs = []
        for b in range(1, NB):
            if np.abs(R[:, b] - QI).max() > 1e-5: sm.append({'input': ta, 'output': acc(R[:, b].astype(np.float32), F32, 'VEC4'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': b, 'path': 'rotation'}})
            if np.abs(Sc[:, b] - 1).max() > 1e-5: sm.append({'input': ta, 'output': acc(Sc[:, b].astype(np.float32), F32, 'VEC3'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': b, 'path': 'scale'}})
        sm.append({'input': ta, 'output': acc(Tr.astype(np.float32), F32, 'VEC3'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': 1, 'path': 'translation'}})
        anims.append({'name': cname, 'samplers': sm, 'channels': chs, 'extras': extra})
    blob = b''.join(chunks)
    gltf = {'asset': {'version': '2.0', 'generator': 'hovercar-builder'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': [{'name': 'HoverCar', 'primitives': prims}],
            'skins': [{'joints': list(range(NB)), 'inverseBindMatrices': ibm_acc, 'skeleton': 0}], 'materials': materials, 'animations': anims, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob
    open('/home/claude/car/hovercar.glb', 'wb').write(out)
    open('/home/claude/car/hovercar.js', 'w').write('window.HOVERCAR_GLB_DEFLATE_B64="' + base64.b64encode(zlib.compress(out, 9)).decode() + '";\n')
    print('hovercar.glb %.2f MB, %d tris, %d bones, size %s' % (len(out) / 1e6, sum(len(g['T']) for g in G.values()), NB, np.round(allV.max(0) - allV.min(0), 2)), file=sys.stderr)
