"""Crimson Corsair Cruiser (v092): a spiked, red-plated land cruiser on six wheels with a blade prow and four engines, hand-built against its sheet. python3 build_v092.py"""
from kit import *
g = Sheet('v092_crimsoncorsaircruiser', 79.0, plan='down', boxes=BOXES['v092'], ygnd=310); g.pk = 0.5
BODY = [(385, 142, 204, 2.2), (430, 118, 236, 7.0), (500, 100, 252, 12.0), (600, 92, 258, 15.0), (700, 90, 258, 15.5), (800, 95, 255, 14.0), (880, 108, 250, 12.0), (938, 126, 240, 9.0)]
GUN = lin(0.06, 0.05, 0.045); DRK = lin(0.02, 0.018, 0.016); RED = lin(0.3, 0.04, 0.035); ORG = np.array([1.0, 0.42, 0.1]); Yp = lambda y: float(g.Y(y)); Zp = lambda x: float(g.Z(x))
WH = [('1', 500), ('2', 640), ('3', 772)]; WR = 3.1; WX = 10.5
def parts():
    g.loft_tab(BODY, ex=2.1, n=110, m=64); f = Fr('body')
    g.slab(region(g, 'side', x1=400), 2.6, 1.2)                                                   # blade prow
    g.slab(region(g, 'side', x0=688, x1=802, y1=96), 1.4, 0.6)                                    # dorsal fin
    rng = np.random.RandomState(4)
    for sd in (1, -1):                                                                            # hull spikes along the widest line, raked back
        for k, x in enumerate(np.linspace(440, 900, 11)):
            z = Zp(x); zk, yc, hh, wk, ex = g.rz; o = np.argsort(zk); w = float(np.interp(z, zk[o], wk[o])); y = float(np.interp(z, zk[o], yc[o])) + (1.5 if k % 2 else -1.0); ln = 3.5 + 3.0 * rng.rand()
            g.tube([[sd * (w - 0.8), y, z], [sd * (w + ln * 0.5), y + 0.3, z - ln * 0.25], [sd * (w + ln), y + 0.8, z - ln * 0.6]], [0.75, 0.45, 0.05], [0.75, 0.45, 0.05], m=8)
        for k, x in enumerate((520, 610, 700, 790, 860)):                                         # deck spikes
            z = Zp(x); xx = sd * (4.0 + 2.0 * (k % 2)); y = float(g.top_at(z, xx)); g.tube([[xx, y - 0.5, z], [xx * 1.05, y + 2.0, z - 0.6], [xx * 1.1, y + 4.2 + (k % 2), z - 1.6]], [0.6, 0.35, 0.04], [0.6, 0.35, 0.04], m=8)
        for x, y, r in ((6.6, 13.2, 3.0), (6.9, 6.4, 3.0)):                                       # four engines
            z0, z1 = Zp(895), Zp(952); cyl(f, (sd * x, y, z0), (sd * x, y, z1), r, GUN, r2=r * 0.93, segs=28, bev=0.15, metal=0.75, wear=0.4)
            for kk in (0.4, 0.75): cyl(f, (sd * x, y, z0 + (z1 - z0) * kk), (sd * x, y, z0 + (z1 - z0) * kk - 0.7), r * 1.07, DRK, segs=28, bev=0.1, metal=0.7, wear=0.3)
            cyl(f, (sd * x, y, z1 + 0.05), (sd * x, y, z1 - 0.25), r * 0.74, ORG * 0.45, segs=28, bev=0.0, glow=0.14, wear=0.0); cyl(f, (sd * x, y, z1 - 0.1), (sd * x, y, z1 - 0.35), r * 0.42, ORG, segs=20, bev=0.0, glow=0.3, wear=0.0)
        for nm, x in WH:                                                                          # six wheels: tyre, rim, hub, spokes
            w = Fr('wheel.' + ('L' if sd > 0 else 'R') + nm); z = Zp(x); c = sd * WX
            cyl(w, (c - 1.3, WR, z), (c + 1.3, WR, z), WR, DRK, segs=32, bev=0.35, metal=0.2, wear=0.5); cyl(w, (c - 1.4, WR, z), (c + 1.4, WR, z), WR * 0.62, GUN, segs=24, bev=0.1, metal=0.8, wear=0.4)
            cyl(w, (c + sd * 1.3, WR, z), (c + sd * 1.75, WR, z), WR * 0.25, RED, segs=16, bev=0.08, metal=0.6, wear=0.4)
            box(f, (sd * (WX - 2.6), WR + 1.5, z), (3.6, 1.6, 2.2), GUN, bev=0.2, metal=0.6, wear=0.4)   # axle housing
    cyl(f, (0, Yp(183), Zp(934)), (0, Yp(183), Zp(941)), 8.6, DRK, segs=40, bev=0.3, metal=0.6, wear=0.4); PARTS[-1]['V'][:, 1] = Yp(183) + (PARTS[-1]['V'][:, 1] - Yp(183)) * 0.78      # dark stern plate behind the engines
    box(f, (0, 5.2, Zp(640)), (17.0, 6.0, (850 - 440) * g.S), GUN, bev=0.6, metal=0.6, wear=0.5)                 # chassis between the wheels
    for zx in (470, 570, 705, 820): box(f, (0, 3.4, Zp(zx)), (19.5, 1.6, 2.4), DRK, bev=0.3, metal=0.6, wear=0.4)
    hull = g.rz; g.loft_tab([(540, 96, 130, 2.5), (575, 74, 130, 6.5), (680, 70, 130, 7.5), (800, 74, 130, 7.0), (850, 92, 130, 4.0)], ex=3.0, n=40, m=40); g.rz = hull   # deck house
    for x, h in ((560, 5.0), (650, 6.5), (830, 4.0)):                                             # masts
        z = Zp(x); y = float(g.top_at(z)); cyl(f, (0.8, y - 0.3, z), (0.8, y + h, z), 0.18, GUN, segs=8, bev=0.0, metal=0.8)
names = ['root', 'body'] + ['wheel.' + sd + nm for sd in 'LR' for nm, _ in WH]; parent = [-1, 0] + [1] * 6
heads = [[0, 0, 0], [0, 0, 0]] + [[(1 if sd == 'L' else -1) * WX, WR, Zp(x)] for sd in 'LR' for _, x in WH]; s = np.sin
def wheels(a, lift=0.0): return {n: rx(a) for n in names[2:]}
def display(t, d): return {'body': ry(360 * t / d), **wheels(0)}, {'body': np.zeros(3)}
def idle(t, d): w = TAU * t / d; return {'body': qm(rz(0.25 * s(9 * w)), rx(0.2 * s(7 * w + 1))), **wheels(0)}, {'body': np.array([0, 0.06 * s(11 * w), 0])}
def drive(t, d): w = TAU * t / d; return {'body': qm(rx(0.5 * s(2 * w)), rz(0.4 * s(w))), **wheels(360 * t / d)}, {'body': np.array([0, 0.12 * abs(s(2 * w)), 0])}
def ram(t, d):
    k = ss(0.4, 1.0, t) * (1 - ss(2.2, 3.4, t)); hit = ss(1.55, 1.62, t) * (1 - ss(1.62, 2.2, t)); a = 360 * (ss(0.3, 2.0, t) * 2.2 + 0.2 * t / d)
    return {'body': qm(rx(-2.5 * k + 5 * hit), rz(1.5 * hit * s(60 * t))), **wheels(a)}, {'body': np.array([0, 0.3 * hit, 7.0 * k - 3.0 * hit])}
def liftoff(t, d):
    k = ss(0.5, 3.5, t); sh = 0.4 * s(70 * t) * (1 - k) * ss(0.1, 0.5, t); return {'body': qm(rx(-6 * k * (1 - ss(3.5, 5, t)) + sh), rz(sh)), **wheels(0)}, {'body': np.array([0, 14.0 * k, 0])}
CLIPS = [('Display', display, 12.0, dict(loop=True)), ('Idle', idle, 4.0, dict(loop=True)), ('Drive', drive, 2.4, dict(loop=True, speed=8.1)), ('Ram Charge', ram, 3.6, dict(loop=False)), ('Lift Off', liftoff, 5.0, dict(loop=False))]
if __name__ == '__main__':
    export(g, parts, names, parent, heads, CLIPS, 'Crimson Corsair Cruiser', 'V092_CRIMSONCORSAIRCRUISER', tone=0.6, rough=0.7, metal=0.2, normal=0.3)
