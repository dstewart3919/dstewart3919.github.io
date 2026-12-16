"""Crab Skirmisher (v048): a bronze crab-like fighter with drooping crescent wings, pincers and tusks, hand-built against its sheet. python3 build_v048.py"""
from kit import *
g = Sheet('v048_crabskirmisher', 14.0, plan='left', boxes=BOXES['v048'], ygnd=292)
BODY = [(505, 128, 160, 0.25), (525, 112, 172, 0.75), (560, 94, 186, 1.3), (620, 78, 193, 1.85), (700, 70, 193, 2.05), (770, 72, 188, 1.95), (830, 86, 176, 1.5), (858, 100, 160, 1.0)]
GUN = lin(0.07, 0.06, 0.045); DRK = lin(0.02, 0.02, 0.018); TEAL = np.array([0.3, 1.0, 0.82]); Yp = lambda y: float(g.Y(y)); Zp = lambda x: float(g.Z(x))
def parts():
    g.loft_tab(BODY, ex=2.3, n=90, m=56); f = Fr('body'); wk = dict(w=(1, 1, 0.6, 1.0, 1.0))
    pth, u = g.spline([[1.5, Yp(125), -0.3], [4.2, Yp(100), -0.9], [6.6, Yp(118), -1.8], [8.2, Yp(160), -2.6], [8.9, Yp(205), -3.1], [9.0, Yp(232), -3.3]], 30)          # crescent wings: out, back and down to a point
    g.tube(pth, np.interp(u, [0, 0.25, 0.6, 0.9, 1], [1.5, 1.7, 1.25, 0.5, 0.06]), np.interp(u, [0, 0.3, 0.7, 1], [0.5, 0.42, 0.26, 0.05]), m=20, bone='body', mirror=True, **wk)
    pth, u = g.spline([[1.7, Yp(150), Zp(650)], [2.6, Yp(178), Zp(570)], [2.7, Yp(208), Zp(500)], [2.3, Yp(222), Zp(455)], [1.9, Yp(214), Zp(428)]], 22)                   # pincers: forward and down, tips turned in
    g.tube(pth, np.interp(u, [0, 0.4, 0.8, 1], [0.62, 0.6, 0.36, 0.05]), np.interp(u, [0, 0.4, 0.8, 1], [0.7, 0.66, 0.4, 0.05]), m=14, bone=['pincer.L', 'pincer.R'], mirror=True, up=(1, 0, 0), w=(1, 1, 1, 0.5, 0.5))
    pth, u = g.spline([[0.85, Yp(172), Zp(620)], [1.2, Yp(215), Zp(565)], [1.15, Yp(258), Zp(505)], [0.9, Yp(288), Zp(468)]], 18)                                           # tusks under the head
    g.tube(pth, np.interp(u, [0, 0.5, 1], [0.5, 0.42, 0.04]), np.interp(u, [0, 0.5, 1], [0.5, 0.42, 0.04]), m=12, bone=['tusk.L', 'tusk.R'], mirror=True, up=(1, 0, 0), w=(1, 1, 1, 0.5, 0.5))
    for sd in (1, -1):
        g.tube([[sd * 0.35, Yp(140), Zp(520)], [sd * 0.45, Yp(146), Zp(480)], [sd * 0.3, Yp(150), Zp(448)]], [0.2, 0.15, 0.03], [0.2, 0.15, 0.03], m=10)                  # nose prongs
        x, y = sd * 1.05, Yp(128); z0, z1 = Zp(770), Zp(866)                                                                                                              # engines: cowl, bands, nozzle, glowing core
        cyl(f, (x, y, z0), (x, y, z1), 0.82, GUN, r2=0.74, segs=28, bev=0.05, metal=0.75, wear=0.3)
        for k in (0.3, 0.65): cyl(f, (x, y, z0 + (z1 - z0) * k), (x, y, z0 + (z1 - z0) * k - 0.16), 0.9, GUN * 0.7, segs=28, bev=0.03, metal=0.75, wear=0.2)
        cyl(f, (x, y, z1 + 0.02), (x, y, z1 - 0.05), 0.62, TEAL * 0.4, segs=28, bev=0.0, glow=0.14, wear=0.0); cyl(f, (x, y, z1 - 0.03), (x, y, z1 - 0.08), 0.34, TEAL, segs=20, bev=0.0, glow=0.3, wear=0.0)
names = ['root', 'body', 'pincer.L', 'pincer.R', 'tusk.L', 'tusk.R']; parent = [-1, 0, 1, 1, 1, 1]
heads = [[0, 0, 0], [0, 0, 0], [1.7, Yp(150), Zp(650)], [-1.7, Yp(150), Zp(650)], [0.85, Yp(172), Zp(620)], [-0.85, Yp(172), Zp(620)]]; s = np.sin
def claws(p, t): return {'pincer.L': ry(p), 'pincer.R': ry(-p), 'tusk.L': qm(ry(t * 0.6), rx(-t)), 'tusk.R': qm(ry(-t * 0.6), rx(-t))}
def display(t, d): return {'body': ry(360 * t / d), **claws(0, 0)}, {'body': np.zeros(3)}
def idle(t, d): w = TAU * t / d; return {'body': qm(rz(2 * s(w)), rx(1.2 * s(2 * w + 0.6))), **claws(7 + 7 * s(w), 4 + 4 * s(w + 1))}, {'body': np.array([0, 0.5 + 0.2 * s(2 * w), 0])}
def cruise(t, d): w = TAU * t / d; return {'body': qm(rx(4 + 0.6 * s(2 * w)), rz(1.2 * s(w))), **claws(-4, -3)}, {'body': np.array([0, 1.2 + 0.08 * s(2 * w), 0])}
def strike(t, d):
    o = ss(0.15, 0.6, t) * (1 - ss(0.75, 0.9, t)); lunge = ss(0.6, 0.85, t) * (1 - ss(1.0, 1.8, t)); return {'body': rx(6 * lunge), **claws(30 * o - 8 * lunge, 16 * o - 4 * lunge)}, {'body': np.array([0, 0.6, 1.6 * lunge])}
def bank(t, d): w = TAU * t / d; a = s(w); return {'body': qm(ry(14 * a), rz(-34 * a), rx(3)), **claws(4, 2)}, {'body': np.array([0.5 * a, 1.2, 0])}
CLIPS = [('Display', display, 10.0, dict(loop=True)), ('Idle', idle, 5.0, dict(loop=True)), ('Cruise', cruise, 3.0, dict(loop=True, speed=35.0)), ('Pincer Strike', strike, 2.0, dict(loop=False)), ('Bank Turn', bank, 6.0, dict(loop=True, speed=28.0))]
if __name__ == '__main__':
    export(g, parts, names, parent, heads, CLIPS, 'Crab Skirmisher', 'V048_CRABSKIRMISHER', tone=0.8, rough=0.42, metal=0.55)
