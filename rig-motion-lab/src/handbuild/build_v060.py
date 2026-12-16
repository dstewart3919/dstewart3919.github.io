"""Hive Drone Fighter (v060): a bone-white beetle shell with a violet eye on six legs, hand-built against its sheet. python3 build_v060.py"""
from kit import *
g = Sheet('v060_hivedronefighter', 13.0, plan='left', boxes=BOXES['v060'], ygnd=262)
BODY = [(410, 168, 186, 0.25), (428, 122, 200, 1.6), (470, 82, 206, 2.6), (540, 54, 209, 3.4), (620, 48, 209, 3.9), (700, 56, 206, 3.9), (780, 76, 200, 3.2), (850, 100, 190, 1.8), (892, 122, 152, 0.3)]
VIO = np.array([0.62, 0.3, 1.0]); DRK = lin(0.03, 0.028, 0.035); LEGS = [('1', 455, 1.3, 2.6), ('2', 600, 0.0, 3.3), ('3', 775, -1.2, 2.5)]
def parts():
    g.loft_tab(BODY, ex=2.15, n=100, m=64); f = Fr('body')
    ze, ye = float(g.Z(416)), float(g.Y(150))                                  # eye: dark socket, glowing core, glass lens
    cyl(f, (0, ye, ze - 0.5), (0, ye, ze + 0.12), 0.72, DRK, r2=0.62, segs=28, bev=0.04, metal=0.6); cyl(f, (0, ye, ze + 0.05), (0, ye, ze + 0.16), 0.5, VIO * 0.5, segs=28, bev=0.0, glow=0.2, wear=0.0); cyl(f, (0, ye, ze + 0.12), (0, ye, ze + 0.2), 0.26, np.array([0.9, 0.75, 1.0]), segs=20, bev=0.0, glow=0.4, wear=0.0)
    blade = lambda a0, a1, tip, th: g.add('body', np.array([a0 + [th, 0, 0], a1 + [th, 0, 0], tip, a0 - [th, 0, 0], a1 - [th, 0, 0]], float), [(0, 1, 2), (3, 2, 4), (0, 2, 3), (1, 4, 2), (0, 3, 1), (1, 3, 4)], lambda p: p - (np.asarray(a0) + a1 + tip) / 3)
    for x in (520, 600, 680, 760):                                             # dorsal ridge plates along the spine
        z = float(g.Z(x)); h = float(g.top_at(z)); blade(np.array([0, h - 0.1, z + 0.5]), np.array([0, h - 0.1, z - 0.6]), np.array([0, h + 0.45, z - 0.75]), 0.12)
    for nm, sxp, dz, xs in LEGS:                                               # six legs: thigh out and up, shin down to a claw
        z = float(g.Z(sxp)); ysh = float(g.Y(178)); pth, u = g.spline([[xs * 0.75, ysh, z], [xs + 1.2, ysh + 0.7, z + dz * 0.5], [xs + 2.3, ysh + 0.2, z + dz * 0.9], [xs + 2.7, ysh - 1.1, z + dz], [xs + 2.9, 0.05, z + dz * 1.1]], 18)
        r = np.interp(u, [0, 0.3, 0.55, 0.8, 1], [0.62, 0.55, 0.5, 0.36, 0.08]); g.tube(pth, r * 0.9, r, m=14, bone=['leg.L' + nm, 'leg.R' + nm], mirror=True, w=(1, 1, 1, 0.9, 0.9))
        for sd, bn in ((1, 'leg.L' + nm), (-1, 'leg.R' + nm)): cyl(Fr(bn), (sd * (xs + 2.25), ysh + 0.3, z + dz * 0.9 - 0.3), (sd * (xs + 2.25), ysh + 0.3, z + dz * 0.9 + 0.3), 0.6, DRK, segs=16, bev=0.08, metal=0.6, wear=0.2)
names = ['root', 'body'] + [s_ + n for n, *_ in LEGS for s_ in ('leg.L', 'leg.R')]; parent = [-1, 0] + [1] * 6
heads = [[0, 0, 0], [0, 0, 0]] + [[sd * xs * 0.75, float(g.Y(178)), float(g.Z(sxp))] for _, sxp, dz, xs in LEGS for sd in (1, -1)]
s = np.sin; GA = ('leg.L1', 'leg.R2', 'leg.L3')
def legs(fn): return {n: fn(n, 1 if '.L' in n else -1, 0.0 if n in GA else 0.5) for n in names[2:]}
def display(t, d): return {'body': ry(360 * t / d), **legs(lambda n, sd, ph: rz(0))}, {'body': np.zeros(3)}
def idle(t, d): w = TAU * t / d; return {'body': qm(rx(1.5 * s(w)), rz(1.0 * s(2 * w + 1))), **legs(lambda n, sd, ph: rz(sd * 2.5 * s(w + ph * 6)))}, {'body': np.array([0, 0.12 * s(w), 0])}
def walk(t, d):
    def leg(n, sd, ph): p = (t / d + ph) % 1; sw = np.cos(TAU * p); lift = max(0.0, np.sin(TAU * p)); return qm(ry(-sd * 13 * sw), rz(sd * 9 * lift))
    w = TAU * t / d; return {'body': qm(rz(1.5 * s(w)), rx(1.0 * s(2 * w))), **legs(leg)}, {'body': np.array([0, 0.08 * abs(s(w)), 0])}
def fly(t, d): w = TAU * t / d; return {'body': qm(rx(4 + 0.8 * s(2 * w)), rz(1.5 * s(w))), **legs(lambda n, sd, ph: qm(rz(-sd * 32), ry(sd * 8 * (1 if n[-1] == '1' else -1 if n[-1] == '3' else 0))))}, {'body': np.array([0, 3.2 + 0.15 * s(2 * w), 0])}
def scan(t, d): w = TAU * t / d; return {'body': qm(ry(26 * s(w)), rx(5 * s(2 * w))), **legs(lambda n, sd, ph: ry(sd * 4 * s(w)))}, {'body': np.array([0, 0.2 * s(2 * w) ** 2, 0])}
def lift(t, d):
    k = ss(0.3, 2.4, t); return {'body': rx(4 * k), **legs(lambda n, sd, ph: rz(-sd * 32 * ss(0.8, 2.6, t)))}, {'body': np.array([0, 3.2 * k, 0])}
CLIPS = [('Display', display, 10.0, dict(loop=True)), ('Idle', idle, 5.0, dict(loop=True)), ('Walk', walk, 1.4, dict(loop=True, speed=3.0)), ('Fly', fly, 3.0, dict(loop=True, speed=30.0)), ('Scan', scan, 6.0, dict(loop=True)), ('Take Off', lift, 3.0, dict(loop=False))]
if __name__ == '__main__':
    export(g, parts, names, parent, heads, CLIPS, 'Hive Drone Fighter', 'V060_HIVEDRONEFIGHTER', glow_hue=(125, 155), glow=2.4, tone=0.8, rough=0.55, metal=0.1)
