"""Armoured patrol boat, modelled by hand against the user's top and side pictures (ref_top.jpg, ref_side.jpg).
Plan from the top picture, profile from the side picture (registered: side x = 60 + (top x - 95) * 1.035). Deep-V hull with an
armoured overhang band and a sloping bevel up to a crowned foredeck; faceted cabin; mast with a turning sensor head; twin
water-jets in a stern well; side pods; propeller and rudder below. The top picture is projected onto upward-facing surfaces and
the side picture onto everything else, so windows, armour panels and the cyan strips sit where they are drawn; the cyan strips
also become a glow map; the Parallax Texture Generator turns the two-view atlas into normal and height maps.
   python3 build_gunboat.py   (needs atlas.png, glow.png and pmat/ from run_parallax_tool.py on atlas.png)"""
import sys, io, glob, numpy as np
from PIL import Image
sys.path.insert(0, '/home/claude/hyper'); sys.path.insert(0, '/home/claude/mech')
import build_hypercar as H
from build_hypercar import P
from mech_model import lin, PARTS, Fr, box, cyl

OUT = '/home/claude/gunboat/'; S = 11.0 / 1145; SS = S / 1.035; ZC = 668.0; YC0 = 380.0   # metres per top-picture pixel (11 m with jets), per side-picture pixel
TOPC = (85, 190, 1250, 570); SIDEC = (50, 200, 1300, 610); AH_T, AH_S = 668, 672; AH = AH_T + AH_S  # atlas: top crop over side crop, both 2048 wide
def Q(x, d, h):
    x = np.asarray(x, float); return np.stack(np.broadcast_arrays(np.asarray(d, float) * S, np.asarray(h, float), (ZC - x) * S), -1)
def uv_top(V):
    x = ZC - V[:, 2] / S; y = YC0 + V[:, 0] / S; return np.stack([(x - TOPC[0]) / (TOPC[2] - TOPC[0]), (y - TOPC[1]) / (TOPC[3] - TOPC[1]) * AH_T / AH], 1)
def uv_side(V):
    x = 60 + (ZC - V[:, 2] / S - 95) * 1.035; y = 552 - V[:, 1] / SS
    return np.stack([(x - SIDEC[0]) / (SIDEC[2] - SIDEC[0]), (AH_T + (y - SIDEC[1]) / (SIDEC[3] - SIDEC[1]) * AH_S) / AH], 1)
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def add(group, bone, V, T, col=(1, 1, 1), ref=None):
    V = np.asarray(V, float); T = np.asarray(T, int); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); nrm = np.linalg.norm(f, axis=1); keep = nrm > 1e-10; T, f, nrm = T[keep], f[keep], nrm[keep]
    if ref is not None:
        flip = (f * ref(V[T].mean(1))).sum(1) < 0; T[flip] = T[flip][:, ::-1]; f[flip] *= -1
    if group == 'photo':                                   # upward-facing triangles take the top picture, the rest the side picture
        top = f[:, 1] / nrm > 0.55; end = (np.abs(f[:, 2]) / nrm > 0.72) & ~top; n = len(V)           # faces looking fore or aft: a strip of hull-side armour, width across
        T = np.where(top[:, None], T, np.where(end[:, None], T + 2 * n, T + n)); V2 = np.vstack([V, V, V])
        UV = np.vstack([uv_top(V), uv_side(V), uv_side(np.stack([V[:, 0] * 0, V[:, 1], (ZC - 560 - V[:, 0] / S) * S], 1))])
        used = np.unique(T); remap = np.full(3 * n, -1); remap[used] = np.arange(len(used))
        H.GROUPS['photo'].append(dict(V=V2[used], T=remap[T], C=np.ones((len(used), 3)), bone=bone, UV=UV[used])); return
    C = np.tile(np.asarray(col, float), (len(V), 1)); H.GROUPS[group].append(dict(V=V, T=T, C=C, bone=bone))
def grid(Pg, group='photo', bone='hull', col=(1, 1, 1), ref=None):
    n, m = Pg.shape[:2]; idx = np.arange(n * m).reshape(n, m); a, b, c, d = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
    add(group, bone, Pg.reshape(-1, 3), np.vstack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), col, ref)
UP = lambda c: np.tile([0, 1.0, 0], (len(c), 1))
def OUTW(cy): return lambda c: c - np.stack([np.zeros(len(c)), np.full(len(c), cy), c[:, 2]], 1)
def AWAY(p): return lambda c: c - np.asarray(p, float)

# ------------------------------------------------------------------ hull lines: top-picture x; widths in pixels; heights in metres
X0, X1 = 95.0, 1215.0
_sil = np.load(OUT + 'silhouette.npz')                                              # refine pass: plan and keel measured off the pictures' outlines
W = P(np.r_[95.0, _sil['wx'], 1215.0], np.r_[8.0, _sil['w'], 165.0])
_kx = _sil['kx']; _kh = np.where(_kx > 900, 0.0, np.maximum(_sil['k'] - 0.03, 0.0)); _ok = np.r_[True, np.diff(_kx) > 0]
K = P(np.r_[95.0, _kx[_ok][_kx[_ok] > 96], 1215.0], np.r_[1.48, _kh[_ok][_kx[_ok] > 96], 0.0])                                    # keel (side picture outline)
CH = P([95, 182, 279, 375, 520, 713, 1215], [1.50, 1.00, 0.72, 0.58, 0.50, 0.48, 0.48])                                             # chine
KC = P([95, 300, 600, 1215], [0.55, 0.8, 0.9, 0.92])                                                                                # chine width / rim width
RB = P([95, 230, 520, 713, 906, 1215], [1.52, 1.38, 1.30, 1.15, 1.05, 1.04]); RT = lambda x: RB(x) + P([95, 520, 906, 1215], [0.04, 0.10, 0.25, 0.28])(x)   # armour band
DK = P([95, 230, 423, 713, 880, 945, 1215], [1.56, 1.60, 1.62, 1.55, 1.55, 1.83, 1.83])                                            # deck edge (top of the bevel)
DC = P([95, 182, 327, 520, 713, 906, 1215], [1.57, 1.72, 1.86, 1.92, 1.80, 1.85, 1.87])                                            # deck crown
BEV = P([95, 200, 500, 1215], [1, 18, 28, 30]); OVH = P([95, 300, 1215], [2, 9, 14])                                                 # bevel width, overhang
WD = lambda x: np.maximum(W(x) - BEV(x), 1.0)
def deck_h(x, d):
    x = np.asarray(x, float); s = np.clip(np.abs(d) / WD(x), 0, 1); h = DK(x) + (DC(x) - DK(x)) * (1 - s ** 1.6)
    return h - (h - 0.55) * ss(1128, 1138, x) * (1 - ss(96, 106, np.abs(d)))          # stern well between the sponsons, for the jets

def hull():
    xs = np.r_[np.linspace(X0, 330, 60), np.linspace(330, X1, 150)[1:]]
    for sd in (1, -1):
        def seg(fn, m):  # one strip of the section, columns t in [0, 1], rows along the boat
            t = np.linspace(0, 1, m); grid(np.stack([fn(x, t) for x in xs]), ref=OUTW(0.9))
        u = np.array([0, .2, .32, .335, .35, .5, .64, .655, .67, .85, 1.0]); dn = np.array([0, 0, 0, .02, 0, 0, 0, .02, 0, 0, 0])             # bottom with two strakes
        Pg = np.stack([Q(np.full_like(u, x), sd * KC(x) * W(x) * u, K(x) + (CH(x) - K(x)) * u - dn) for x in xs]); grid(Pg, ref=OUTW(0.9))
        seg(lambda x, t: Q(np.full_like(t, x), sd * (KC(x) * W(x) + (W(x) - OVH(x) - KC(x) * W(x)) * t), CH(x) + (RB(x) - CH(x)) * t), 7)      # topside
        seg(lambda x, t: Q(np.full_like(t, x), sd * (W(x) - OVH(x) + OVH(x) * t), np.full_like(t, RB(x))), 2)                                  # underside of the band
        seg(lambda x, t: Q(np.full_like(t, x), np.full_like(t, sd * W(x)), RB(x) + (RT(x) - RB(x)) * t), 2)                                    # armour band
        seg(lambda x, t: Q(np.full_like(t, x), sd * (W(x) + (WD(x) - W(x)) * t), RT(x) + (DK(x) - RT(x)) * t), 4)                             # bevel
    s = np.linspace(-1, 1, 49); grid(np.stack([Q(np.full_like(s, x), s * WD(x), deck_h(np.full_like(s, x), s * WD(x))) for x in xs]), ref=UP)  # deck
    # transom: stern section, its top following the well
    d = np.linspace(-WD(X1), WD(X1), 41); top = [Q(X1, v, deck_h(X1, v)) for v in d]
    sect = lambda sd: [Q(X1, sd * WD(X1), DK(X1)), Q(X1, sd * W(X1), RT(X1)), Q(X1, sd * W(X1), RB(X1)), Q(X1, sd * (W(X1) - OVH(X1)), RB(X1)), Q(X1, sd * KC(X1) * W(X1), CH(X1))]
    ring = np.array(top + sect(1)[1:] + [Q(X1, 0, K(X1))] + sect(-1)[::-1][:-1]); c = Q(X1, 0, 0.7); n = len(ring)
    add('photo', 'hull', np.vstack([ring, c[None]]), [(i, (i + 1) % n, n) for i in range(n)], ref=lambda cc: np.tile([0, 0, -1.0], (len(cc), 1)))
    # walls of the stern well, front face at x 1133
    for sd in (1, -1):
        xs2 = np.linspace(1128, X1, 12); t = np.linspace(0, 1, 6)
        grid(np.stack([Q(np.full_like(t, x), np.full_like(t, sd * 101), 0.55 + (deck_h(x, sd * 112) - 0.55) * t) for x in xs2]), ref=lambda c, sd=sd: np.tile([-sd, 0, 0.0], (len(c), 1)))
    t = np.linspace(-1, 1, 21); grid(np.stack([Q(np.full_like(t, 1133), t * 101, np.full_like(t, h)) for h in np.linspace(0.55, float(deck_h(1100, 0)), 6)]), ref=lambda c: np.tile([0, 0, -1.0], (len(c), 1)))

# ------------------------------------------------------------------ cabin, mast and fittings
def cabin():
    Wb = P([480, 540, 600, 650, 700, 900, 940, 962], [0, 55, 95, 115, 122, 122, 110, 95]); Wr = P([600, 640, 700, 900, 940, 962], [4, 40, 85, 90, 80, 70])
    HR = P([480, 620, 962], [1.95, 2.38, 2.38]); rings = []
    for x in np.linspace(481, 962, 46):
        wb, wr, hr = float(Wb(x)), float(Wr(x)), float(HR(x)); hb = float(deck_h(x, wb)) - 0.02
        sec = [(-wb, hb), (-(wr + 0.35 * (wb - wr)), hr - 0.18), (-wr, hr - 0.02), (-wr + 6, hr), (wr - 6, hr), (wr, hr - 0.02), (wr + 0.35 * (wb - wr), hr - 0.18), (wb, hb)]
        rings.append(np.array([Q(x, dd, hh) for dd, hh in sec]))
    # loft as a grid along the boat (open bottom) plus a rear cap
    Pg = np.stack(rings); grid(Pg, ref=AWAY(Q(720, 0, 1.9)))
    r = rings[-1]; c = Q(962, 0, 2.0); n = len(r); add('photo', 'hull', np.vstack([r, c[None]]), [(i, (i + 1) % n, n) for i in range(n - 1)], ref=lambda cc: np.tile([0, 0, -1.0], (len(cc), 1)))
    # roof hump with a little window and a front antenna post
    rings = []
    for x in np.linspace(700, 805, 10):
        k = ss(700, 725, x) * (1 - ss(785, 805, x)); hr = 2.38; w = 45 * (0.4 + 0.6 * k); hh = 0.04 + 0.22 * k
        rings.append(np.array([Q(x, dd, hr + hh * f) for dd, f in ((-w, 0), (-w + 8, 1), (w - 8, 1), (w, 0))]))
    grid(np.stack(rings), ref=AWAY(Q(750, 0, 2.3)))
    f = Fr('hull'); GUN = lin(0.2, 0.21, 0.22); DRK = lin(0.06, 0.065, 0.07)
    cyl(f, Q(617, 0, 2.30), Q(617, 0, 2.70), 0.06, GUN, segs=12, bev=0.0, metal=0.8); box(f, tuple(Q(617, 0, 2.76)), (0.2, 0.12, 0.2), GUN, bev=0.02, wear=0.2)
    # mast: a forward-leaning pylon from the roof, and the sensor head on its own bone (turns)
    base = [Q(905, -14, 2.38), Q(955, -14, 2.38), Q(955, 14, 2.38), Q(905, 14, 2.38)]; topp = [Q(870, -9, 2.88), Q(905, -9, 2.88), Q(905, 9, 2.88), Q(870, 9, 2.88)]
    V = np.vstack(base + topp); T = [(0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7), (4, 5, 6), (4, 6, 7)]
    add('photo', 'hull', V, T, ref=AWAY(Q(910, 0, 2.6)))
    hb = Fr('sensor'); th = np.radians(np.arange(8) * 45 + 22.5); R0, R1 = 0.30, 0.22; c = Q(887, 0, 2.88)
    ring0 = np.array([c + [R0 * np.cos(a), 0.0, R0 * 1.3 * np.sin(a)] for a in th]); ring1 = ring0 + [0, 0.17, 0]; ring2 = np.array([c + [R1 * np.cos(a), 0.25, R1 * 1.3 * np.sin(a)] for a in th])
    H.loft('sensor', 'sensor', [ring0 * [1, 1, 1] + [0, -0.001, 0], ring0, ring1, ring2], np.array([0.22, 0.23, 0.25]), ('fan', 'fan'))
    cyl(hb, c + [0, 0.08, R0 * 1.25], c + [0, 0.08, R0 * 1.36], 0.05, lin(0.02, 0.02, 0.025), segs=12, bev=0.0); PARTS[-1]['grp'] = 'glass'           # sensor window
    for x, y, r in ((843, 315, 14), (843, 440, 14), (800, 365, 12)):                  # roof domes
        rings = [np.array([Q(x + r * np.cos(v) * np.cos(a), (y - YC0) + r * np.cos(v) * np.sin(a), 2.38 + r * S * 0.9 * np.sin(v)) for a in np.linspace(0, 2 * np.pi, 16, endpoint=False)]) for v in np.linspace(0, np.pi / 2, 7)]
        H.loft('sensor', 'hull', rings, np.array([0.25, 0.26, 0.28]), ('fan', 'fan'))
    for y in (285, 475):                                                               # aft deck rails (chrome) on posts
        h = float(deck_h(1040, y - YC0)) + 0.14
        cyl(f, Q(995, y - YC0, h), Q(1085, y - YC0, h), 0.022, lin(0.85, 0.85, 0.87), segs=10, bev=0.0, metal=1); PARTS[-1]['grp'] = 'chrome'
        for x in (1000, 1080): cyl(f, Q(x, y - YC0, h - 0.15), Q(x, y - YC0, h), 0.018, lin(0.85, 0.85, 0.87), segs=8, bev=0.0, metal=1); PARTS[-1]['grp'] = 'chrome'
    for y in (250, 510): box(f, tuple(Q(1150, y - YC0, float(deck_h(1150, y - YC0)) + 0.06)), (0.16, 0.12, 0.3), DRK, bev=0.02, wear=0.2)   # stern winches

def drive():
    """Side pods, twin water-jets in the stern well (steering nozzles), shaft, propeller (own bone) and rudder below."""
    f = Fr('hull'); GUN = lin(0.12, 0.125, 0.13); CY = np.array([0.15, 0.85, 1.0])
    for sd in (1, -1):                                                                # side pods under the armour band
        d0 = sd * (float(W(1040)) - float(OVH(1040)) - 2); rings = []
        for x in np.linspace(984, 1105, 18):
            k = ss(984, 1015, x) * (1 - 0.3 * ss(1085, 1105, x)); r = 21 * k + 2
            rings.append(np.array([Q(x, d0 + r * np.cos(a), 0.71 + r * SS * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 18, endpoint=False)]))
        H.loft('carbon', 'hull', rings, np.array([0.13, 0.135, 0.14]), ('fan', 'fan'))
    for Sd, yj in (('R', 312), ('L', 448)):
        d = yj - YC0; cz = 0.80
        for x0, x1, r in ((1133, 1172, 28), (1150, 1154, 31), (1168, 1172, 31)): cyl(f, Q(x0, d, cz), Q(x1, d, cz), r * S, GUN, segs=22, bev=0.0, metal=0.7)
        cyl(f, Q(1172, d, cz), Q(1180, d, cz), 31 * S, CY, segs=24, bev=0.0, glow=0.9, wear=0.0)                                              # cyan ring
        fn = Fr('jet.' + Sd)
        for x0, x1, r0, r1 in ((1180, 1200, 29, 29), (1200, 1222, 30, 27), (1222, 1242, 27, 24)): cyl(fn, Q(x0, d, cz), Q(x1, d, cz), r0 * S, GUN, r2=r1 * S, segs=22, bev=0.0, metal=0.6)
        cyl(fn, Q(1238, d, cz), Q(1243, d, cz), 17 * S, lin(0.01, 0.01, 0.012), segs=18, bev=0.0)
    cyl(f, Q(935, 0, -0.03), Q(1195, 0, -0.03), 0.1, GUN, segs=14, bev=0.0, metal=0.7)                                                          # shaft tube
    fp = Fr('prop'); BRZ = lin(0.55, 0.42, 0.25); hub = Q(1205, 0, -0.03)
    cyl(fp, Q(1195, 0, -0.03), Q(1214, 0, -0.03), 0.07, BRZ, r2=0.03, segs=14, bev=0.0, metal=1)
    for k in range(3):                                                                 # three blades, pitched
        a = np.radians(120 * k); dr = np.array([np.cos(a), np.sin(a), 0.0]); ax = np.array([0, 0, 1.0])
        box(fp, tuple(hub + dr * 0.17), (0.07, 0.24, 0.015), BRZ, bev=0.008, rot=(0, 25, 120 * k - 90), metal=1, wear=0.1)
    box(f, tuple(Q(1236, 0, -0.18)), (0.02, 0.5, 0.28), GUN, bev=0.01, metal=0.6, wear=0.2)                                                   # rudder

def build():
    PARTS.clear(); [g.clear() for g in H.GROUPS.values()]
    hull(); cabin(); drive()
    for p in PARTS: p.setdefault('grp', 'hard')
    return PARTS

H.GROUPS.clear(); H.GROUPS.update({k: [] for k in ('photo', 'carbon', 'sensor')}); H.build = build
H.NAMES = ['root', 'hull', 'jet.L', 'jet.R', 'prop', 'sensor']; H.PARENT = [-1, 0, 1, 1, 1, 1]
H.HEAD = np.array([[0, 0, 0], [0, 0.8, 0], Q(1180, 448 - YC0, 0.80), Q(1180, 312 - YC0, 0.80), Q(1205, 0, -0.03), Q(887, 0, 2.88)], float)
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
    w = TAU * t / d
    return {'hull': qm(rz(2.0 * sin(w)), rx(1.0 * sin(2 * w + 0.5))), 'sensor': ry(-360 * t / d), 'prop': rz(0), 'jet.L': ry(3 * sin(w)), 'jet.R': ry(3 * sin(w))}, {'hull': np.array([0, 0.035 * sin(2 * w + 1.3), 0])}
def cruise(t, d):
    w = TAU * t / d
    return {'hull': qm(rx(-4.5 + 0.5 * sin(3 * w)), rz(0.8 * sin(w))), 'sensor': ry(-360 * t / d), 'prop': rz(-360 * 12 * t / d), 'jet.L': ry(0), 'jet.R': ry(0)}, {'hull': np.array([0, 0.16 + 0.008 * sin(12 * w), 0])}
def turn(t, d):
    w = TAU * t / d; a = sin(w)
    return {'hull': qm(ry(-9 * a), rz(-7 * a), rx(-3)), 'sensor': ry(-360 * t / d), 'prop': rz(-360 * 12 * t / d), 'jet.L': ry(22 * a), 'jet.R': ry(22 * a)}, {'hull': np.array([0, 0.1, 0])}
CLIPS = [('Idle', idle, 8.0, dict(loop=True)), ('Cruise', cruise, 4.0, dict(loop=True, speed=15.0)), ('Hard Turn', turn, 6.0, dict(loop=True, speed=10.0))]

if __name__ == '__main__':
    def webp(im, q=90):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    at = Image.open(OUT + 'atlas_refined.png').convert('RGB'); AW_, AH_ = at.size; pm = lambda k: Image.open(glob.glob(OUT + 'pmat/*_' + k + '.png')[0])
    hgt = np.asarray(pm('height16'), np.float32); hgt = hgt / (65535 if hgt.max() > 255 else 255); hgt = Image.fromarray((np.clip(hgt, 0, 1) * 255).astype(np.uint8)).convert('RGB').resize((AW_, AH_), Image.LANCZOS)
    H.PHOTO.update(images=[webp(at), webp(pm('normal_gl').convert('RGB').resize((AW_, AH_), Image.LANCZOS), 92), webp(hgt), webp(Image.open(OUT + 'glow.png').convert('RGB'))],
                   depth=[0.005 / ((TOPC[2] - TOPC[0]) * S), 0.005 / ((TOPC[3] - TOPC[1]) * S * AH / AH_T)], normal=0.75, rough=0.72, metal=0.1, glow=2.4,
                   name='Armour (projected pictures)', source='parallax-texture-generator (photo of the two-view atlas)')
    MATS = {'sensor': {'name': 'Sensor housings', 'pbrMetallicRoughness': {'metallicFactor': 0.5, 'roughnessFactor': 0.35}},
            'glass': {'name': 'Sensor glass', 'pbrMetallicRoughness': {'baseColorFactor': [0.05, 0.06, 0.07, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.03}}}
    H.export(out_name='gunboat', js_key='GUNBOAT', generator='gunboat-builder', mesh_name='Armoured patrol boat', out_dir=OUT, mats=MATS, scale=10.0, clips=CLIPS)
