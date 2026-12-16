"""Obsidian Dagger (v094), rebuilt by hand against its five-view sheet (the vehicle pipeline's atlas: front, side card,
back, top, underside). 78 m long, 74 m span, nose +Z.
Parts: a faceted blended wing-body (diamond section, ridge at 40 % chord, blunt stern) on the plan measured off the top
view; a raised spine; three engine pods with nozzles; two dorsal fins on their own bones (they act as rudders); wingtip
fins. Skin: the top and underside views projected on the faces that look their way, the back and front views on the
stern and nose, the violet light strips cut out by hue into a glow map, Parallax Texture Generator maps (fine bands).
    python3 build_dagger.py      (needs sheet.png and pmat/ from run_parallax_tool.py on sheet_sq.png)"""
import sys, io, glob, numpy as np, cv2
from PIL import Image
sys.path.insert(0, '/home/claude/rig-motion-lab/src'); sys.path.insert(0, '/home/claude/mech')
import build_hypercar as H
from build_hypercar import P
from mech_model import lin, PARTS, Fr, box, cyl
OUT = '/home/claude/dagger/'; S = 78.0 / 347; XN = 321.5; YC = 540.0; SB = 74.7 / 415
NT = 2048; KT = 78.6 / NT                                                             # plan textures from gen_dagger_tex.py: top | underside, 2048 px each
def uv_view(view, V):
    X, Y, Z = V.T; u = (39.3 - Z) / KT; v = NT / 2 - X / KT; return np.stack([(u + (NT if view == 'under' else 0)) / (2 * NT), v / NT], 1)
def add(group, bone, V, T, col=(1, 1, 1), ref=None):
    V = np.asarray(V, float); T = np.asarray(T, int); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); nr = np.linalg.norm(f, axis=1); k = nr > 1e-12; T, f, nr = T[k], f[k], nr[k]
    if ref is not None: fl = (f * ref(V[T].mean(1))).sum(1) < 0; T[fl] = T[fl][:, ::-1]; f[fl] *= -1
    n_ = f / nr[:, None]; cls = (n_[:, 1] < -0.05).astype(int)
    vw = ['top', 'under']; n = len(V); T2 = T + cls[:, None] * n; UV = np.vstack([uv_view(v, V) for v in vw]); V4 = np.vstack([V] * 2)
    used = np.unique(T2); rm = np.full(2 * n, -1); rm[used] = np.arange(len(used))
    H.GROUPS['photo'].append(dict(V=V4[used], T=rm[T2], C=np.ones((len(used), 3)), bone=bone, UV=UV[used]))
def grid(Pg, bone='body', ref=None):
    n, m = Pg.shape[:2]; idx = np.arange(n * m).reshape(n, m); a, b, c, d = idx[:-1, :-1].ravel(), idx[1:, :-1].ravel(), idx[1:, 1:].ravel(), idx[:-1, 1:].ravel()
    add('photo', bone, Pg.reshape(-1, 3), np.vstack([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), ref=ref)
def fan(ring, tip, bone='body', ref=None): n = len(ring); add('photo', bone, np.vstack([ring, [tip]]), [(i, (i + 1) % n, n) for i in range(n)], ref=ref)
AWAY = lambda p: (lambda c: c - np.asarray(p, float))
# ---- plan (top view): half-span s px -> leading / trailing edge x px
SP = [0, 8, 20, 32, 44, 56, 68, 80, 92, 104, 116, 128, 140, 152, 163]
LEx = [148, 160, 192, 224, 252, 280, 302, 321, 327, 322, 359, 374, 389, 403, 440]
TEx = [495, 495, 491, 492, 486, 477, 461, 436, 433, 433, 436, 440, 446, 452, 452]
LE = P(SP, LEx); TE = P(SP, TEx)
TH = P([0, 20, 44, 68, 92, 120, 163], [6.2, 5.6, 4.4, 3.0, 1.7, 1.1, 0.5])           # wing-body depth (m), deepest on the centre line
def sec(u, blunt):                                                                      # faceted diamond, ridge at 40 % chord, blunt stern on the body
    return np.minimum(u / 0.4, 1.0) ** 0.85 * (1 - (1 - blunt) * np.clip((u - 0.4) / 0.6, 0, 1))
def hull():
    ss = np.r_[np.linspace(0, 150, 60), np.linspace(150, 163, 8)[1:]]; uu = np.linspace(0, 1, 70)
    for sd in (1, -1):
        rings = []
        for s in ss:
            x0, x1 = LE(s), TE(s); z = (XN - (x0 + (x1 - x0) * uu)) * S; t = TH(s); bl = 0.45 * (1 - np.clip(s / 70, 0, 1)) + 0.12
            up = 0.62 * t * sec(uu, bl); lo = -0.38 * t * sec(uu, bl); X = sd * s * S
            rings.append(np.vstack([np.stack([np.full_like(uu, X), up, z], 1), np.stack([np.full_like(uu, X), lo, z], 1)[::-1]]))
        grid(np.array(rings), ref=lambda c: np.stack([np.zeros(len(c)), np.sign(c[:, 1] + 1e-6), np.zeros(len(c))], 1))
        r = rings[-1]; fan(r, r.mean(0) + [sd * 0.05, 0, 0], ref=AWAY([0, 0, r[:, 2].mean()]))
    zs = np.linspace(31.0, -38.6, 60)                                                   # spine: a raised keel along the top
    rings = []
    for z in zs:
        x = XN - z / S; u = np.clip((x - 148) / 347, 0, 1); base = 0.62 * 6.2 * sec(np.array([u]), 0.57)[0] - 0.3; w = 0.6 + 3.0 * np.clip((31 - z) / 45, 0, 1) ** 0.8; h = 0.4 + 2.8 * np.clip((31 - z) / 50, 0, 1)
        prof = [(-1, 0), (-0.85, 0.45), (-0.45, 0.9), (0, 1), (0.45, 0.9), (0.85, 0.45), (1, 0)]; rings.append([[a * w, base + b * h, z] for a, b in prof])
    rings = np.array(rings); grid(rings, ref=lambda c: c - np.stack([np.zeros(len(c)), np.full(len(c), 1.0), c[:, 2]], 1)); fan(rings[-1], rings[-1].mean(0) - [0, 0, 0.1], ref=AWAY([0, 2, -30]))
def engines():
    f = Fr('body'); DRK = lin(0.02, 0.018, 0.024); VIO = np.array([0.62, 0.3, 1.0]); VIO2 = np.array([0.85, 0.6, 1.0])
    for x, y, r in ((9.0, -0.2, 3.3), (-9.0, -0.2, 3.3), (0.0, 1.6, 2.7)):
        zs = np.linspace(-16.0, -38.8, 24); k = np.sin(np.clip((-16.0 - zs) / 4.0, 0, 1) * np.pi / 2) * (1 - 0.08 * np.clip((zs + 30) / -9, 0, 1))
        th = np.linspace(0, 2 * np.pi, 33); rings = np.array([np.stack([x + r * kk * np.cos(th), y + r * kk * np.sin(th), np.full_like(th, z)], 1) for z, kk in zip(zs, k)])
        grid(rings, ref=lambda c, x=x, y=y: c - np.stack([np.full(len(c), x), np.full(len(c), y), c[:, 2]], 1))
        for zz in (-24.0, -31.0): cyl(f, (x, y, zz), (x, y, zz - 0.6), r * 1.05, DRK, segs=32, bev=0.1, metal=0.7, wear=0.1)          # armour bands
        cyl(f, (x, y, -38.7), (x, y, -39.6), r * 0.92, DRK, r2=r * 0.86, segs=32, bev=0.0, metal=0.8)                                       # nozzle lip
        cyl(f, (x, y, -39.4), (x, y, -39.5), r * 0.72, VIO * 0.5, segs=32, bev=0.0, glow=0.18, wear=0.0)
        cyl(f, (x, y, -39.45), (x, y, -39.55), r * 0.42, VIO2, segs=24, bev=0.0, glow=0.35, wear=0.0)
        for k8 in range(8):
            a = k8 * 45 + 22.5; c_ = np.array([np.cos(np.radians(a)), np.sin(np.radians(a))]) * r * 0.57
            box(f, (x + c_[0], y + c_[1], -39.5), (r * 0.3, r * 0.05, 0.12), DRK, bev=0.02, rot=(0, 0, a), metal=0.6, wear=0.0)
def fins():
    def blade(a0, a1, tip, th, bone):
        a0, a1, tip = (np.asarray(v, float) for v in (a0, a1, tip)); n = np.cross(a1 - a0, tip - a0); n /= np.linalg.norm(n)
        V = np.array([a0 + n * th, a1 + n * th, tip + n * th * 0.3, a0 - n * th, a1 - n * th, tip - n * th * 0.3])
        add('photo', bone, V, [(0, 1, 2), (3, 5, 4), (0, 3, 1), (1, 3, 4), (1, 4, 2), (2, 4, 5), (2, 5, 0), (0, 5, 3)], ref=AWAY((a0 + a1 + tip) / 3))
    for sd, bn in ((1, 'rudder.L'), (-1, 'rudder.R')):
        blade((sd * 6.4, 3.4, -19.0), (sd * 6.4, 2.6, -33.5), (sd * 7.6, 10.0, -36.5), 0.35, bn)         # dorsal fins, canted out
        blade((sd * 34.2, 0.2, -23.5), (sd * 34.2, 0.15, -29.0), (sd * 34.6, 3.4, -30.5), 0.2, 'body')     # wingtip fins
def build():
    PARTS.clear(); [g.clear() for g in H.GROUPS.values()]; hull(); engines(); fins()
    for p in PARTS: p.setdefault('grp', 'hard')
    return PARTS
H.GROUPS.clear(); H.GROUPS.update({'photo': []}); H.build = build; H.AO_H = 0.3          # 78 m ship: coarse occlusion voxels
H.NAMES = ['root', 'body', 'rudder.L', 'rudder.R']; H.PARENT = [-1, 0, 1, 1]; H.HEAD = np.array([[0, 0, 0], [0, 0, 0], [6.4, 3.0, -26.0], [-6.4, 3.0, -26.0]], float)
def qa(ax, d): a = np.radians(d) / 2; ax = np.asarray(ax, float); return np.array([*(ax * np.sin(a)), np.cos(a)])
def qm(*q):
    o = np.array([0, 0, 0, 1.0])
    for b in q:
        ax, ay, az, aw = o; bx, by, bz, bw = b; o = np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
    return o
rx = lambda d: qa((1, 0, 0), d); ry = lambda d: qa((0, 1, 0), d); rz = lambda d: qa((0, 0, 1), d); TAU = 2 * np.pi; sin = np.sin
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def display(t, d): return {'body': ry(360 * t / d)}, {'body': np.array([0, 4.0, 0])}
def idle(t, d): w = TAU * t / d; return {'body': qm(rz(2.0 * sin(w)), rx(1.2 * sin(2 * w + 0.5)), ry(1.0 * sin(w + 1)))}, {'body': np.array([0.8 * sin(w + 1.6), 4.0 + 0.9 * sin(2 * w), 0])}
def cruise(t, d): w = TAU * t / d; return {'body': qm(rx(3.5 + 0.5 * sin(2 * w)), rz(1.0 * sin(w)))}, {'body': np.array([0, 5.0 + 0.4 * sin(2 * w), 0])}
def bank(t, d):
    w = TAU * t / d; a = sin(w); return {'body': qm(ry(14 * a), rz(-38 * a), rx(3)), 'rudder.L': ry(-12 * a), 'rudder.R': ry(-12 * a)}, {'body': np.array([3.0 * a, 5.0, 0])}
def boost(t, d):
    k = ss(0.2, 0.9, t) * (1 - ss(2.6, 3.8, t)); sh = 0.5 * sin(90 * t) * k
    return {'body': qm(rx(-7 * k + sh), rz(sh))}, {'body': np.array([0, 4.0 + 2.0 * k, -6.0 * k])}
def roll(t, d):
    k = ss(0.3, 2.7, t); return {'body': qm(rz(360 * k), rx(2))}, {'body': np.array([0, 5.0 + 3.0 * sin(np.pi * k), 0])}
CLIPS = [('Display', display, 10.0, dict(loop=True)), ('Idle', idle, 6.0, dict(loop=True)), ('Cruise', cruise, 3.0, dict(loop=True, speed=60.0)),
         ('Bank Turn', bank, 6.0, dict(loop=True, speed=45.0)), ('Boost', boost, 4.0, dict(loop=False, speed=110.0)), ('Barrel Roll', roll, 3.0, dict(loop=False, speed=60.0))]
if __name__ == '__main__':
    def webp(im, q=92): b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    rd = lambda f: np.hstack([cv2.imread(OUT + f % 'top'), cv2.imread(OUT + f % 'under')]); col = rd('%s.png'); glow = rd('glow_%s.png')
    pm = lambda kk: np.hstack([np.asarray(Image.open(glob.glob(OUT + 'pm_%s/*_%s.png' % (v, kk))[0]).convert('RGB' if kk != 'height16' else 'I'), np.float32) for v in ('top', 'under')])
    n = pm('normal_gl') / 127.5 - 1; n[..., :2] *= 0.55; n /= np.linalg.norm(n, axis=2, keepdims=True); hg = pm('height16'); hg = (hg - hg.min()) / max(np.ptp(hg), 1e-6)
    H.PHOTO.update(images=[webp(Image.fromarray(col[..., ::-1]), 90), webp(Image.fromarray(((n + 1) * 127.5).astype(np.uint8)), 90), webp(Image.fromarray((hg * 255).astype(np.uint8)).convert('RGB'), 88), webp(Image.fromarray(glow[..., ::-1]), 88)],
                   depth=[0.0008, 0.0016], normal=0.9, rough=0.26, metal=0.45, glow=2.6, name='Obsidian plating (generated, 3.8 cm per texel)', source='gen_dagger_tex.py plan maps; normal and height from the parallax-texture-generator photo path')
    H.export(out_name='v094_obsidiandagger', js_key='V094_OBSIDIANDAGGER', generator='dagger-builder', mesh_name='Obsidian Dagger', out_dir=OUT, mats={}, scale=6.0, clips=CLIPS)
