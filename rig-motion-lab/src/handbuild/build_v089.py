"""Biomech Hive Ship (v089): an arched bone carapace with green hive pods, horn spikes, mandible hooks and trailing claws, hand-built against its sheet. python3 build_v089.py"""
from kit import *
g = Sheet('v089_biomechhiveship', 78.0, plan='left', boxes=BOXES['v089'], ygnd=345)
BODY = [(305, 262, 290, 0.8), (340, 205, 285, 4.0), (400, 140, 270, 7.5), (480, 90, 262, 10.5), (560, 58, 265, 12.5), (640, 52, 268, 13.0), (720, 66, 262, 12.0), (800, 95, 250, 10.0), (880, 130, 232, 7.0), (950, 165, 205, 3.0), (985, 180, 195, 0.8)]
KEEL = [(465, 250, 296, 2.5), (520, 255, 333, 5.0), (600, 258, 340, 6.0), (660, 258, 320, 4.2), (705, 255, 288, 2.0)]
Yp = lambda y: float(g.Y(y)); Zp = lambda x: float(g.Z(x)); WT = dict(w=(1, 1, 1, 0.5, 0.5))
def horn(p0, p1, p2, r, bone='body', mirror=True, m=10):
    pth, u = g.spline([p0, p1, p2], 12); rr = r * (1 - u) ** 0.8 + 0.05; g.tube(pth, rr, rr, m=m, bone=bone, mirror=mirror, up=(1, 0, 0), **WT)
def parts():
    g.loft_tab(BODY, ex=2.0, n=120, m=72); hull = g.rz
    for k, x in enumerate(np.linspace(430, 900, 13)):                                            # spine horns, raked back
        z = Zp(x); y = float(g.top_at(z)); h = 3.5 + 3.5 * np.sin(np.pi * k / 12) + (1.2 if k % 2 else 0); horn([0, y - 1.0, z], [0, y + h * 0.6, z - h * 0.35], [0, y + h, z - h * 1.1], 1.1, mirror=False)
    for k, x in enumerate(np.linspace(470, 880, 9)):                                             # two flank rows
        z = Zp(x); zk, yc, hh, wk, ex = hull; o = np.argsort(zk); w = float(np.interp(z, zk[o], wk[o])); xx = w * 0.62; y = float(g.top_at(z, xx)); h = 3.0 + 2.5 * np.sin(np.pi * k / 8)
        horn([xx, y - 0.8, z], [xx * 1.12, y + h * 0.6, z - h * 0.4], [xx * 1.25, y + h, z - h * 1.2], 0.95)
    horn([9.5, Yp(120), Zp(700)], [14.5, Yp(70), Zp(760)], [16.5, Yp(15), Zp(840)], 2.3, m=12)                  # the two great horns of the front and back views
    for k, x in enumerate(np.linspace(420, 900, 8)):                                             # rim spikes along the widest line
        z = Zp(x); zk, yc, hh, wk, ex = hull; o = np.argsort(zk); w = float(np.interp(z, zk[o], wk[o])); y = float(np.interp(z, zk[o], yc[o])) - 2.0; horn([w - 1.0, y, z], [w + 2.0, y - 0.6, z - 1.5], [w + 3.6, y - 2.2, z - 4.5], 1.0)
    g.loft_tab(KEEL, ex=2.2, n=40, m=40); g.rz = hull                                            # keel mass under the middle
    pth, u = g.spline([[3.2, Yp(262), Zp(372)], [3.8, Yp(285), Zp(338)], [3.3, Yp(312), Zp(312)], [2.6, Yp(322), Zp(300)]], 16); r = np.interp(u, [0, 0.5, 1], [1.7, 1.3, 0.1])   # mandible hooks
    g.tube(pth, r, r, m=12, bone=['mandible.L', 'mandible.R'], mirror=True, up=(1, 0, 0), **WT)
    for (p, rr) in (([[7.5, Yp(205), Zp(740)], [9.5, Yp(225), Zp(840)], [9.6, Yp(262), Zp(930)], [8.6, Yp(292), Zp(984)]], 2.4), ([[5.0, Yp(238), Zp(690)], [6.6, Yp(262), Zp(780)], [6.8, Yp(292), Zp(860)], [6.0, Yp(312), Zp(905)]], 1.9)):   # trailing claws
        pth, u = g.spline(p, 20); r = np.interp(u, [0, 0.5, 1], [rr, rr * 0.8, 0.1]); g.tube(pth, r * 0.8, r, m=14, bone=['claw.L', 'claw.R'], mirror=True, up=(1, 0, 0), **WT)
names = ['root', 'body', 'mandible.L', 'mandible.R', 'claw.L', 'claw.R']; parent = [-1, 0, 1, 1, 1, 1]
heads = [[0, 0, 0], [0, 0, 0], [3.2, Yp(262), Zp(372)], [-3.2, Yp(262), Zp(372)], [7.0, Yp(215), Zp(720)], [-7.0, Yp(215), Zp(720)]]; s = np.sin
def limbs(m, c): return {'mandible.L': qm(ry(m), rx(-m * 0.6)), 'mandible.R': qm(ry(-m), rx(-m * 0.6)), 'claw.L': qm(ry(-c), rx(c * 0.5)), 'claw.R': qm(ry(c), rx(c * 0.5))}
def display(t, d): return {'body': ry(360 * t / d), **limbs(0, 0)}, {'body': np.array([0, 3.0, 0])}
def idle(t, d): w = TAU * t / d; return {'body': qm(rz(1.5 * s(w)), rx(1.0 * s(2 * w + 0.7))), **limbs(6 + 6 * s(w), 4 + 4 * s(w + 1.3))}, {'body': np.array([0, 3.0 + 0.8 * s(w), 0])}
def cruise(t, d): w = TAU * t / d; return {'body': qm(rx(3 + 0.5 * s(2 * w)), rz(0.8 * s(w))), **limbs(-3, 6 + 2 * s(2 * w))}, {'body': np.array([0, 5.0 + 0.3 * s(2 * w), 0])}
def feed(t, d):
    o = ss(0.3, 1.4, t) * (1 - ss(1.9, 2.3, t)); snap = ss(1.9, 2.2, t) * (1 - ss(2.4, 3.6, t)); return {'body': qm(rx(-5 * o + 7 * snap)), **limbs(26 * o - 6 * snap, 14 * o)}, {'body': np.array([0, 3.0 + 1.0 * o, 3.0 * snap])}
def bank(t, d): w = TAU * t / d; a = s(w); return {'body': qm(ry(10 * a), rz(-24 * a), rx(2)), **limbs(3, 5 + 4 * a)}, {'body': np.array([1.0 * a, 5.0, 0])}
CLIPS = [('Display', display, 12.0, dict(loop=True)), ('Idle', idle, 7.0, dict(loop=True)), ('Cruise', cruise, 4.0, dict(loop=True, speed=40.0)), ('Feed', feed, 4.0, dict(loop=False)), ('Bank Turn', bank, 8.0, dict(loop=True, speed=30.0))]
if __name__ == '__main__':
    export(g, parts, names, parent, heads, CLIPS, 'Biomech Hive Ship', 'V089_BIOMECHHIVESHIP', glow_hue=(32, 75), glow=1.7, tone=0.62, rough=0.62, metal=0.05, normal=0.35)
