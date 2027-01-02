"""Ironclad Harbinger (v097): a slab-sided armoured gunship hull with a stepped upper deck, flank pipe runs, twin main engines and four landing legs, hand-built against its sheet. python3 build_v097.py"""
from kit import *
g = Sheet('v097_ironcladharbinger', 79.6, boxes=BOXES['v097'], ygnd=300)
BODY = [(322, 142, 232, 6.0), (345, 130, 252, 8.0), (400, 114, 264, 10.5), (480, 108, 268, 13.0), (600, 104, 270, 15.2), (760, 104, 270, 15.6), (850, 108, 268, 14.6), (885, 116, 260, 12.5)]
DECK = [(505, 106, 150, 6.0), (535, 96, 150, 9.5), (640, 93, 150, 11.0), (800, 93, 150, 11.5), (860, 98, 150, 10.5), (884, 108, 150, 8.0)]
GUN = lin(0.07, 0.075, 0.065); DRK = lin(0.025, 0.027, 0.024); BRS = lin(0.32, 0.25, 0.12); ORG = np.array([1.0, 0.5, 0.14]); Yp = lambda y: float(g.Y(y)); Zp = lambda x: float(g.Z(x))
EX, EY, ER = 7.2, Yp(200), 6.3; LEGS = [('F', 492), ('R', 790)]; LX = 9.0
def parts():
    g.loft_tab(BODY, ex=3.6, n=110, m=64); f = Fr('body'); hull = g.rz
    g.loft_tab(DECK, ex=4.0, n=50, m=48); g.rz = hull                                             # stepped upper deck
    for sd in (1, -1):
        z0, z1 = Zp(872), Zp(950)                                                                 # main engines: shroud, rings, nozzle, glow
        cyl(f, (sd * EX, EY, z0), (sd * EX, EY, z1), ER, GUN, r2=ER * 0.86, segs=36, bev=0.25, metal=0.8, wear=0.5)
        for kk in (0.2, 0.5, 0.78): zz = z0 + (z1 - z0) * kk; cyl(f, (sd * EX, EY, zz), (sd * EX, EY, zz - 0.9), ER * 1.06, BRS if kk == 0.5 else DRK, segs=36, bev=0.15, metal=0.8, wear=0.4)
        cyl(f, (sd * EX, EY, z1 + 0.1), (sd * EX, EY, z1 - 1.2), ER * 0.7, DRK, segs=32, bev=0.0, metal=0.6)
        cyl(f, (sd * EX, EY, z1 - 0.2), (sd * EX, EY, z1 - 0.6), ER * 0.6, ORG * 0.5, segs=32, bev=0.0, glow=0.16, wear=0.0); cyl(f, (sd * EX, EY, z1 - 0.3), (sd * EX, EY, z1 - 0.7), ER * 0.36, ORG, segs=24, bev=0.0, glow=0.34, wear=0.0)
        for (xa, xb, y, r) in ((470, 800, 196, 1.15), (500, 760, 214, 0.7)):                      # flank pipe runs with collars
            za, zb = Zp(xa), Zp(xb); w = lambda z, y_=y: float(g.surf(z, Yp(y_))) + r * 0.55
            pts = [(sd * w(z), Yp(y), z) for z in np.linspace(za, zb, 9)]
            for a, b in zip(pts[:-1], pts[1:]): cyl(f, a, b, r, GUN, segs=14, bev=0.0, metal=0.85, wear=0.4)
            for x in np.linspace(xa + 20, xb - 20, 5): z = Zp(x); cyl(f, (sd * w(z), Yp(y), z - r * 0.9), (sd * w(z), Yp(y), z + r * 0.9), r * 1.5, BRS, segs=16, bev=0.12, metal=0.9, wear=0.4)
        for y in (182, 192):                                                                      # chin gun pairs
            z = Zp(330); xx = sd * 5.2; cyl(f, (xx, Yp(y) , z - 3.0), (xx, Yp(y), z + 3.4), 0.42, DRK, segs=12, bev=0.05, metal=0.8)
        for nm, x in LEGS:                                                                        # landing legs: strut, knee, foot pad
            b = Fr('gear.' + ('L' if sd > 0 else 'R') + nm); z = Zp(x); c = sd * LX
            cyl(b, (c, Yp(262), z), (c, 1.3, z), 1.0, GUN, segs=14, bev=0.1, metal=0.8, wear=0.5); cyl(b, (c, 2.6, z - 1.6), (c, 2.6, z + 1.6), 1.25, BRS, segs=14, bev=0.15, metal=0.85, wear=0.4)
            box(b, (c, 0.6, z), (4.6, 1.2, 6.4), DRK, bev=0.3, metal=0.6, wear=0.6); box(b, (c, 2.0, z), (2.6, 1.8, 3.6), GUN, bev=0.25, metal=0.7, wear=0.5)
            for dz in (-2.2, 2.2): cyl(b, (c, Yp(266), z + dz * 0.3), (c, 1.0, z + dz), 0.35, GUN, segs=8, bev=0.0, metal=0.85)
    for x, xx, h in ((610, 0, 5.5), (700, 6.0, 3.6), (700, -6.0, 3.6), (830, 3.0, 4.4)):          # masts and sensor posts
        z = Zp(x); cyl(f, (xx, Yp(96), z), (xx, Yp(96) + h, z), 0.16, GUN, segs=8, bev=0.0, metal=0.8); box(f, (xx, Yp(96) + h * 0.55, z), (0.9, 0.35, 0.5), DRK, bev=0.08, metal=0.6)
    box(f, (0, Yp(268) - 0.4, Zp(640)), (17.0, 1.6, (800 - 480) * g.S), DRK, bev=0.4, metal=0.6, wear=0.5)   # keel plate
names = ['root', 'body'] + ['gear.' + sd + nm for sd in 'LR' for nm, _ in LEGS]; parent = [-1, 0] + [1] * 4
heads = [[0, 0, 0], [0, 0, 0]] + [[(1 if sd == 'L' else -1) * LX, Yp(262), Zp(x)] for sd in 'LR' for _, x in LEGS]; s = np.sin
def gear(k): return {n: np.array([0, 5.2 * k, 0]) for n in names[2:]}
def pose(q, p, k=0.0): return {'body': q}, {'body': p, **gear(k)}
def display(t, d): return pose(ry(360 * t / d), np.zeros(3))
def idle(t, d): w = TAU * t / d; return pose(qm(rz(0.15 * s(w)), rx(0.1 * s(2 * w + 1))), np.array([0, 0.03 * s(3 * w), 0]))
def cruise(t, d): w = TAU * t / d; return pose(qm(rx(0.8 * s(w)), rz(1.2 * s(w + 0.6))), np.array([0, 9.0 + 0.5 * s(w), 0]), 1.0)
def liftoff(t, d):
    k = ss(0.6, 4.2, t); sh = 0.25 * s(60 * t) * (1 - k) * ss(0.1, 0.6, t); return pose(qm(rx(-3.5 * k * (1 - ss(4.0, 6.0, t)) + sh), rz(sh)), np.array([0, 10.0 * k, 0]), ss(2.2, 4.6, t))
def landing(t, d):
    k = 1 - ss(0.8, 4.4, t); hit = ss(4.4, 4.55, t) * (1 - ss(4.55, 5.4, t)); return pose(qm(rx(2.0 * k - 1.2 * hit)), np.array([0, 10.0 * k - 0.35 * hit, 0]), 1 - ss(0.3, 2.4, t))
CLIPS = [('Display', display, 14.0, dict(loop=True)), ('Idle', idle, 6.0, dict(loop=True)), ('Cruise', cruise, 6.0, dict(loop=True, speed=30.0)), ('Lift Off', liftoff, 6.0, dict(loop=False)), ('Landing', landing, 6.0, dict(loop=False))]
if __name__ == '__main__':
    export(g, parts, names, parent, heads, CLIPS, 'Ironclad Harbinger', 'V097_IRONCLADHARBINGER', tone=0.7, rough=0.62, metal=0.35, normal=0.5, detail=dict(material='mil.panel', period=9.0, strength=0.55))
