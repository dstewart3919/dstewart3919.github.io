"""Silver mid-engine supercar with carbon lower body and lime accents, modelled by hand against four reference
pictures (top, side, front, back). It reuses the surface method and tools of build_hypercar.py: this file only
sets the tables (plan outline, hood/deck, centre body, fender crowns, cabin), the carved vents, the floor, and
the car's own details, wheels and paint split, then calls that module's export().
   python3 build_supercar.py"""
import sys
import numpy as np
sys.path.insert(0, '/home/claude/hyper')
import build_hypercar as H
from build_hypercar import P, sstep, bump, sp, lin, PARTS, Fr, emit, box, cyl, tube, prism, loft, sheet, lathe, ribbon, wribbon, bar, plate, gtube, PAINT, GLOW, top, normal, s_at, can, canpt

H.LEN = 4.66; H.Z0 = Z0 = 2.33; H.S0, H.S1 = S0, S1 = 0.03, 4.56; z_ = H.z_
SILVER = lin(0.64, 0.66, 0.685); CARBON = H.CARBON; DARKC = H.DARKC; UNDER = H.UNDER; LIME = lin(0.60, 0.86, 0.08); BRIGHT = lin(0.74, 0.75, 0.77); STEEL = H.STEEL; STEELD = H.STEELD
L_LIME = np.array([0.42, 0.80, 0.04]); L_WHITE = H.L_WHITE; L_RED = np.array([1.0, 0.05, 0.02])
# ------------------------------------------------------------------ tables (s = metres back from the splitter tip)
H.W = W = P([0.03, 0.08, 0.16, 0.30, 0.50, 0.80, 1.00, 1.40, 1.80, 2.20, 2.60, 3.00, 3.50, 3.80, 4.20, 4.45, 4.56], [0.40, 0.56, 0.68, 0.80, 0.89, 0.935, 0.95, 0.93, 0.90, 0.865, 0.92, 0.94, 0.965, 0.97, 0.90, 0.86, 0.84])   # checked against the top-view imprint
H.Dk = Dk = P([0.03, 0.10, 0.26, 0.54, 0.82, 1.00, 1.30, 1.60, 2.20, 3.00, 3.60, 4.20, 4.56], [0.25, 0.33, 0.41, 0.52, 0.60, 0.64, 0.70, 0.73, 0.72, 0.71, 0.70, 0.67, 0.63])                 # hood and decks
H.Ht = Ht = P([0.03, 0.10, 0.26, 0.54, 0.82, 1.00, 1.30, 1.60, 2.20, 2.60, 2.85, 3.00, 3.22, 3.62, 4.02, 4.34, 4.56], [0.27, 0.345, 0.43, 0.54, 0.62, 0.66, 0.72, 0.76, 0.78, 0.88, 0.97, 0.95, 0.89, 0.81, 0.75, 0.70, 0.655])
H.Wt = P([0.03, 0.5, 1.0, 1.5, 2.0, 2.6, 3.0, 3.5, 4.0, 4.56], [0.30, 0.34, 0.46, 0.60, 0.62, 0.58, 0.50, 0.42, 0.36, 0.32]); H.Pt = P([0.03, 1.0, 1.5, 2.8, 3.4, 4.56], [2.2, 2.4, 4.0, 4.0, 3.0, 2.6])
H.Hf = P([0.03, 0.10, 0.26, 0.54, 0.82, 1.00, 1.30, 1.70, 2.20, 2.60, 3.2], [0.27, 0.35, 0.44, 0.585, 0.71, 0.765, 0.765, 0.745, 0.70, 0.5, 0.0]); H.Wf = P([0.03, 0.3, 1.0, 2.0], [0.20, 0.26, 0.30, 0.28])
H.Hr = P([2.0, 2.5, 3.0, 3.5, 3.79, 4.1, 4.4, 4.56], [0.0, 0.66, 0.75, 0.79, 0.80, 0.77, 0.715, 0.675])
H.XF, H.XR, H.WR, H.RF = 0.66, 0.66, 0.30, 0.085
FLOOR, SF, SR, XW, RTF, RTR, XWELL = 0.05, 1.00, 3.79, 0.775, 0.345, 0.355, 0.60
LSC = lambda ax: 0.22 + 0.9 * (ax - 0.46); LHL = lambda ax: 0.06 + 0.12 * (ax - 0.46)
def carve(x, s):
    ax = np.abs(x)
    m1 = bump(s, 0.42, 0.64, 0.03) * bump(ax, 0.13, 0.34, 0.025)       # hood nostrils
    m2 = bump(s, 0.76, 1.10, 0.04) * bump(ax, 0.47, 0.72, 0.035)       # fender-top vents (shallow: the tyre is right below)
    m3 = bump(s, 3.12, 3.94, 0.05) * bump(ax, 0.11, 0.36, 0.03)        # engine cover vents
    m4 = bump(s, 3.62, 4.05, 0.04) * bump(ax, 0.44, 0.57, 0.03)        # rear shoulder vents
    m5 = bump(ax, 0.46, 0.82, 0.03) * bump(s - LSC(ax), -LHL(ax), LHL(ax), 0.025)   # head-lamp wells: slanted, outer end further back
    return 0.05 * m1 + 0.015 * m2 + 0.05 * m3 + 0.04 * m4 + 0.02 * m5, np.maximum.reduce([m1, m2, m3, m4, m5])
def bot(x, s):
    ax = np.abs(np.asarray(x, float)); s = np.asarray(s, float) + 0 * ax; y = np.full(ax.shape, FLOOR); well = sstep(XWELL - 0.02, XWELL + 0.02, ax)
    for sw, r, tail in ((SF, RTF, 0), (SR, RTR, 1)):
        d2 = (r + 0.022) ** 2 - (s - sw) ** 2; arch = np.where(d2 > 0, r + np.sqrt(np.maximum(d2, 0)), 0)
        if tail: arch = np.where(s > sw, np.maximum(arch, 0.30), arch)                      # open behind the rear wheels, as in the back view
        y = np.maximum(y, arch * well)
    return np.maximum(y, FLOOR + 0.22 * sstep(3.95, 4.6, s) ** 1.2 * (1 - sstep(0.52, 0.58, ax)))
def rec(s, y): return 0.10 * bump(s, 1.42, 3.30, 0.10) * bump(y, 0.10, 0.40, 0.06)
H.carve = carve; H.bot = bot; H.rec = rec
H.CPX, H.CPY = 3.2, 2.6
H.Cw = P([0.98, 1.15, 1.40, 1.80, 2.20, 2.60, 2.95], [0.10, 0.36, 0.50, 0.555, 0.54, 0.48, 0.40]); H.Ch = P([0.98, 1.30, 1.62, 1.98, 2.34, 2.70, 2.95], [0.70, 0.80, 0.93, 1.02, 1.045, 1.02, 0.975])
Yc = P([0.03, 0.6, 1.0, 1.42, 2.4, 3.2, 3.8, 4.56], [0.30, 0.30, 0.30, 0.43, 0.36, 0.41, 0.30, 0.34])          # the line where paint gives way to carbon on the body side
H.GROUPS['paint'] = []
def paint(n=1):
    for p in PARTS[-n:]: p['grp'] = 'paint'
UT, UB, NW, NWT = H.UT, H.UB, 15, 7
def ring(s):
    w = float(W(s)); xt = UT * w; ss = s + 0 * xt; yt = top(xt, ss); ft = carve(xt, ss)[1] > 0.45; ct = np.where(ft[:, None], lin(0.045, 0.045, 0.05), SILVER)
    yb_e = float(bot(np.array([w]), s)[0]); yt_e = float(yt[-1]); yc = float(np.clip(Yc(s), yb_e, yt_e))
    yw = np.r_[yt_e + (yc - yt_e) * np.arange(1, NWT + 1) / NWT, yc, yc + (yb_e - yc) * np.arange(1, NW - NWT) / (NW - NWT)]; fw = np.arange(len(yw)) >= NWT     # the row on the line is doubled: crisp edge
    xw = w - rec(s, yw); cw = np.where(fw[:, None], CARBON, SILVER); xb = UB * w; yb = bot(xb, s + 0 * xb)
    X = np.concatenate([xt, xw, xb, -xw[::-1]]); Y = np.concatenate([yt, yw, yb, yw[::-1]])
    return np.stack([X, Y, np.full(len(X), Z0 - s)], 1), np.vstack([ct, cw, np.tile(UNDER, (len(xb), 1)), cw[::-1]]), np.concatenate([ft & False, fw, np.ones(len(xb), bool), fw[::-1]])      # vents stay in the paint mesh (dark, soft-edged); the side and floor are carbon
def hull(B):
    SS = np.unique(np.round(np.concatenate([np.linspace(S0, 0.22, 22), np.linspace(0.22, S1, 236), [SF + k * (RTF + 0.022 + e) for k in (-1, 1) for e in (-0.004, 0.004)], [SR - (RTR + 0.022 + e) for e in (-0.004, 0.004)]]), 4))
    RC = [ring(s) for s in SS]; loft('paint', B, [r[0] for r in RC], [r[1] for r in RC], caps=('ear', 'ear')); m = H.GROUPS['paint'].pop(); V, T, C = m['V'], m['T'], m['C']
    nr = len(RC[0][2]); fl = np.concatenate([r[2] for r in RC] + [np.ones(len(V) - nr * len(RC), bool)]); C[nr * len(RC):] = DARKC          # both end caps are carbon
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-12]; fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, T[:, k], fn)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); cm = fl[T].all(1)
    for grp, tt in (('carbon', T[cm]), ('paint', T[~cm])):
        idx, inv = np.unique(tt, return_inverse=True); H.GROUPS[grp].append(dict(V=V[idx], N=N[idx], C=C[idx], T=inv.reshape(-1, 3), bone=B))
def wheel(nm, sx, sw, hw, r):
    c = np.array([sx * XW, r, Z0 - sw]); wb = 'wheel.' + nm; f = Fr(wb); fh = Fr('hub.' + nm if nm[0] == 'F' else 'root'); ph = np.arange(24) * 2 * np.pi / 24; rr = r - 0.075
    lathe('rubber', wb, c, np.stack([(r + rr - 0.01) / 2 + (r - rr + 0.01) / 2 * sp(np.sin(ph), 4.5), hw * sp(np.cos(ph), 4.5)], 1), H.RUBBER)
    o = lambda d, y=0.0, z=0.0: (c[0] + sx * d, c[1] + y, c[2] + z)
    cyl(f, o(-hw + 0.02), o(hw - 0.02), rr, BRIGHT, segs=36, bev=0.006, metal=1)                                       # rim
    cyl(f, o(hw - 0.021), o(hw - 0.016), rr - 0.014, lin(0.03, 0.03, 0.03), segs=32, bev=0.0, **PAINT)                 # dark well behind the spokes
    cyl(f, o(hw - 0.017), o(hw - 0.010), 0.185, STEEL, segs=28, bev=0.002, metal=1)                                    # brake disc
    box(fh, o(hw - 0.006, 0.105, -0.105), (0.022, 0.11, 0.15), LIME, bev=0.012, rot=(45, 0, 0), **PAINT); paint()        # caliper
    for k in range(5):
        for da in (-10, 10):
            a = k * 72.0 + da; ar = np.radians(a); rm = rr / 2 + 0.02; box(f, o(hw + 0.002, rm * np.cos(ar), rm * np.sin(ar)), (0.018, rr - 0.045, 0.024), BRIGHT, bev=0.006, rot=(a, 0, 0), metal=1)
    cyl(f, o(hw - 0.012), o(hw + 0.02), 0.058, BRIGHT, segs=20, bev=0.008, metal=1); th = np.linspace(0, 2 * np.pi, 19)
    gtube(wb, [o(hw + 0.022, 0.04 * np.cos(t), 0.04 * np.sin(t)) for t in th], 0.006, L_LIME, 0.35, n=3)
    cyl(fh, o(-hw + 0.03), o(-hw - 0.06), 0.10, STEELD, segs=16, bev=0.01, metal=1)

def build():
    PARTS.clear(); [g.clear() for g in H.GROUPS.values()]; B = 'body'; f = Fr(B); hull(B); tp = lambda x, s: float(top(np.array([float(x)]), s)[0])
    # ---------------------------------------------------------------- splitter, centre strut, skirts
    Wsp = P([0.0, 0.08, 0.2, 0.5], [0.50, 0.72, 0.87, 0.95]); y0, y1 = 0.03, 0.055
    loft('carbon', B, [[(-w, y1, z_(s)), (w, y1, z_(s)), (w, y1, z_(s)), (w, y0, z_(s)), (w, y0, z_(s)), (-w, y0, z_(s)), (-w, y0, z_(s)), (-w, y1, z_(s))] for s in np.linspace(0, 0.5, 14) for w in [float(Wsp(s))]], CARBON)
    box(f, (0, 0.14, z_(0.07)), (0.02, 0.18, 0.10), DARKC, bev=0.005, **PAINT)
    for sx in (-1, 1):
        gtube(B, [(sx * float(Wsp(s)), 0.06, z_(s) + 0.003) for s in (0.5, 0.3, 0.16, 0.07, 0.03)] + [(sx * 0.30, 0.06, Z0 + 0.003)], 0.008, L_LIME, 0.35)
        box(f, (sx * 0.90, 0.045, z_(2.38)), (0.12, 0.026, 1.86), CARBON, bev=0.008, **PAINT); gtube(B, [(sx * 0.962, 0.06, z_(s)) for s in (1.45, 2.4, 3.3)], 0.006, L_LIME, 0.3, n=3)
    # ---------------------------------------------------------------- cabin: glass, roof T-bar, pillars, wiper, mirrors
    rg = []
    for s in np.concatenate([np.linspace(0.98, 1.2, 8), np.linspace(1.24, 2.95, 40)]):
        d, w, yb = can(s); rg.append(np.vstack([d, [[-0.6 * w, yb - 0.07, Z0 - s], [0.6 * w, yb - 0.07, Z0 - s]]]))
    loft('glass', B, rg, H.GLASS)
    sheet('carbon', B, [can(s, 1.012, 9, 76, 104)[0] for s in np.linspace(1.97, 2.96, 22)], CARBON)
    tube(f, [canpt(1.98, t) for t in np.linspace(40, 140, 11)], 0.014, CARBON, segs=6, n=4, wear=0.0); tube(f, [canpt(2.72, t) for t in np.linspace(3, 177, 15)], 0.016, CARBON, segs=6, n=4, wear=0.0)
    for sgn in (1, -1):
        tt = lambda t: t if sgn > 0 else 180 - t
        tube(f, [canpt(s, tt(t)) for s, t in ((1.04, 6), (1.30, 20), (1.62, 32), (1.98, 42), (2.40, 46), (2.95, 48))], 0.02, SILVER, segs=6, n=6, wear=0.0); paint()
        tube(f, [canpt(s, tt(1.0), 1.02) for s in np.linspace(1.08, 2.95, 12)], 0.013, CARBON, segs=6, n=4, wear=0.0)
        pm = np.array([sgn * 0.80, 0.80, z_(1.46)]); bar(B, (sgn * 0.57, tp(0.57, 1.40) - 0.01, z_(1.40)), pm, 0.012, 0.03, DARKC, **PAINT)
        box(f, pm, (0.15, 0.06, 0.085), SILVER, bev=0.022, rot=(0, sgn * -8, 0), **PAINT); paint(); box(f, pm - [0, 0, 0.044], (0.12, 0.042, 0.006), np.array([0.92, 0.93, 0.95]), bev=0.002, rot=(0, sgn * -8, 0), metal=1); H.PARTS[-1]['grp'] = 'mirror'
    a = canpt(1.02, 90, 1.02); b = canpt(1.52, 90, 1.03); bar('wiper', a, b, 0.012, 0.012, DARKC, **PAINT); bar('wiper', a + (b - a) * 0.3 + [0, 0.006, 0], b + [0, 0.006, 0], 0.03, 0.008, DARKC, **PAINT)
    plate(B, [(2.78, 1.02), (2.97, 0.985), (2.97, 1.05), (2.86, 1.065)], 0.0, 0.012, LIME, **PAINT); paint()
    # ---------------------------------------------------------------- hood, fenders, head-lamps
    ribbon([(0.10, 0.08), (0.5, 0.08), (1.0, 0.08)], 0.055, LIME); paint(2)                                               # twin stripes
    ribbon([(1.06, 0.50), (0.72, 0.40), (0.36, 0.30)], 0.016, L_LIME, 0.3)
    ribbon([(0.56, 0.84), (0.9, 0.855), (1.2, 0.85)], 0.014, L_LIME, 0.3)
    ribbon([(LSC(ax) - LHL(ax) + 0.014, ax) for ax in np.linspace(0.80, 0.48, 7)], 0.016, L_WHITE, 1.0, lift=0.006, step=0.008)   # daytime running strip along the lamp's leading edge
    for sx in (-1, 1):
        for ax, rl in ((0.70, 0.026), (0.60, 0.02)):
            sl = LSC(ax) + 0.01; p = np.array([sx * ax, tp(ax, sl), z_(sl)]); n = normal(np.array([sx * ax]), sl)[0]; cyl(f, p - n * 0.012, p + n * 0.01, rl, L_WHITE * 0.8, segs=14, bev=0.004, **GLOW(0.6))
        for k in range(3):
            sl = 1.16 + 0.085 * k; box(f, (sx * 0.775, tp(0.775, sl) + 0.012, z_(sl)), (0.11, 0.012, 0.05), LIME, bev=0.003, rot=(-22, 0, 0), **PAINT); paint()
        for k in range(4):                                                                                                # fender vent slats
            sl = 0.82 + 0.075 * k; box(f, (sx * 0.595, tp(0.595, sl) + 0.012, z_(sl)), (0.22, 0.007, 0.05), DARKC, bev=0.002, rot=(-24, 0, 0), **PAINT)
    # ---------------------------------------------------------------- body side: blade, accent lines, shoulder scoops
    wribbon([(1.37, 0.475), (1.95, 0.475)], 0.05, DARKC); wribbon([(1.40, 0.405), (1.62, 0.39), (1.95, 0.135), (2.95, 0.12)], 0.016, L_LIME, 0.3); wribbon([(2.72, 0.375), (3.02, 0.35), (3.30, 0.15)], 0.016, L_LIME, 0.3)
    wribbon([(0.16, 0.29), (0.27, 0.10)], 0.016, L_LIME, 0.3); wribbon([(4.50, 0.50), (4.52, 0.33)], 0.014, L_LIME, 0.3)
    for sx in (-1, 1):
        box(f, (sx * (float(W(1.64)) + 0.004), 0.515, z_(1.64)), (0.03, 0.03, 0.56), SILVER, bev=0.01, rot=(0, sx * -2.5, 0), **PAINT); paint()
        box(f, (sx * 0.745, tp(0.745, 2.95) + 0.018, z_(2.95)), (0.075, 0.022, 0.17), LIME, bev=0.008, rot=(-6, sx * 14, 0), **PAINT); paint()
    # ---------------------------------------------------------------- engine cover: carbon spine, louvres, exhausts
    ribbon([(2.99, 0.0), (4.30, 0.0)], 0.064, CARBON, mirror=False); ribbon([(2.99, 0.062), (4.30, 0.062)], 0.064, CARBON)
    ribbon([(2.99, 0.44), (3.6, 0.42), (4.22, 0.25)], 0.03, LIME); paint(2)
    for sx in (-1, 1):
        for k in range(5):
            sl = 3.22 + 0.15 * k; box(f, (sx * 0.235, tp(0.235, sl) + 0.022, z_(sl)), (0.23, 0.008, 0.075), DARKC, bev=0.002, rot=(-22, 0, 0), **PAINT)
        ye = tp(0.09, 4.2); cyl(f, (sx * 0.075, ye + 0.006, z_(4.14)), (sx * 0.075, ye + 0.022, z_(4.27)), 0.04, STEEL, segs=16, bev=0.005, metal=1); cyl(f, (sx * 0.075, ye + 0.0215, z_(4.262)), (sx * 0.075, ye + 0.0235, z_(4.275)), 0.031, lin(0.02, 0.02, 0.02), segs=14, bev=0.0, **PAINT)
    # ---------------------------------------------------------------- rear wing on two pylons, lime flap, end plates
    def foil(c, tk, cam, aoa, n=14):
        u = (1 - np.cos(np.linspace(0, np.pi, n))) / 2; yt = 5 * tk * (0.2969 * np.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1036 * u ** 4); yc = -cam * 4 * u * (1 - u)
        zz = np.r_[u, u[-2:0:-1]] * c; yy = np.r_[yc + yt, (yc - yt)[-2:0:-1]]; a = np.radians(aoa); return zz * np.cos(a) - yy * np.sin(a), zz * np.sin(a) + yy * np.cos(a)
    for grp, bone, (ds, dy), sle, yo, col in (('carbon', B, foil(0.30, 0.10, 0.03, 5), 4.22, 0.93, CARBON), ('paint', 'flap', foil(0.16, 0.10, 0.02, 20), 4.48, 0.975, LIME)):
        loft(grp, bone, [np.stack([np.full(len(ds), x), yo + dy, Z0 - (sle + ds)], 1) for x in np.linspace(-0.90, 0.90, 31)], col)
    for sx in (-1, 1):
        plate(B, [(4.18, 0.995), (4.66, 1.045), (4.66, 0.90), (4.50, 0.865), (4.22, 0.885)], sx * 0.905, 0.014, CARBON, **PAINT); bar(B, (sx * 0.905, 0.999, z_(4.18)), (sx * 0.905, 1.049, z_(4.66)), 0.018, 0.01, L_LIME, **GLOW(0.3))
        plate(B, [(4.20, 0.64), (4.37, 0.64), (4.43, 0.932), (4.31, 0.932)], sx * 0.43, 0.014, CARBON, **PAINT)
    # ---------------------------------------------------------------- tail: light bar, bumper, outlets, diffuser
    zt = z_(S1); box(f, (0, 0.47, zt - 0.004), (1.70, 0.21, 0.03), SILVER, bev=0.012, **PAINT); paint(); box(f, (0, 0.61, zt - 0.006), (1.72, 0.075, 0.03), DARKC, bev=0.01, **PAINT)
    box(f, (0, 0.61, zt - 0.026), (1.34, 0.012, 0.012), L_RED, bev=0.004, **GLOW(1.0)); box(f, (0, 0.33, zt - 0.004), (1.20, 0.08, 0.03), DARKC, bev=0.01, **PAINT); box(f, (0, 0.335, zt - 0.022), (0.42, 0.055, 0.01), lin(0.03, 0.03, 0.03), bev=0.004, **PAINT)
    for sx in (-1, 1):
        th = np.linspace(0, 2 * np.pi, 7); gtube(B, [(sx * 0.745 + 0.085 * np.cos(t), 0.61 + 0.03 * np.sin(t), zt - 0.026) for t in th], 0.006, L_RED, 1.0, n=2)        # lamp loops
        box(f, (sx * 0.765, 0.44, zt - 0.02), (0.15, 0.16, 0.012), lin(0.03, 0.03, 0.03), bev=0.02, **PAINT); gtube(B, [(sx * 0.85, 0.36, zt - 0.03), (sx * 0.85, 0.52, zt - 0.03)], 0.006, L_LIME, 0.35, n=2); gtube(B, [(sx * 0.70, 0.43, zt - 0.03), (sx * 0.82, 0.43, zt - 0.03)], 0.005, L_LIME, 0.35, n=2)
        box(f, (sx * 0.40, 0.385, zt - 0.02), (0.15, 0.04, 0.012), lin(0.03, 0.03, 0.03), bev=0.012, top=(0.8, 1), **PAINT)
        for x in (0.22, 0.50): plate(B, [(4.05, 0.055), (4.62, 0.055), (4.62, 0.27), (4.05, 0.085)], sx * x, 0.012, CARBON, **PAINT)
        gtube(B, [(sx * x, y, z_(4.61)) for x, y in ((0.93, 0.27), (0.90, 0.15), (0.70, 0.15), (0.60, 0.285), (0.33, 0.29), (0.275, 0.07))], 0.007, L_LIME, 0.35, n=3)
    box(f, (0, 0.19, zt - 0.01), (0.05, 0.07, 0.02), L_RED, bev=0.006, **GLOW(0.6))
    # ---------------------------------------------------------------- wheels
    for nm, sx, sw, hw, r in (('FL', 1, SF, 0.135, RTF), ('FR', -1, SF, 0.135, RTF), ('RL', 1, SR, 0.16, RTR), ('RR', -1, SR, 0.16, RTR)): wheel(nm, sx, sw, hw, r)
    return PARTS

H.HEAD = np.array([[0, 0, 0], [0, 0.33, 0], [0, 0.975, Z0 - 4.48], [0, 0.72, Z0 - 1.02], [XW, RTF, Z0 - SF], [-XW, RTF, Z0 - SF], [XW, RTF, Z0 - SF], [-XW, RTF, Z0 - SF], [XW, RTR, Z0 - SR], [-XW, RTR, Z0 - SR]], float)
H.WIPER_AXIS = (0, 0.8, 0.6); H.build = build
if __name__ == '__main__':
    H.export(out_name='supercar', js_key='SUPERCAR', generator='supercar-builder', mesh_name='Supercar', out_dir='/home/claude/super/',
             mats={'paint': {'name': 'Silver and lime paint', 'pbrMetallicRoughness': {'metallicFactor': 0.72, 'roughnessFactor': 0.3}}})
