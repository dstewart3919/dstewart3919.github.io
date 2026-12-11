"""Assemble the mech parts, bake AO, rig, animate and export mech.glb + mech.js.
   python3 build_mech.py            (about 20 s)"""
import sys, json, struct, zlib, base64
import numpy as np
import mech_model as M

# ============================================================== geometry
parts = M.build()
NAMES, HEAD, PARENT = M.skeleton()
IDX = {n: i for i, n in enumerate(NAMES)}
NB = len(NAMES)
LOCAL_T = np.array([HEAD[i] - (HEAD[PARENT[i]] if PARENT[i] >= 0 else 0) for i in range(NB)])

V = []; N = []; T = []; C = []; D = []; F = []; B = []
off = 0
for p in parts:
    V.append(p['V']); N.append(p['N']); T.append(p['T'] + off); C.append(p['C']); D.append(p['D']); F.append(p['F'])
    B.append(np.full(len(p['V']), IDX[p['bone']])); off += len(p['V'])
V, N, T, C, D, F, B = np.vstack(V), np.vstack(N), np.vstack(T), np.vstack(C), np.vstack(D), np.concatenate(F), np.concatenate(B)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
# winding must agree with the normals
fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
flip = (fn * N[T].mean(1)).sum(1) < 0
T[flip] = T[flip][:, ::-1]
print('parts %d, raw tris %d' % (len(parts), len(T)), file=sys.stderr)


def subdivide(V, N, T, C, D, F, B, maxlen):
    """1 -> 4 split of triangles with a long edge, so the baked AO has somewhere to live."""
    e = np.stack([np.linalg.norm(V[T[:, 1]] - V[T[:, 0]], axis=1), np.linalg.norm(V[T[:, 2]] - V[T[:, 1]], axis=1), np.linalg.norm(V[T[:, 0]] - V[T[:, 2]], axis=1)], 1)
    big = e.max(1) > maxlen
    if not big.any(): return V, N, T, C, D, F, B, False
    Tb = T[big]; nb = len(Tb); n0 = len(V)
    mids = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        mids.append((Tb[:, a], Tb[:, b]))
    newV = []; newN = []; newC = []; newD = []; newF = []; newB = []
    for a, b in mids:
        newV.append((V[a] + V[b]) / 2); nn = N[a] + N[b]; newN.append(nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9))
        newC.append((C[a] + C[b]) / 2); newD.append((D[a] + D[b]) / 2); newF.append((F[a] + F[b]) / 2); newB.append(B[a])
    m01 = n0 + np.arange(nb); m12 = m01 + nb; m20 = m12 + nb
    T2 = np.vstack([T[~big], np.stack([Tb[:, 0], m01, m20], 1), np.stack([m01, Tb[:, 1], m12], 1), np.stack([m20, m12, Tb[:, 2]], 1), np.stack([m01, m12, m20], 1)])
    return (np.vstack([V] + newV), np.vstack([N] + newN), T2, np.vstack([C] + newC), np.vstack([D] + newD), np.concatenate([F] + newF), np.concatenate([B] + newB), True)


for it in range(3):
    V, N, T, C, D, F, B, ch = subdivide(V, N, T, C, D, F, B, 0.42)
    if not ch: break

# merge identical vertices (same place, normal, colour, bone)
key = np.round(np.hstack([V, N, C, D, F[:, None], B[:, None]]), 4)
_, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
V, N, C, D, F, B = V[first], N[first], C[first], D[first], F[first], B[first]; T = inv.reshape(-1)[T]
T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]
print('verts %d tris %d' % (len(V), len(T)), file=sys.stderr)

# ---- ambient occlusion from a surface voxel grid
h = 0.07
lo = V.min(0) - 1.0; dims = np.ceil((V.max(0) + 1.0 - lo) / h).astype(int)
occ = np.zeros(dims, bool)
tri = V[T]
for (u, v) in [(a / 6, b / 6) for a in range(7) for b in range(7 - a)]:   # sample each triangle
    P = tri[:, 0] * (1 - u - v) + tri[:, 1] * u + tri[:, 2] * v
    ij = np.floor((P - lo) / h).astype(int); occ[ij[:, 0], ij[:, 1], ij[:, 2]] = True
occ[:, : int(np.floor((0 - lo[1]) / h)) + 1, :] = True                      # the floor occludes too
rs = np.random.default_rng(3)
dirs = rs.normal(size=(40, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
ao = np.zeros(len(V)); wsum = np.zeros(len(V))
for d in dirs:
    cosv = N @ d
    dd = np.where(cosv[:, None] < 0, -d, d)                              # flip into the vertex's hemisphere
    w = np.abs(cosv) + 0.05
    hit = np.zeros(len(V))
    for dist in (0.16, 0.3, 0.5, 0.8, 1.2):
        P = V + N * 0.09 + dd * dist
        ij = np.clip(np.floor((P - lo) / h).astype(int), 0, dims - 1)
        hit = np.maximum(hit, occ[ij[:, 0], ij[:, 1], ij[:, 2]] * (1.0 - dist / 1.6))
    ao += w * (1 - hit); wsum += w
ao = np.clip(ao / wsum, 0, 1) ** 1.25
ao = 0.25 + 0.75 * ao
print('ao mean %.2f min %.2f' % (ao.mean(), ao.min()), file=sys.stderr)

# ============================================================== rig + clips
def q_axis(axis, deg):
    a = np.radians(deg) * 0.5; ax = np.asarray(axis, float); ax = ax / np.linalg.norm(ax)
    return np.array([*(ax * np.sin(a)), np.cos(a)])
def q_mul(a, b):
    ax, ay, az, aw = a; bx, by, bz, bw = b
    return np.array([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz])
def q_conj(q): return np.array([-q[0], -q[1], -q[2], q[3]])
def q_rot(q, v):
    u = q[:3]; return v + 2 * np.cross(u, np.cross(u, v) + q[3] * v)
def q_between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); d = a @ b
    if d < -0.99999: return np.array([1.0, 0, 0, 0])
    q = np.array([*c, 1 + d]); return q / np.linalg.norm(q)
QI = np.array([0.0, 0, 0, 1])
rx = lambda d: q_axis((1, 0, 0), d); ry = lambda d: q_axis((0, 1, 0), d); rz = lambda d: q_axis((0, 0, 1), d)
def qm(*qs):
    out = QI
    for q in qs: out = q_mul(out, q)
    return out

L1 = np.linalg.norm(LOCAL_T[IDX['shin.L']]); L2 = np.linalg.norm(LOCAL_T[IDX['foot.L']])
ANK0 = {S: HEAD[IDX['foot.' + S]].copy() for S in 'LR'}


class Pose:
    def __init__(self):
        self.rot = {}; self.hips = np.zeros(3)
        self.foot = {S: dict(p=ANK0[S].copy(), pitch=0.0, yaw=0.0, toe=0.0) for S in 'LR'}
    def r(self, bone, q): self.rot[bone] = q_mul(self.rot.get(bone, QI), q)
    def both(self, bone, q_fn):
        for S, sg in (('L', 1), ('R', -1)): self.r(bone + S, q_fn(sg))


def solve(pose):
    rot = np.tile(QI, (NB, 1)); tr = LOCAL_T.copy()
    for b, q in pose.rot.items(): rot[IDX[b]] = q / np.linalg.norm(q)
    tr[IDX['hips']] = tr[IDX['hips']] + pose.hips
    hw_rot = q_mul(rot[IDX['root']], rot[IDX['hips']]); hw_pos = tr[IDX['root']] + q_rot(rot[IDX['root']], tr[IDX['hips']])
    for S in 'LR':
        th, sh, ft, to = (IDX[n + S] for n in ('thigh.', 'shin.', 'foot.', 'toe.'))
        Hp = hw_pos + q_rot(hw_rot, LOCAL_T[th]); f = pose.foot[S]
        v = np.asarray(f['p'], float) - Hp; Dn = np.linalg.norm(v); Dc = min(Dn, (L1 + L2) * 0.9985); dirv = v / Dn
        A = Hp + dirv * Dc
        aa = (L1 * L1 - L2 * L2 + Dc * Dc) / (2 * Dc); hh = np.sqrt(max(L1 * L1 - aa * aa, 0))
        pole = q_rot(ry(f['yaw'] * 0.5), np.array([0, 0.1, 1.0])); pole = pole - (pole @ dirv) * dirv; pole /= np.linalg.norm(pole)
        K = Hp + dirv * aa + pole * hh
        thW = q_between(LOCAL_T[sh], K - Hp); shW = q_between(LOCAL_T[ft], A - K)
        ftW = q_mul(ry(f['yaw']), rx(f['pitch']))
        rot[th] = q_mul(q_conj(hw_rot), thW); rot[sh] = q_mul(q_conj(thW), shW); rot[ft] = q_mul(q_conj(shW), ftW); rot[to] = rx(f['toe'])
    return rot, tr


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def pulse(t, t0, t1, t2, t3): return ss(t0, t1, t) * (1 - ss(t2, t3, t))
TAU = 2 * np.pi; sin = np.sin; cos = np.cos


def stance(p, bend=10.0, hum=0.0):
    """The hangar stance from the photo: arms hanging a little out and forward, elbows and fingers part bent."""
    p.r('spine1', rx(7)); p.r('head', rx(-5))
    p.both('upperarm.', lambda s: qm(rz(s * 9), rx(-5)))
    p.both('forearm.', lambda s: qm(rx(-bend - 6), rz(s * -5)))
    p.both('finger.', lambda s: rx(8 + hum))
    return p


def clip_idle(t, dur):
    p = stance(Pose(), hum=4 * sin(TAU * t / dur * 2))
    b = sin(TAU * t / dur * 2)
    p.hips = np.array([0.03 * sin(TAU * t / dur), -0.06 - 0.025 * b, 0])
    p.r('spine1', qm(ry(2.5 * sin(TAU * t / dur)), rx(0.8 * b)))
    p.r('head', qm(ry(9 * sin(TAU * t / dur + 0.6) + 4 * sin(TAU * 3 * t / dur)), rx(2 * sin(TAU * 2 * t / dur))))
    p.both('upperarm.', lambda s: rx(1.5 * sin(TAU * t / dur + s)))
    p.both('forearm.', lambda s: rx(-2 * b))
    return p


def _gait(t, dur, S, duty, lift, drop, sway, armsw):
    p = stance(Pose(), bend=18)
    ph = (t / dur) % 1.0
    for Sd, o in (('L', 0.0), ('R', 0.5)):
        f = p.foot[Sd]; u = (ph + o) % 1.0; z0 = ANK0[Sd][2] + 0.1
        if u < duty:
            f['p'][2] = z0 + S / 2 - S * u / duty
            f['pitch'] = 14 * ss(duty * 0.72, duty, u); f['toe'] = -16 * ss(duty * 0.72, duty, u)   # heel peels off, toes stay down
            f['p'][1] += 0.2 * ss(duty * 0.72, duty, u)
        else:
            s = (u - duty) / (1 - duty); e = ss(0, 1, s)
            f['p'][2] = z0 - S / 2 + S * e
            f['p'][1] += 0.2 * (1 - ss(0, 0.25, s)) + lift * sin(np.pi * s) ** 1.2
            f['pitch'] = 14 * (1 - ss(0, 0.35, s)) - 9 * ss(0.55, 0.9, s) * (1 - ss(0.92, 1.0, s)); f['toe'] = -16 * (1 - ss(0, 0.3, s))
    w = TAU * ph
    p.hips = np.array([sway * sin(w + 0.9), -drop - 0.07 * cos(2 * w + 0.5), 0.05 * sin(2 * w)])
    p.r('hips', qm(ry(5 * sin(w + 0.3)), rz(-2.2 * sin(w + 0.9))))
    p.r('spine1', qm(ry(-9 * sin(w + 0.3)), rx(2.5 + 1.2 * cos(2 * w)), rz(1.5 * sin(w + 0.9))))
    p.r('head', ry(4 * sin(w + 0.3)))
    for Sd, sg in (('L', 1), ('R', -1)):
        a = armsw * sin(w + (0 if Sd == 'L' else np.pi) + np.pi)
        p.r('upperarm.' + Sd, rx(a)); p.r('forearm.' + Sd, rx(-6 - 0.5 * a if a > 0 else -6 + 0.9 * a)); p.r('finger.' + Sd, rx(10))
    return p


WALK = dict(S=2.7, duty=0.64, dur=2.6)
def clip_walk(t, dur): return _gait(t, dur, WALK['S'], WALK['duty'], 0.55, 0.3, 0.22, 13)
MARCH = dict(S=3.6, duty=0.56, dur=1.7)
def clip_march(t, dur): return _gait(t, dur, MARCH['S'], MARCH['duty'], 0.8, 0.5, 0.16, 22)


def clip_stomp(t, dur):
    p = stance(Pose())
    up = pulse(t, 0.15, 0.95, 1.0, 1.12); imp = ss(1.08, 1.14, t) * (1 - ss(1.2, 2.4, t)); settle = 1 - ss(1.1, 2.6, t)
    f = p.foot['R']; f['p'][1] += 1.5 * up; f['p'][2] += 0.55 * up + 0.35 * ss(1.0, 1.12, t) * settle; f['pitch'] = -12 * up
    p.hips = np.array([0.42 * ss(0.0, 0.7, t) * settle, -0.1 - 0.28 * imp * (1 - ss(1.2, 1.9, t)), 0.1 * up])
    p.r('hips', rz(-3 * up)); p.r('spine1', qm(rx(-4 * up + 9 * imp), rz(3 * up)))
    p.r('head', rx(8 * imp))
    p.both('upperarm.', lambda s: qm(rz(s * 12 * up), rx(-10 * up + 14 * imp)))
    p.both('forearm.', lambda s: rx(-25 * up))
    return p


def clip_punch(t, dur):
    p = stance(Pose())
    wind = pulse(t, 0.1, 0.75, 0.85, 1.0); hit = ss(0.86, 1.02, t) * (1 - ss(1.35, 2.3, t))
    p.hips = np.array([0.1 * wind - 0.15 * hit, -0.12 - 0.1 * hit, -0.15 * wind + 0.3 * hit])
    p.r('hips', ry(-6 * wind + 8 * hit))
    p.r('spine1', qm(ry(-26 * wind + 34 * hit), rx(7 * hit)))
    p.r('head', ry(14 * wind - 12 * hit))
    p.r('upperarm.R', qm(rx(38 * wind - 92 * hit), rz(-10 * wind - 6 * hit)))
    p.r('forearm.R', rx(-95 * wind - 6 * hit))
    p.r('finger.R', rx(60 * max(wind, hit))); p.r('hand.R', rx(-10 * hit))
    p.r('upperarm.L', qm(rx(-20 * wind + 26 * hit), rz(8 * wind)))
    p.r('forearm.L', rx(-30 * wind - 35 * hit))
    f = p.foot['L']; f['p'][2] += 0.5 * hit; f['p'][1] += 0.18 * pulse(t, 0.8, 0.9, 0.95, 1.04)
    return p


def clip_smash(t, dur):
    p = stance(Pose())
    up = pulse(t, 0.1, 1.0, 1.12, 1.3); hit = ss(1.14, 1.32, t) * (1 - ss(1.8, 3.0, t)); imp = ss(1.28, 1.34, t) * (1 - ss(1.4, 2.2, t))
    p.hips = np.array([0, -0.1 + 0.08 * up - 0.75 * hit, 0.25 * hit])
    p.r('spine1', rx(-14 * up + 30 * hit)); p.r('head', rx(-10 * up + 6 * hit))
    p.both('upperarm.', lambda s: qm(rx(-150 * up - 52 * hit), rz(s * (-10 * up - 14 * hit))))
    p.both('forearm.', lambda s: rx(-50 * up - 26 * hit))
    p.both('finger.', lambda s: rx(60 * max(up, hit)))
    p.both('hand.', lambda s: rx(8 * imp))
    return p


def clip_scan(t, dur):
    p = stance(Pose())
    a = sin(TAU * t / dur) * ss(0, 0.6, t) * (1 - ss(dur - 0.6, dur, t))
    p.hips = np.array([0, -0.08, 0])
    p.r('spine1', ry(34 * a)); p.r('head', qm(ry(28 * a), rx(-6 * abs(a))))
    p.both('upperarm.', lambda s: qm(rx(-6 * a * s), rz(s * 4 * abs(a))))
    p.both('forearm.', lambda s: rx(-8 * abs(a)))
    return p


def clip_power(t, dur):
    """Power down into a crouch, then boot back up."""
    p = stance(Pose())
    d = pulse(t, 0.2, 1.6, 3.0, 4.6); j = ss(3.0, 3.25, t) * (1 - ss(3.3, 3.9, t))
    p.hips = np.array([0, -0.08 - 1.25 * d + 0.12 * j, -0.25 * d])
    p.r('hips', rx(6 * d)); p.r('spine1', rx(24 * d - 5 * j)); p.r('head', rx(26 * d - 8 * j))
    p.both('upperarm.', lambda s: qm(rx(-16 * d), rz(s * -3 * d)))
    p.both('forearm.', lambda s: rx(8 * d - 14 * j)); p.both('finger.', lambda s: rx(-8 * d + 30 * j))
    return p


CLIPS = [
    ('Idle', clip_idle, 6.0, dict(loop=True)),
    ('Walk', clip_walk, WALK['dur'], dict(loop=True, speed=WALK['S'] / (WALK['duty'] * WALK['dur']))),
    ('March', clip_march, MARCH['dur'], dict(loop=True, speed=MARCH['S'] / (MARCH['duty'] * MARCH['dur']))),
    ('Stomp', clip_stomp, 2.8, dict(loop=False, sound='thud', soundAt=1.1)),
    ('Punch', clip_punch, 2.5, dict(loop=False, sound='whoosh', soundAt=0.86)),
    ('Hammer Smash', clip_smash, 3.2, dict(loop=False, sound='thud', soundAt=1.3)),
    ('Scan', clip_scan, 5.0, dict(loop=False)),
    ('Power Cycle', clip_power, 5.0, dict(loop=False)),
]


def bake(fps=30):
    out = []
    for name, fn, dur, extra in CLIPS:
        n = int(round(dur * fps)) + 1; times = np.linspace(0, dur, n)
        R = np.zeros((n, NB, 4)); Tr = np.zeros((n, NB, 3))
        for i, t in enumerate(times):
            tt = t if not extra.get('loop') or i < n - 1 else 0.0
            R[i], Tr[i] = solve(fn(tt, dur))
        for i in range(1, n):
            fl = (R[i] * R[i - 1]).sum(1) < 0; R[i][fl] *= -1
        out.append(dict(name=name, times=times, R=R, T=Tr, extra=extra))
    return out


# ============================================================== GLB
bin_chunks = []; views = []; accessors = []
F32, U8, U16, U32 = 5126, 5121, 5123, 5125
def add_view(data, target=None):
    off = sum(len(c) for c in bin_chunks); pad = (-len(data)) % 4
    bin_chunks.append(data + b'\x00' * pad); v = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target: v['target'] = target
    views.append(v); return len(views) - 1
def add_acc(arr, ctype, typ, normalized=False, target=None, minmax=False):
    arr = np.ascontiguousarray(arr)
    a = {'bufferView': add_view(arr.tobytes(), target), 'componentType': ctype, 'count': len(arr), 'type': typ}
    if normalized: a['normalized'] = True
    if minmax: a['min'] = arr.reshape(len(arr), -1).min(0).tolist(); a['max'] = arr.reshape(len(arr), -1).max(0).tolist()
    accessors.append(a); return len(accessors) - 1

col = np.concatenate([np.clip(C, 0, 1), ao[:, None]], 1)
Jv = np.zeros((len(V), 4), np.uint8); Jv[:, 0] = B
Wv = np.zeros((len(V), 4), np.uint8); Wv[:, 0] = 255
at = {'POSITION': add_acc(V.astype(np.float32), F32, 'VEC3', target=34962, minmax=True),
      'NORMAL': add_acc(N.astype(np.float32), F32, 'VEC3', target=34962),
      'COLOR_0': add_acc(np.round(col * 255).astype(np.uint8), U8, 'VEC4', True, 34962),
      'JOINTS_0': add_acc(Jv, U8, 'VEC4', target=34962), 'WEIGHTS_0': add_acc(Wv, U8, 'VEC4', True, 34962),
      '_DETAIL': add_acc(np.round(np.clip(D, 0, 1) * 255).astype(np.uint8), U8, 'VEC4', True, 34962),
      '_FOLD': add_acc(F.astype(np.float32), F32, 'SCALAR', target=34962)}
prims = [{'attributes': at, 'indices': add_acc(T.astype(np.uint32).ravel(), U32, 'SCALAR', target=34963), 'material': 0}]
materials = [{'name': 'Armour', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0.0, 'roughnessFactor': 0.55}, 'extras': {'procedural': 'mech'}}]
nodes = []
for i, name in enumerate(NAMES):
    nd = {'name': name, 'translation': LOCAL_T[i].tolist()}
    ch = [k for k in range(NB) if PARENT[k] == i]
    if ch: nd['children'] = ch
    nodes.append(nd)
ibm = np.tile(np.eye(4, dtype=np.float32), (NB, 1, 1)); ibm[:, :3, 3] = -HEAD
ibm_acc = add_acc(np.transpose(ibm, (0, 2, 1)).copy(), F32, 'MAT4')
nodes.append({'name': 'MechMesh', 'mesh': 0, 'skin': 0}); nodes.append({'name': 'Mech', 'children': [0, NB]})
anims = []
for clip in bake(30):
    t_acc = add_acc(clip['times'].astype(np.float32), F32, 'SCALAR')
    accessors[t_acc]['min'] = [float(clip['times'][0])]; accessors[t_acc]['max'] = [float(clip['times'][-1])]
    samplers, channels = [], []
    for b in range(NB):
        Rb = clip['R'][:, b]
        if np.abs(Rb - QI).max() > 1e-5:
            samplers.append({'input': t_acc, 'output': add_acc(Rb.astype(np.float32), F32, 'VEC4'), 'interpolation': 'LINEAR'}); channels.append({'sampler': len(samplers) - 1, 'target': {'node': b, 'path': 'rotation'}})
        Tb = clip['T'][:, b]
        if np.abs(Tb - LOCAL_T[b]).max() > 1e-6:
            samplers.append({'input': t_acc, 'output': add_acc(Tb.astype(np.float32), F32, 'VEC3'), 'interpolation': 'LINEAR'}); channels.append({'sampler': len(samplers) - 1, 'target': {'node': b, 'path': 'translation'}})
    anims.append({'name': clip['name'], 'samplers': samplers, 'channels': channels, 'extras': clip['extra']})
blob = b''.join(bin_chunks)
gltf = {'asset': {'version': '2.0', 'generator': 'mech-builder'}, 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes,
        'meshes': [{'name': 'Mech', 'primitives': prims}], 'skins': [{'joints': list(range(NB)), 'inverseBindMatrices': ibm_acc, 'skeleton': 0}],
        'materials': materials, 'animations': anims, 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob
open('mech.glb', 'wb').write(out)
open('mech.js', 'w').write('window.MECH_GLB_DEFLATE_B64="' + base64.b64encode(zlib.compress(out, 9)).decode() + '";\n')
print('mech.glb %.2f MB, %d verts, %d tris, %d bones, size %s' % (len(out) / 1e6, len(V), len(T), NB, np.round(V.max(0) - V.min(0), 2)), file=sys.stderr)
