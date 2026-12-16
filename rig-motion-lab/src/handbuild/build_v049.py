"""Pylon Wasp (v049): X-foil space fighter, hand-built against its sheet. python3 build_v049.py"""
from kit import *
g = Sheet('v049_pylonwasp', 14.0, plan='left', boxes=BOXES['v049'], ygnd=252)
BODY = [(362, 166, 174, 0.06), (378, 152, 184, 0.28), (420, 133, 196, 0.62), (470, 113, 203, 0.92), (520, 101, 206, 1.1), (560, 99, 207, 1.2), (620, 104, 207, 1.25), (700, 108, 205, 1.25), (770, 110, 201, 1.2), (800, 113, 198, 1.1)]
GUN = lin(0.09, 0.085, 0.08); DRK = lin(0.025, 0.022, 0.022); ORG = np.array([1.0, 0.5, 0.14]); YC = float(g.Y(155))
ZT = lambda x: 7.0 - (x - 51) * g.St
WINGS = {'wing.UL': (1, 27, (330, 400), (340, 372), 5.0), 'wing.UR': (-1, 27, (330, 400), (340, 372), 5.0), 'wing.LL': (1, -25, (255, 330), (150, 200), 4.8), 'wing.LR': (-1, -25, (255, 330), (150, 200), 4.8)}
def parts():
    g.loft_tab(BODY, ex=2.6); f = Fr('body')
    # canopy: dark glass blister
    zc, yc_ = float(g.Z(520)), float(g.Y(104)); th = np.linspace(0, TAU, 25); rings = [np.stack([0.62 * np.cos(v) * np.cos(th), yc_ - 0.12 + 0.42 * np.sin(v) + 0 * th, zc + 1.35 * np.cos(v) * np.sin(th)], 1) for v in np.linspace(0.1, np.pi / 2, 7)]
    rings = np.array(rings); n, m = rings.shape[:2]; idx = np.arange(n * m).reshape(n, m); a, b, c, d = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
    H.GROUPS['glass'].append(dict(V=rings.reshape(-1, 3), T=np.vstack([np.stack([a, c, b], 1), np.stack([a, d, c], 1)]), C=np.tile([0.03, 0.04, 0.05], (n * m, 1)), bone='body'))
    # four engines
    for x, y in ((0.58, 0.5), (-0.58, 0.5), (0.58, -0.5), (-0.58, -0.5)):
        z0, z1 = float(g.Z(748)), float(g.Z(858)); cyl(f, (x, YC + y, z0), (x, YC + y, z1), 0.5, GUN, r2=0.46, segs=24, bev=0.03, metal=0.7, wear=0.25)
        for zz in (0.35, 0.7): cyl(f, (x, YC + y, z0 + (z1 - z0) * zz), (x, YC + y, z0 + (z1 - z0) * zz - 0.12), 0.54, DRK, segs=24, bev=0.02, metal=0.7)
        cyl(f, (x, YC + y, z1 + 0.02), (x, YC + y, z1 - 0.03), 0.4, ORG * 0.5, segs=24, bev=0.0, glow=0.16, wear=0.0); cyl(f, (x, YC + y, z1 - 0.02), (x, YC + y, z1 - 0.05), 0.22, ORG, segs=20, bev=0.0, glow=0.32, wear=0.0)
    # X foils with tip cannons, each on its own bone
    for bn, (sd, dih, (r0, r1), (t0, t1), span) in WINGS.items():
        k = np.tan(np.radians(dih)); yr = YC + (0.35 if dih > 0 else -0.35); root_le, root_te = np.array([sd * 1.0, yr, ZT(r0)]), np.array([sd * 1.0, yr, ZT(r1)]); yt = yr + (span - 1.0) * k
        tip_le, tip_te = np.array([sd * span, yt, ZT(t0)]), np.array([sd * span, yt, ZT(t1)]); g.plate(root_le, root_te, tip_te, tip_le, 0.32, bone=bn, taper=0.55)
        fb = Fr(bn); zc_ = (tip_le[2] + tip_te[2]) / 2; cyl(fb, (sd * span, yt, zc_ - 0.9), (sd * span, yt, zc_ + 1.1), 0.17, GUN, segs=14, bev=0.03, metal=0.7, wear=0.2)
        cyl(fb, (sd * span, yt, zc_ + 1.1), (sd * span, yt, zc_ + 2.5), 0.055, DRK, segs=10, bev=0.0, metal=0.9); cyl(fb, (sd * span, yt, zc_ + 2.35), (sd * span, yt, zc_ + 2.55), 0.08, GUN, segs=10, bev=0.01, metal=0.9)
    # landing gear: nose strut and two main struts with pads
    gb = Fr('gear')
    for x, zx in ((0.0, 450), (0.75, 650), (-0.75, 650)):
        z = float(g.Z(zx)); cyl(gb, (x, float(g.Y(200)), z), (x, 0.1, z + 0.15), 0.06, GUN, segs=10, bev=0.0, metal=0.8); box(gb, (x, 0.05, z + 0.2), (0.22, 0.1, 0.55), DRK, bev=0.03, metal=0.5)
heads = [[0, 0, 0], [0, 0, 0]] + [[sd * 1.0, YC + (0.35 if dih > 0 else -0.35), (ZT(r0) + ZT(r1)) / 2] for sd, dih, (r0, r1), _, _ in WINGS.values()] + [[0, float(g.Y(200)), 0]]
s = np.sin
def foils(k): return {'wing.UL': rz(-21 * k), 'wing.UR': rz(21 * k), 'wing.LL': rz(19 * k), 'wing.LR': rz(-19 * k)}
def gear(k): return {'gear': np.array([0, 1.05 * k, 0])}
def display(t, d): return {'body': ry(360 * t / d), **foils(0)}, {'body': np.zeros(3), **gear(0)}
def idle(t, d): w = TAU * t / d; return {'body': qm(rz(1.5 * s(w)), rx(1.0 * s(2 * w))), **foils(0.5 + 0.5 * s(w))}, {'body': np.array([0, 1.2 + 0.12 * s(2 * w), 0]), **gear(0)}
def cruise(t, d): w = TAU * t / d; return {'body': qm(rx(2 + 0.5 * s(2 * w)), rz(1.0 * s(w))), **foils(1)}, {'body': np.array([0, 2.0 + 0.06 * s(2 * w), 0]), **gear(1)}
def attack(t, d):
    k = 1 - ss(0.3, 1.3, t) * (1 - ss(3.6, 4.6, t)); w = TAU * t / d; return {'body': qm(rx(-3 * (1 - k)), rz(6 * s(2 * w) * (1 - k))), **foils(k)}, {'body': np.array([0, 2.0, 0]), **gear(1)}
def roll(t, d): k = ss(0.3, 2.2, t); return {'body': qm(rz(360 * k), rx(2)), **foils(1)}, {'body': np.array([0, 2.0 + 0.8 * s(np.pi * k), 0]), **gear(1)}
def land(t, d):
    k = ss(0.4, 3.2, t); return {'body': rx(3 * (1 - k)), **foils(1 - k)}, {'body': np.array([0, 2.0 * (1 - k), 0]), **gear(1 - ss(0.2, 1.6, t))}
CLIPS = [('Display', display, 10.0, dict(loop=True)), ('Idle', idle, 6.0, dict(loop=True)), ('Cruise', cruise, 3.0, dict(loop=True, speed=40.0)), ('Attack Position', attack, 5.0, dict(loop=False, speed=40.0)),
         ('Barrel Roll', roll, 2.6, dict(loop=False, speed=40.0)), ('Land', land, 4.0, dict(loop=False))]
if __name__ == '__main__':
    export(g, parts, ['root', 'body'] + list(WINGS) + ['gear'], [-1, 0, 1, 1, 1, 1, 1], heads, CLIPS, 'Pylon Wasp', 'V049_PYLONWASP', tone=0.8, rough=0.5, metal=0.2)
