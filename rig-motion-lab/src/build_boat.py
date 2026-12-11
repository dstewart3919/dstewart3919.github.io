"""Uncrewed patrol boat with solar deck and twin water-jets, modelled by hand against the user's top-view picture (ref_top.jpg).
The plan (hull width, deck features) is measured off the picture in pixels; the side profile is designed: a deep-V planing hull
with a flared forward chine, two spray strakes a side, a rubber fender round the deck edge, and a jet tunnel at the stern.
Upward-facing surfaces (deck, solar panels, roof, sensor bay, hatches) carry the picture itself, projected from above, with
normal and height maps from the Parallax Texture Generator; everything else is modelled and coloured: tinted glass cabin with a
small interior, glass sensor cover, carbon jet nacelles, chrome cleats and actuators, rubber fender, gelcoat hull.
   python3 build_boat.py  (needs pmat/ from run_parallax_tool.py on boat_deck.png)"""
import sys, io, glob, numpy as np
from PIL import Image
sys.path.insert(0, '/home/claude/hyper'); sys.path.insert(0, '/home/claude/mech'); sys.path.insert(0, '/home/claude/ptool')
import build_hypercar as H
from build_hypercar import P
from mech_model import lin, PARTS, Fr, box, cyl

OUT = '/home/claude/boat/'; S = 9.0 / 1180; ZC = 668.0                         # metres per picture pixel (9 m overall), picture x of the model's centre
CROP = (70, 220, 1270, 540)                                                     # the part of the picture used as the deck texture
YC = P([78, 160, 260, 360, 460, 560, 660, 800, 1260], [378, 370, 368, 368, 373, 374, 375, 379, 380])   # the picture's centre line (slight perspective)
def Q(x, d, h):
    """Model point at picture x, d pixels across from the centre line (+ = picture down = +X), height h metres."""
    x = np.asarray(x, float); return np.stack(np.broadcast_arrays(np.asarray(d, float) * S, np.asarray(h, float), (ZC - x) * S), -1)
def IMG(x, y, h): return Q(x, np.asarray(y, float) - YC(np.asarray(x, float)), h)  # model point at picture (x, y)
def UVof(V):
    x = ZC - V[:, 2] / S; y = YC(x) + V[:, 0] / S; return np.stack([(x - CROP[0]) / (CROP[2] - CROP[0]), (y - CROP[1]) / (CROP[3] - CROP[1])], 1)
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def add(group, bone, V, T, col=(1, 1, 1), ref=None):
    """Append a mesh; triangles are turned to face ref(centroids) (an outward direction per triangle); slivers dropped."""
    V = np.asarray(V, float); T = np.asarray(T, int); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); keep = np.linalg.norm(f, axis=1) > 1e-10; T, f = T[keep], f[keep]
    if ref is not None:
        r = ref(V[T].mean(1)); flip = (f * r).sum(1) < 0; T[flip] = T[flip][:, ::-1]
    C = np.tile(np.asarray(col, float), (len(V), 1)) if np.ndim(col) == 1 else np.asarray(col, float)
    m = dict(V=V, T=T, C=C, bone=bone)
    if group == 'photo': m['UV'] = UVof(V)
    H.GROUPS[group].append(m)
def grid(Pg, group, bone, col=(1, 1, 1), ref=None):
    n, m = Pg.shape[:2]; idx = np.arange(n * m).reshape(n, m); a, b, c, d = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
    add(group, bone, Pg.reshape(-1, 3), np.vstack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), col, ref)
UP = lambda c: np.tile([0, 1.0, 0], (len(c), 1))
def OUTW(cx, cy): return lambda c: c - np.stack([np.full(len(c), cx), np.full(len(c), cy), c[:, 2]], 1)          # away from a fore-aft axis
def AWAY(p): return lambda c: c - np.asarray(p, float)

# ------------------------------------------------------------------ hull lines (picture x; widths in pixels, heights in metres)
W = P([78, 90, 110, 160, 210, 260, 310, 360, 410, 460, 515, 540, 560, 600, 660, 720, 800, 1000, 1180, 1196], [0, 10, 18, 31, 42, 53, 65, 76, 84, 92, 101, 110, 113, 120, 130, 136, 139, 140, 140, 136])
WC = P([78, 160, 260, 360, 460, 540, 600, 700, 1000, 1196], [0, 34, 66, 97, 114, 124, 132, 138, 140, 137])   # chine: flared wider than the deck forward
D = P([78, 200, 400, 600, 1196], [0.96, 0.92, 0.86, 0.82, 0.80])                 # sheer height
CH = P([78, 120, 260, 400, 600, 1196], [0.80, 0.62, 0.42, 0.33, 0.29, 0.28])      # chine height
K = P([78, 160, 260, 400, 600, 1196], [0.82, 0.48, 0.24, 0.07, 0.01, 0.0])                  # keel height
X0, X1 = 78.0, 1196.0
def deck_h(x, d):
    x = np.asarray(x, float); s = np.clip(np.abs(d) / np.maximum(W(x), 1e-3), 0, 1)
    return D(x) + 0.06 * (1 - s ** 2) - 0.26 * ss(1022, 1036, x) * (1 - ss(76, 86, np.abs(d)))   # crowned deck; jet bay recess at the stern

def hull():
    xs = np.r_[np.linspace(X0, 300, 50), np.linspace(300, X1, 90)[1:]]; GEL = lin(0.72, 0.73, 0.74)
    for sd in (1, -1):
        t = np.linspace(0, 1, 9)                                                  # topside: sheer down to the chine, slightly convex
        Pg = np.stack([Q(np.full_like(t, x), sd * (W(x) + (WC(x) - W(x)) * t + 3 * np.sin(np.pi * t)), D(x) + (CH(x) - D(x)) * t) for x in xs])
        grid(Pg, 'paint', 'hull', GEL, OUTW(0, 0.5))
        u = np.array([0, .15, .3, .33, .335, .345, .5, .64, .66, .665, .675, .85, 1.0]); dn = np.array([0, 0, 0, 0, .016, 0, 0, 0, 0, .016, 0, 0, 0])   # two spray strakes a side
        Pg = np.stack([Q(np.full_like(u, x), sd * WC(x) * (1 - u), CH(x) + (K(x) - CH(x)) * u - dn) for x in xs])
        grid(Pg, 'paint', 'hull', GEL * 0.96, OUTW(0, 0.6))
    # transom: the stern section, its top following the deck and the jet bay
    dd = np.linspace(-W(X1), W(X1), 41); top = [Q(X1, d, deck_h(X1, d)) for d in dd]                     # deck edge -W to +W
    u = np.linspace(0, 1, 8); down = [Q(X1, WC(X1) * (1 - v), CH(X1) + (K(X1) - CH(X1)) * v) for v in u]    # +chine to keel
    up = [Q(X1, -WC(X1) * v, CH(X1) + (K(X1) - CH(X1)) * (1 - v)) for v in u[1:]]                           # keel to -chine
    ring = np.array(top + down + up); c = Q(X1, 0, 0.45); V = np.vstack([ring, c[None]]); n = len(ring)
    add('paint', 'hull', V, [(i, (i + 1) % n, n) for i in range(n)], GEL * 0.9, lambda cc: np.tile([0, 0, -1.0], (len(cc), 1)))
    # deck: the picture, projected from above
    xs = np.r_[np.linspace(X0, 300, 60), np.linspace(300, X1, 200)[1:]]; s = np.linspace(-1, 1, 61)
    Pg = np.stack([Q(np.full_like(s, x), s * W(x), deck_h(np.full_like(s, x), s * W(x))) for x in xs]); grid(Pg, 'photo', 'hull', ref=UP)
    # rubber fender round the deck edge, both sides and round the stern corners
    for sd in (1, -1):
        xs = np.linspace(X0 + 1, X1 - 2, 160); path = [Q(x, sd * (W(x) + 1.5), D(x) - 0.012) for x in xs] + [Q(X1 + 1.5, sd * (W(X1) - k), D(X1) - 0.012) for k in (6, 16, 30, 50)]
        rings = []
        for i, p in enumerate(path):
            tng = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]; tng /= np.linalg.norm(tng); a = np.cross(tng, [0, 1.0, 0]); a /= np.linalg.norm(a)
            th = np.linspace(0, 2 * np.pi, 10, endpoint=False); rings.append(np.array([p + a * 0.032 * np.cos(q) + np.array([0, 0.05, 0]) * np.sin(q) for q in th]))
        H.loft('rubber', 'hull', rings, np.array([0.05, 0.05, 0.055]), ('fan', 'fan'))

# ------------------------------------------------------------------ raised features: tops carry the picture, sides are modelled
def rrect(x0, y0, x1, y1, r, n=4):
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for a in np.radians(np.linspace(a0, a0 + 90, n)): pts.append((cx + r * np.cos(a), cy + r * np.sin(a)))
    return pts
def slab(poly, height, side_group='carbon', side_col=(0.06, 0.065, 0.07), top_group='photo', top_col=(1, 1, 1), lift=0.0, bone='hull', shrink=1.0):
    """A plan polygon (picture coordinates, convex) raised off the deck: flat top `height` metres above its highest deck point."""
    p = np.asarray(poly, float); c = p.mean(0); p = c + (p - c) * shrink; x, y = p[:, 0], p[:, 1]
    base = deck_h(x, y - YC(x)) - 0.012 + lift; topz = float(base.max()) + 0.012 + height; n = len(p)
    top = IMG(x, y, np.full(n, topz)); bot = IMG(x, y, base); ct = IMG(c[0], c[1], topz)
    add(top_group, bone, np.vstack([top, ct[None]]), [(i, (i + 1) % n, n) for i in range(n)], top_col, UP)
    V = np.vstack([top, bot]); T = [(i, (i + 1) % n, n + (i + 1) % n) for i in range(n)] + [(i, n + (i + 1) % n, n + i) for i in range(n)]
    add(side_group, bone, V, T, side_col, AWAY(IMG(c[0], c[1], (topz + base.mean()) / 2)))
    return topz
def ellipsoid(group, bone, c, r, col, nu=18, nv=10):
    """c = (picture x, picture y, height m), r = (x px, y px, height m)."""
    rings = [np.array([IMG(c[0] + r[0] * np.cos(v) * np.cos(a), c[1] + r[1] * np.cos(v) * np.sin(a), c[2] + r[2] * np.sin(v)) for a in np.linspace(0, 2 * np.pi, nu, endpoint=False)]) for v in np.linspace(-np.pi / 2, np.pi / 2, nv)]
    H.loft(group, bone, rings, np.asarray(col, float))

def superstructure():
    DARK = (0.05, 0.055, 0.06)
    for x0, y0, x1, y1 in ((735, 325, 792, 431), (862, 325, 972, 431), (683, 253, 855, 291), (683, 467, 855, 505)):   # solar panels
        slab(rrect(x0, y0, x1, y1, 4), 0.022, side_col=(0.07, 0.08, 0.1))
    slab(rrect(800, 345, 860, 415, 6), 0.075)                                     # carbon housing between the panels
    slab(rrect(192, 358, 270, 398, 9), 0.012, side_group='paint', side_col=lin(0.78, 0.79, 0.8))      # bow hatch
    for y0, y1 in ((300, 331), (428, 459)): slab(rrect(455, y0, 540, y1, 10), 0.014, side_group='paint', side_col=lin(0.78, 0.79, 0.8))   # vent hatches
    # sensor bay: low housing showing the cameras, under a glass cover
    hexa = [(300, 378), (318, 344), (498, 342), (522, 378), (498, 413), (318, 413)]; tz = slab(hexa, 0.045)
    p = np.asarray(hexa, float); c = p.mean(0); p = c + (p - c) * 0.97; n = len(p)
    top = IMG(p[:, 0], p[:, 1], np.full(n, tz + 0.012)); bot = IMG(p[:, 0], p[:, 1], np.full(n, tz - 0.002)); ct = IMG(c[0], c[1], tz + 0.014)
    add('glass', 'hull', np.vstack([top, ct[None]]), [(i, (i + 1) % n, n) for i in range(n)], ref=UP)
    add('glass', 'hull', np.vstack([top, bot]), [(i, (i + 1) % n, n + (i + 1) % n) for i in range(n)] + [(i, n + (i + 1) % n, n + i) for i in range(n)], ref=AWAY(IMG(c[0], c[1], tz)))
    # cabin: tinted glass shell rising from a point at the bow end, roof panel on top, a small interior inside
    hb = lambda x: float(deck_h(x, 0)) - 0.01; HR = 0.48
    Wb = P([540, 556, 580, 612, 640, 806], [0, 34, 62, 75, 79, 79]); Wr = P([540, 598, 615, 630, 806], [0, 6, 40, 56, 57])
    rings = []
    for x in np.linspace(541, 806, 40):
        hr = hb(x) + HR * ss(538, 626, x); wb, wr = float(Wb(x)), float(Wr(x)); yc = 379
        sec = [(-wb, hb(x)), (-wr, hr - 0.05), (-wr + 5, hr), (wr - 5, hr), (wr, hr - 0.05), (wb, hb(x))]
        rings.append(np.array([IMG(x, yc + d, h) for d, h in sec]))
    H.loft('glass', 'hull', rings, np.ones(3), ('fan', 'fan'))
    slab(rrect(613, 322, 796, 436, 14), 0.014, side_group='paint', side_col=lin(0.8, 0.81, 0.82), lift=HR + 0.005)          # roof panel
    f = Fr('hull'); SEAT = lin(0.16, 0.17, 0.19)
    box(f, tuple(IMG(690, 379, hb(690) + 0.01)), (0.7, 0.02, 1.0), lin(0.08, 0.085, 0.09), bev=0.004, wear=0.0)      # cabin floor
    for y in (352, 406): box(f, tuple(IMG(690, y, hb(690) + 0.25)), (0.42, 0.45, 0.42), SEAT, bev=0.05, wear=0.1)    # seats
    box(f, tuple(IMG(612, 379, hb(612) + 0.2)), (0.7, 0.36, 0.22), lin(0.1, 0.105, 0.11), bev=0.03, wear=0.1)          # console
    box(f, tuple(IMG(622, 379, hb(622) + 0.39)), (0.36, 0.02, 0.12), np.array([0.1, 0.5, 0.8]), bev=0.005, glow=0.8, wear=0.0)   # lit screen
    # small fittings
    BLK = lin(0.05, 0.05, 0.055)
    for y in (330, 425): ellipsoid('rubber', 'hull', (837, y, float(deck_h(837, y - 379)) + 0.0), (12, 8, 0.05), (0.03, 0.03, 0.035))   # deck domes
    for y in (261, 493): ellipsoid('rubber', 'hull', (882, y, float(deck_h(882, y - 379))), (13, 8, 0.03), (0.03, 0.03, 0.035))      # nav lights
    py = [IMG(980, 360, deck_h(980, -19)), IMG(1015, 360, deck_h(1015, -19)), IMG(1015, 397, deck_h(1015, 18)), IMG(980, 397, deck_h(980, 18))]   # pyramid with a sensor dome
    apex = IMG(997, 379, float(deck_h(997, 0)) + 0.09); V = np.vstack(py + [apex]); add('paint', 'hull', V, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], lin(0.82, 0.83, 0.84), AWAY(IMG(997, 379, float(deck_h(997, 0)))))
    ellipsoid('glass', 'hull', (997, 379, float(deck_h(997, 0)) + 0.1), (9, 9, 0.065), (1, 1, 1))
    for y in (331, 427):                                                             # deck levers with ball heads
        h0 = float(deck_h(995, y - 379)); ellipsoid('rubber', 'hull', (995, y, h0 + 0.04), (7, 7, 0.05), (0.03, 0.03, 0.035))
        cyl(f, IMG(998, y, h0 + 0.05), IMG(1014, y - 3, h0 + 0.05), 0.011, BLK, segs=8, bev=0.0, metal=1)
    for x0, x1, y in ((150, 178, 377), (180, 208, 349), (180, 208, 407), (1155, 1180, 275), (1155, 1180, 483)):   # cleats
        h0 = float(deck_h((x0 + x1) / 2, y - 379)) + 0.035
        for xx in (x0 + 2, x1 - 2): cyl(f, IMG(xx, y, h0 - 0.04), IMG(xx, y, h0), 0.009, lin(0.8, 0.8, 0.82), segs=8, bev=0.0, metal=1); PARTS[-1]['grp'] = 'chrome'
        cyl(f, IMG(x0 - 3, y, h0), IMG(x1 + 3, y, h0), 0.013, lin(0.85, 0.85, 0.87), segs=10, bev=0.0, metal=1); PARTS[-1]['grp'] = 'chrome'
    for x, y in ((1133, 276), (1133, 482), (285, 377)): ellipsoid('glass', 'hull', (x, y, float(deck_h(x, y - 379))), (8, 8, 0.03), (1, 1, 1))   # round deck lights

def jets():
    """Twin water-jets in the stern bay: carbon nacelles, then pump body, flanges, actuator and the steering nozzle (own bone)."""
    floor = float(deck_h(1100, 0)); f = Fr('hull'); GUN = lin(0.06, 0.065, 0.07)
    for Sd, yj in (('R', 335), ('L', 422)):
        d = yj - 379.0; rings = []
        for x in np.linspace(1050, 1160, 26):                                        # nacelle, rounded top, nose tapering forward
            k = ss(1050, 1080, x); w = 30 * (0.25 + 0.75 * k); h0, h1 = floor - 0.02, floor + 0.04 + 0.2 * k
            th = np.linspace(0, 2 * np.pi, 24, endpoint=False); cy, ry = (h0 + h1) / 2, (h1 - h0) / 2
            rings.append(np.array([IMG(x, yj + w * np.cos(a), cy + ry * np.sign(np.sin(a)) * abs(np.sin(a)) ** 0.7) for a in th]))
        H.loft('carbon', 'hull', rings, np.array([0.11, 0.115, 0.12]), ('fan', 'fan'))
        cz = floor + 0.14; ax = lambda x, r=0.0: IMG(x, yj, cz)
        for x0, x1, r in ((1155, 1195, 23), (1160, 1164, 27), (1183, 1187, 27), (1195, 1213, 20)):     # pump body and flanges
            cyl(f, IMG(x0, yj, cz), IMG(x1, yj, cz), r * S, GUN, segs=20, bev=0.0, metal=0.7)
        for dy in (-15, 15):                                                         # tie rods
            cyl(f, IMG(1150, yj + dy, cz + 0.03), IMG(1213, yj + dy, cz + 0.03), 3.2 * S, lin(0.5, 0.5, 0.52), segs=8, bev=0.0, metal=1)
        side = -1 if yj < 379 else 1                                                 # actuator on the inner side, chrome rod
        cyl(f, IMG(1138, yj - side * 10, cz + 0.06), IMG(1160, yj - side * 10, cz + 0.06), 7 * S, lin(0.85, 0.85, 0.87), segs=14, bev=0.0, metal=1); PARTS[-1]['grp'] = 'chrome'
        fn = Fr('jet.' + Sd)                                                         # steering nozzle
        for x0, x1, r0, r1 in ((1213, 1226, 24, 24), (1226, 1242, 21, 21), (1242, 1258, 24, 22)): cyl(fn, IMG(x0, yj, cz), IMG(x1, yj, cz), r0 * S, GUN, r2=r1 * S, segs=22, bev=0.0, metal=0.6)
        cyl(fn, IMG(1255, yj, cz), IMG(1259, yj, cz), 15 * S, lin(0.01, 0.01, 0.012), segs=18, bev=0.0)                 # dark bore
    slab(rrect(1055, 360, 1128, 397, 6), 0.05, lift=-0.0)                            # carbon plate between the jets

def build():
    PARTS.clear(); [g.clear() for g in H.GROUPS.values()]
    hull(); superstructure(); jets()
    for p in PARTS: p.setdefault('grp', 'hard')
    return PARTS

# ------------------------------------------------------------------ skeleton and clips
H.GROUPS.clear(); H.GROUPS.update({k: [] for k in ('photo', 'paint', 'carbon', 'glass', 'rubber')}); H.build = build
H.NAMES = ['root', 'hull', 'jet.L', 'jet.R']; H.PARENT = [-1, 0, 1, 1]
H.HEAD = np.array([[0, 0, 0], [0, 0.5, 0], IMG(1213, 422, float(deck_h(1100, 0)) + 0.14), IMG(1213, 335, float(deck_h(1100, 0)) + 0.14)], float)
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
    w = TAU * t / d; return {'hull': qm(rz(2.2 * sin(w)), rx(1.2 * sin(2 * w + 0.5))), 'jet.L': ry(3 * sin(w)), 'jet.R': ry(3 * sin(w))}, {'hull': np.array([0, 0.03 * sin(2 * w + 1.3), 0])}
def cruise(t, d):
    w = TAU * t / d; v = 0.008 * sin(12 * w)
    return {'hull': qm(rx(-5 + 0.6 * sin(3 * w)), rz(1.0 * sin(w))), 'jet.L': ry(0), 'jet.R': ry(0)}, {'hull': np.array([0, 0.14 + v, 0])}
def turn(t, d):
    w = TAU * t / d; a = sin(w)
    return {'hull': qm(ry(-10 * a), rz(-8 * a), rx(-3)), 'jet.L': ry(22 * a), 'jet.R': ry(22 * a)}, {'hull': np.array([0, 0.1, 0])}
CLIPS = [('Idle', idle, 8.0, dict(loop=True)), ('Cruise', cruise, 4.0, dict(loop=True, speed=14.0)), ('Hard Turn', turn, 6.0, dict(loop=True, speed=10.0))]

if __name__ == '__main__':
    def webp(im, q=90):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    deck = Image.open(OUT + 'boat_deck.png').convert('RGB'); AW, AH = deck.size
    pm = lambda k: Image.open(glob.glob(OUT + 'pmat/*_' + k + '.png')[0])
    hgt = np.asarray(pm('height16'), np.float32); hgt = hgt / (65535 if hgt.max() > 255 else 255); hgt = Image.fromarray((np.clip(hgt, 0, 1) * 255).astype(np.uint8)).convert('RGB').resize((AW, AH), Image.LANCZOS)
    H.PHOTO.update(images=[webp(deck), webp(pm('normal_gl').convert('RGB').resize((AW, AH), Image.LANCZOS), 92), webp(hgt)], depth=[0.003 / ((CROP[2] - CROP[0]) * S), 0.003 / ((CROP[3] - CROP[1]) * S)],
                   normal=0.5, rough=0.42, name='Deck (projected picture)', source='parallax-texture-generator (photo of the deck picture)')
    MATS = {'paint': {'name': 'Hull gelcoat', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.22}},
            'rubber': {'name': 'Rubber fender and fittings', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.55}},
            'glass': {'name': 'Tinted glass', 'alphaMode': 'BLEND', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': [0.05, 0.06, 0.07, 0.72], 'metallicFactor': 0.0, 'roughnessFactor': 0.03},
                      'extensions': {'KHR_materials_transmission': {'transmissionFactor': 0.3}}, 'extras': {'glass': {'tint': [0.35, 0.4, 0.45]}}}}
    H.export(out_name='boat', js_key='BOAT', generator='boat-builder', mesh_name='Patrol boat', out_dir=OUT, mats=MATS, scale=10.0, clips=CLIPS)
    from px_patch import patch
    patch(OUT + 'boat.js', 'Hull gelcoat', '/home/claude/ptool/out_scifi', 2.4, 0.0015, normal=0.18, contrast=0.08, mean=0.96, label='Sci-fi panels (hull, faint)')
