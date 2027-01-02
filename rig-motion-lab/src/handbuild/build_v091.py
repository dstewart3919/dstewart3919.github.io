"""Titan Fortress Ship (v091): a broad armoured fortress hull with a stepped ziggurat citadel, deck turrets, four belly lift engines and two stern engines, hand-built against its sheet. python3 build_v091.py"""
from kit import *
g = Sheet('v091_titanfortressship', 79.6, boxes=BOXES['v091']); g.pk = 1.1
BODY = [(366, 176, 258, 11.0), (384, 158, 276, 15.5), (420, 150, 288, 18.5), (500, 146, 294, 20.5), (620, 142, 296, 21.0), (800, 142, 296, 21.0), (880, 146, 292, 20.0), (915, 152, 284, 17.5), (932, 162, 270, 13.5)]
TIERS = [[(470, 148, 180, 9.0), (500, 128, 180, 13.5), (560, 122, 180, 15.0), (820, 122, 180, 15.0), (870, 130, 180, 13.0), (895, 148, 180, 9.0)],
         [(575, 124, 150, 7.0), (600, 100, 150, 10.5), (790, 100, 150, 10.5), (815, 124, 150, 7.0)],
         [(630, 102, 125, 5.0), (648, 72, 125, 7.2), (742, 72, 125, 7.2), (760, 102, 125, 5.0)],
         [(662, 74, 95, 3.2), (672, 48, 95, 4.6), (722, 48, 95, 4.6), (732, 74, 95, 3.2)]]
GUN = lin(0.06, 0.055, 0.045); DRK = lin(0.02, 0.019, 0.016); GLD = lin(0.36, 0.26, 0.09); ORG = np.array([1.0, 0.55, 0.16]); Yp = lambda y: float(g.Y(y)); Zp = lambda x: float(g.Z(x))
LIFT = [(1, 452), (-1, 452), (1, 850), (-1, 850)]; LX = 11.5; LR = 4.8
def turret(f, x, y, z, r=1.7, gun=True):
    cyl(f, (x, y - 0.4, z), (x, y + 0.9, z), r, GUN, segs=18, bev=0.2, metal=0.7, wear=0.5); cyl(f, (x, y + 0.9, z), (x, y + 1.7, z), r * 0.72, GLD, r2=r * 0.4, segs=18, bev=0.15, metal=0.8, wear=0.5)
    if gun:
        for dx in (-0.35, 0.35): cyl(f, (x + dx, y + 1.1, z), (x + dx, y + 1.5, z + r * 2.3), 0.16, DRK, segs=8, bev=0.0, metal=0.85)
def parts():
    g.loft_tab(BODY, ex=3.4, n=110, m=72); f = Fr('body'); hull = g.rz
    for i, t in enumerate(TIERS): g.loft_tab(t, ex=4.2 - 0.3 * i, n=36, m=48)                     # ziggurat citadel, four tiers
    g.rz = hull; zc = Zp(697)
    cyl(f, (0, Yp(50), zc), (0, Yp(34), zc), 2.6, GLD, r2=1.5, segs=20, bev=0.2, metal=0.8, wear=0.5); cyl(f, (0, Yp(34), zc), (0, Yp(22), zc), 1.2, GUN, r2=0.7, segs=16, bev=0.1, metal=0.8)      # crown
    for dx, h in ((-0.45, 6.5), (0.45, 5.2)): cyl(f, (dx, Yp(22), zc), (dx, Yp(22) + h, zc), 0.11, GUN, segs=6, bev=0.0, metal=0.8)
    for sd in (1, -1):
        for x in (420, 505, 860, 905): turret(f, sd * 13.5, float(g.top_at(Zp(x), sd * 13.5)), Zp(x))                       # deck turrets
        for x in (545, 840): turret(f, sd * 11.8, Yp(122), Zp(x), r=1.4)                                                    # citadel shoulder turrets
        for x in (612, 778): turret(f, sd * 8.0, Yp(100), Zp(x), r=1.2, gun=False)
        z1 = Zp(934); x_, y_ = sd * 7.4, Yp(252)                                                                            # stern engines
        cyl(f, (x_, y_, z1 + 6.0), (x_, y_, z1 - 2.4), 4.1, GUN, r2=3.7, segs=32, bev=0.25, metal=0.8, wear=0.5); cyl(f, (x_, y_, z1 - 1.0), (x_, y_, z1 - 1.9), 4.35, GLD, segs=32, bev=0.15, metal=0.85, wear=0.4)
        cyl(f, (x_, y_, z1 - 2.2), (x_, y_, z1 - 2.6), 3.0, ORG * 0.5, segs=28, bev=0.0, glow=0.16, wear=0.0); cyl(f, (x_, y_, z1 - 2.4), (x_, y_, z1 - 2.8), 1.8, ORG, segs=20, bev=0.0, glow=0.34, wear=0.0)
    for sd, x in LIFT:                                                                                                       # belly lift engines: ring, fan hub, glow
        z = Zp(x); c = sd * LX; yb = Yp(294)
        cyl(f, (c, yb + 2.5, z), (c, yb - 1.6, z), LR, GUN, r2=LR * 0.92, segs=32, bev=0.25, metal=0.8, wear=0.5); cyl(f, (c, yb - 0.6, z), (c, yb - 1.3, z), LR * 1.08, GLD, segs=32, bev=0.15, metal=0.85, wear=0.4)
        cyl(f, (c, yb - 1.4, z), (c, yb - 1.75, z), LR * 0.72, ORG * 0.45, segs=28, bev=0.0, glow=0.14, wear=0.0); cyl(f, (c, yb - 1.5, z), (c, yb - 2.1, z), LR * 0.3, DRK, segs=16, bev=0.1, metal=0.7)
    for sd in (1, -1):                                                                                                       # prow gate posts in the bow notch
        box(f, (sd * 5.2, Yp(222), Zp(372)), (2.2, 9.5, 2.4), GLD, bev=0.3, metal=0.7, wear=0.5)
    box(f, (0, Yp(222), Zp(376)), (8.4, 8.0, 1.2), DRK, bev=0.2, metal=0.6, wear=0.4)
names = ['root', 'body']; parent = [-1, 0]; heads = [[0, 0, 0], [0, 0, 0]]; s = np.sin
def display(t, d): return {'body': ry(360 * t / d)}, {'body': np.zeros(3)}
def idle(t, d): w = TAU * t / d; return {'body': qm(rz(0.12 * s(w)), rx(0.08 * s(2 * w + 1)))}, {'body': np.array([0, 2.0 + 0.25 * s(w), 0])}
def cruise(t, d): w = TAU * t / d; return {'body': qm(rx(0.5 * s(w)), rz(0.8 * s(w + 0.6)))}, {'body': np.array([0, 9.0 + 0.6 * s(w), 0])}
def liftoff(t, d): k = ss(0.6, 5.0, t); sh = 0.2 * s(55 * t) * (1 - k) * ss(0.1, 0.6, t); return {'body': qm(rx(-2.0 * k * (1 - ss(5.0, 7.0, t)) + sh), rz(sh))}, {'body': np.array([0, 11.0 * k, 0])}
def broadside(t, d):
    k = ss(0.4, 1.6, t) * (1 - ss(4.4, 5.6, t)); r = sum(ss(a, a + 0.05, t) * (1 - ss(a + 0.05, a + 0.7, t)) for a in (2.0, 2.6, 3.2, 3.8))
    return {'body': qm(ry(18 * k), rz(-1.6 * r))}, {'body': np.array([-0.5 * r, 8.0, 0])}
CLIPS = [('Display', display, 16.0, dict(loop=True)), ('Idle', idle, 6.0, dict(loop=True)), ('Cruise', cruise, 7.0, dict(loop=True, speed=24.0)), ('Lift Off', liftoff, 7.0, dict(loop=False)), ('Broadside', broadside, 6.0, dict(loop=False))]
if __name__ == '__main__':
    export(g, parts, names, parent, heads, CLIPS, 'Titan Fortress Ship', 'V091_TITANFORTRESSSHIP', tone=0.72, rough=0.6, metal=0.35, normal=0.5, detail=dict(material='mil.panel', period=8.0, strength=0.5))
