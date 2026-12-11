"""Main battle tank, modelled by hand against four reference pictures (top, side, back, front).
Hard-surface build from chamfered convex blocks (mech_model tools): hull tub and upper hull with sloped glacis,
side skirt modules, engine deck and rear louvres; a faceted wedge turret with add-on armour modules, cupola,
hatches, sights, smoke launchers, remote weapon station, antennas and a rear basket; a stepped gun barrel.
Running gear: 7 road wheels, idler and sprocket per side, and a track of separate links laid along the real path.
The track RUNS: links belong to six bones per side (bottom run, rear rise, round the sprocket, top run, round the
idler, front fall). Each bone moves its links one link-length along the path and snaps back, which looks continuous.
Export, occlusion bake and GLB writing come from build_hypercar.export().
   python3 build_tank.py    then px_patch adds the generator's Riveted steel (see the end of this file)"""
import sys
import numpy as np
sys.path.insert(0, '/home/claude/hyper'); sys.path.insert(0, '/home/claude/mech'); sys.path.insert(0, '/home/claude/ptool')
import build_hypercar as H
from mech_model import lin, PARTS, Fr, emit, box, cyl, prism, bolts, tube

G1 = lin(0.40, 0.42, 0.39); G2 = lin(0.30, 0.32, 0.31); G3 = lin(0.48, 0.50, 0.47); STEEL = lin(0.42, 0.43, 0.45); DARK = lin(0.09, 0.09, 0.10); RUBBER = lin(0.06, 0.06, 0.06); TRACK = lin(0.21, 0.20, 0.19)
L_RED = np.array([1.0, 0.06, 0.03]); L_AMB = np.array([1.0, 0.45, 0.05]); L_WARM = np.array([1.0, 0.9, 0.7]); L_TEAL = np.array([0.1, 0.8, 0.7]); L_GRN = np.array([0.1, 1.0, 0.3]); L_FIRE = np.array([1.0, 0.62, 0.15])
rng = np.random.default_rng(5); cam = lambda: [G1, G1, G1, G2, G2, G3][rng.integers(6)]; A = dict(wear=0.32); CLEAN = dict(wear=0.0, tint=0.0)
def GLOW(g): return dict(glow=g, wear=0.0, tint=0.0)
XT, TW = 1.52, 0.60                                        # track centre line and width
RW, WYR, ZR = 0.34, 0.415, [2.30 - 0.76 * k for k in range(7)]                   # road wheels
CI, RI = np.array([3.12, 0.80]), 0.30; CS, RS = np.array([-3.02, 0.80]), 0.33      # idler and sprocket: centre (z, y) and radius to the track centre line
TC = np.array([0.0, 1.80, -0.15]); GP = np.array([0.0, 2.25, 1.60]); RP = np.array([-0.47, 2.64, -1.30]); MUZ = 5.35; FLASH0 = np.array([0.0, 2.25, -0.75])
def blk(bone, pts, col=None, bev=0.012, **kw): emit(Fr(bone), pts, cam() if col is None else col, bev, **{**A, **kw})

def running_gear():
    """Track links along the path, wheels; returns what the clips need (link length, straight-run directions)."""
    Ap = np.array([ZR[0], 0.045]); Bp = np.array([ZR[-1], 0.045])
    def tang(P, C, r, front):
        v = P - C; d = np.linalg.norm(v); a = np.arccos(r / d); b = np.arctan2(v[1], v[0]); c = [b + a, b - a]; pts = [C + r * np.array([np.cos(t), np.sin(t)]) for t in c]
        k = int((pts[1][0] > pts[0][0]) == front); return pts[k], c[k]
    T4, a4 = tang(Ap, CI, RI, True); T1, a1 = tang(Bp, CS, RS, False); a1 = a1 % (2 * np.pi); a4 = (a4 + np.pi) % (2 * np.pi) - np.pi; St = CS + [0, RS]; It = CI + [0, RI]
    line = lambda P, Q: (np.linalg.norm(Q - P), lambda u, P=P, Q=Q: (P + (Q - P) * u / np.linalg.norm(Q - P), (Q - P) / np.linalg.norm(Q - P)))
    arc = lambda C, r, t0, t1: (r * (t0 - t1), lambda u, C=C, r=r, t0=t0: (C + r * np.array([np.cos(t0 - u / r), np.sin(t0 - u / r)]), np.array([np.sin(t0 - u / r), -np.cos(t0 - u / r)])))
    segs = [('tb', *line(Ap, Bp)), ('tr', *line(Bp, T1)), ('ts', *arc(CS, RS, a1, np.pi / 2)), ('tt', *line(St, It)), ('ti', *arc(CI, RI, np.pi / 2, a4)), ('tf', *line(T4, Ap))]
    L = sum(s[1] for s in segs); n = int(round(L / 0.16)); p = L / n; lines = {s[0]: s[2](0.0)[1] for s in segs if s[0] in ('tb', 'tr', 'tt', 'tf')}
    for sx, sd in ((1, 'L'), (-1, 'R')):
        for k in range(n):
            u = (k + 0.5) * p
            for name, ln, fn in segs:
                if u <= ln: break
                u -= ln
            (z, y), (tz, ty) = fn(u); f = Fr(name + '.' + sd, np.array([sx * XT, y, z]), np.stack([[1.0, 0, 0], [0, tz, -ty], [0, ty, tz]], 1))        # x across, y outward, z along the travel
            box(f, (0, 0, 0), (TW, 0.05, p * 0.86), TRACK, bev=0.008, metal=1, wear=0.3); box(f, (0, 0.032, 0), (TW * 0.66, 0.024, p * 0.62), RUBBER, bev=0.0, **CLEAN)
            box(f, (0, -0.055, 0), (0.06, 0.07, p * 0.42), STEEL, bev=0.0, top=(0.5, 0.6), rot=(0, 0, 180), metal=1)
        def disc(bone, zc, yc, r, m, x0, x1, face):
            f = Fr(bone); o = lambda x, y=0.0, z=0.0: (sx * (XT + x), yc + y, zc + z); cyl(f, o(x0), o(x1), r, RUBBER, segs=24, bev=0.012, **CLEAN)
            if face:
                cyl(f, o(x1 - 0.01), o(x1 + 0.025), r - 0.07, cam(), r2=r * 0.45, segs=24, bev=0.006, **A); cyl(f, o(x1 + 0.02), o(x1 + 0.06), 0.085, STEEL, segs=12, bev=0.01, metal=1)
                bolts(f, [o(x1 + 0.012, r * 0.5 * np.cos(t), r * 0.5 * np.sin(t)) for t in np.arange(m) * 2 * np.pi / m], (sx, 0, 0), r=0.02, h=0.02)
        for i, zc in enumerate(ZR): disc('rw%d.%s' % (i + 1, sd), zc, WYR, RW, 8, -0.25, -0.06, False); disc('rw%d.%s' % (i + 1, sd), zc, WYR, RW, 8, 0.06, 0.25, True)
        disc('idler.' + sd, CI[0], CI[1], RI - 0.03, 6, -0.24, -0.06, False); disc('idler.' + sd, CI[0], CI[1], RI - 0.03, 6, 0.06, 0.24, True)
        f = Fr('sprocket.' + sd); o = lambda x, y=0.0, z=0.0: (sx * (XT + x), CS[1] + y, CS[0] + z); cyl(f, o(-0.22), o(0.22), 0.20, G2, segs=20, bev=0.01, **A); cyl(f, o(0.2), o(0.27), 0.10, STEEL, segs=12, bev=0.01, metal=1)
        nt = int(round(2 * np.pi * RS / p))
        for xr in (-0.19, 0.19):
            cyl(f, o(xr - 0.02), o(xr + 0.02), RS - 0.045, STEEL, segs=26, bev=0.004, metal=1)
            for t in np.arange(nt) * 360.0 / nt:
                ar = np.radians(t); box(f, o(xr, (RS - 0.02) * np.cos(ar), (RS - 0.02) * np.sin(ar)), (0.036, 0.075, 0.05), STEEL, bev=0.0, rot=(t, 0, 0), top=(1, 0.45), metal=1)
        bolts(f, [o(0.225, 0.15 * np.cos(t), 0.15 * np.sin(t)) for t in np.arange(10) * 2 * np.pi / 10], (sx, 0, 0), r=0.018, h=0.02)
    return dict(p=p, n=n, L=L, lines=lines, nt=nt)

def hull():
    B = 'hull'; f = Fr(B)
    blk(B, [[sx * 1.12, y, z] for sx in (-1, 1) for z, y in ((3.70, 1.16), (3.05, 0.45), (-3.45, 0.45), (-3.70, 0.80), (-3.70, 1.22), (3.70, 1.22))], G2)                 # tub between the tracks
    blk(B, [[sx * x, y, z] for sx in (-1, 1) for x, y, z in ((1.55, 1.22, 3.72), (1.55, 1.30, 3.72), (1.85, 1.22, 3.42), (1.85, 1.45, 3.42), (1.85, 1.80, 2.75), (1.85, 1.80, -3.72), (1.85, 1.22, -3.72))], G1, bev=0.02)
    box(f, (0, 1.865, -2.62), (3.3, 0.13, 2.0), G2, bev=0.03, **A)                                                         # raised engine deck
    for sx in (-1, 1):
        box(f, (sx * 0.82, 1.935, -2.75), (1.3, 0.02, 1.3), DARK, bev=0.004, **CLEAN)
        for k in range(10): box(f, (sx * 0.82, 1.95, -3.34 + 0.13 * k), (1.26, 0.012, 0.06), G2, bev=0.0, rot=(-28, 0, 0), **A)                # grille slats
        box(f, (sx * 1.45, 1.87, 0.2), (0.6, 0.14, 1.5), cam(), bev=0.02, **A); box(f, (sx * 1.45, 1.86, -1.3), (0.55, 0.12, 0.8), cam(), bev=0.02, **A)        # stowage bins on the track guards
        for k in range(8):                                                                                               # side skirt armour modules
            z0 = 3.38 - 0.77 * k; x0 = sx * 1.88; pl = [(z0, 1.62), (z0, 1.12), (z0 - 0.3, 0.78), (z0 - 0.75, 0.78), (z0 - 0.75, 1.62)] if k == 0 else [(z0, 1.62), (z0, 0.78), (z0 - 0.75, 0.78), (z0 - 0.75, 1.62)]
            blk(B, [[x0 + d, y, z] for d in (-0.035, 0.035) for z, y in pl], bev=0.008)
            bolts(f, [(x0 + sx * 0.035, y, z0 - dz) for y in (0.86, 1.54) for dz in (0.08, 0.67) if not (k == 0 and y < 1 and dz < 0.3)], (sx, 0, 0), r=0.022, h=0.012)
            box(f, (x0 + sx * 0.02, 1.66, z0 - 0.375), (0.05, 0.05, 0.12), STEEL, bev=0.01, metal=1)                       # hanger
        blk(B, [[sx * x, y, z] for x in (1.22, 1.85) for z, y in ((3.70, 1.22), (3.87, 1.11), (3.87, 1.06), (3.70, 1.14))], G2, bev=0.008)     # front mudguard
        box(f, (sx * XT, 0.98, -3.79), (0.64, 0.44, 0.03), RUBBER, bev=0.006, **CLEAN)                                     # mud flap
        # glacis: head lamps, tow eyes
        box(f, (sx * 1.12, 1.56, 3.26), (0.26, 0.11, 0.14), G2, bev=0.02, rot=(27, 0, 0), **A); box(f, (sx * 1.12, 1.545, 3.335), (0.18, 0.06, 0.02), L_WARM, bev=0.004, rot=(27, 0, 0), **GLOW(0.5))
        prism(f, (sx * 0.62, 0.98, 3.44), (1, 0, 0), 0.07, 0.05, STEEL, n=8, bev=0.01, metal=1)
        # rear: lamps, exhaust fans, side louvres, plates
        box(f, (sx * 1.50, 1.16, -3.735), (0.20, 0.07, 0.03), DARK, bev=0.006, **CLEAN); box(f, (sx * 1.545, 1.16, -3.752), (0.08, 0.05, 0.01), L_RED, bev=0.003, **GLOW(0.8)); box(f, (sx * 1.455, 1.16, -3.752), (0.08, 0.05, 0.01), L_AMB, bev=0.003, **GLOW(0.5))
        cyl(f, (sx * 0.86, 0.98, -3.69), (sx * 0.86, 0.98, -3.745), 0.19, STEEL, segs=20, bev=0.01, metal=1); cyl(f, (sx * 0.86, 0.98, -3.74), (sx * 0.86, 0.98, -3.752), 0.15, DARK, segs=18, bev=0.0, **CLEAN)
        box(f, (sx * 1.55, 1.50, -3.735), (0.5, 0.36, 0.03), DARK, bev=0.006, **CLEAN)
        for k in range(7): box(f, (sx * 1.55, 1.36 + 0.047 * k, -3.752), (0.46, 0.012, 0.035), G2, bev=0.0, rot=(35, 0, 0), **A)
        box(f, (sx * 0.34, 0.99, -3.715), (0.5, 0.30, 0.03), cam(), bev=0.01, **A)
    gl = lambda t, x, lift=0.03: np.array([x, 1.80 - 0.50 * t + 0.889 * lift, 2.75 + 0.97 * t + 0.458 * lift])                 # a point on the glacis (t = 0 deck edge, 1 nose)
    for t in (0.27, 0.73):                                                                                               # add-on plates bolted to the glacis
        for x in (-1.08, 0.0, 1.08):
            c = gl(t, x); box(f, c, (1.0, 0.04, 0.42), cam(), bev=0.008, rot=(27.3, 0, 0), **A)
            bolts(f, [gl(t + dt, x + dx, 0.05) for dt in (-0.16, 0.16) for dx in (-0.42, 0.42)], (0, 0.889, 0.458), r=0.022, h=0.012)
    box(f, (0.62, 1.83, 2.15), (0.62, 0.06, 0.52), G2, bev=0.02, **A)                                                      # driver's hatch and periscopes
    for dx in (-0.2, 0, 0.2): box(f, (0.62 + dx, 1.87, 2.47), (0.14, 0.07, 0.06), DARK, bev=0.008, **CLEAN)
    box(f, (0, 1.50, -3.735), (2.5, 0.42, 0.03), DARK, bev=0.006, **CLEAN)                                                  # rear louvre bank
    for k in range(9): box(f, (0, 1.33 + 0.043 * k, -3.752), (2.44, 0.012, 0.035), G2, bev=0.0, rot=(35, 0, 0), **A)
    for x in (-0.82, -0.41, 0, 0.41, 0.82): box(f, (x, 1.50, -3.758), (0.02, 0.42, 0.02), G1, bev=0.0, **A)
    box(f, (0, 1.76, -3.74), (0.5, 0.07, 0.06), G2, bev=0.012, **A); prism(f, (0, 0.80, -3.74), (0, 0, 1), 0.07, 0.08, STEEL, n=8, bev=0.01, metal=1); box(f, (0, 0.99, -3.73), (0.12, 0.12, 0.05), STEEL, bev=0.015, metal=1)

def turret():
    B = 'turret'; f = Fr(B); zc = TC[2]; P = lambda x, y, rz: [x, y, zc + rz]
    cyl(f, (0, 1.80, zc), (0, 1.95, zc), 1.12, DARK, segs=32, bev=0.01, **CLEAN)                                             # ring
    core = [(0.70, 2.62, 1.35), (1.22, 2.62, 0.55), (1.22, 2.62, -2.05), (0.95, 2.62, -2.35), (0.50, 2.46, 2.02), (0.50, 2.10, 2.02), (1.42, 2.28, 0.45), (1.42, 2.28, -2.15), (1.05, 2.28, -2.50), (0.48, 1.95, 1.70), (1.12, 1.95, 0.45), (1.12, 1.95, -2.20)]
    blk(B, [P(sx * x, y, rz) for sx in (-1, 1) for x, y, rz in core], G1, bev=0.02)
    for sx in (-1, 1):
        for k in range(4):                                                                                               # add-on armour modules along the sides
            rz = 0.12 - 0.62 * k; box(f, P(sx * 1.345, 2.45, rz), (0.05, 0.36, 0.58), cam(), bev=0.008, rot=(0, 0, sx * 30.5), **A)
            bolts(f, [P(sx * (1.375 - 0.59 * dy), 2.45 + dy, rz + dz) for dy in (-0.13, 0.13) for dz in (-0.23, 0.23)], (sx * 0.86, 0.51, 0), r=0.02, h=0.012)
            box(f, P(sx * 1.30, 2.11, rz), (0.05, 0.30, 0.58), cam(), bev=0.008, rot=(0, 0, sx * -42), **A)
        blk(B, [P(sx * x, y, rz) for x, y, rz in ((0.56, 2.50, 1.98), (0.56, 2.08, 1.98), (1.36, 2.30, 0.62), (1.18, 2.60, 0.66), (1.10, 1.98, 0.62), (0.60, 2.50, 1.90), (1.30, 2.30, 0.56))], cam(), bev=0.015)       # cheek wedge
        for j in range(6):                                                                                               # smoke launchers
            o = np.array(P(sx * 1.36, 2.50 + 0.085 * (j // 3), 0.05 + 0.11 * (j % 3))); d = np.array([sx * 0.80, 0.45, 0.40]); d /= np.linalg.norm(d)
            cyl(f, o, o + d * 0.22, 0.042, G2, segs=10, bev=0.006, **A); cyl(f, o + d * 0.215, o + d * 0.225, 0.032, DARK, segs=10, bev=0.0, **CLEAN)
        box(f, P(sx * 1.31, 2.52, 0.16), (0.10, 0.20, 0.36), G2, bev=0.02, **A)
        cyl(f, P(sx * (1.12 if sx < 0 else 0.6), 2.62, -2.2), P(sx * (1.12 if sx < 0 else 0.6), 2.70, -2.2), 0.05, G2, segs=10, bev=0.01, **A)                    # antenna bases and whips
        cyl(f, P(sx * (1.12 if sx < 0 else 0.6), 2.70, -2.2), P(sx * (1.12 if sx < 0 else 0.6), 3.75, -2.24), 0.008, DARK, segs=5, bev=0.0, **CLEAN)
    box(f, P(0, 2.635, -0.4), (1.9, 0.03, 2.6), G2, bev=0.008, **A)                                                          # roof plate
    # commander's cupola (right), loader's hatch (left), panoramic sight, gunner's sight
    prism(f, P(-0.50, 2.71, -0.45), (0, 1, 0), 0.36, 0.13, G1, n=8, bev=0.015, **A); cyl(f, P(-0.50, 2.775, -0.45), P(-0.50, 2.80, -0.45), 0.27, G2, segs=8, bev=0.01, **A)
    for t in np.arange(8) * np.pi / 4: box(f, P(-0.50 + 0.33 * np.sin(t), 2.72, -0.45 + 0.33 * np.cos(t)), (0.13, 0.06, 0.035), L_TEAL * 0.22, bev=0.004, rot=(0, np.degrees(t), 0), **GLOW(0.05))
    cyl(f, P(0.42, 2.65, -0.52), P(0.42, 2.69, -0.52), 0.30, G2, segs=20, bev=0.01, **A); box(f, P(0.42, 2.705, -0.42), (0.18, 0.03, 0.04), STEEL, bev=0.008, metal=1)
    cyl(f, P(0.48, 2.65, 0.22), P(0.48, 2.78, 0.22), 0.17, G1, segs=16, bev=0.012, **A); box(f, P(0.48, 2.88, 0.22), (0.26, 0.22, 0.24), G2, bev=0.03, **A); box(f, P(0.48, 2.89, 0.345), (0.16, 0.12, 0.012), L_TEAL * 0.25, bev=0.004, **GLOW(0.07))
    box(f, P(-0.80, 2.74, 0.78), (0.34, 0.22, 0.42), G1, bev=0.03, **A); box(f, P(-0.80, 2.75, 0.995), (0.22, 0.12, 0.012), L_TEAL * 0.25, bev=0.004, **GLOW(0.07)); box(f, P(-0.30, 2.69, 0.95), (0.30, 0.10, 0.36), G2, bev=0.02, **A)
    box(f, P(-0.72, 2.20, 1.42), (0.05, 0.14, 0.20), L_TEAL * 0.22, bev=0.004, rot=(0, -28, 0), **GLOW(0.05))                 # sight window in the right cheek
    for x, rz in ((0.95, -1.5), (-1.05, 0.2)): cyl(f, P(x, 2.65, rz), P(x, 2.69, rz), 0.035, L_GRN, segs=8, bev=0.004, **GLOW(0.7))
    box(f, P(0.55, 2.70, -1.55), (0.7, 0.12, 0.5), cam(), bev=0.02, **A); box(f, P(-0.2, 2.68, -1.95), (0.5, 0.08, 0.4), cam(), bev=0.02, **A)
    # rear basket
    yb, yt, r0, r1 = 2.02, 2.42, -2.50, -3.02; rail = lambda y: [P(x, y, rz) for x, rz in ((1.0, r0), (1.0, r1), (-1.0, r1), (-1.0, r0))]
    tube(f, rail(yt), 0.018, G2, segs=6, n=4, wear=0.3); tube(f, rail(yb), 0.018, G2, segs=6, n=4, wear=0.3); tube(f, rail((yb + yt) / 2), 0.012, G2, segs=6, n=4, wear=0.3)
    for x, rz in [(1.0, r0), (1.0, -2.76), (1.0, r1), (0.5, r1), (0, r1), (-0.5, r1), (-1.0, r1), (-1.0, -2.76), (-1.0, r0)]: cyl(f, P(x, yb, rz), P(x, yt, rz), 0.014, G2, segs=6, bev=0.0, **A)
    box(f, P(0, yb - 0.01, (r0 + r1) / 2), (2.0, 0.015, 0.52), DARK, bev=0.0, **CLEAN); box(f, P(0.45, 2.18, -2.78), (0.8, 0.28, 0.36), cam(), bev=0.03, **A); box(f, P(-0.55, 2.14, -2.76), (0.5, 0.2, 0.3), G2, bev=0.03, **A)

def gun():
    f = Fr('gun'); y = GP[1]; Z = lambda z: (0, y, z)
    box(f, (0, y, 1.92), (0.95, 0.56, 0.46), G2, bev=0.05, top=(0.8, 0.85), rot=(90, 0, 0), **A)                              # mantlet
    for z0, z1, r, col in ((2.0, 2.75, 0.135, G2), (2.75, 3.45, 0.10, G1), (3.45, 4.05, 0.13, G2), (4.05, MUZ - 0.12, 0.082, G1), (MUZ - 0.15, MUZ, 0.096, G2)): cyl(f, Z(z0), Z(z1), r, col, segs=20, bev=0.012, **A)
    for z in (2.75, 3.45, 4.05, 4.6): cyl(f, Z(z - 0.025), Z(z + 0.025), 0.142 if z < 4.3 else 0.092, STEEL, segs=20, bev=0.006, metal=1)
    cyl(f, Z(MUZ - 0.01), Z(MUZ + 0.004), 0.06, lin(0.01, 0.01, 0.01), segs=16, bev=0.0, **CLEAN); box(f, (0, y + 0.115, MUZ - 0.2), (0.06, 0.05, 0.10), G2, bev=0.01, **A)
    f = Fr('flash'); c = FLASH0                                                                                            # muzzle flash: parked inside the turret, moved to the muzzle for an instant
    for rot in ((0, 0, 0), (0, 0, 60), (0, 0, 120)): box(f, c, (0.75, 0.10, 0.9), L_FIRE, bev=0.0, rot=rot, top=(0.15, 0.3), **GLOW(1.0))
    f = Fr('rws'); o = lambda x, yy, z: (RP[0] + x, RP[1] + yy, RP[2] + z)                                                   # remote weapon station
    cyl(f, o(0, 0, 0), o(0, 0.16, 0), 0.17, G2, segs=14, bev=0.012, **A); box(f, o(0, 0.30, 0), (0.20, 0.28, 0.34), G1, bev=0.03, **A); box(f, o(0.18, 0.30, 0.02), (0.16, 0.20, 0.30), G2, bev=0.02, **A)
    box(f, o(-0.20, 0.33, 0.05), (0.16, 0.18, 0.22), G2, bev=0.02, **A); box(f, o(-0.20, 0.33, 0.165), (0.10, 0.10, 0.012), L_TEAL * 0.25, bev=0.003, **GLOW(0.07))
    cyl(f, o(0, 0.36, 0.15), o(0, 0.36, 0.62), 0.032, DARK, segs=10, bev=0.004, **CLEAN); cyl(f, o(0, 0.36, 0.62), o(0, 0.36, 1.12), 0.016, lin(0.05, 0.05, 0.05), segs=8, bev=0.0, metal=1)

SIDES = ('L', 'R'); GEAR = ['tb', 'tr', 'ts', 'tt', 'ti', 'tf', 'idler', 'sprocket'] + ['rw%d' % (i + 1) for i in range(7)]
H.NAMES = ['root', 'hull', 'turret', 'gun', 'rws', 'flash'] + [g + '.' + s for s in SIDES for g in GEAR]; H.PARENT = [-1, 0, 1, 2, 2, 3] + [0] * (2 * len(GEAR))
def head(g, sx):
    if g == 'ts' or g == 'sprocket': return [sx * XT, CS[1], CS[0]]
    if g == 'ti' or g == 'idler': return [sx * XT, CI[1], CI[0]]
    if g.startswith('rw'): return [sx * XT, WYR, ZR[int(g[2:]) - 1]]
    return [sx * XT, 0, 0]
H.HEAD = np.array([[0, 0, 0], [0, 1.0, 0], TC, GP, RP, FLASH0] + [head(g, sx) for sx in (1, -1) for g in GEAR], float)
INFO = {}
def build():
    PARTS.clear(); [g.clear() for g in H.GROUPS.values()]; INFO.update(running_gear()); hull(); turret(); gun()
    for p in PARTS: p['grp'] = 'hard'
    return PARTS
H.build = build

def clips():
    p = INFO['p']; K = 2 * INFO['nt']; V = 2.0; D = K * p; dur = D / V; ss = H.sstep; sin = np.sin; TAU = 2 * np.pi
    def q_axis(ax, deg):
        a = np.radians(deg) / 2; ax = np.asarray(ax, float); return np.array([*(ax / np.linalg.norm(ax) * np.sin(a)), np.cos(a)])
    def q_mul(a, b):
        ax, ay, az, aw = a; bx, by, bz, bw = b
        return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
    rx = lambda d: q_axis((1, 0, 0), d); ry = lambda d: q_axis((0, 1, 0), d); rz = lambda d: q_axis((0, 0, 1), d)
    turn = lambda r, m: round(D / (TAU * r) * m) * 360.0 / m / D           # degrees per metre of track travel, nudged so the wheel looks the same after one loop
    WR, WI, WS = turn(RW + 0.03, 8), turn(RI, 6), 360.0 / INFO['nt'] / p
    SHOW = np.array([0, 0, MUZ + 0.45]) - FLASH0 * [0, 0, 1]; snap = lambda fr: 0.0 if fr > 1 - 1e-6 else fr           # flash: from its parking place to the muzzle
    def gear(travel, R, T):
        fr = snap(travel / p - np.floor(travel / p))
        for sd in SIDES:
            for b, (tz, ty) in INFO['lines'].items(): T[b + '.' + sd] = np.array([0, ty, tz]) * fr * p
            R['ts.' + sd] = rx(np.degrees(fr * p / RS)); R['ti.' + sd] = rx(np.degrees(fr * p / RI)); R['sprocket.' + sd] = rx(travel * WS); R['idler.' + sd] = rx(travel * WI)
            for i in range(7): R['rw%d.%s' % (i + 1, sd)] = rx(travel * WR)
        return R, T
    def idle(t, d):
        w = TAU * t / d; return gear(0.0, {'hull': q_mul(rz(0.08 * sin(31 * w)), rx(0.04 * sin(23 * w))), 'turret': ry(7 * sin(w)), 'gun': rx(-2 - 2 * sin(w + 1)), 'rws': ry(30 * sin(2 * w + 0.5))}, {'hull': np.array([0, 0.002 * sin(37 * w), 0])})
    def drive(t, d, sgn=1.0):
        w = TAU * t / d; return gear(sgn * V * t, {'hull': q_mul(rx(0.35 * sin(3 * w)), rz(0.2 * sin(2 * w))), 'turret': ry(3 * sin(w)), 'gun': rx(-1.5 + 0.6 * sin(3 * w + 1)), 'rws': ry(12 * sin(w))}, {'hull': np.array([0, 0.012 * sin(3 * w + 0.7), 0])})
    def aim(t, d):
        a = ss(0.4, 2.6, t) * (1 - ss(4.6, 6.6, t)); e = ss(1.6, 3.0, t) * (1 - ss(4.2, 5.4, t)); return gear(0.0, {'turret': ry(62 * a), 'gun': rx(-13 * e), 'rws': ry(-40 * a + 20 * sin(1.3 * t))}, {'hull': np.zeros(3)})
    def fire(t, d):
        t0 = 0.7; k = ss(t0, t0 + 0.05, t) * (1 - ss(t0 + 0.08, t0 + 1.0, t)); rock = ss(t0, t0 + 0.12, t) * np.exp(-max(t - t0, 0) * 2.6) * np.cos(max(t - t0, 0) * 7.0); lit = t0 - 1e-9 <= t < t0 + 0.1 - 1e-9
        return gear(0.0, {'hull': rx(-1.6 * rock), 'gun': rx(-3.0), 'turret': ry(0.0), 'rws': ry(8 * sin(t))}, {'hull': np.array([0, 0.01 * rock, -0.05 * rock]), 'gun': np.array([0, 0, -0.42 * k]), 'flash': SHOW if lit else np.zeros(3)})
    BR = [k * p / V - e for k in range(1, K) for e in (1e-4, 0.0)]                 # a key just before and at every link snap, so no frame lands in between
    return [('Idle', idle, 6.0, dict(loop=True)), ('Drive', drive, dur, dict(loop=True, cyclic=True, speed=V, breaks=BR)), ('Reverse', lambda t, d: drive(t, d, -1.0), dur, dict(loop=True, cyclic=True, speed=-V, breaks=BR)),
            ('Traverse and Aim', aim, 7.0, dict(loop=False)), ('Fire', fire, 3.0, dict(loop=False, breaks=[0.7 - 1e-4, 0.7, 0.8 - 1e-4, 0.8]))]

if __name__ == '__main__':
    class Lazy(list):                       # the clip list needs the track's link length, known only after build()
        def __iter__(self): return iter(clips())
        def __bool__(self): return True
    H.export(out_name='tank', js_key='TANK', generator='tank-builder', mesh_name='Tank', out_dir='/home/claude/tank/', clips=Lazy(),
             mats={'hard': {'name': 'Armour, tracks and lights', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.55}, 'extras': {'procedural': 'mech', 'matScale': 1.0}}})
    from px_patch import patch
    patch('/home/claude/tank/tank.js', 0, '/home/claude/ptool/out_rivets', tile=1.4, depth_m=0.02, normal=0.6, contrast=0.3, label='Riveted steel')
    print('track: %d links a side, link %.4f m, path %.2f m; sprocket %d teeth' % (INFO['n'], INFO['p'], INFO['L'], INFO['nt']), file=sys.stderr)
