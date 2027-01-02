"""Leviathan Freighter (v095): a heavy cargo hauler with container bays on its flanks, a stepped bridge tower, four outboard engine nacelles and twin stern engines, hand-built against its sheet. python3 build_v095.py"""
from kit import *
g = Sheet('v095_leviathanfreighter', 79.6, boxes=BOXES['v095'])
BODY = [(358, 164, 212, 2.5), (380, 142, 232, 7.5), (420, 124, 248, 11.5), (480, 110, 260, 15.0), (560, 102, 266, 17.5), (700, 102, 268, 18.0), (800, 108, 264, 17.5), (860, 122, 254, 15.0), (896, 140, 236, 11.0), (912, 156, 220, 6.5)]
TOWER = [[(488, 108, 135, 5.0), (505, 82, 135, 7.5), (540, 72, 135, 8.5), (600, 72, 135, 8.5), (618, 84, 135, 7.5), (634, 108, 135, 5.0)],
         [(522, 76, 100, 3.6), (533, 54, 100, 5.0), (585, 54, 100, 5.0), (596, 76, 100, 3.6)]]
GUN = lin(0.045, 0.047, 0.05); DRK = lin(0.016, 0.017, 0.018); RST = lin(0.3, 0.12, 0.05); ORG = np.array([1.0, 0.5, 0.15]); Yp = lambda y: float(g.Y(y)); Zp = lambda x: float(g.Z(x))
NX, NR = 22.0, 5.6; NAC = [('F', 468), ('R', 826)]; NY = Yp(236)
def parts():
    g.loft_tab(BODY, ex=3.0, n=120, m=72); f = Fr('body'); hull = g.rz
    for i, t in enumerate(TOWER): g.loft_tab(t, ex=3.8, n=36, m=44)                               # bridge tower
    g.rz = hull; zc = Zp(560)
    cyl(f, (0, Yp(56), zc), (0, Yp(40), zc), 2.2, GUN, r2=1.4, segs=18, bev=0.2, metal=0.7, wear=0.5); cyl(f, (0.3, Yp(40), zc), (0.3, Yp(40) + 5.5, zc), 0.12, GUN, segs=6, bev=0.0, metal=0.8)
    for sd in (1, -1):
        for nm, x in NAC:                                                                         # outboard nacelles: body, intake lip, bands, nozzle, glow, pylon
            b = Fr('nacelle.' + ('L' if sd > 0 else 'R') + nm); z = Zp(x); c = sd * NX
            cyl(b, (c, NY, z + 8.0), (c, NY, z - 8.0), NR, GUN, segs=32, bev=0.9, metal=0.75, wear=0.55)
            cyl(b, (c, NY, z + 8.6), (c, NY, z + 7.2), NR * 0.84, DRK, r2=NR * 0.9, segs=32, bev=0.2, metal=0.7); cyl(b, (c, NY, z + 7.6), (c, NY, z + 7.2), NR * 0.6, DRK, segs=24, bev=0.0, metal=0.5)
            for dz in (3.4, -2.6): cyl(b, (c, NY, z + dz), (c, NY, z + dz - 1.0), NR * 1.05, RST if dz > 0 else DRK, segs=32, bev=0.15, metal=0.75, wear=0.5)
            cyl(b, (c, NY, z - 7.6), (c, NY, z - 10.2), NR * 0.82, DRK, r2=NR * 0.66, segs=28, bev=0.15, metal=0.8, wear=0.4)
            cyl(b, (c, NY, z - 9.6), (c, NY, z - 10.0), NR * 0.56, ORG * 0.5, segs=24, bev=0.0, glow=0.16, wear=0.0); cyl(b, (c, NY, z - 9.8), (c, NY, z - 10.3), NR * 0.32, ORG, segs=18, bev=0.0, glow=0.34, wear=0.0)
            wz = float(g.surf(z, NY + 2.0)); box(f, (sd * (wz + NX - NR) / 2, NY + 2.0, z), (NX - NR - wz + 3.0, 2.6, 7.0), GUN, bev=0.4, metal=0.7, wear=0.5)
        z1 = Zp(905); x_, y_ = sd * 6.4, Yp(186)                                                  # stern engines
        cyl(f, (x_, y_, z1 + 7.0), (x_, y_, z1 - 3.4), 5.3, GUN, r2=4.9, segs=32, bev=0.3, metal=0.8, wear=0.5)
        for kk in (0.5, 2.2): cyl(f, (x_, y_, z1 - kk), (x_, y_, z1 - kk - 0.8), 5.6, DRK, segs=32, bev=0.15, metal=0.8, wear=0.4)
        cyl(f, (x_, y_, z1 - 3.2), (x_, y_, z1 - 3.6), 4.1, ORG * 0.5, segs=28, bev=0.0, glow=0.16, wear=0.0); cyl(f, (x_, y_, z1 - 3.4), (x_, y_, z1 - 3.9), 2.5, ORG, segs=20, bev=0.0, glow=0.34, wear=0.0)
        for x in (700, 800):                                                                      # deck turrets
            z = Zp(x); xx = sd * 9.0; y = float(g.top_at(z, xx)); cyl(f, (xx, y - 0.4, z), (xx, y + 1.0, z), 1.6, GUN, segs=16, bev=0.2, metal=0.7, wear=0.5)
            cyl(f, (xx, y + 0.8, z), (xx, y + 1.5, z + 3.6), 0.2, DRK, segs=8, bev=0.0, metal=0.85)
    box(f, (0, Yp(264) - 0.3, Zp(640)), (22.0, 1.8, (820 - 470) * g.S), DRK, bev=0.5, metal=0.6, wear=0.5)   # keel
names = ['root', 'body'] + ['nacelle.' + sd + nm for sd in 'LR' for nm, _ in NAC]; parent = [-1, 0] + [1] * 4
heads = [[0, 0, 0], [0, 0, 0]] + [[(1 if sd == 'L' else -1) * NX, NY, Zp(x)] for sd in 'LR' for _, x in NAC]; s = np.sin
def nac(a): return {n: rx(a) for n in names[2:]}
def display(t, d): return {'body': ry(360 * t / d), **nac(0)}, {'body': np.zeros(3)}
def idle(t, d): w = TAU * t / d; return {'body': qm(rz(0.15 * s(w)), rx(0.1 * s(2 * w + 1))), **nac(2 * s(w))}, {'body': np.array([0, 2.0 + 0.3 * s(w), 0])}
def cruise(t, d): w = TAU * t / d; return {'body': qm(rx(0.6 * s(w)), rz(1.0 * s(w + 0.6))), **nac(0)}, {'body': np.array([0, 9.0 + 0.6 * s(w), 0])}
def liftoff(t, d):
    k = ss(0.6, 4.6, t); v = ss(0.0, 0.8, t) * (1 - ss(4.2, 6.0, t)); sh = 0.2 * s(55 * t) * (1 - k) * ss(0.1, 0.6, t)
    return {'body': qm(rx(-2.5 * k * (1 - ss(4.6, 6.5, t)) + sh), rz(sh)), **nac(-80 * v)}, {'body': np.array([0, 11.0 * k, 0])}
def hover(t, d): w = TAU * t / d; return {'body': qm(rz(0.5 * s(w)), ry(4 * s(w))), **nac(-80 + 6 * s(2 * w))}, {'body': np.array([0, 7.0 + 0.4 * s(2 * w), 0])}
CLIPS = [('Display', display, 16.0, dict(loop=True)), ('Idle', idle, 6.0, dict(loop=True)), ('Cruise', cruise, 7.0, dict(loop=True, speed=26.0)), ('Lift Off', liftoff, 6.5, dict(loop=False)), ('Hover (nacelles down)', hover, 6.0, dict(loop=True))]
if __name__ == '__main__':
    export(g, parts, names, parent, heads, CLIPS, 'Leviathan Freighter', 'V095_LEVIATHANFREIGHTER', tone=0.8, rough=0.62, metal=0.3, normal=0.5, detail=dict(material='mil.panel', period=8.0, strength=0.5))
