"""Six hand props, each modelled by hand against the user's reference pictures and exported as its own model:
  arming sword, winged rune sword, crystal staff, druid staff, energy rifle, energy sword.
Smooth parts are lofts (blade sections along the length, limbs along a smooth path, lathes); hard parts are
chamfered convex blocks (mech_model). Glowing runes, gems and crystals are separate lit pieces. Leather and bark
come from the Parallax Texture Generator (px_patch, tri-planar with parallax); the rifle gets its Sci-fi panels.
Export, occlusion bake and GLB writing come from build_hypercar.export().
   python3 build_props.py [name ...]"""
import sys
import numpy as np
from scipy.interpolate import PchipInterpolator
sys.path.insert(0, '/home/claude/hyper'); sys.path.insert(0, '/home/claude/mech'); sys.path.insert(0, '/home/claude/ptool')
import build_hypercar as H
from build_hypercar import P, sstep, sp, loft, sheet, bar
from mech_model import lin, PARTS, Fr, emit, box, cyl, tube
from px_patch import patch

OUT = '/home/claude/props/'; B = 'weapon'; PX = '/home/claude/ptool/out_'
H.GROUPS.clear(); H.GROUPS.update({k: [] for k in ('steel', 'hilt', 'gold', 'leather', 'wood', 'iron', 'glass')})
STEEL = lin(0.80, 0.81, 0.83); HILT = lin(0.62, 0.63, 0.65); SILVER = lin(0.74, 0.76, 0.80); GOLD = lin(0.86, 0.67, 0.30); LEATHER = lin(0.28, 0.135, 0.09); DKLEATHER = lin(0.17, 0.085, 0.06)
WOOD = lin(0.43, 0.27, 0.17); BARK = lin(0.33, 0.26, 0.19); IRON = lin(0.30, 0.30, 0.32); TEAL = lin(0.20, 0.36, 0.38); GUN = lin(0.17, 0.18, 0.20); BONE = lin(0.43, 0.30, 0.20)
L_CYAN = np.array([0.15, 0.85, 1.0]); L_ICE = np.array([0.2, 0.72, 1.0]); L_FIRE = np.array([0.5, 0.95, 1.0])
def GLOW(g): return dict(glow=g, wear=0.0, tint=0.0)
def put(grp, n=1):
    for p in PARTS[-n:]: p['grp'] = grp
sys.path.insert(0, '/home/claude/fxbake'); import fx_material
GLASS = fx_material.mat('Crystal glass', 'plasma_lightning', tile=0.12, glow=1.6, tint=(0.35, 0.8, 1.0), colour=False, base={'baseColorFactor': [0.55, 0.85, 1.0, 0.22], 'roughnessFactor': 0.04},
                        alphaMode='BLEND', doubleSided=True, extensions={'KHR_materials_transmission': {'transmissionFactor': 0.85}}, extras={'glass': {'tint': [0.6, 0.9, 1.0]}})   # see-through, FX Lab plasma lightning as its glow map
MATS = {'steel': {'name': 'Polished steel', 'pbrMetallicRoughness': {'metallicFactor': 1.0, 'roughnessFactor': 0.26}}, 'hilt': {'name': 'Satin steel', 'pbrMetallicRoughness': {'metallicFactor': 1.0, 'roughnessFactor': 0.42}},
        'gold': {'name': 'Gold', 'pbrMetallicRoughness': {'metallicFactor': 1.0, 'roughnessFactor': 0.32}}, 'leather': {'name': 'Leather', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.62}},
        'wood': {'name': 'Wood', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.72}}, 'iron': {'name': 'Iron', 'pbrMetallicRoughness': {'metallicFactor': 1.0, 'roughnessFactor': 0.55}},
        'glass': GLASS,
        'hard': {'name': 'Lit pieces and hardware', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.5}, 'extras': {'procedural': 'mech', 'matScale': 6.0}}}

# ------------------------------------------------------------------ tools
def spine(pts, n):
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; t = np.linspace(0, d[-1], n)
    return np.stack([PchipInterpolator(d, pts[:, k])(t) for k in range(3)], 1) if len(pts) > 2 else pts[0] + (pts[1] - pts[0]) * (t / d[-1])[:, None]
def limb(group, pts, rad, col, n=40, seg=12, ell=1.0, knots=0.0, seed=0):
    """A round or oval limb along a smooth path through pts; rad is one radius or one per point; knots makes it lumpy like wood."""
    pc = np.asarray(pts, float); C = spine(pc, n); dc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pc, axis=0), axis=1))]
    r = np.interp(np.linspace(0, dc[-1], n), dc, np.broadcast_to(np.asarray(rad, float), (len(pc),)))
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); u = np.cross(T[0], [0, 0, 1.0])
    if np.linalg.norm(u) < 1e-6: u = np.cross(T[0], [1.0, 0, 0])
    th = np.arange(seg) * 2 * np.pi / seg; ph = np.random.default_rng(seed).uniform(0, 6.28, 3); rings = []
    for i in range(n):
        u = u - (u @ T[i]) * T[i]; u /= np.linalg.norm(u); v = np.cross(T[i], u); s = i / n
        k = (1.0 + knots * (0.5 * np.sin(3 * th + ph[0] + 9 * s) + 0.4 * np.sin(5 * th + ph[1] - 14 * s) + 0.5 * np.sin(31 * s + ph[2]))) if knots else np.ones(seg)
        rings.append(C[i] + (r[i] * k * np.cos(th))[:, None] * u + (r[i] * ell * k * np.sin(th))[:, None] * v)
    loft(group, B, rings, col)
def lathe_y(group, prof, col, n=28, c=(0.0, 0.0)):
    prof = np.asarray(prof, float); loft(group, B, [np.stack([c[0] + prof[:, 0] * np.cos(a), prof[:, 1], c[1] + prof[:, 0] * np.sin(a)], 1) for a in np.arange(n) * 2 * np.pi / n], col, closed=True)
def lathe_z(group, prof, c, col, n=32):
    prof = np.asarray(prof, float); loft(group, B, [np.stack([c[0] + prof[:, 0] * np.cos(a), c[1] + prof[:, 0] * np.sin(a), c[2] + prof[:, 1]], 1) for a in np.arange(n) * 2 * np.pi / n], col, closed=True)
def ring_y(group, y, r, col, w=0.005, t=0.003, c=(0.0, 0.0)): lathe_y(group, [(r - 0.001, y - w), (r + t, y - w * 0.65), (r + t, y + w * 0.65), (r - 0.001, y + w)], col, 24, c)
def helix(rx, rz, y0, y1, turns, ph=0.0, cen=lambda y: (0.0, 0.0)):
    out = []
    for s in np.linspace(0, 1, int(abs(turns) * 18) + 2):
        y = y0 + (y1 - y0) * s; a = ph + 2 * np.pi * turns * s; cx, cz = cen(y); out.append([cx + rx(y) * np.cos(a), y, cz + rz(y) * np.sin(a)])
    return out
def blade(y0, L, wf, tf, fuller, pz=1.15, n=64, m=12, col=STEEL):
    """Double-edged blade: lens section with crisp edges and a fuller (end as a share of the length, half width, depth)."""
    fu, fw, fd = fuller; rings = []
    for s in np.linspace(0, 1, n):
        u = 1 - (1 - s) ** 1.7; w = max(float(wf(u)), 0.0005); t = float(tf(u)) * min(1.0, w / 0.008 + 0.15); x = w * np.sin(np.linspace(-np.pi / 2, np.pi / 2, m)); ax = np.abs(x)
        z = t * (1 - (ax / w) ** pz) - fd * (1 - sstep(fu - 0.05, fu, u)) * (1 - sstep(0.55 * fw, fw, ax)); z = np.maximum(z, 0.00025 * (ax < w * 0.999)); y = np.full(m, y0 + L * u)
        rings.append(np.vstack([np.stack([x, y, z], 1), np.stack([x[::-1], y, -z[::-1]], 1)]))
    loft('steel', B, rings, col)
def feather(root, ang, Lf, wd, col, grp, zoff=0.0, th=0.0035, sx=1):
    a = np.radians(ang); ca, sa = np.cos(a), np.sin(a); poly = [(0, 0.12), (0.3, 0.5), (0.72, 0.42), (1.0, 0.0), (0.72, -0.32), (0.3, -0.42), (0, -0.12)]
    emit(Fr(B), [[root[0] + sx * (Lf * px * ca - wd * py * sa), root[1] + Lf * px * sa + wd * py * ca, root[2] + zoff + dz] for px, py in poly for dz in (-th / 2, th / 2)], col, 0.0007, wear=0.0, tint=0.04); put(grp)
def wing(root, sx, a0, a1, L0, L1, nf=6, col=SILVER, grp='steel'):
    for k in range(nf):
        f = k / (nf - 1); feather(root, a0 + (a1 - a0) * f, L0 + (L1 - L0) * f, 0.024, col, grp, 0.0016 * (k % 2 * 2 - 1), sx=sx)
    for k in range(nf - 2):
        f = (k + 0.5) / (nf - 2)
        for zo in (0.0045, -0.0045): feather(root, a0 + (a1 - a0) * f, 0.55 * (L0 + (L1 - L0) * f), 0.02, col * 0.92, grp, zo, sx=sx)
def gem(c, r, up, dn, n=6, col=L_CYAN, glow=0.8, axis='y', sq=1.0, waist=0.0):
    c = np.asarray(c, float); th = np.arange(n) * 2 * np.pi / n
    if axis == 'y': pts = [c + [r * np.cos(t), dy, r * sq * np.sin(t)] for t in th for dy in ((waist, -waist) if waist else (0.0,))] + [c + [0, up, 0], c - [0, dn, 0]]
    else: pts = [c + [r * np.cos(t), r * sq * np.sin(t), 0] for t in th] + [c + [0, 0, up], c - [0, 0, dn]]
    emit(Fr(B), pts, col, 0.0, wear=0.0, tint=0.0, glow=glow)
def orb(c, r, sq=0.6, col=L_CYAN, glow=0.8):
    i = np.arange(48) + 0.5; ph = np.arccos(1 - 2 * i / 48); th = np.pi * (1 + 5 ** 0.5) * i
    emit(Fr(B), np.asarray(c, float) + r * np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), sq * np.cos(ph)], 1), col, 0.0, wear=0.0, tint=0.0, glow=glow)
GLY = [[((.3, 0), (.3, 1)), ((.3, .55), (.8, .8)), ((.3, .85), (.8, 1.0))], [((.5, 0), (.9, .5)), ((.9, .5), (.5, 1)), ((.5, 1), (.1, .5)), ((.1, .5), (.5, 0))], [((.25, 0), (.25, 1)), ((.25, 1), (.75, .75)), ((.75, .75), (.25, .5)), ((.25, .5), (.8, 0))],
       [((.75, 1), (.25, .5)), ((.25, .5), (.75, 0))], [((.15, 0), (.85, 1)), ((.15, 1), (.85, 0))], [((.15, 0), (.15, 1)), ((.85, 0), (.85, 1)), ((.15, 1), (.85, .45)), ((.85, 1), (.15, .45))],
       [((.5, 0), (.5, 1)), ((.5, 1), (.15, .6)), ((.5, 1), (.85, .6))], [((.5, 1), (.85, .65)), ((.85, .65), (.15, 0)), ((.5, 1), (.15, .65)), ((.15, .65), (.85, 0))]]
def glyphs(n, seq, size, at, side_x=False, col=L_CYAN):
    """n rune-like marks; at(k, gx, gy) gives the 3-D point of glyph k at glyph coordinates (0..1, 0..1)."""
    for k in range(n):
        for (x0, y0), (x1, y1) in GLY[seq[k % len(seq)]]:
            a = np.asarray(at(k, x0, y0), float); b = np.asarray(at(k, x1, y1), float); w, h = (0.0009, size * 0.11) if side_x else (size * 0.11, 0.0009); bar(B, a, b, w, h, col, bev=0.0, **GLOW(1.0))
def round_runes(ys, size, seq, R, cen=lambda y: (0.0, 0.0), sides=(1, -1)):
    for sd in sides:
        def at(k, gx, gy, sd=sd):
            y = ys[k] + (gy - 0.5) * size; dx = sd * (gx - 0.5) * size * 0.62; cx, cz = cen(y); return [cx + dx, y, cz + sd * (np.sqrt(max(R(y) ** 2 - dx * dx, 1e-8)) + 0.0009)]
        glyphs(len(ys), seq[::sd], size, at)
def ring_pommel(yp, r=0.034):
    lathe_z('hilt', [(r - 0.012, 0.009), (r, 0.0075), (r + 0.004, 0), (r, -0.0075), (r - 0.012, -0.009), (r - 0.014, 0)], (0, yp, 0), SILVER); lathe_z('gold', [(r - 0.015, 0.0105), (r - 0.011, 0.011), (r - 0.011, -0.011), (r - 0.015, -0.0105)], (0, yp, 0), GOLD, 24)
    for a in (0, 90, 180, 270):
        ar = np.radians(a); box(Fr(B), (r * np.cos(ar), yp + r * np.sin(ar), 0), (0.016, 0.013, 0.021), SILVER, bev=0.003, rot=(0, 0, a), wear=0.0, tint=0.03); put('hilt')
    orb((0, yp, 0), r - 0.013, 0.62, L_CYAN, 0.75)
def cord_grip(y0, y1, r0, rm, r1, ell, turns, collars=True):
    gr = P([y0, (y0 + y1) / 2, y1], [r0, rm, r1]); limb('leather', [(0, y0, 0), (0, (y0 + y1) / 2, 0), (0, y1, 0)], [r0, rm, r1], LEATHER, n=24, seg=20, ell=ell)
    for sg in (1, -1): limb('gold', helix(lambda y: gr(y) + 0.0009, lambda y: ell * gr(y) + 0.0009, y0 + 0.004, y1 - 0.004, sg * turns), 0.0011, GOLD, n=int(turns * 20), seg=5)
    if collars: ring_y('gold', y0, rm + 0.001, GOLD, 0.006, 0.003); ring_y('gold', y1, rm + 0.001, GOLD, 0.006, 0.003)
    return gr

# ------------------------------------------------------------------ 1. arming sword
def arming_sword():
    yp, g0, g1, YG, L = 0.088, 0.122, 0.253, 0.263, 0.76
    blade(YG - 0.004, L, P([0, 0.4, 0.78, 0.9, 0.96, 1.0], [0.0335, 0.0318, 0.0295, 0.0225, 0.0135, 0.0005]), lambda u: 0.0026 - 0.0014 * u, (0.74, 0.0075, 0.0011))
    t = np.arange(16) * 2 * np.pi / 16; rings = []
    for x in np.linspace(-0.122, 0.122, 41):                                        # cross guard: arms sweep toward the blade and flare at the ends
        a = abs(x) / 0.122; ya = YG + 0.011 * a ** 2.2; hh = 0.0075 + 0.005 * np.exp(-(x / 0.02) ** 2) + 0.0045 * a ** 3; dd = 0.0105 * (1 - 0.4 * a * a)
        rings.append(np.stack([np.full(16, x), ya + hh * sp(np.sin(t), 4), dd * sp(np.cos(t), 4)], 1))
    loft('hilt', B, rings, HILT)
    gr = P([g0, (g0 + g1) / 2, g1], [0.0178, 0.0205, 0.0188]); limb('leather', [(0, g0, 0), (0, (g0 + g1) / 2, 0), (0, g1, 0)], [0.0178, 0.0205, 0.0188], LEATHER, n=22, seg=20, ell=0.74)
    limb('gold', helix(lambda y: gr(y) + 0.0007, lambda y: 0.74 * gr(y) + 0.0007, g0 + 0.004, g1 - 0.004, 9), 0.0008, GOLD, n=170, seg=5)                      # wire wrap
    lathe_z('hilt', [(0, .020), (.017, .020), (.019, .0165), (.030, .0155), (.0365, .011), (.0365, -.011), (.030, -.0155), (.019, -.0165), (.017, -.020), (0, -.020)], (0, yp, 0), HILT)   # wheel pommel
    R = 0.0165; sheet('gold', B, [[(r * np.cos(f), yp + r * np.sin(f), 0.0203 + 0.0015 * (1 - (r / R) ** 2) + 0.0006 * np.cos(8 * f) * np.sin(np.pi * r / R) ** 2) for f in np.linspace(0, 2 * np.pi, 41)] for r in np.linspace(0, R, 9)], GOLD, hint=(0, 0, 1))
    cyl(Fr(B), (0, yp - 0.035, 0), (0, yp - 0.043, 0), 0.006, HILT, segs=10, bev=0.001, wear=0.0); put('hilt')
    return 0.19

# ------------------------------------------------------------------ 2. winged rune sword
def rune_sword():
    yp, g0, g1, YG, L = 0.085, 0.135, 0.325, 0.345, 0.80; tf = lambda u: 0.0035 - 0.0018 * u
    blade(YG, L, P([0, 0.03, 0.07, 0.15, 0.5, 0.82, 0.93, 1.0], [0.046, 0.046, 0.034, 0.036, 0.0345, 0.030, 0.018, 0.0005]), tf, (0.78, 0.008, 0.0016), pz=1.0)
    for sd in (1, -1):                                                              # runes in the fuller, both faces
        glyphs(11, [0, 1, 2, 3, 5, 7, 4, 6, 1, 2, 7][::sd], 0.02, lambda k, gx, gy, sd=sd: [sd * (gx - 0.5) * 0.0125, YG + L * (0.205 + 0.034 * k) + (gy - 0.5) * 0.02, sd * (tf(0.2 + 0.034 * k) - 0.0016 + 0.0007)])
        for sx in (1, -1):                                                          # gold filigree curls at the blade's base
            limb('gold', [[sx * (0.017 + ro * np.cos(a)), YG + 0.085 + ro * np.sin(a), sd * 0.0042] for a, ro in zip(np.linspace(-1.6, 5.5, 22), np.linspace(0.014, 0.003, 22))], 0.0012, GOLD, n=44, seg=5)
    f = Fr(B); emit(f, [[x, YG + y, z] for x, y, z in ((0, .036, .006), (0, .036, -.006), (.03, .01, .006), (.03, .01, -.006), (-.03, .01, .006), (-.03, .01, -.006), (0, -.036, .005), (0, -.036, -.005), (0, 0, .016), (0, 0, -.016))], SILVER, 0.0015, wear=0.0, tint=0.02); put('hilt')
    gem((0, YG + 0.004, 0.0135), 0.008, 0.0045, 0.002, 4, axis='z', sq=1.7)           # diamond gem on the front
    for sx in (1, -1):
        limb('gold', [(sx * 0.018, YG + 0.012, 0), (sx * 0.06, YG + 0.02, 0), (sx * 0.10, YG + 0.048, 0), (sx * 0.119, YG + 0.088, 0)], [0.008, 0.0065, 0.004, 0.0012], GOLD, n=30, seg=10, ell=0.6)
        wing((sx * 0.034, YG + 0.004, 0), sx, -14, 40, 0.085, 0.14)
    cord_grip(g0, g1, 0.016, 0.0178, 0.016, 0.8, 5); ring_pommel(yp)
    limb('hilt', [(0, yp + 0.03, 0), (0, g0 - 0.004, 0)], [0.011, 0.014], SILVER, n=6, seg=14)
    return 0.23

# ------------------------------------------------------------------ 3. crystal staff
def crystal_staff():
    yp = 0.085; ring_pommel(yp); limb('hilt', [(0, yp + 0.03, 0), (0, 0.15, 0)], [0.012, 0.019], SILVER, n=8, seg=16)
    cord_grip(0.16, 0.46, 0.018, 0.019, 0.018, 1.0, 7, collars=False)
    lathe_y('hilt', [(0.017, 0.455), (0.025, 0.462), (0.027, 0.475), (0.022, 0.492), (0.026, 0.505), (0.024, 0.522), (0.017, 0.528)], SILVER); ring_y('gold', 0.458, 0.024, GOLD, 0.004, 0.003); ring_y('gold', 0.524, 0.021, GOLD, 0.004, 0.003); ring_y('gold', 0.155, 0.019, GOLD, 0.005, 0.003)
    R = P([0.5, 0.9, 1.31], [0.0195, 0.0185, 0.017]); limb('wood', [(0, 0.50, 0), (0, 0.9, 0), (0, 1.31, 0)], [0.0195, 0.0185, 0.017], WOOD, n=40, seg=18)
    for y0, y1, ph in ((0.60, 0.74, 0.3), (1.02, 1.14, 2.0)):                         # silver bands winding round the shaft
        limb('hilt', helix(lambda y: R(y) + 0.0016, lambda y: R(y) + 0.0016, y0, y1, 1.3, ph), 0.0042, SILVER, n=60, seg=8, ell=0.45)
    round_runes([0.80 + 0.03 * k for k in range(7)], 0.022, [2, 5, 0, 6, 3, 1, 7], R)
    lathe_y('hilt', [(0.016, 1.295), (0.024, 1.30), (0.022, 1.325), (0.03, 1.36), (0.034, 1.385), (0.026, 1.39), (0.016, 1.36)], SILVER); ring_y('gold', 1.33, 0.0225, GOLD, 0.004, 0.003)
    gem((0, 1.50, 0), 0.043, 0.135, 0.105, 6, L_ICE, 0.45, waist=0.028); PARTS[-1]['grp'] = 'glass'   # the crystal (glass), then the silver tendrils that hold it
    for k in range(4):
        a0 = k * np.pi / 2 + 0.4; limb('hilt', [[ro * np.cos(a0 + 1.6 * s * np.pi), 1.385 + 0.225 * s, ro * np.sin(a0 + 1.6 * s * np.pi)] for s, ro in zip(np.linspace(0, 1, 16), 0.03 + 0.024 * np.sin(np.linspace(0.15, 2.85, 16)))], [0.0055] * 8 + [0.0045] * 5 + [0.003, 0.002, 0.0012], SILVER, n=44, seg=8)
    for sx in (1, -1):
        wing((sx * 0.028, 1.385, 0), sx, 8, 62, 0.085, 0.125)
        limb('gold', [(sx * 0.018, 1.37, 0), (sx * 0.05, 1.40, 0), (sx * 0.088, 1.455, 0), (sx * 0.08, 1.53, 0)], [0.007, 0.006, 0.004, 0.0012], GOLD, n=30, seg=10, ell=0.6)
        limb('hilt', [[sx * (0.036 + ro * np.cos(a)), 1.335 + ro * np.sin(a), 0] for a, ro in zip(np.linspace(1.2, 6.6, 20), np.linspace(0.016, 0.004, 20))], [0.004] * 14 + [0.003, 0.0025, 0.002, 0.0016, 0.0013, 0.001], SILVER, n=40, seg=6)
    gem((0, 1.352, 0.03), 0.007, 0.004, 0.002, 4, axis='z', sq=1.7)
    return 0.80

# ------------------------------------------------------------------ 4. druid staff
def druid_staff():
    YS = [0.04, 0.07, 0.11, 0.25, 0.5, 0.75, 0.98, 1.15, 1.27]; cx = P(YS, [0, 0.002, 0.004, 0.012, -0.008, 0.014, -0.012, 0.006, 0.0]); cz = P(YS, [0, 0, 0.001, 0.004, -0.006, 0.005, 0.0, 0.004, 0.0]); R = P(YS, [0.024, 0.031, 0.0235, 0.021, 0.0225, 0.02, 0.022, 0.0205, 0.02])
    cen = lambda y: (float(cx(y)), float(cz(y))); limb('wood', [(cx(y), y, cz(y)) for y in YS], [float(R(y)) for y in YS], BARK, n=120, seg=14, knots=0.10, seed=3)
    for y in (0.14, 0.47, 0.66, 0.90, 1.10, 1.145):                                   # iron bands with rivets
        r = float(R(y)); c = cen(y); lathe_y('iron', [(r + 0.002, y - 0.017), (r + 0.006, y - 0.015), (r + 0.006, y + 0.015), (r + 0.002, y + 0.017), (r - 0.003, y)], IRON, 20, c)
        for a in np.arange(6) * np.pi / 3:
            d = np.array([np.cos(a), 0, np.sin(a)]); p = np.array([c[0], y, c[1]]) + d * (r + 0.0055); cyl(Fr(B), p, p + d * 0.0035, 0.0035, IRON, segs=6, bev=0.0008, wear=0.0); put('iron')
    limb('leather', [(cx(y), y, cz(y)) for y in (0.485, 0.565, 0.645)], [float(R(y)) + 0.0022 for y in (0.485, 0.565, 0.645)], LEATHER, n=16, seg=16)                 # leather wrap and crossing straps
    for sg in (1, -1): limb('leather', helix(lambda y: R(y) + 0.0036, lambda y: R(y) + 0.0036, 0.49, 0.64, sg * 3.0, 0.7, cen), 0.0032, DKLEATHER, n=110, seg=6, ell=1.0)
    tw = lambda s, ph: [0.012 * np.cos(ph + 2.5 * np.pi * s), 1.24 + 0.18 * s, 0.012 * np.sin(ph + 2.5 * np.pi * s)]; A = [tw(s, 0.3) for s in np.linspace(0, 1, 8)]; Bs = [tw(s, 0.3 + np.pi) for s in np.linspace(0, 1, 8)]
    spiral = [[0.032 + ro * np.cos(a), 1.50 + ro * np.sin(a), 0.006 * np.sin(a)] for a, ro in zip(np.radians(np.linspace(-150, 330, 18)), np.linspace(0.07, 0.013, 18))]
    limb('wood', A + spiral, [0.0135] * 8 + list(np.linspace(0.0125, 0.0042, 18)), BARK, n=110, seg=10, knots=0.08, seed=5)                                             # strand that curls into the crook
    limb('wood', Bs + [(-0.032, 1.47, 0.004), (-0.06, 1.54, -0.003), (-0.055, 1.62, 0.004), (-0.036, 1.70, 0), (-0.03, 1.745, -0.004)], [0.0135] * 8 + [0.0125, 0.011, 0.0085, 0.005, 0.0022], BARK, n=90, seg=10, knots=0.08, seed=6)   # strand that becomes the antler
    for pts, rad in (([(-0.06, 1.54, 0), (-0.10, 1.57, 0.006), (-0.126, 1.63, 0), (-0.12, 1.665, -0.004)], [0.0075, 0.006, 0.004, 0.0018]), ([(-0.055, 1.62, 0), (-0.085, 1.66, -0.005), (-0.09, 1.705, 0)], [0.0055, 0.004, 0.0015]),
                     ([(0.088, 1.465, 0), (0.12, 1.50, 0.005), (0.137, 1.56, 0), (0.127, 1.60, -0.004)], [0.0065, 0.005, 0.0035, 0.0015]), ([(0.02, 1.57, 0), (0.0, 1.61, 0.006), (0.006, 1.65, 0)], [0.005, 0.0035, 0.0014])):
        limb('wood', pts, rad, BARK, n=26, seg=8, knots=0.06, seed=len(pts))
    round_runes([0.76, 0.84, 1.00, 1.205, 1.33], 0.026, [1, 4, 2, 7, 0], R, cen, sides=(1,)); round_runes([0.80, 1.02], 0.026, [3, 6], R, cen, sides=(-1,))
    ys = np.arange(0.69, 1.40, 0.018); vx = 0.007 * np.sin(11 * ys) + 0.003 * np.sin(29 * ys)                                                                           # glowing vein down the front
    for i in range(len(ys) - 1):
        if any(abs(ys[i] - q) < 0.028 for q in (0.76, 0.84, 1.00, 1.205, 1.33, 0.90, 1.10, 1.145)): continue
        pt = lambda j: [cx(ys[j]) + vx[j], ys[j], cz(ys[j]) + np.sqrt(R(ys[j]) ** 2 - vx[j] ** 2) + 0.0026]; bar(B, pt(i), pt(i + 1), 0.0022, 0.0009, L_CYAN, bev=0.0, **GLOW(0.9))
    return 0.85

# ------------------------------------------------------------------ 5. energy rifle: lofted surfaces measured off the drawing, in rifle_model.py
def rifle():
    import rifle_model; return rifle_model.rifle(sys.modules[__name__])
def rifle_blocks():                                                                    # first, boxy pass (chamfered blocks), kept for reference
    f = Fr(B); A = dict(wear=0.35); M1 = dict(metal=1.0, wear=0.25)
    pl = lambda poly, xh, col, bone=B, bev=0.003, **kw: emit(Fr(bone), [[sx * xh, y, z] for sx in (-1, 1) for z, y in poly], col, bev, **kw)
    box(f, (0, 0, 0.488), (0.04, 0.056, 0.074), GUN, bev=0.008, **M1); box(f, (0, 0, 0.49), (0.043, 0.012, 0.05), L_CYAN, bev=0.002, **GLOW(0.9)); cyl(f, (0, 0, 0.52), (0, 0, 0.527), 0.012, lin(0.02, 0.02, 0.02), segs=12, bev=0.0, wear=0.0)
    cyl(f, (0, 0, 0.455), (0, 0, 0.20), 0.014, GUN, segs=16, bev=0.002, **M1)
    for sx in (-1, 1): box(f, (sx * 0.0145, 0, 0.32), (0.003, 0.006, 0.13), L_CYAN, bev=0.0, **GLOW(0.9))
    for k in range(5): box(f, (0, 0, 0.245 - 0.016 * k), (0.034, 0.026, 0.005), L_CYAN, bev=0.0, **GLOW(0.8))
    for z in (0.43, 0.395): cyl(f, (0, 0, z - 0.006), (0, 0, z + 0.006), 0.018, GUN, segs=14, bev=0.002, **M1)
    box(f, (0, 0, 0.165), (0.046, 0.052, 0.15), GUN, bev=0.008, **M1)
    pl([(0.23, 0.027), (0.23, 0.05), (0.38, 0.062), (0.455, 0.05), (0.45, 0.042), (0.36, 0.04)], 0.008, TEAL, 'prongU', **A); pl([(0.40, 0.056), (0.428, 0.078), (0.447, 0.054)], 0.006, GUN, 'prongU', bev=0.002, **M1); pl([(0.30, 0.052), (0.325, 0.072), (0.345, 0.056)], 0.006, GUN, 'prongU', bev=0.002, **M1)
    pl([(0.14, -0.027), (0.14, -0.046), (0.30, -0.04), (0.42, -0.03), (0.425, -0.024), (0.30, -0.026)], 0.008, TEAL, 'prongL', **A)
    for k in range(4): pl([(0.20 + 0.05 * k, -0.04), (0.215 + 0.05 * k, -0.055), (0.232 + 0.05 * k, -0.038)], 0.005, GUN, 'prongL', bev=0.0015, **M1)
    pl([(0.225, 0.05), (0.0, 0.066), (-0.012, 0.045), (0.20, 0.03)], 0.012, BONE, wear=0.15); pl([(0.19, 0.056), (0.02, 0.078), (0.0, 0.062)], 0.006, BONE, wear=0.15)
    pl([(0.17, -0.03), (0.17, -0.052), (-0.03, -0.064), (-0.03, -0.03)], 0.021, BONE, wear=0.15)
    for k in range(6): box(f, (0, -0.045, 0.145 - 0.03 * k), (0.045, 0.02, 0.006), lin(0.3, 0.2, 0.13), bev=0.002, rot=(-12, 0, 0), wear=0.1)
    pl([(0.02, 0.062), (-0.26, 0.055), (-0.29, 0.02), (-0.29, -0.045), (-0.05, -0.058), (0.02, -0.04)], 0.024, TEAL, bev=0.005, **A)                                    # receiver
    box(f, (0, 0.008, -0.09), (0.052, 0.058, 0.09), L_CYAN * 0.8, bev=0.004, **GLOW(0.5))                                                                             # energy core window
    for sx in (-1, 1):
        for cy, cz, sy, sz in ((0.041, -0.09, 0.008, 0.106), (-0.025, -0.09, 0.008, 0.106), (0.008, -0.04, 0.074, 0.008), (0.008, -0.14, 0.074, 0.008)): box(f, (sx * 0.0262, cy, cz), (0.006, sy, sz), GUN, bev=0.002, **M1)
        glyphs(9, [5, 2, 4, 0, 7, 3, 1, 6, 2][::sx], 0.012, lambda k, gx, gy, sx=sx: [sx * 0.0252, -0.041 + (gy - 0.5) * 0.012, -0.045 - 0.0165 * k + sx * (gx - 0.5) * 0.0078], side_x=True)
        glyphs(5, [1, 7, 4, 2, 6][::sx], 0.012, lambda k, gx, gy, sx=sx: [sx * 0.0192, 0.0 + (gy - 0.5) * 0.012, -0.36 - 0.017 * k + sx * (gx - 0.5) * 0.0078], side_x=True)
        bar(B, (sx * 0.0255, 0.03, -0.20), (sx * 0.0255, 0.03, -0.27), 0.004, 0.012, GUN, **M1)
    box(Fr('mag'), (0, -0.076, -0.058), (0.03, 0.05, 0.07), GUN, bev=0.005, rot=(6, 0, 0), **M1); box(Fr('mag'), (0, -0.104, -0.061), (0.034, 0.008, 0.074), TEAL, bev=0.002, rot=(6, 0, 0), **A)
    for a, b in (((0, -0.052, -0.118), (0, -0.142, -0.132)), ((0, -0.146, -0.128), (0, -0.152, -0.225)), ((0, -0.152, -0.225), (0, -0.12, -0.245))): bar(B, a, b, 0.012, 0.006, GUN, **M1)
    box(f, (0, -0.08, -0.168), (0.006, 0.034, 0.008), GUN, bev=0.002, rot=(-20, 0, 0), **M1)                                                                            # trigger
    box(f, (0, -0.11, -0.258), (0.032, 0.115, 0.05), BONE, bev=0.01, rot=(18, 0, 0), wear=0.15)
    for k in range(4): box(f, (0, -0.075 - 0.02 * k, -0.25 - 0.0065 * k), (0.035, 0.005, 0.053), lin(0.3, 0.2, 0.13), bev=0.0015, rot=(18, 0, 0), wear=0.1)
    pl([(-0.29, 0.03), (-0.495, 0.04), (-0.495, -0.06), (-0.30, -0.013)], 0.018, TEAL, bev=0.005, **A); box(f, (0, 0.042, -0.42), (0.032, 0.02, 0.16), BONE, bev=0.007, wear=0.15)                # stock, cheek pad, butt, strut
    box(f, (0, -0.028, -0.512), (0.038, 0.15, 0.03), GUN, bev=0.008, **M1); bar(B, (0, -0.096, -0.50), (0, -0.092, -0.285), 0.016, 0.012, TEAL, **A)
    for k in range(3): box(f, (0, -0.012, -0.455 - 0.013 * k), (0.039, 0.022, 0.005), L_CYAN, bev=0.0, **GLOW(0.8))
    box(f, (0, 0.082, -0.13), (0.02, 0.04, 0.07), GUN, bev=0.005, **M1); cyl(f, (0, 0.106, -0.01), (0, 0.106, -0.09), 0.024, BONE, segs=16, bev=0.004, wear=0.15); cyl(f, (0, 0.106, -0.09), (0, 0.106, -0.19), 0.014, GUN, segs=14, bev=0.002, **M1)                  # scope
    cyl(f, (0, 0.106, -0.19), (0, 0.106, -0.228), 0.018, GUN, segs=14, bev=0.003, **M1); cyl(f, (0, 0.106, -0.006), (0, 0.106, -0.012), 0.019, L_CYAN * 0.8, segs=14, bev=0.0, **GLOW(0.5)); cyl(f, (0, 0.118, -0.145), (0, 0.134, -0.145), 0.009, GUN, segs=10, bev=0.002, **M1)
    tube(f, [(0.012, -0.02, 0.30), (0.016, -0.05, 0.24), (0.012, -0.034, 0.165)], 0.004, GUN, segs=6, n=12); tube(f, [(0.016, 0.10, -0.10), (0.03, 0.078, -0.07), (0.024, 0.05, -0.05)], 0.003, GUN, segs=6, n=10)
    for rot in ((0, 0, 0), (0, 0, 60), (0, 0, 120)): box(Fr('flash'), (0, 0, -0.15), (0.045, 0.006, 0.10), L_FIRE, bev=0.0, rot=rot, top=(0.2, 0.3), **GLOW(1.0))
    for p in PARTS: p['V'][:, 1] += Y0R; p['grp'] = 'hard'
    return None
Y0R = 0.32

# ------------------------------------------------------------------ 6. energy sword (same family as the rifle; edge toward -X, tip up)
def energy_sword():
    f = Fr(B); A = dict(wear=0.35); M1 = dict(metal=1.0, wear=0.25)
    pl = lambda poly, zh, col, bev=0.003, **kw: emit(f, [[x, y, sz * zh] for sz in (-1, 1) for x, y in poly], col, bev, **kw)                      # a plate lying in the XY plane
    emit(f, [[x, y, 0.0] for x, y in ((-0.046, 0.33), (-0.052, 0.60), (-0.05, 0.80), (-0.036, 0.95), (0.004, 1.05))] + [[x, y, sz * 0.0045] for sz in (-1, 1) for x, y in ((0.012, 0.33), (0.014, 0.80), (0.012, 0.98))], L_ICE, 0.0, **GLOW(0.42))   # the energy blade: a lit wedge
    zz = [(-0.03, 0.38), (-0.018, 0.46), (-0.034, 0.55), (-0.02, 0.66), (-0.036, 0.76), (-0.02, 0.87), (-0.012, 0.96)]
    for sz in (-1, 1):
        for a, b in zip(zz[:-1], zz[1:]): bar(B, (a[0], a[1], sz * 0.0034), (b[0], b[1], sz * 0.0034), 0.0028, 0.0006, np.array([0.8, 1.0, 1.0]), bev=0.0, **GLOW(1.0))
        box(f, (0.02, 0.55, sz * 0.0118), (0.006, 0.26, 0.002), L_CYAN, bev=0.0, **GLOW(0.9))
    box(f, (0.022, 0.56, 0), (0.03, 0.50, 0.022), GUN, bev=0.005, **M1); pl([(0.037, 0.81), (0.012, 0.90), (0.007, 0.81)], 0.008, GUN, **M1)             # spine housing along the back
    for k in range(3):
        pl([(0.034, 0.40 + 0.13 * k), (0.052, 0.44 + 0.13 * k), (0.05, 0.50 + 0.13 * k), (0.034, 0.53 + 0.13 * k)], 0.009, BONE, wear=0.15); box(f, (0.022, 0.72 + 0.028 * k, 0), (0.016, 0.008, 0.026), L_CYAN, bev=0.0, rot=(0, 0, 35), **GLOW(0.8))
    pl([(-0.04, 0.215), (0.042, 0.215), (0.046, 0.33), (0.02, 0.35), (-0.045, 0.335)], 0.02, TEAL, bev=0.005, **A); box(f, (0.0, 0.278, 0), (0.05, 0.052, 0.044), L_CYAN * 0.8, bev=0.004, **GLOW(0.5))   # receiver and core window
    for sd in (1, -1):
        for cx_, cy, sx_, sy in ((0, 0.308, 0.062, 0.007), (0, 0.248, 0.062, 0.007), (0.029, 0.278, 0.007, 0.066), (-0.029, 0.278, 0.007, 0.066)): box(f, (cx_, cy, sd * 0.0222), (sx_, sy, 0.005), GUN, bev=0.002, **M1)
        glyphs(6, [5, 2, 4, 0, 7, 3][::sd], 0.011, lambda k, gx, gy, sd=sd: [-0.03 + 0.012 * k + sd * (gx - 0.5) * 0.0072, 0.2295 + (gy - 0.5) * 0.011, sd * 0.0209])
    pl([(0.044, 0.295), (0.078, 0.325), (0.088, 0.385), (0.044, 0.335)], 0.007, GUN, **M1); pl([(-0.04, 0.30), (-0.075, 0.275), (-0.10, 0.215), (-0.045, 0.255)], 0.007, GUN, **M1); pl([(-0.04, 0.245), (-0.066, 0.225), (-0.078, 0.18), (-0.04, 0.215)], 0.006, TEAL, **A)   # claws
    cyl(f, (0.046, 0.255, 0), (0.06, 0.255, 0), 0.008, GUN, segs=10, bev=0.002, **M1); cyl(f, (0.06, 0.255, 0), (0.063, 0.255, 0), 0.0055, L_CYAN, segs=10, bev=0.0, **GLOW(0.9))
    tube(f, [(0.03, 0.22, 0.012), (0.038, 0.19, 0.017), (0.018, 0.165, 0.014)], 0.003, GUN, segs=6, n=10)
    limb('leather', [(0, 0.065, 0), (0, 0.14, 0), (0, 0.215, 0)], [0.0155, 0.017, 0.0165], LEATHER, n=20, seg=18, ell=0.85)
    for sg in (1, -1): limb('leather', helix(lambda y: 0.0178, lambda y: 0.0152, 0.07, 0.21, sg * 3.5), 0.0026, DKLEATHER, n=110, seg=6)
    box(f, (0, 0.058, 0), (0.036, 0.02, 0.03), TEAL, bev=0.005, **A)                                                                                        # pommel: collar, two claws, a gem between them
    for sx in (1, -1): pl([(sx * 0.006, 0.05), (sx * 0.03, 0.045), (sx * 0.034, 0.012), (sx * 0.014, 0.03)], 0.007, GUN, bev=0.002, **M1)
    gem((0, 0.034, 0), 0.007, 0.006, 0.006, 4, axis='z', sq=1.5)
    for p in PARTS: p.setdefault('grp', 'hard')
    return 0.14

# ------------------------------------------------------------------ clips
def q_axis(ax, deg):
    a = np.radians(deg) / 2; ax = np.asarray(ax, float); return np.array([*(ax / np.linalg.norm(ax) * np.sin(a)), np.cos(a)])
def q_mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
rx = lambda d: q_axis((1, 0, 0), d); ry = lambda d: q_axis((0, 1, 0), d); rz = lambda d: q_axis((0, 0, 1), d); ss = sstep; TAU = 2 * np.pi
W = lambda q, tr=(0, 0, 0): ({B: q}, {B: np.asarray(tr, float)})
display = lambda t, d: W(ry(360 * t / d), (0, 0.015 * np.sin(TAU * t / d), 0))
def slash(t, d):
    a = ss(0.0, 0.5, t) * (1 - ss(0.5, 0.72, t)); c = ss(0.5, 0.72, t) * (1 - ss(1.1, 1.8, t)); return W(q_mul(rz(-40 * a + 55 * c), rx(-50 * a + 95 * c)), (0, 0.10 * a - 0.05 * c, 0.16 * c))
def thrust(t, d):
    a = ss(0.0, 0.4, t) * (1 - ss(1.0, 1.5, t)); return W(rx(88 * a), (0, 0.12 * a, -0.18 * ss(0.3, 0.55, t) * (1 - ss(0.58, 0.7, t)) + 0.42 * ss(0.58, 0.7, t) * (1 - ss(0.9, 1.4, t))))
flourish = lambda t, d: W(q_mul(rx(20 * np.sin(TAU * t / d)), rz(360 * t / d)), (0, 0.05, 0))
def raise_(t, d):
    a = ss(0.2, 1.0, t) * (1 - ss(2.0, 2.9, t)); return W(q_mul(rx(10 * a), rz(3 * np.sin(6 * t) * a)), (0, 0.28 * a, 0))
def strike(t, d):
    a = ss(0.0, 0.45, t) * (1 - ss(0.5, 0.58, t)); k = ss(0.5, 0.58, t) * np.exp(-max(t - 0.58, 0) * 5); return W(rz(1.2 * k * np.sin(60 * t)), (0, 0.14 * a - 0.035 * k * abs(np.cos(22 * t)), 0))
twirl = lambda t, d: W(q_mul(rx(15), rz(-360 * t / d)), (0, 0.12, 0))
SWORD = [('Display', display, 8.0, dict(loop=True)), ('Slash', slash, 1.8, dict(loop=False)), ('Thrust', thrust, 1.5, dict(loop=False)), ('Flourish', flourish, 2.0, dict(loop=True))]
STAFF = [('Display', display, 8.0, dict(loop=True)), ('Raise', raise_, 3.0, dict(loop=False)), ('Strike the Ground', strike, 1.6, dict(loop=False)), ('Twirl', twirl, 2.4, dict(loop=True))]
def rifle_clips():
    SHOW = np.array([0, 0, 0.72]); Z3 = np.zeros(3)
    def fire(t, d):
        t0 = 0.3; k = ss(t0, t0 + 0.04, t) * (1 - ss(t0 + 0.06, t0 + 0.5, t)); lit = t0 - 1e-9 <= t < t0 + 0.07 - 1e-9
        return {B: rx(-5 * k), 'prongU': rx(-7 * k), 'prongL': rx(7 * k)}, {B: np.array([0, 0.004 * k, -0.035 * k]), 'flash': SHOW if lit else Z3}
    def charge(t, d):
        o = ss(0.2, 1.6, t) * (1 - ss(1.9, 2.0, t)); return {B: rz(0.6 * o * np.sin(70 * t)), 'prongU': rx(-10 * o), 'prongL': rx(10 * o)}, {B: Z3}
    def reload(t, d):
        a = ss(0.0, 0.5, t) * (1 - ss(2.1, 2.6, t)); m = ss(0.5, 0.8, t) * (1 - ss(1.4, 1.75, t)); return {B: q_mul(rz(28 * a), rx(-8 * a))}, {B: np.array([0, 0.03 * a, 0]), 'mag': np.array([0, -0.2 * m, 0.02 * m])}
    return [('Display', lambda t, d: ({B: ry(360 * t / d)}, {B: np.array([0, 0.012 * np.sin(TAU * t / d), 0])}), 8.0, dict(loop=True)), ('Fire', fire, 1.2, dict(loop=False, breaks=[0.3 - 1e-4, 0.3, 0.37 - 1e-4, 0.37])),
            ('Charge', charge, 2.4, dict(loop=False)), ('Reload', reload, 2.6, dict(loop=False))]

SETS = {'sword': (arming_sword, 'SWORD', 'ArmingSword', SWORD, None), 'runesword': (rune_sword, 'RUNESWORD', 'RuneSword', SWORD, None), 'crystalstaff': (crystal_staff, 'CRYSTALSTAFF', 'CrystalStaff', STAFF, None),
        'druidstaff': (druid_staff, 'DRUIDSTAFF', 'DruidStaff', STAFF, None), 'rifle': (rifle, 'RIFLE', 'EnergyRifle', None, None), 'energysword': (energy_sword, 'ENERGYSWORD', 'EnergySword', SWORD, None)}
if __name__ == '__main__':
    for name in (sys.argv[1:] or list(SETS)):
        fn, key, mesh, clips, _ = SETS[name]; piv = {}
        def build(fn=fn):
            PARTS.clear(); [g.clear() for g in H.GROUPS.values()]; piv['y'] = fn(); return PARTS
        if name == 'rifle':
            H.NAMES = ['root', B, 'mag', 'prongU', 'prongL', 'flash']; H.PARENT = [-1, 0, 1, 1, 1, 1]; import rifle_model; H.HEAD = rifle_model.head(); clips = rifle_clips()
        else:
            build(); H.NAMES = ['root', B]; H.PARENT = [-1, 0]; H.HEAD = np.array([[0, 0, 0], [0, piv['y'], 0]], float)
        H.build = build; H.export(out_name=name, js_key=key, generator='prop-builder', mesh_name=mesh, out_dir=OUT, mats=MATS, clips=clips)
        js = OUT + name + '.js'; patch(js, 'Leather', PX + 'leather', tile=0.05, depth_m=0.0012, normal=0.6, contrast=0.4, label='Leather')
        patch(js, 'Wood', PX + 'bark', tile=0.10 if name == 'druidstaff' else 0.08, depth_m=0.004 if name == 'druidstaff' else 0.0012, normal=0.9 if name == 'druidstaff' else 0.4, contrast=0.45 if name == 'druidstaff' else 0.3, label='Tree bark')
        if name in ('rifle', 'energysword'): patch(js, 'Lit pieces and hardware', PX + 'scifi', tile=0.22 if name == 'rifle' else 0.12, depth_m=0.0015, normal=0.45, contrast=0.18 if name == 'rifle' else 0.25, mean=0.92, label='Sci-fi panels')
