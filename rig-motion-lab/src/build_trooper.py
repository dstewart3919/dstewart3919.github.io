"""Armoured trooper, hand-modelled: lofted cloth body with blended skin weights plus rigid bevelled kit.
An original design. The two reference pictures (front, back, A-pose) and an Image to Statue depth impression were used
to measure stance and proportions and to choose the kit layout and palette; nothing is meshed from them.
Cloth weave maps come from the Parallax Texture Generator ("Woven fabric").   python3 build_trooper.py  (about 15 s)
Units metres, +Y up, +Z forward, +X the trooper's left. Bind pose is the A-pose of the pictures."""
import sys, json, struct, zlib, base64, io, glob
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, '/home/claude/mech')
import mech_model as M
from mech_model import lin, PARTS, Fr, emit, box, cyl, bolts

FAB = lin(0.36, 0.37, 0.31); FAB2 = lin(0.32, 0.33, 0.28); WEB = lin(0.44, 0.43, 0.33); WEB2 = lin(0.38, 0.37, 0.29)
ARM = lin(0.37, 0.39, 0.33); ARM2 = lin(0.30, 0.32, 0.28); DARK = lin(0.13, 0.14, 0.14); BLACK = lin(0.05, 0.05, 0.055)
NAVY = lin(0.07, 0.08, 0.11); BOOT = lin(0.21, 0.19, 0.15); GLOVE = lin(0.24, 0.24, 0.19); GLASS = lin(0.05, 0.07, 0.07); STEEL = lin(0.3, 0.31, 0.32)
rng = np.random.default_rng(5)

# ------------------------------------------------------------------ skeleton (A-pose measured from the front picture)
def setup(a_deg=41.0, override=None):
    global A, ca, sa, J, PAR, NAMES, IDX, NB, HEAD, PARENT, LOCAL_T, jpos, jpar
    A = np.radians(a_deg); ca, sa = np.cos(A), np.sin(A)
    J = {'root': (0, 0, 0), 'hips': (0, 1.00, 0), 'spine1': (0, 1.12, 0), 'spine2': (0, 1.27, 0), 'spine3': (0, 1.42, 0), 'neck': (0, 1.57, 0), 'head': (0, 1.65, 0.01),
         'upperarm.L': (0.20, 1.50, 0), 'forearm.L': (0.20 + 0.29 * ca, 1.50 - 0.29 * sa, 0), 'hand.L': (0.20 + 0.55 * ca, 1.50 - 0.55 * sa, 0),
         'thigh.L': (0.10, 0.96, 0), 'shin.L': (0.115, 0.52, 0.01), 'foot.L': (0.125, 0.10, -0.02), 'toe.L': (0.125, 0.03, 0.11)}
    PAR = {'root': None, 'hips': 'root', 'spine1': 'hips', 'spine2': 'spine1', 'spine3': 'spine2', 'neck': 'spine3', 'head': 'neck',
           'upperarm.L': 'spine3', 'forearm.L': 'upperarm.L', 'hand.L': 'forearm.L', 'thigh.L': 'hips', 'shin.L': 'thigh.L', 'foot.L': 'shin.L', 'toe.L': 'foot.L'}
    if override: J.update(override)
    NAMES = ['root', 'hips', 'spine1', 'spine2', 'spine3', 'neck', 'head'] + [n + s for s in 'LR' for n in ('upperarm.', 'forearm.', 'hand.')] + [n + s for s in 'LR' for n in ('thigh.', 'shin.', 'foot.', 'toe.')]
    IDX = {n: i for i, n in enumerate(NAMES)}; NB = len(NAMES)
    def jpos(n):
        b = n[:-1] + 'L' if n.endswith('.R') else n; p = np.array(J[b], float); return p * [-1, 1, 1] if n.endswith('.R') else p
    def jpar(n):
        b = n[:-1] + 'L' if n.endswith('.R') else n; p = PAR[b]
        return None if p is None else (p[:-1] + 'R' if n.endswith('.R') and p.endswith('.L') else p)
    HEAD = np.array([jpos(n) for n in NAMES]); PARENT = [IDX[jpar(n)] if jpar(n) else -1 for n in NAMES]
    LOCAL_T = np.array([HEAD[i] - (HEAD[PARENT[i]] if PARENT[i] >= 0 else 0) for i in range(NB)])

setup()

PHOTO = {}         # set by a caller to add a photo-projected material (see build_walker.py)
SOFT = []          # cloth-skinned meshes: V, T, C, J (n,2), W (n,2)
def limb(path, radii, bones, col, ref=(1, 0, 0), n_per=9, segs=20, blend=0.07, wrinkle=0.03, wr_freq=38.0, caps=(False, False), seed=0):
    """A tube through joint positions. radii[k] = (along ref, across) at joint k. Rings near a joint share weights with the neighbour bone."""
    path = np.asarray(path, float); nseg = len(path) - 1; ref = np.asarray(ref, float)
    V = []; JW = []; th = np.arange(segs) * 2 * np.pi / segs; ph = rng.uniform(0, 6.28, 6); s_acc = 0.0
    for i in range(nseg):
        a, b = path[i], path[i + 1]; L = np.linalg.norm(b - a); d = (b - a) / L
        u = ref - (ref @ d) * d; u /= np.linalg.norm(u); v = np.cross(d, u)
        ts = np.linspace(0, 1, n_per, endpoint=(i == nseg - 1))
        for t in ts:
            ra = radii[i][0] + (radii[i + 1][0] - radii[i][0]) * t; rb = radii[i][1] + (radii[i + 1][1] - radii[i][1]) * t
            s = s_acc + t * L
            wob = 1 + wrinkle * (0.6 * np.sin(wr_freq * s + 2.0 * np.sin(th * 2 + ph[0]) + ph[1]) + 0.4 * np.sin(wr_freq * 1.9 * s + 3 * th + ph[2]))
            V.append(a + d * (t * L) + (u[None] * (ra * np.cos(th))[:, None] + v[None] * (rb * np.sin(th))[:, None]) * wob[:, None])
            ds, de = t * L, (1 - t) * L; j0 = IDX[bones[i]]; j1 = j0; w1 = 0.0
            if i > 0 and ds < blend: j1 = IDX[bones[i - 1]]; w1 = 0.5 * (1 - ds / blend)
            elif i < nseg - 1 and de < blend: j1 = IDX[bones[i + 1]]; w1 = 0.5 * (1 - de / blend)
            JW.append((j0, j1, w1))
        s_acc += L
    nr = len(V); V = np.vstack(V); T = []
    for k in range(nr - 1):
        for j in range(segs):
            a = k * segs + j; b = k * segs + (j + 1) % segs; c = a + segs; d_ = b + segs; T += [[a, c, b], [b, c, d_]]
    Jv = np.repeat(np.array([[j0, j1] for j0, j1, _ in JW]), segs, 0); Wv = np.repeat(np.array([[1 - w, w] for _, _, w in JW]), segs, 0)
    for end, on in ((0, caps[0]), (nr - 1, caps[1])):
        if not on: continue
        c = len(V); V = np.vstack([V, V[end * segs:(end + 1) * segs].mean(0)]); Jv = np.vstack([Jv, Jv[end * segs]]); Wv = np.vstack([Wv, Wv[end * segs]])
        T += [[c, end * segs + j, end * segs + (j + 1) % segs] for j in range(segs)]
    T = np.array(T); ctr = path.mean(0)
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); axis_pt = V[T].mean(1)
    # orient outward: compare with the direction away from the nearest path point
    near = path[np.argmin(np.linalg.norm(axis_pt[:, None] - path[None], axis=2), 1)]
    if ((fn * (axis_pt - near)).sum(1) < 0).mean() > 0.5: T = T[:, ::-1]
    SOFT.append(dict(V=V, T=T, C=np.tile(col, (len(V), 1)), J=Jv, W=Wv)); return SOFT[-1]

def ball(bone, c, r, col, mat='hard', ymin=-1.0, wear=0.3, nu=28, nv=16, metal=0.0):
    """Ellipsoid (or dome when ymin > -1) with smooth normals, rigid on one bone."""
    c = np.asarray(c, float); r = np.asarray(r, float); V = []; N = []
    ys = np.linspace(ymin, 1.0, nv)
    for y in ys:
        rr = np.sqrt(max(1 - y * y, 0)); th = np.arange(nu) * 2 * np.pi / nu
        p = np.stack([rr * np.cos(th), np.full(nu, y), rr * np.sin(th)], 1); V.append(c + p * r); n = p / r; N.append(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9))
    V = np.vstack(V); N = np.vstack(N); T = []
    for k in range(nv - 1):
        for j in range(nu):
            a = k * nu + j; b = k * nu + (j + 1) % nu; T += [[a, a + nu, b], [b, a + nu, b + nu]]
    D = np.zeros((len(V), 4)); D[:, 1] = wear; D[:, 3] = metal
    PARTS.append(dict(V=V, N=N, T=np.array(T), C=np.tile(col * (1 + rng.uniform(-.04, .04)), (len(V), 1)), D=D, F=np.zeros(len(V)), bone=bone, mat=mat))

def disc(bone, c, rx, rz, h, col, mat='cloth', n=20, bev=0.006, tilt=(0, 0, 0), **kw):
    """Elliptical band (belt, strap) as a solid slice."""
    th = np.arange(n) * 2 * np.pi / n; ring = np.stack([rx * np.cos(th), np.zeros(n), rz * np.sin(th)], 1)
    pts = np.vstack([ring + [0, h / 2, 0], ring - [0, h / 2, 0]]) @ M.euler(*tilt).T + np.asarray(c, float)
    emit(Fr(bone), pts, col, bev, **kw); PARTS[-1]['mat'] = mat

def tagged(mat, fn, *a, **k):
    n0 = len(PARTS); fn(*a, **k)
    for p in PARTS[n0:]: p['mat'] = mat
cb = lambda *a, **k: tagged('cloth', box, *a, **k)           # fabric / webbing parts
hb = lambda *a, **k: tagged('hard', box, *a, **k)            # armour, plastic, metal
hc = lambda *a, **k: tagged('hard', cyl, *a, **k)

def build():
    PARTS.clear(); SOFT.clear()
    P = lambda n: np.array(J[n], float)
    # ---------------------------------------------------------------- body (cloth, skinned)
    limb([(0, 0.87, 0), (0, 1.00, 0), (0, 1.12, 0), (0, 1.27, 0), (0, 1.42, 0), (0, 1.53, 0), (0, 1.59, 0)],
         [(0.15, 0.115), (0.172, 0.125), (0.158, 0.112), (0.165, 0.118), (0.19, 0.125), (0.15, 0.10), (0.062, 0.062)],
         ['hips', 'hips', 'spine1', 'spine2', 'spine3', 'spine3'], FAB, caps=(True, False), wrinkle=0.02)
    limb([(0, 1.56, 0.0), (0, 1.66, 0.01)], [(0.058, 0.06), (0.056, 0.058)], ['neck'], NAVY, wrinkle=0.02)
    ball('head', (0, 1.70, 0.012), (0.088, 0.108, 0.102), NAVY, mat='cloth')                     # balaclava
    sh, el, wr = P('upperarm.L'), P('forearm.L'), P('hand.L')
    limb([sh - [0.05 * ca, -0.05 * sa, 0], sh, el, wr], [(0.068, 0.068), (0.066, 0.066), (0.052, 0.052), (0.04, 0.041)], ['upperarm.L', 'upperarm.L', 'forearm.L'], FAB, ref=(0, 0, 1), wrinkle=0.04, wr_freq=46)
    hp, kn, an = P('thigh.L'), P('shin.L'), P('foot.L')
    limb([hp + [0, 0.06, 0], hp - [0, 0.04, 0], kn, an + [0, 0.02, 0]], [(0.10, 0.108), (0.105, 0.112), (0.078, 0.084), (0.058, 0.062)], ['thigh.L', 'thigh.L', 'shin.L'], FAB2, wrinkle=0.035, wr_freq=40)
    nsoft_side = len(SOFT)
    left0 = len(PARTS)
    # ---------------------------------------------------------------- left arm kit
    ua = Fr.seg('upperarm.L', sh, el)
    hb(ua, (0.074, -0.085, 0.0), (0.028, 0.17, 0.15), ARM, bev=0.012, top=(1, 0.8), bot=(1, 0.9), wear=0.32)          # shoulder plates (two overlapping)
    hb(ua, (0.066, -0.20, 0.0), (0.024, 0.10, 0.125), ARM2, bev=0.01, bot=(1, 0.75), wear=0.32)
    tagged('hard', bolts, ua, [(0.09, -0.04, 0.05), (0.09, -0.04, -0.05)], (1, 0, 0), r=0.007, h=0.005)
    disc('upperarm.L', ua.W((0, -0.215, 0)), 0.064, 0.064, 0.028, BLACK, tilt=(0, 0, 90 - 41), n=16)
    fa = Fr.seg('forearm.L', el, wr)
    hb(fa, (0.0, 0.0, -0.05), (0.095, 0.11, 0.045), ARM2, bev=0.014, wear=0.32)                                      # elbow pad
    hb(fa, (0.047, -0.14, 0.0), (0.024, 0.16, 0.082), ARM, bev=0.01, bot=(1, 0.8), wear=0.32)                        # forearm guard
    disc('forearm.L', fa.W((0, -0.09, 0)), 0.052, 0.052, 0.02, WEB2, tilt=(0, 0, 49), n=14); disc('forearm.L', fa.W((0, -0.2, 0)), 0.046, 0.046, 0.02, WEB2, tilt=(0, 0, 49), n=14)
    hd = Fr('hand.L', wr, fa.R)
    tagged('cloth', cyl, hd, (0, 0.03, 0), (0, -0.03, 0), 0.046, GLOVE, segs=14, bev=0.008)
    cb(hd, (0.0, -0.075, 0.0), (0.034, 0.10, 0.092), GLOVE, bev=0.012)
    hb(hd, (0.02, -0.07, 0.0), (0.012, 0.06, 0.075), ARM2, bev=0.005, wear=0.32)                                      # knuckle plate
    for k, fz in enumerate((-0.034, -0.011, 0.012, 0.035)):
        cb(hd, (-0.004, -0.158 - 0.006 * (1.5 - abs(k - 1.5)), fz), (0.022, 0.075, 0.02), GLOVE, bev=0.007, rot=(0, 0, -8))
    cb(hd, (-0.006, -0.085, 0.062), (0.022, 0.07, 0.024), GLOVE, bev=0.008, rot=(-28, 0, -6))
    # ---------------------------------------------------------------- left leg kit
    f = Fr('thigh.L')
    disc('thigh.L', (0.106, 0.76, 0.0), 0.112, 0.118, 0.035, WEB2, n=18); disc('thigh.L', (0.110, 0.66, 0.003), 0.103, 0.109, 0.035, WEB2, n=18)
    f = Fr('shin.L'); x = 0.118
    hb(f, (x, 0.525, 0.082), (0.125, 0.15, 0.05), ARM, bev=0.02, top=(0.72, 1), bot=(0.86, 1), wear=0.32)             # knee pad
    hb(f, (x, 0.535, 0.108), (0.07, 0.07, 0.014), ARM2, bev=0.006, wear=0.32)
    hb(f, (x, 0.30, 0.058), (0.118, 0.30, 0.05), ARM, bev=0.018, top=(1, 1), bot=(0.8, 1), wear=0.32)                 # shin guard
    hb(f, (x, 0.31, 0.086), (0.035, 0.2, 0.012), ARM2, bev=0.005, wear=0.32)
    for sx in (-1, 1): hb(f, (x + sx * 0.062, 0.30, 0.012), (0.022, 0.27, 0.09), ARM2, bev=0.009, bot=(1, 0.8), wear=0.32)
    disc('shin.L', (0.117, 0.41, 0.006), 0.076, 0.08, 0.025, WEB2, n=16); disc('shin.L', (0.121, 0.21, -0.008), 0.068, 0.07, 0.025, WEB2, n=16)
    f = Fr('foot.L'); x = 0.125
    tagged('cloth', cyl, f, (x, 0.07, -0.02), (x, 0.21, -0.018), 0.062, BOOT, segs=16, bev=0.012)                    # boot shaft
    cb(f, (x, 0.075, -0.005), (0.102, 0.10, 0.17), BOOT, bev=0.03)
    hb(f, (x, 0.018, 0.0), (0.108, 0.036, 0.2), BLACK, bev=0.01, metal=1)                                            # sole
    hb(f, (x, 0.03, -0.085), (0.1, 0.06, 0.05), BLACK, bev=0.012, metal=1)
    for k in range(4): cb(f, (x, 0.12 + k * 0.022, 0.043 - k * 0.006), (0.05, 0.006, 0.008), DARK, bev=0.002)        # laces
    f = Fr('toe.L')
    cb(f, (x, 0.062, 0.135), (0.102, 0.075, 0.13), BOOT, bev=0.03, top=(0.9, 0.7))
    hb(f, (x, 0.018, 0.14), (0.108, 0.036, 0.13), BLACK, bev=0.01, metal=1)
    # ---------------------------------------------------------------- mirror arms and legs
    for p in PARTS[left0:]:
        PARTS.append(dict(V=p['V'] * [-1, 1, 1], N=p['N'] * [-1, 1, 1], T=p['T'][:, ::-1].copy(), C=p['C'].copy(), D=p['D'].copy(), F=p['F'].copy(), bone=p['bone'][:-1] + 'R' if p['bone'].endswith('.L') else p['bone'], mat=p['mat']))
    for s in SOFT[:nsoft_side]:
        if not any(NAMES[j].endswith('.L') for j in np.unique(s['J'])): continue
        Jm = np.vectorize(lambda j: IDX[NAMES[j][:-1] + 'R'] if NAMES[j].endswith('.L') else j)(s['J'])
        SOFT.append(dict(V=s['V'] * [-1, 1, 1], T=s['T'][:, ::-1].copy(), C=s['C'].copy(), J=Jm, W=s['W'].copy()))

    # ---------------------------------------------------------------- thigh rigs (different each side)
    f = Fr('thigh.R')
    hb(f, (-0.222, 0.72, 0.0), (0.05, 0.21, 0.115), DARK, bev=0.014, bot=(1, 0.7), wear=0.3)                         # holster
    hb(f, (-0.228, 0.85, -0.01), (0.036, 0.09, 0.05), BLACK, bev=0.01, rot=(-12, 0, 0), metal=1)                      # pistol grip
    cb(f, (-0.2, 0.83, 0.0), (0.012, 0.2, 0.05), WEB2, bev=0.004)
    f = Fr('thigh.L')
    cb(f, (0.225, 0.70, 0.0), (0.062, 0.17, 0.12), WEB, bev=0.018); cb(f, (0.232, 0.765, 0.0), (0.066, 0.05, 0.125), WEB2, bev=0.012)
    cb(f, (0.2, 0.83, 0.0), (0.012, 0.2, 0.05), WEB2, bev=0.004)
    # ---------------------------------------------------------------- belt line
    f = Fr('hips')
    disc('hips', (0, 1.03, 0.0), 0.188, 0.142, 0.055, WEB2, n=24)
    hb(f, (0, 1.03, 0.142), (0.06, 0.045, 0.02), DARK, bev=0.006, metal=1)
    for sx in (-1, 1):
        cb(f, (sx * 0.165, 1.01, 0.085), (0.085, 0.12, 0.06), WEB, bev=0.016, rot=(0, sx * 28, 0)); cb(f, (sx * 0.168, 1.055, 0.09), (0.09, 0.035, 0.066), WEB2, bev=0.01, rot=(0, sx * 28, 0))
        cb(f, (sx * 0.125, 1.01, -0.125), (0.09, 0.12, 0.06), WEB, bev=0.016, rot=(0, sx * -20, 0)); cb(f, (sx * 0.2, 1.0, -0.02), (0.05, 0.1, 0.09), WEB, bev=0.014)
    # ---------------------------------------------------------------- vest, plates, pouches, pack
    f = Fr('spine3')
    cb(f, (0, 1.385, 0.0), (0.385, 0.29, 0.285), WEB2, bev=0.05)                                                     # carrier
    hb(f, (0, 1.385, 0.135), (0.27, 0.25, 0.05), ARM, bev=0.022, top=(0.72, 1), rot=(-5, 0, 0), wear=0.32)            # front plate
    hb(f, (0, 1.40, 0.166), (0.15, 0.07, 0.016), ARM2, bev=0.006, rot=(-5, 0, 0), wear=0.32)
    tagged('hard', bolts, f, [(sx * 0.095, 1.30, 0.165) for sx in (-1, 1)], (0, 0, 1), r=0.007, h=0.005)
    hb(f, (0, 1.40, -0.148), (0.27, 0.22, 0.045), ARM, bev=0.02, top=(0.8, 1), wear=0.32)                             # back plate
    for sx in (-1, 1):
        cb(f, (sx * 0.115, 1.535, 0.0), (0.06, 0.022, 0.26), WEB, bev=0.008); cb(f, (sx * 0.115, 1.50, 0.125), (0.06, 0.08, 0.022), WEB, bev=0.008, rot=(-25, 0, 0)); cb(f, (sx * 0.115, 1.50, -0.125), (0.06, 0.08, 0.022), WEB, bev=0.008, rot=(25, 0, 0))
    hb(f, (0.15, 1.44, 0.15), (0.055, 0.11, 0.04), BLACK, bev=0.01, metal=1)                                         # radio
    hc(f, (0.165, 1.49, 0.15), (0.172, 1.70, 0.14), 0.004, BLACK, segs=6, bev=0.0, metal=1)
    hc(f, (0.105, 1.40, -0.2), (0.12, 1.74, -0.21), 0.004, BLACK, segs=6, bev=0.0, metal=1)
    f = Fr('spine2')
    cb(f, (0, 1.215, 0.0), (0.37, 0.14, 0.27), WEB2, bev=0.04)                                                       # cummerbund
    for k, px_ in enumerate((-0.135, -0.045, 0.045, 0.135)):                                                         # magazine pouches
        cb(f, (px_, 1.21, 0.158), (0.078, 0.135, 0.055), WEB, bev=0.012); cb(f, (px_, 1.268, 0.165), (0.082, 0.04, 0.062), WEB2, bev=0.01)
        cb(f, (px_, 1.20, 0.188), (0.02, 0.1, 0.006), DARK, bev=0.002)
    cb(f, (0, 1.24, -0.19), (0.25, 0.25, 0.105), WEB, bev=0.03)                                                      # pack
    for k in range(4): cb(f, (0, 1.16 + k * 0.05, -0.245), (0.2, 0.02, 0.008), WEB2, bev=0.003)
    cb(f, (0, 1.375, -0.19), (0.26, 0.04, 0.11), WEB2, bev=0.014)
    for sx in (-1, 1): cb(f, (sx * 0.165, 1.2, -0.15), (0.07, 0.13, 0.08), WEB, bev=0.016)
    # ---------------------------------------------------------------- helmet, goggles, respirator (own design)
    f = Fr('head')
    ball('head', (0, 1.715, 0.0), (0.112, 0.128, 0.128), ARM, ymin=-0.02, wear=0.45)                                 # shell
    disc('head', (0, 1.716, 0.0), 0.117, 0.133, 0.016, ARM2, mat='hard', n=28, wear=0.6)                              # rim
    hb(f, (0, 1.838, -0.005), (0.04, 0.014, 0.15), ARM2, bev=0.005, wear=0.32)                                        # crest rail
    hb(f, (0, 1.79, 0.108), (0.05, 0.05, 0.024), BLACK, bev=0.008, rot=(-28, 0, 0), metal=1)                         # front mount
    for sx in (-1, 1):
        hb(f, (sx * 0.112, 1.755, -0.005), (0.014, 0.026, 0.11), BLACK, bev=0.005, metal=1)                          # side rails
        hc(f, (sx * 0.085, 1.685, -0.005), (sx * 0.128, 1.685, -0.005), 0.047, DARK, segs=18, bev=0.008, metal=1)    # ear cups
        hc(f, (sx * 0.05, 1.628, 0.098), (sx * 0.075, 1.618, 0.135), 0.03, DARK, segs=16, bev=0.006, metal=1)        # filter canisters
        hc(f, (sx * 0.075, 1.618, 0.135), (sx * 0.078, 1.617, 0.14), 0.022, BLACK, segs=16, bev=0.0, metal=1)
    hc(f, (0.118, 1.67, 0.0), (0.085, 1.645, 0.1), 0.004, BLACK, segs=6, bev=0.0, metal=1)                           # boom mic
    disc('head', (0, 1.708, 0.002), 0.115, 0.131, 0.03, WEB2, n=24)                                                  # goggle strap
    hb(f, (0, 1.708, 0.105), (0.168, 0.066, 0.032), BLACK, bev=0.014, metal=1)                                       # goggle frame
    hb(f, (0, 1.708, 0.121), (0.148, 0.046, 0.01), GLASS, bev=0.004, metal=1, wear=0.0, stripes=1.0, tint=0.0)       # lens
    hb(f, (0, 1.635, 0.098), (0.085, 0.07, 0.05), DARK, bev=0.02, bot=(0.7, 0.8), metal=1)                           # half mask
    hc(f, (0, 1.63, 0.12), (0, 1.628, 0.132), 0.018, BLACK, segs=12, bev=0.003, metal=1)
    hc(f, (-0.06, 1.80, -0.1), (-0.06, 1.83, -0.105), 0.012, DARK, segs=10, bev=0.003, metal=1)                      # strobe
    for p in PARTS:
        p.setdefault('mat', 'hard')
    return PARTS, SOFT

def export(build_fn, out_name, gen, custom_clips=None, about_node='Trooper', cloth_scale=60.0, hard_scale=5.5):
    parts, soft = build_fn()
    def normals(V, T):
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros_like(V)
        for k in range(3): np.add.at(N, T[:, k], fn)
        return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    G = {k: dict(V=[], N=[], T=[], C=[], J=[], W=[], D=[], UV=[], n=0) for k in ('cloth', 'hard', 'skin', 'photo')}
    def push(g, V, N, T, C, Jv, Wv, D, UV=None):
        g['UV'].append(np.zeros((len(V), 2)) if UV is None else UV); g['V'].append(V); g['N'].append(N); g['T'].append(T + g['n']); g['C'].append(C); g['J'].append(Jv); g['W'].append(Wv); g['D'].append(D); g['n'] += len(V)
    for s in soft:
        push(G[s.get('mat', 'cloth')], s['V'], normals(s['V'], s['T']), s['T'], s['C'], s['J'], s['W'], np.zeros((len(s['V']), 4)), s.get('UV'))
    for p in parts:
        n = len(p['V']); Jv = np.zeros((n, 2), int); Jv[:, 0] = IDX[p['bone']]; Wv = np.zeros((n, 2)); Wv[:, 0] = 1
        push(G[p['mat']], p['V'], p['N'], p['T'], p['C'], Jv, Wv, p['D'])
    G = {k: g for k, g in G.items() if g['n']}
    for g in G.values():
        for k in ('V', 'N', 'T', 'C', 'J', 'W', 'D', 'UV'): g[k] = np.vstack(g[k])
        V, N, T = g['V'], g['N'], g['T']; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-14]
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); fl = (fn * N[T].mean(1)).sum(1) < 0; T[fl] = T[fl][:, ::-1]; g['T'] = T
    # ambient occlusion over everything
    allV = np.vstack([g['V'] for g in G.values()]); h = 0.011; lo = allV.min(0) - 0.15; dims = np.ceil((allV.max(0) + 0.15 - lo) / h).astype(int); occ = np.zeros(dims, bool)
    for g in G.values():
        tri = g['V'][g['T']]
        for (u, v) in [(a / 5, b / 5) for a in range(6) for b in range(6 - a)]:
            Pp = tri[:, 0] * (1 - u - v) + tri[:, 1] * u + tri[:, 2] * v; ij = np.floor((Pp - lo) / h).astype(int); occ[ij[:, 0], ij[:, 1], ij[:, 2]] = True
    dirs = np.random.default_rng(3).normal(size=(36, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    for g in G.values():
        V, N = g['V'], g['N']; ao = np.zeros(len(V)); ws = np.zeros(len(V))
        for d in dirs:
            cv = N @ d; dd = np.where(cv[:, None] < 0, -d, d); w = np.abs(cv) + 0.05; hit = np.zeros(len(V))
            for dist in (0.025, 0.045, 0.075, 0.12, 0.18):
                Pp = V + N * 0.016 + dd * dist; ij = np.clip(np.floor((Pp - lo) / h).astype(int), 0, dims - 1); hit = np.maximum(hit, occ[ij[:, 0], ij[:, 1], ij[:, 2]] * (1.0 - dist / 0.24))
            ao += w * (1 - hit); ws += w
        g['ao'] = 0.28 + 0.72 * np.clip(ao / ws, 0, 1) ** 1.2
    if 'photo' in G: G['photo']['ao'][:] = 1.0          # the pictures already carry their own shading
    print(' '.join('%s %d tris' % (k, len(g['T'])) for k, g in G.items()), 'parts', len(parts), file=sys.stderr)

    # ---------------------------------------------------------------- clips
    def q_axis(ax, deg):
        a = np.radians(deg) / 2; ax = np.asarray(ax, float); return np.array([*(ax / np.linalg.norm(ax) * np.sin(a)), np.cos(a)])
    def q_mul(a, b):
        ax, ay, az, aw = a; bx, by, bz, bw = b
        return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
    def q_conj(q): return np.array([-q[0], -q[1], -q[2], q[3]])
    def q_rot(q, v): u = q[:3]; return v + 2 * np.cross(u, np.cross(u, v) + q[3] * v)
    def q_between(a, b):
        a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); q = np.array([*np.cross(a, b), 1 + a @ b]); return q / np.linalg.norm(q)
    QI = np.array([0, 0, 0, 1.0]); rx = lambda d: q_axis((1, 0, 0), d); ry = lambda d: q_axis((0, 1, 0), d); rz = lambda d: q_axis((0, 0, 1), d)
    def qm(*q):
        o = QI
        for k in q: o = q_mul(o, k)
        return o
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    TAU = 2 * np.pi; sin = np.sin; cos = np.cos
    L1 = np.linalg.norm(LOCAL_T[IDX['shin.L']]); L2 = np.linalg.norm(LOCAL_T[IDX['foot.L']]); ANK = {S: HEAD[IDX['foot.' + S]].copy() for S in 'LR'}
    class Pose:
        def __init__(s):
            s.rot = {}; s.hips = np.zeros(3); s.foot = {S: dict(p=ANK[S].copy(), pitch=0.0, yaw=0.0, toe=0.0) for S in 'LR'}
        def r(s, b, q): s.rot[b] = q_mul(s.rot.get(b, QI), q)
        def arm(s, S, down=37.0, fwd=0.0, elbow=12.0, twist=0.0):
            """down: degrees the arm is lowered from the A-pose; fwd: swing forward; elbow: flex."""
            sg = 1 if S == 'L' else -1; up = qm(rx(-fwd), rz(-sg * down), ry(sg * twist)); s.rot['upperarm.' + S] = up
            s.rot['forearm.' + S] = qm(q_conj(up), rx(-elbow), up)
    def solve(p):
        rot = np.tile(QI, (NB, 1)); tr = LOCAL_T.copy()
        for b, q in p.rot.items(): rot[IDX[b]] = q / np.linalg.norm(q)
        tr[IDX['hips']] = tr[IDX['hips']] + p.hips; hw = rot[IDX['hips']]; hp = tr[IDX['hips']]
        for S in 'LR':
            th, sh, ft, to = (IDX[n + S] for n in ('thigh.', 'shin.', 'foot.', 'toe.')); f = p.foot[S]
            Hp = hp + q_rot(hw, LOCAL_T[th]); v = np.asarray(f['p'], float) - Hp; Dn = np.linalg.norm(v); Dc = min(Dn, (L1 + L2) * 0.999); dv = v / Dn
            aa = (L1 * L1 - L2 * L2 + Dc * Dc) / (2 * Dc); hh = np.sqrt(max(L1 * L1 - aa * aa, 0)); pole = q_rot(ry(f['yaw']), np.array([0, 0.05, 1.0])); pole = pole - (pole @ dv) * dv; pole /= np.linalg.norm(pole)
            K = Hp + dv * aa + pole * hh; thW = q_between(LOCAL_T[sh], K - Hp); shW = q_between(LOCAL_T[ft], Hp + dv * Dc - K); ftW = q_mul(ry(f['yaw']), rx(f['pitch']))
            rot[th] = q_mul(q_conj(hw), thW); rot[sh] = q_mul(q_conj(thW), shW); rot[ft] = q_mul(q_conj(shW), ftW); rot[to] = rx(f['toe'])
        return rot, tr
    def idle(t, dur):
        p = Pose(); w = TAU * t / dur; b = sin(2 * w)
        p.hips = np.array([0.012 * sin(w), -0.012 - 0.004 * b, 0]); p.r('hips', rz(-1.2 * sin(w))); p.r('spine2', rx(0.8 * b)); p.r('spine3', qm(rx(0.8 * b), rz(1.0 * sin(w))))
        p.r('head', qm(ry(10 * sin(w + 0.5)), rx(2 * sin(2 * w))))
        for S, sg in (('L', 1), ('R', -1)): p.arm(S, 39 + 1.0 * b, 3 + 2 * sin(w + sg), 16 + 3 * b)
        return p
    def gait(t, dur, S_, duty, lift, drop, armsw, elbow, lean):
        p = Pose(); ph = (t / dur) % 1.0; w = TAU * ph
        for Sd, o in (('L', 0.0), ('R', 0.5)):
            f = p.foot[Sd]; u = (ph + o) % 1.0; z0 = ANK[Sd][2] + 0.02; f['p'][0] *= 0.72
            if u < duty:
                f['p'][2] = z0 + S_ / 2 - S_ * u / duty; k = ss(duty * 0.7, duty, u); f['pitch'] = 22 * k; f['toe'] = -24 * k; f['p'][1] += 0.05 * k
            else:
                s = (u - duty) / (1 - duty); f['p'][2] = z0 - S_ / 2 + S_ * ss(0, 1, s); f['p'][1] += 0.05 * (1 - ss(0, 0.3, s)) + lift * sin(np.pi * s) ** 1.1
                f['pitch'] = 22 * (1 - ss(0, 0.4, s)) + 30 * lift * 4 * sin(np.pi * s) * (1 - s) - 12 * ss(0.6, 0.95, s) * (1 - ss(0.95, 1, s)); f['toe'] = -24 * (1 - ss(0, 0.3, s))
        p.hips = np.array([0.02 * sin(w + 0.8), -drop - 0.018 * cos(2 * w + 0.4), 0.0]); p.r('hips', qm(ry(6 * sin(w + 0.3)), rz(-2.5 * sin(w + 0.8)), rx(lean * 0.3)))
        p.r('spine1', rx(lean * 0.3)); p.r('spine2', qm(ry(-5 * sin(w + 0.3)), rx(lean * 0.2))); p.r('spine3', qm(ry(-6 * sin(w + 0.3)), rx(lean * 0.2))); p.r('head', qm(ry(5 * sin(w + 0.3)), rx(-lean * 0.5)))
        for Sd, o in (('L', np.pi), ('R', 0.0)):
            a = sin(w + o + 0.2); p.arm(Sd, 40, armsw * a, elbow + 0.35 * armsw * max(a, -0.3))
        return p
    WK = dict(S=0.88, duty=0.62, dur=1.05); RN = dict(S=1.2, duty=0.4, dur=0.68)
    walk = lambda t, d: gait(t, d, WK['S'], WK['duty'], 0.09, 0.035, 20, 18, 4)
    run = lambda t, d: gait(t, d, RN['S'], RN['duty'], 0.22, 0.07, 42, 75, 14)
    def salute(t, dur):
        p = idle(t * 0.0, 6.0); k = ss(0.2, 0.9, t) * (1 - ss(dur - 0.9, dur - 0.2, t))
        p.arm('R', 39 - 62 * k, 18 * k, 16 + 112 * k, twist=-35 * k); p.r('hand.R', rz(-10 * k)); p.r('spine3', rx(-3 * k)); p.r('head', rx(-4 * k)); p.arm('L', 41, 0, 8); return p
    def cover(t, dur):
        p = Pose(); k = ss(0.15, 0.9, t) * (1 - ss(dur - 1.0, dur - 0.2, t)); lk = sin(TAU * (t - 1.0) / 1.6) * ss(1.0, 1.3, t) * (1 - ss(dur - 1.3, dur - 1.0, t))
        p.hips = np.array([0, -0.012 - 0.36 * k, -0.08 * k]); p.r('hips', rx(14 * k)); p.r('spine1', rx(10 * k)); p.r('spine2', rx(8 * k)); p.r('spine3', rx(6 * k)); p.r('head', qm(ry(38 * lk), rx(-26 * k)))
        p.foot['L']['p'][2] += 0.16 * k; p.foot['R']['p'][2] -= 0.2 * k; p.foot['R']['pitch'] = 34 * k; p.foot['R']['toe'] = -34 * k; p.foot['R']['p'][1] += 0.07 * k
        p.arm('L', 39 - 8 * k, 44 * k, 16 + 62 * k); p.arm('R', 39 - 4 * k, 30 * k, 16 + 84 * k); return p
    def scan(t, dur):
        p = idle(t, 6.0); a = sin(TAU * t / dur) * ss(0, 0.5, t) * (1 - ss(dur - 0.5, dur, t)); p.r('spine2', ry(12 * a)); p.r('spine3', ry(14 * a)); p.r('head', ry(34 * a)); return p
    CLIPS = [('Idle', idle, 6.0, dict(loop=True)), ('Walk', walk, WK['dur'], dict(loop=True, speed=WK['S'] / (WK['duty'] * WK['dur']))), ('Run', run, RN['dur'], dict(loop=True, speed=RN['S'] / (RN['duty'] * RN['dur']))),
             ('Hand Signal', salute, 3.2, dict(loop=False)), ('Take Cover', cover, 5.0, dict(loop=False)), ('Scan', scan, 4.5, dict(loop=False))]

    if custom_clips: CLIPS = custom_clips(dict(Pose=Pose, idle=idle, gait=gait, ss=ss, sin=sin, cos=cos, TAU=TAU, rx=rx, ry=ry, rz=rz, qm=qm, ANK=ANK))
    # ---------------------------------------------------------------- fabric maps from the Parallax Texture Generator
    pd_ = '/home/claude/ptool/out_burlap/'; gi = lambda k: cv2.imread(glob.glob(pd_ + '*_' + k + '.png')[0], cv2.IMREAD_UNCHANGED)
    alb = gi('albedo')[..., :3].astype(np.float32); lum = alb.mean(2); det = np.clip(0.55 + 0.4 * (lum / lum.mean() - 1.0) * 0.6 + 0.0, 0, 1.0); det = det / det.mean() * 0.55
    def webp(bgr, q):
        b = io.BytesIO(); Image.fromarray(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)).save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    fab_a = webp(cv2.cvtColor((det * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR), 90); fab_n = webp(gi('normal_gl')[..., :3], 92)

    # ---------------------------------------------------------------- GLB
    chunks = []; views = []; accs = []; F32, U8, U32 = 5126, 5121, 5125
    def view(data, target=None):
        o = sum(len(c) for c in chunks); chunks.append(data + b'\x00' * ((-len(data)) % 4)); v = {'buffer': 0, 'byteOffset': o, 'byteLength': len(data)}
        if target: v['target'] = target
        views.append(v); return len(views) - 1
    def acc(arr, ct, typ, norm=False, target=None, mm=False):
        arr = np.ascontiguousarray(arr); a = {'bufferView': view(arr.tobytes(), target), 'componentType': ct, 'count': len(arr), 'type': typ}
        if norm: a['normalized'] = True
        if mm: a['min'] = arr.reshape(len(arr), -1).min(0).tolist(); a['max'] = arr.reshape(len(arr), -1).max(0).tolist()
        accs.append(a); return len(accs) - 1
    images = [{'bufferView': view(fab_a), 'mimeType': 'image/webp', 'name': 'fabric_detail'}, {'bufferView': view(fab_n), 'mimeType': 'image/webp', 'name': 'fabric_normal'}]
    textures = [{'extensions': {'EXT_texture_webp': {'source': i}}} for i in range(2)]
    prims = []
    MATS = {'cloth': {'name': 'Cloth and webbing', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.92}, 'normalTexture': {'index': 1, 'scale': 0.7}, 'extras': {'matScale': cloth_scale, 'source': 'parallax-texture-generator: Woven fabric'}},
            'hard': {'name': 'Armour and hardware', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.6}, 'extras': {'procedural': 'mech', 'matScale': hard_scale}},
            'skin': {'name': 'Skin', 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.62}}}
    if PHOTO:   # photo-projected, parallax-mapped skin for the whole figure: images 2..5 = colour, normal, ORM, height
        for nme, blob_ in zip(('photo_colour', 'photo_normal', 'photo_orm', 'photo_height'), PHOTO['images']): images.append({'bufferView': view(blob_), 'mimeType': 'image/webp', 'name': nme}); textures.append({'extensions': {'EXT_texture_webp': {'source': len(images) - 1}}})
        MATS['photo'] = {'name': 'Projected photo', 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 2}, 'metallicFactor': 0.0, 'roughnessFactor': 0.86},
                         'extras': {'parallax': {'texture': 5, 'depth': PHOTO['depth'], 'source': 'parallax-texture-generator (photo material)'}}}
    # woven-fabric height from the Parallax Texture Generator: tri-planar parallax on the cloth
    fh = gi('height16').astype(np.float32); fh = (fh if fh.ndim == 2 else fh[..., 0]) / (65535 if fh.max() > 255 else 255)
    images.append({'bufferView': view(webp(cv2.cvtColor((fh * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR), 90)), 'mimeType': 'image/webp', 'name': 'fabric_height'}); textures.append({'extensions': {'EXT_texture_webp': {'source': len(images) - 1}}})
    MATS['cloth']['extras']['parallax'] = {'texture': len(textures) - 1, 'depth': [0.045, 0.045], 'source': 'parallax-texture-generator: Woven fabric'}
    materials = []
    for mi, key in enumerate(G):
        g = G[key]; materials.append(MATS[key]); n = len(g['V']); Jv = np.zeros((n, 4), np.uint8); Jv[:, :2] = g['J']; Wv = np.zeros((n, 4), np.float32); Wv[:, :2] = g['W']
        col = np.concatenate([np.clip(g['C'] * (g['ao'][:, None] if key != 'hard' else 1), 0, 1), np.ones((n, 1)) if key != 'hard' else g['ao'][:, None]], 1)
        at = {'POSITION': acc(g['V'].astype(np.float32), F32, 'VEC3', target=34962, mm=True), 'NORMAL': acc(g['N'].astype(np.float32), F32, 'VEC3', target=34962),
              'COLOR_0': acc(np.round(col * 255).astype(np.uint8), U8, 'VEC4', True, 34962), 'JOINTS_0': acc(Jv, U8, 'VEC4', target=34962), 'WEIGHTS_0': acc(Wv, F32, 'VEC4', target=34962)}
        if key == 'photo': at['TEXCOORD_0'] = acc(g['UV'].astype(np.float32), F32, 'VEC2', target=34962)
        if key == 'hard': at['_DETAIL'] = acc(np.round(np.clip(g['D'], 0, 1) * 255).astype(np.uint8), U8, 'VEC4', True, 34962); at['_FOLD'] = acc(np.zeros(n, np.float32), F32, 'SCALAR', target=34962)
        prims.append({'attributes': at, 'indices': acc(g['T'].astype(np.uint32).ravel(), U32, 'SCALAR', target=34963), 'material': mi})
    nodes = []
    for i, name in enumerate(NAMES):
        nd = {'name': name, 'translation': LOCAL_T[i].tolist()}; chn = [k for k in range(NB) if PARENT[k] == i]
        if chn: nd['children'] = chn
        nodes.append(nd)
    ibm = np.tile(np.eye(4, dtype=np.float32), (NB, 1, 1)); ibm[:, :3, 3] = -HEAD; ibm_acc = acc(np.transpose(ibm, (0, 2, 1)).copy(), F32, 'MAT4')
    nodes.append({'name': about_node + 'Mesh', 'mesh': 0, 'skin': 0}); nodes.append({'name': about_node, 'children': [0, NB]})
    anims = []
    for name, fn_, dur, extra in CLIPS:
        n = int(round(dur * 30)) + 1; times = np.linspace(0, dur, n); R = np.zeros((n, NB, 4)); Tr = np.zeros((n, NB, 3))
        for i, t in enumerate(times): R[i], Tr[i] = solve(fn_(t if not extra.get('loop') or i < n - 1 else 0.0, dur))
        for i in range(1, n):
            fl = (R[i] * R[i - 1]).sum(1) < 0; R[i][fl] *= -1
        ta = acc(times.astype(np.float32), F32, 'SCALAR'); accs[ta]['min'] = [0.0]; accs[ta]['max'] = [float(dur)]; sm = []; chs = []
        for b in range(NB):
            if np.abs(R[:, b] - QI).max() > 1e-5: sm.append({'input': ta, 'output': acc(R[:, b].astype(np.float32), F32, 'VEC4'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': b, 'path': 'rotation'}})
            if np.abs(Tr[:, b] - LOCAL_T[b]).max() > 1e-6: sm.append({'input': ta, 'output': acc(Tr[:, b].astype(np.float32), F32, 'VEC3'), 'interpolation': 'LINEAR'}); chs.append({'sampler': len(sm) - 1, 'target': {'node': b, 'path': 'translation'}})
        anims.append({'name': name, 'samplers': sm, 'channels': chs, 'extras': extra})
    blob = b''.join(chunks)
    gltf = {'asset': {'version': '2.0', 'generator': gen}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': [{'name': about_node, 'primitives': prims}],
            'skins': [{'joints': list(range(NB)), 'inverseBindMatrices': ibm_acc, 'skeleton': 0}], 'materials': materials, 'animations': anims, 'images': images, 'textures': textures, 'extensionsUsed': ['EXT_texture_webp'],
            'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
    js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob
    open('/home/claude/trooper/%s.glb' % out_name, 'wb').write(out)
    open('/home/claude/trooper/%s.js' % out_name, 'w').write('window.' + out_name.upper() + '_GLB_DEFLATE_B64="' + base64.b64encode(zlib.compress(out, 9)).decode() + '";\n')
    print('%s.glb %.2f MB, %d tris, %d bones, size %s' % (out_name, len(out) / 1e6, sum(len(g['T']) for g in G.values()), NB, np.round(allV.max(0) - allV.min(0), 2)), file=sys.stderr)

if __name__ == '__main__':
    export(build, 'trooper', 'trooper-builder')
