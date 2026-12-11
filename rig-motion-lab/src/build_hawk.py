"""Hawk with spread wings, modelled by hand against the two drawn views (draw_bird.py: Hawk top view, Hawk bottom view).
The feather layout is the drawing's own: every flight feather, covert, alula, scapular and tail feather is a thin cambered plate
whose outline comes from the same layout that drew it, stacked in the drawing's overlap order. The wing's leading band is a
lofted airfoil per bone; body, head, beak and feet are lofts; the eyes are glossy spheres. The two drawings are projected on as
the skin (top view onto upward-facing triangles, bottom view onto downward-facing ones), and the Parallax Texture Generator
turns that atlas into normal and height maps, used with parallax.
   python3 draw_bird.py ; run_parallax_tool.py pmat photo=hawk_atlas.png res=2048 ; python3 build_hawk.py"""
import sys, io, glob, numpy as np
from PIL import Image
sys.path.insert(0, '/home/claude/hyper'); sys.path.insert(0, '/home/claude/mech'); sys.path.insert(0, '/home/claude/bird')
import build_hypercar as H
from build_hypercar import P
from mech_model import PARTS
import draw_bird as D

OUT = '/home/claude/bird/'; S = 1.2 / 1508; Y0 = 1.1; ZC = 420                    # metres per drawing pixel (1.2 m span), flying height, body centre
def M(x, y, h, sx=-1): return np.stack(np.broadcast_arrays(sx * np.asarray(x, float) * S, Y0 + np.asarray(h, float), (ZC - np.asarray(y, float)) * S), -1)
def uv(V, bottom):                                                                   # atlas: top view over bottom view, each the crop x 40..1560, y 185..835
    x = -V[:, 0] / S; y = ZC - V[:, 2] / S; return np.stack([(800 + x - 40) / 1520, ((30 + y - 185) / 650 + (1 if bottom else 0)) / 2], 1)
def se(t, p): return np.sign(t) * np.abs(t) ** (2.0 / p)

def add(group, bone, rings, col=(1, 1, 1), caps=('fan', 'fan')):
    H.GROUPS['_t'] = []; H.loft('_t', bone, rings, np.asarray(col, float), caps); m = H.GROUPS.pop('_t')[0]; V, T = m['V'], m['T']
    if group != 'photo': H.GROUPS[group].append(dict(V=V, T=T, C=m['C'], bone=bone)); return
    f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n = len(V); T = np.where((f[:, 1] >= 0)[:, None], T, T + n)
    V2 = np.vstack([V, V]); UV = np.vstack([uv(V, False), uv(V, True)]); used = np.unique(T); remap = np.full(2 * n, -1); remap[used] = np.arange(len(used))
    H.GROUPS[group].append(dict(V=V2[used], T=remap[T], C=np.ones((len(used), 3)), bone=bone, UV=UV[used]))

# ------------------------------------------------------------------ wing surface: dihedral plus a camber bump behind the leading edge
LE = P([40, 150, 300, 420, 470, 530, 585, 600], [318, 296, 286, 284, 290, 304, 326, 345]); TE = P([40, 150, 300, 430, 470, 530, 585, 600], [400, 410, 425, 432, 408, 388, 366, 350])
def hwing(x, y):
    ax = np.abs(x); return np.maximum(ax - 60, 0) * S * np.tan(np.radians(6)) + 0.010 * np.exp(-((y - (LE(np.minimum(ax, 600)) + 55)) / 75) ** 2) * (1 - D.sstep(560, 760, ax))

def plate(bone, b, t, w, sx, kind='flight', asym=(1.0, 1.0), bend=0.0, emarg=0.0, off=0.0, th=0.0016, curl=0.0, hfun=hwing, n=14, m=5):
    """A feather as a thin plate: the drawing's outline, lying on the surface hfun + off, thicker along the shaft."""
    b = D.A(b); t = D.A(t); d = t - b; L = np.linalg.norm(d); u = d / L; nr = D.A([-u[1], u[0]]); s = np.linspace(0, 1, n)
    C = b + np.outer(s, d) + np.outer(bend * L * np.sin(np.pi * s), nr)
    if kind == 'flight': hw = w * np.minimum(1, s / 0.1) ** 0.5 * np.clip(1 - s ** 5, 0, 1) ** 0.45 * (1 - emarg * D.sstep(0.45, 0.75, s))
    else: hw = w * np.minimum(1, s / 0.25) ** 0.6 * np.clip(1 - s ** 2.2, 0, 1) ** 0.55
    hw = np.maximum(hw, 0.4); q = np.linspace(-1, 1, m); rings = []
    for k in range(n):
        Pq = C[k] + np.outer(np.where(q > 0, q * hw[k] * asym[0], q * hw[k] * asym[1]), nr); base = hfun(Pq[:, 0], Pq[:, 1]) + off + curl * s[k] ** 2
        tk = th * (1 - 0.6 * s[k]) * np.sqrt(np.clip(1 - q ** 2, 0, 1)) + 0.0002
        rings.append(np.vstack([M(Pq[:, 0], Pq[:, 1], base + tk / 2, sx), M(Pq[:, 0], Pq[:, 1], base - tk / 2, sx)[::-1]]))
    add('photo', bone, rings)

NACA = lambda c: (0.2969 * np.sqrt(c) - 0.1260 * c - 0.3516 * c ** 2 + 0.2843 * c ** 3 - 0.1036 * c ** 4) / 0.15
TH = P([40, 250, 440, 600], [0.030, 0.020, 0.012, 0.004])
def core(x0, x1, bone, sx, n):
    """Leading band of the wing: an airfoil from the leading edge back under the coverts, lofted spanwise."""
    c = np.linspace(0, 1, 16) ** 1.6; rings = []
    for x in np.linspace(x0, x1, n):
        y = LE(x) + c * (TE(x) - LE(x)); h = hwing(np.full_like(c, x), y); t = TH(x) * NACA(c)
        rings.append(np.vstack([M(np.full_like(c, x), y, h + 0.65 * t, sx), M(np.full_like(c, x), y, h - 0.35 * t, sx)[::-1]]))
    add('photo', bone, rings)

def lofty(bone, y0, y1, hwt, top, bot, n=40, m=36, p=2.4, cx=0.0):
    """Body-type loft along the drawing's y: half width (px), top and bottom heights (m) as tables."""
    hwf, tf, bf = P(*zip(*hwt)), P(*zip(*top)), P(*zip(*bot)); th = np.linspace(0, 2 * np.pi, m, endpoint=False); rings = []
    for y in np.linspace(y0, y1, n):
        w, t, b = float(hwf(y)), float(tf(y)), float(bf(y)); rings.append(M(cx + w * se(np.cos(th), p), np.full(m, y), (t + b) / 2 + (t - b) / 2 * se(np.sin(th), p)))
    add('photo', bone, rings)
def blob(group, bone, c, r, col=(1, 1, 1), nu=20, nv=12):
    """Ellipsoid at drawing point c = (x, y, h) with radii (px, m, px)."""
    rings = []
    for v in np.linspace(-np.pi / 2, np.pi / 2, nv):
        a = np.linspace(0, 2 * np.pi, nu, endpoint=False); rings.append(M(c[0] + r[0] * np.cos(v) * np.cos(a), c[1] - r[2] * np.sin(v) * np.ones(nu), c[2] + r[1] * np.cos(v) * np.sin(a)))
    add(group, bone, rings, col)

def build():
    PARTS.clear(); [g.clear() for g in H.GROUPS.values()]
    for sx, Sd in ((-1, 'R'), (1, 'L')):
        arm, fore, hand = 'arm.' + Sd, 'fore.' + Sd, 'hand.' + Sd; wb = lambda x: arm if x < 245 else fore
        core(40, 255, arm, sx, 26); core(235, 450, fore, sx, 24); core(430, 600, hand, sx, 22)
        for j in range(9, -1, -1):                                                   # primaries, outermost lowest
            b, t = D.prim(j); fj = j / 9
            plate(hand, b, t, 19 - 3 * fj, sx, asym=(1.25, 0.55), bend=-0.02 - 0.02 * fj, emarg=(0.3 + 0.15 * (j - 5) / 4) if j >= 5 else 0.0, off=0.001 * (9 - j), th=0.0018, curl=0.022 * fj)
        for i in range(11, -1, -1):                                                  # secondaries, innermost on top
            b, t = D.sec(i); plate(wb(b[0]), b, t, 18.5, sx, asym=(1.2, 0.7), bend=0.015, off=0.011 + 0.0009 * (11 - i))
        for k in range(3):                                                           # alula
            b = D.A([452 + 6 * k, 300 + 2 * k]); plate(hand, b, b + D.A([78 - 10 * k, 6 + 3 * k]), 9, sx, asym=(1.2, 0.6), off=0.012 + 0.001 * k, n=10)
        for i in range(12):                                                          # greater coverts
            f = i / 11; b = D.lerp((84, 350), (436, 338), f); plate(wb(b[0]), b, b + D.A([8 + 6 * f, 92 - 6 * f]), 17, sx, 'covert', bend=0.02, off=0.024 + 0.0008 * i, th=0.0014, n=10)
        for j in range(8):                                                           # primary coverts
            f = j / 7; pb, pt = D.prim(min(9, round(j * 9 / 7))); b = D.lerp((440, 334), (566, 326), f); plate(hand, b, b + (pt - pb) * 0.36, 15, sx, 'covert', bend=-0.03, off=0.016 + 0.0008 * j, th=0.0014, n=10)
        for i in range(12):                                                          # median coverts
            f = i / 11; b = D.lerp((84, 330), (432, 318), f); plate(wb(b[0]), b, b + D.A([6, 58 - 6 * f]), 14.5, sx, 'covert', off=0.030 + 0.0006 * i, th=0.0012, n=9)
        for k in range(6):                                                           # scapulars over the wing root
            b = D.A([34 + 7 * k, 326 + 18 * k]); plate('body', b, b + D.A([24 + 7 * k, 96 + 4 * k]), 17, sx, 'covert', off=0.034 + 0.001 * k, th=0.0014, hfun=lambda x, y: 0 * x, n=10)
        blob('photo', 'body', (-sx * 24, 586, -0.03), (12, 0.012, 20))                                    # foot tucked under the tail
        blob('eye', 'head', (-sx * 38, 238, 0.036), (8.2, 0.0065, 8.2), col=(0.035, 0.022, 0.015), nu=18, nv=12)
    tailh = lambda x, y: -0.004 - np.abs(x) * S * 0.05
    for k in list(range(6)) + list(range(11, 5, -1)):                               # tail fan, central feathers on top
        a, L = D.TAIL[k]; b = D.A([np.sin(a) * 26, 540]); rank = min(k, 11 - k)
        plate('tail', b, b + L * D.A([np.sin(a), np.cos(a)]), 24, -1, off=0.0012 * rank, th=0.0018, hfun=tailh)
    for k in range(5):
        x = (k - 2) * 15; b = D.A([x, 548]); plate('tail', b, b + D.A([x * 0.3, 46]), 14, -1, 'covert', off=0.008 + 0.0008 * (2 - abs(k - 2)), th=0.0014, hfun=tailh, n=9)
    lofty('body', 258, 590, [(258, 22), (270, 34), (285, 52), (300, 66), (350, 80), (410, 82), (470, 70), (528, 50), (560, 36), (590, 8)],
          [(258, 0.030), (300, 0.030), (400, 0.028), (500, 0.020), (560, 0.012), (590, 0.004)], [(258, -0.020), (300, -0.045), (380, -0.070), (450, -0.068), (520, -0.045), (560, -0.025), (590, -0.006)])
    lofty('head', 196, 314, [(196, 9), (202, 22), (222, 36), (252, 44), (282, 40), (300, 28), (314, 18)],
          [(196, 0.035), (215, 0.050), (252, 0.058), (290, 0.050), (314, 0.034)], [(196, 0.008), (220, -0.005), (252, -0.018), (290, -0.025), (314, -0.020)], n=30)
    lofty('head', 165, 216, [(165, 1), (172, 4), (180, 7), (192, 10), (204, 12), (216, 12)], [(165, 0.012), (174, 0.026), (190, 0.036), (204, 0.042), (216, 0.044)],
          [(165, 0.008), (174, 0.012), (190, 0.016), (204, 0.018), (216, 0.020)], n=18, m=24, p=2.2)
    return PARTS

# ------------------------------------------------------------------ skeleton
def jp(x, y, h, sx=-1): return M(x, y, h, sx)
H.NAMES = ['root', 'body', 'head', 'tail', 'arm.R', 'fore.R', 'hand.R', 'arm.L', 'fore.L', 'hand.L']; H.PARENT = [-1, 0, 1, 1, 1, 4, 5, 1, 7, 8]
H.HEAD = np.array([[0, 0, 0], jp(0, ZC, 0), jp(0, 300, 0.01), jp(0, 545, -0.002)] + [jp(x, y, float(hwing(x, y)), sx) for sx in (-1, 1) for x, y in ((60, 340), (245, 348), (440, 335))], float)
H.GROUPS.clear(); H.GROUPS.update({'photo': [], 'eye': []}); H.build = build

# ------------------------------------------------------------------ clips
def q_axis(ax, deg):
    a = np.radians(deg) / 2; ax = np.asarray(ax, float); return np.array([*(ax / np.linalg.norm(ax) * np.sin(a)), np.cos(a)])
def q_mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
def qm(*q):
    o = np.array([0, 0, 0, 1.0])
    for k in q: o = q_mul(o, k)
    return o
rx = lambda d: q_axis((1, 0, 0), d); ry = lambda d: q_axis((0, 1, 0), d); rz = lambda d: q_axis((0, 0, 1), d); ss = D.sstep; TAU = 2 * np.pi; sin, cos = np.sin, np.cos
def wings(R, arm, fore, hand, sa=0.0, sf=0.0, sh=0.0, twist=0.0, diff=0.0):
    """arm/fore/hand: raise (deg, + tip up); sa/sf/sh: sweep back; diff: extra raise on the left wing, less on the right."""
    for Sd, sx in (('L', 1), ('R', -1)):
        R['arm.' + Sd] = qm(ry(sx * sa), rz(sx * (arm + sx * diff)), rx(twist)); R['fore.' + Sd] = qm(ry(sx * sf), rz(sx * fore)); R['hand.' + Sd] = qm(ry(sx * sh), rz(sx * hand))
    return R
def soar(t, d):
    w = TAU * t / d; R = {'body': qm(rz(7 * sin(w)), rx(2 * sin(2 * w))), 'head': qm(ry(16 * sin(w + 0.8)), rz(-6 * sin(w))), 'tail': qm(rz(-5 * sin(w)), rx(3 * sin(2 * w)))}
    return wings(R, 4 + 2 * sin(2 * w), 1.0, 3 + 3 * sin(2 * w + 1), twist=1.5 * sin(w)), {'body': np.array([0, 0.03 * sin(w + 1), 0])}
def flap(t, d):
    w = TAU * t / d; up = max(0.0, cos(w - 0.3)) ** 1.5
    R = {'body': rx(3 * sin(w)), 'head': rx(-3 * sin(w)), 'tail': rx(5 * sin(w + 1))}
    return wings(R, 12 + 36 * sin(w), 8 * sin(w - 0.6), 4 + 18 * sin(w - 1.1), sf=10 * up, sh=26 * up, twist=-6 * cos(w)), {'body': np.array([0, -0.025 * sin(w), 0])}
def bank(t, d):
    w = TAU * t / d; roll = 30 * sin(w)
    R = {'body': qm(ry(-12 * sin(w)), rz(roll)), 'head': qm(ry(-14 * sin(w)), rz(-0.7 * roll)), 'tail': qm(rz(-10 * sin(w)), ry(6 * sin(w)))}
    return wings(R, 5, 1, 4, diff=3 * sin(w)), {'body': np.array([0, -0.02 * abs(sin(w)), 0])}
def stoop(t, d):
    k = ss(0.2, 0.9, t) * (1 - ss(2.4, 3.1, t)); pull = ss(2.4, 2.8, t) * (1 - ss(2.9, 3.5, t))
    R = {'body': rx(40 * k - 18 * pull), 'head': rx(-22 * k), 'tail': rx(-8 * k + 10 * pull)}
    return wings(R, 4 - 10 * k, 2 * k, 3, sa=35 * k, sf=60 * k, sh=30 * k), {'body': np.array([0, -0.35 * ss(0.4, 2.3, t) * (1 - ss(2.5, 3.5, t)), 0])}
CLIPS = [('Soar', soar, 6.0, dict(loop=True)), ('Flap', flap, 1.0, dict(loop=True)), ('Bank Turn', bank, 5.0, dict(loop=True)), ('Stoop', stoop, 3.6, dict(loop=False))]

if __name__ == '__main__':
    atlas = Image.open(OUT + 'hawk_atlas.png').convert('RGB'); AW, AH = atlas.size
    pm = lambda k: Image.open(glob.glob(OUT + 'pmat2/*_' + k + '.png')[0])
    def webp(im, q):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    hgt = np.asarray(pm('height16'), np.float32); hgt = hgt / (65535 if hgt.max() > 255 else 255); hgt = Image.fromarray((np.clip(hgt, 0, 1) * 255).astype(np.uint8)).convert('RGB').resize((AW, AH), Image.LANCZOS)
    H.PHOTO.update(images=[webp(atlas, 90), webp(pm('normal_gl').convert('RGB').resize((AW, AH), Image.LANCZOS), 92), webp(hgt, 90)],
                   depth=[0.0011 / (1520 * S), 0.0011 / (1300 * S)], normal=0.3, rough=0.78, name='Feathers (projected drawings)', source='parallax-texture-generator (photo material from the hawk drawings)')
    H.export(out_name='hawk', js_key='HAWK', generator='hawk-builder', mesh_name='Hawk', out_dir=OUT, clips=CLIPS,
             mats={'eye': {'name': 'Eyes', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.08}}})
