"""Motion from outside: reads a file and gives it to the solver (motion.py) like the test figure's own clips.
    s = Sources('walk.bvh')   .npz  Kimodo (NVIDIA): what kimodo_gen writes, no flags needed
                              .bvh  Kimodo --bvh, CMU, 100STYLE, BONES-SEED, LAFAN ...: any person, any rest pose, metres or centimetres
                              .glb  a skeleton with one clip (100STYLE packs, Mixamo exports)
    python3 src/motion/sources.py clip.npz --on tl048_soldier_olive_green --name "Kick" [--style soldier|robot|undead|mech|titan] [--loop] [--cut 1.2,4.0] [--out folder]
    python3 src/motion/sources.py clip.bvh --info          what was found: bones, length, speed
  --loop   a walk that wanders through a room is put on a treadmill and the piece that repeats best is cut out and closed
Any rest pose: bones are named by NAMES, then turned into the T-pose the solver counts from.
LICENCES are the user's business, so say where a clip came from: Body.take(..., source='100STYLE, Ian Mason, CC BY 4.0') writes it into the clip. Do not use LAFAN1 (no changes, no commercial use)."""
from motion import *; import json, struct; from animate import _thin
def sided(**k): return {f'{a}.{s}': [x.replace('*', w) for x in (b if isinstance(b, list) else [b])] for s, w in (('L', 'Left'), ('R', 'Right')) for a, b in k.items()}
NAMES = dict(hips=['Hips', 'pelvis', 'Pelvis', 'hip'], spine=['Spine1', 'Chest2', 'spine_02', 'Spine', 'Chest'], chest=['Chest4', 'Spine2', 'Chest', 'spine_03', 'Spine3', 'Spine1'], neck=['Neck1', 'Neck', 'neck_01'], head=['Head', 'head'],
             **sided(arm=['*Arm', '*Shoulder'], fore=['*ForeArm', '*Elbow'], hand=['*Hand', '*Wrist'], thigh=['*UpLeg', '*Leg', '*Hip'], shin=['*Shin', '*Knee', '*Leg'], foot=['*Foot', '*Ankle'], toe=['*ToeBase', '*Toe']))
VRM = dict(hips='hips', spine='spine', chest='chest', neck='neck', head='head', **{f'{k}.{s}': w + v for s, w in (('L', 'left'), ('R', 'right')) for k, v in dict(arm='UpperArm', fore='LowerArm', hand='Hand', thigh='UpperLeg', shin='LowerLeg', foot='Foot', toe='Toes').items()})      # Ajian Motion and every VRM skeleton
SOMA = 'Hips Spine1 Spine2 Chest Neck1 Neck2 Head HeadEnd Jaw LeftEye RightEye'.split() + [f'{s}{b}' for s in ('Left', 'Right') for b in ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'HandThumb1', 'HandThumb2', 'HandThumb3', 'HandThumbEnd'] + [f'Hand{f}{k}' for f in ('Index', 'Middle', 'Ring', 'Pinky') for k in (1, 2, 3, 4, 'End')]] + [s + b for s in ('Left', 'Right') for b in ('Leg', 'Shin', 'Foot', 'ToeBase', 'ToeEnd')]      # somaskel77, the order of Kimodo's arrays
SOMA_UP = {'Spine1': 'Hips', 'Spine2': 'Spine1', 'Chest': 'Spine2', 'Neck1': 'Chest', 'Neck2': 'Neck1', 'Head': 'Neck2', **{s + a: (s + b if b not in ('Chest', 'Hips') else b) for s in ('Left', 'Right') for a, b in (('Shoulder', 'Chest'), ('Arm', 'Shoulder'), ('ForeArm', 'Arm'), ('Hand', 'ForeArm'), ('Leg', 'Hips'), ('Shin', 'Leg'), ('Foot', 'Shin'), ('ToeBase', 'Foot'))}}
def read_npz(f):
    z = np.load(f); P, M = z['posed_joints'].astype(float), z['global_rot_mats'].astype(float)
    if P.ndim == 4: P, M = P[0], M[0]
    assert P.shape[1] == 77, f'{P.shape[1]} joints: only the SOMA skeleton (77) is known here; export a BVH for others'; i = {n: k for k, n in enumerate(SOMA)}; fps = float(z['fps']) if 'fps' in z else 30.; W = {n: mat2q(M[:, k]) for n, k in i.items()}; off = {n: np.median(np.einsum('tji,tj->ti', M[:, i[p]], P[:, i[n]] - P[:, i[p]]), 0) for n, p in SOMA_UP.items()}; R0 = {'Hips': np.zeros(3)}
    for n, p in SOMA_UP.items(): R0[n] = R0[p] + off[n]
    return {n: P[:, k] for n, k in i.items() if n in R0}, {n: W[n] for n in R0}, R0, 1 / fps
def read_bvh(f):
    from scipy.spatial.transform import Rotation as Ro
    L = [x.split() for x in open(f, errors='ignore')]; st, names, up, off, ch = [], [], {}, {}, []; i = 0
    while L[i][:1] != ['MOTION']:
        w = L[i]; i += 1
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): n = w[1].split(':')[-1]; names.append(n); up[n] = st[-1] if st else None; cur = n
        elif w[0] == 'End': cur = None
        elif w[0] == '{': st.append(cur)
        elif w[0] == '}': st.pop()
        elif w[0] == 'OFFSET' and st[-1]: off[st[-1]] = np.array(w[1:4], float)
        elif w[0] == 'CHANNELS': ch.append((st[-1], w[2:]))
    i += 1; nf = int(L[i][-1]); dt = float(L[i + 1][-1]); D = np.array([list(map(float, x)) for x in L[i + 2:i + 2 + nf] if x]); k = 0; W, P, R0 = {}, {}, {}
    for n, c in ch:
        v = D[:, k:k + len(c)]; k += len(c); ax = ''.join(x[0] for x in c if x.endswith('rotation')); r = Ro.from_euler(ax.upper(), v[:, [j for j, x in enumerate(c) if x.endswith('rotation')]], degrees=True).as_quat() if ax else np.tile([0, 0, 0, 1.], (len(D), 1)); x = np.tile(off[n], (len(D), 1))
        for j, q in enumerate(c):
            if q.endswith('position'): x[:, 'XYZ'.index(q[0])] = v[:, j]
        u = up[n]; W[n] = nq(mul(W[u], r)) if u else r; P[n] = P[u] + rot(W[u], x) if u else x; R0[n] = R0[u] + off[n] if u else off[n] * 0
    return P, W, R0, dt
def read_glb(f):
    b = open(f, 'rb').read(); n = struct.unpack_from('<I', b, 12)[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]; G = R.Rig(J, B); W0, P0, S0 = G.world_rest(); a = J['animations'][0]; T = {(c['target']['node'], c['target']['path']): (R.accessor(J, B, a['samplers'][c['sampler']]['input']), R.accessor(J, B, a['samplers'][c['sampler']]['output']).astype(float)) for c in a['channels']}; t = np.arange(0, max(float(x.max()) for x, _ in T.values()), 1 / 60); W, P, R0 = {}, {}, {}; nm = lambda i: J['nodes'][i].get('name', str(i)).split(':')[-1]
    for i in G.order:
        r = R.slerp_track(*T[i, 'rotation'], t) if (i, 'rotation') in T else np.tile(G.rest_r[i], (len(t), 1)); x = R.slerp_track(*T[i, 'translation'], t) if (i, 'translation') in T else np.tile(G.rest_t[i], (len(t), 1))
        if i in G.parent: p = G.parent[i]; W[i] = nq(mul(W[p], r)); P[i] = P[p] + rot(W[p], x * S0[p])
        else: W[i], P[i] = r, x * G.rest_s[i]
    return {nm(i): P[i] for i in W}, {nm(i): nq(mul(W[i], np.tile(inv(W0[i]), (len(t), 1)))) for i in W}, {nm(i): P0[i] for i in W}, 1 / 60
class Sources:
    """one file as a source for Body.take(src, name): .rest, .clip(name)"""
    def __init__(g, path, name=None):
        g.path = path; g.name = name or os.path.splitext(os.path.basename(path))[0]; P, W, R0, dt = dict(npz=read_npz, bvh=read_bvh, glb=read_glb)[path.rsplit('.', 1)[1].lower()](path); g.n = {k: next((x for x in (v if isinstance(v, list) else [v]) if x in P), None) for k, v in NAMES.items()}
        if 'LeftShin' in P: g.n.update({f'thigh.{s}': w + 'Leg' for s, w in (('L', 'Left'), ('R', 'Right'))})
        if 'Neck1' in P and 'Chest' in P and 'Spine2' in P: g.n.update(chest='Chest', spine='Spine2')      # SOMA
        if 'LeftElbow' not in P: g.n.update({f'arm.{s}': w + 'Arm' for s, w in (('L', 'Left'), ('R', 'Right'))})
        if 'leftUpperArm' in P:
            g.n = {k: v for k, v in VRM.items() if v in P}
            if (R0['leftToes'] - R0['leftFoot'])[2] * (R0['leftUpperLeg'] - R0['rightUpperLeg'])[0] < 0: P, R0 = ({k: v * [-1, 1, 1] for k, v in d.items()} for d in (P, R0)); W = {k: v * [1, -1, -1, 1] for k, v in W.items()}      # its left is on the other side: the whole figure mirrored
        miss = [k for k, v in g.n.items() if v is None and not k.startswith(('toe', 'neck'))]; assert not miss, f'bones not found: {miss}; the file has {sorted(P)[:60]}'; g.n = {k: v for k, v in g.n.items() if v}
        R0 = {k: R0[v].copy() for k, v in g.n.items()}; P = {k: P[v].copy() for k, v in g.n.items()}; D = {k: W[v].copy() for k, v in g.n.items()}; leg = np.linalg.norm(R0['shin.L'] - R0['thigh.L']) + np.linalg.norm(R0['foot.L'] - R0['shin.L']); u = .889 / leg if not .6 < leg < 1.2 else 1.; R0 = {k: v * u for k, v in R0.items()}; P = {k: v * u for k, v in P.items()}; g.scale = u
        # the rest pose becomes a T: trunk upright, arms straight out, legs straight down, facing +Z
        side = unit(R0['thigh.L'] - R0['thigh.R']); fz = np.cross(side, Y); fz = unit(fz * [1, 0, 1]); an = -np.arctan2(fz[0], fz[2]) / 2; fix = np.array([0, np.sin(an), 0, np.cos(an)]); R1 = {k: rot(fix[None], v[None])[0] for k, v in R0.items()}; D = {k: nq(mul(q, np.tile(inv(fix), (len(q), 1)))) for k, q in D.items()}
        want = {}
        for s, sg in (('L', 1.), ('R', -1.)): want.update({f'arm.{s}': (f'fore.{s}', [sg, 0, 0]), f'fore.{s}': (f'hand.{s}', [sg, 0, 0]), f'thigh.{s}': (f'shin.{s}', [0, -1., 0]), f'shin.{s}': (f'foot.{s}', [0, -1., 0])})
        for k, (c, d) in want.items(): a = arc(unit(R1[c] - R1[k]), np.array(d, float)); D[k] = nq(mul(D[k], np.tile(inv(a), (len(D[k]), 1)))); want[k] = (c, d, a)
        for s in 'LR': D['hand.' + s] = nq(mul(D['hand.' + s], np.tile(inv(want['fore.' + s][2]), (len(D['hips']), 1))))
        ln = lambda a, b: np.linalg.norm(R1[a] - R1[b]); T = {k: R1[k].copy() for k in R1}
        for s, sg in (('L', 1.), ('R', -1.)): T['fore.' + s] = T['arm.' + s] + [sg * ln('arm.' + s, 'fore.' + s), 0, 0]; T['hand.' + s] = T['fore.' + s] + [sg * ln('fore.' + s, 'hand.' + s), 0, 0]; T['shin.' + s] = T['thigh.' + s] - [0, ln('thigh.' + s, 'shin.' + s), 0]; old = T['foot.' + s]; T['foot.' + s] = T['shin.' + s] - [0, ln('shin.' + s, 'foot.' + s), 0]
        for s in 'LR':
            if 'toe.' + s in R1: T['toe.' + s] = T['foot.' + s] + R1['toe.' + s] - R1['foot.' + s]
            else: T['toe.' + s] = T['foot.' + s] + [0, -.06, .17]; P['toe.' + s] = P['foot.' + s] + rot(D['foot.' + s], np.tile(T['toe.' + s] - T['foot.' + s], (len(D['hips']), 1))); D['toe.' + s] = D['foot.' + s].copy()
        if 'neck' not in D: D['neck'], P['neck'], T['neck'] = D['head'].copy(), P['head'].copy(), T['head'].copy()
        fl = np.percentile(np.minimum(P['toe.L'][:, 1], P['toe.R'][:, 1]), 2); an = np.percentile(np.minimum(P['foot.L'][:, 1], P['foot.R'][:, 1]), 4); sh = an - T['foot.L'][1]; T = {k: v + [0, sh, 0] for k, v in T.items()}; mid = (T['thigh.L'] + T['thigh.R']) / 2 * [1, 0, 1]; g.rest = {k: v - mid for k, v in T.items()}; g.toe0 = fl
        for s in 'LR': g.rest['toe.' + s][1] = np.percentile(P['toe.' + s][:, 1], 5)
        o = Clip(); o.name = g.name; o.ex = {}; o.t = np.arange(len(D['hips'])) * dt; o.dur = o.t[-1]; o.P, o.D, o.loop = P, {k: fixsign(nq(q)) for k, q in D.items()}, False
        if dt < 1 / 70: k = int(round(1 / 60 / dt)); o.t = o.t[::k]; o.P = {a: v[::k] for a, v in o.P.items()}; o.D = {a: v[::k] for a, v in o.D.items()}
        
        if 'leftUpperArm' in W:      # how far the fingers are closed, 0..1, from the middle finger
            ang = lambda a, b: 2 * np.degrees(np.arccos(np.clip(np.abs((W[a] * W[b]).sum(1)), 0, 1))); o.grip = {s: np.clip(np.mean([ang(w + 'Hand', f'{w}{f}Intermediate') for f in ('Index', 'Middle', 'Ring')], 0) / 150, 0, 1)[:: (k if dt < 1 / 70 else 1)] for s, w in (('L', 'left'), ('R', 'right'))}
        g.o = o; g.memo = {}
    def names(g): return [g.name]
    def clip(g, name=None): return g.memo.get(name, g.o)
    def still(g, calm=.45):
        """on a treadmill: where the body goes and which way it faces are taken out, slowly enough that steps and sway stay"""
        o = copy(g.o); dt = o.t[1]; n = len(o.t); f = rot(o.D['hips'], np.tile(Z, (n, 1))); yaw = smooth(np.unwrap(np.arctan2(f[:, 0], f[:, 2])), calm / dt, False); c = smooth(o.P['hips'] * [1, 0, 1], calm / dt, False); q = np.stack([yaw * 0, np.sin(-yaw / 2), yaw * 0, np.cos(yaw / 2)], 1); o.P = {k: rot(q, v - c) for k, v in o.P.items()}; o.D = {k: fixsign(nq(mul(q, v))) for k, v in o.D.items()}; v = rot(q, np.gradient(c, dt, axis=0)); o.v = v; o.yawrate = np.gradient(yaw, dt); return o
    def loop(g, length=None, name=None, keep=.25):
        """the best repeating piece of a walk as a closed clip"""
        o = g.still(); dt = o.t[1]; z = o.P['foot.L'][:, 2] - o.P['foot.R'][:, 2]; z = z - z.mean(); F = np.abs(np.fft.rfft(z * np.hanning(len(z)))); fr = np.fft.rfftfreq(len(z), dt); k = (fr > .3) & (fr < 2.5); step = 1 / fr[k][F[k].argmax()]; length = length or step; v0 = np.median(o.v[:, 2]); bad = (np.abs(o.yawrate) > .35) | (np.abs(o.v[:, 2] - v0) > keep * abs(v0) + .05) | (np.abs(o.v[:, 0]) > .2 * abs(v0) + .05)
        X_ = np.hstack([o.P[k] for k in ('head', 'hand.L', 'hand.R', 'fore.L', 'fore.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R')]); X_ = np.hstack([X_, np.gradient(X_, dt, axis=0) * .12]); cb = np.cumsum(bad); best = (9e9,); a = int(.8 / dt)
        for i in range(a, len(X_) - int(length * 1.1 / dt) - 2, 2):
            J = np.arange(i + int(length * .9 / dt), min(i + int(length * 1.1 / dt), len(X_))); d = np.linalg.norm(X_[J] - X_[i], axis=1) + .02 * (cb[J] - cb[i]); j = d.argmin()
            if d[j] < best[0]: best = (d[j], i * dt, J[j] * dt)
        c = piece(o, best[1], best[2], close=True, blend=min(.35, .3 * length)); w = np.mean(o.v[int(best[1] / dt):int(best[2] / dt), 2]); c.ground = w; c.name = name or g.name; g.memo[c.name] = c; return c
def travel(o, calm=.3, k=1.):
    """a movement that goes somewhere, for the place where the ground runs instead: the way ahead becomes the clip's `run`, steps to the side and turns stay"""
    o = copy(o); dt = o.t[1]; n = len(o.t); h = o.P['hips']; m_ = max(3, n // 12); f = rot(o.D['hips'], np.tile(Z, (n, 1))); y0 = np.arctan2(f[:m_, 0].mean(), f[:m_, 2].mean()); q = np.tile([0, np.sin(-y0 / 2), 0, np.cos(y0 / 2)], (n, 1)); o.P = {a: rot(q, v - h[0] * [1, 0, 1]) for a, v in o.P.items()}; o.D = {a: fixsign(nq(mul(q, v))) for a, v in o.D.items()}; z = o.P['hips'][:, 2]; c = smooth(np.r_[z[0] - (z[1:int(1.2 / dt) + 1] - z[0])[::-1] * 0, z], calm / dt, False)[-n:]; o.P = {a: v - np.stack([c * 0, c * 0, c], 1) for a, v in o.P.items()}; v = np.gradient(c, dt); o.way = v; o.loop = False; return o
def run_of(o, scale, tempo=1.):
    """[[time, m/s], ...] for the clip's extras, in the size of the body that carries it"""
    t, v = _thin(o.t * tempo, (o.way * scale / tempo)[:, None], .02); return [[round(float(a), 3), round(float(b), 3)] for a, b in zip(t, v.ravel())]
class Capture:
    """Motion capture of the user's Character Movement Systems (motion-data.js): mocap.cs.cmu.edu, created with funding from NSF EIA-0196217, BVH conversion by Bruce Hahne"""
    CREDIT = 'mocap.cs.cmu.edu (NSF EIA-0196217), BVH conversion by Bruce Hahne'
    BONES = [('hips', -1, (0, .98, 0)), ('spine', 0, (0, 1.08, -.01)), ('chest', 1, (0, 1.26, -.012)), ('neck', 2, (0, 1.5, -.015)), ('head', 3, (0, 1.6, .002))]
    def __init__(g, path=None):
        import base64, zlib, re; s = open(path or os.path.join(H_, 'movement', 'motion-data.js')).read(); J = json.loads(re.search(r'window\.MOTION=(\{.*?\});', s, re.S).group(1)); by = np.frombuffer(zlib.decompress(base64.b64decode(re.search(r'b64="([^"]+)"', s).group(1))), np.uint8).astype(int); N, ch = J['frames'], J['ch']; X_ = np.zeros((N, ch), np.int64); o = 0; a = np.array([np.cos(.873), -np.sin(.873), 0.]); B = list(g.BONES)
        for k in range(ch):
            d = by[o:o + N] | by[o + N:o + 2 * N] << 8; d = (d + 32768) % 65536 - 32768; t = 0
            for c in J['clips']: q = d[t:t + c['len']].copy(); q[1:] = q[1:]; v = q.copy(); v[1:] = np.cumsum(q[1:]); v = q[0] + np.r_[0, np.cumsum(np.cumsum(q[1:]))] if len(q) > 1 else q; X_[t:t + c['len'], k] = (v + 32768) % 65536 - 32768; t += c['len']
            o += 2 * N
        for s_, m in (('L', 1), ('R', -1)):
            SH = np.array([.188 * m, 1.44, -.015]); A = a * [m, 1, 1]; j = len(B); B += [('clav.' + s_, 2, (.03 * m, 1.45, -.01)), ('arm.' + s_, j, tuple(SH)), ('fore.' + s_, j + 1, tuple(SH + A * .285)), ('hand.' + s_, j + 2, tuple(SH + A * .54)), ('thigh.' + s_, 0, (.095 * m, .93, 0)), ('shin.' + s_, j + 4, (.1 * m, .51, .004)), ('foot.' + s_, j + 5, (.1 * m, .085, -.02)), ('toe.' + s_, j + 6, (.103 * m, .028, .115))]
        g.B = [(n, p, np.array(x, float)) for n, p, x in B]; g.X = X_; g.J = J; t = 0; g.at = {}
        for c in J['clips']: g.at[c['n']] = (t, t + c['len'], c['tag']); t += c['len']
        R0 = {n: x.copy() for n, _, x in g.B if not n.startswith('clav')}; g.fixA = {}
        for s_, m in (('L', 1.), ('R', -1.)): d = a * [m, 1, 1]; o_ = np.array([m, 0, 0]); q = arc(o_, d); g.fixA[s_] = q; S0 = R0['arm.' + s_]; R0['fore.' + s_] = S0 + o_ * .285; R0['hand.' + s_] = S0 + o_ * .54
        g.rest = R0
    def names(g): return list(g.at)
    def clip(g, name, fps=60):
        a, b, tag = g.at[name]; X_ = g.X[a:b].astype(float); n = len(X_); k = 8000. if tag in ('mm', 'hurt') else 4000.; yaw = np.unwrap(X_[:, 2] / 8000.); R_ = np.stack([yaw * 0, np.sin(yaw / 2), yaw * 0, np.cos(yaw / 2)], 1); root = np.stack([X_[:, 0] / 1000, X_[:, 0] * 0, X_[:, 1] / 1000], 1); W, P = [], []
        for j, (nm, p, x) in enumerate(g.B):
            q = nq(X_[:, 6 + 4 * j:10 + 4 * j])
            if p < 0: W.append(nq(mul(R_, q))); P.append(root + rot(R_, X_[:, 3:6] / k))
            else: W.append(nq(mul(W[p], q))); P.append(P[p] + rot(W[p], np.tile(x - g.B[p][2], (n, 1))))
        t0, t1 = np.arange(n) / 30, np.arange(int((n - 1) * fps / 30) + 1) / fps; o = Clip(); o.name = name; o.ex = {}; o.t = t1; o.dur = t1[-1]; o.loop = False; o.P, o.D = {}, {}; from scipy.interpolate import CubicSpline
        for j, (nm, p, x) in enumerate(g.B):
            if nm.startswith('clav'): continue
            q = fixsign(W[j])
            if nm.split('.')[0] in ('arm', 'fore', 'hand'): q = fixsign(nq(mul(q, np.tile(g.fixA[nm[-1]], (n, 1)))))
            o.P[nm] = CubicSpline(t0, P[j])(t1); o.D[nm] = nq(CubicSpline(t0, q)(t1))
        return o
class Styles:
    """the walks kept in styles.npz: closed loops cut from 100STYLE (Ian Mason, CC BY 4.0, https://www.ianxmason.com/100style/)"""
    CREDIT = '100STYLE, Ian Mason, CC BY 4.0'
    def __init__(g, path=None): z = np.load(path or os.path.join(H_, 'styles.npz')); g.z = z; g.K = [str(k) for k in z['names']]; g.rest = dict(zip(g.K, z['rest'].astype(float)))
    def names(g): return sorted({k.split('/')[0] for k in g.z.files if '/' in k})
    def clip(g, n): o = Clip(); o.name = n; o.ex = {}; P, D = g.z[n + '/P'].astype(float), g.z[n + '/D'].astype(float); o.t = np.arange(len(P)) / 60; o.dur = o.t[-1]; o.loop = True; o.ground = float(g.z[n + '/g']); o.P = {k: P[:, i] for i, k in enumerate(g.K)}; o.D = {k: fixsign(nq(D[:, i])) for i, k in enumerate(g.K)}; return o
    @staticmethod
    def keep(files, path=None):
        """cut the loops out of a folder of 100STYLE skeleton files"""
        out = {}; 
        for f in files: s = Sources(f); c = s.loop(name=s.name); K = list(s.rest); out.update({s.name + '/P': np.stack([c.P[k] for k in K], 1).astype(np.float32), s.name + '/g': np.float32(c.ground), s.name + '/D': np.stack([c.D[k] for k in K], 1).astype(np.float32)}); print(s.name, '%.2f s' % c.dur, '%.2f m/s' % c.ground)
        np.savez_compressed(path or os.path.join(H_, 'styles.npz'), names=np.array(K), rest=np.stack([s.rest[k] for k in K]).astype(np.float32), **out)
if __name__ == '__main__':
    av = sys.argv[1:]; opt = lambda k, d=None: av[av.index(k) + 1] if k in av else d; s = Sources(av[0]); o = s.o; v = np.linalg.norm(np.gradient(smooth(o.P['hips'] * [1, 0, 1], .4 / o.t[1], False), o.t[1], axis=0), axis=1); print(s.name, '%.1f s' % o.dur, 'speed %.2f m/s (most %.2f)' % (np.median(v), v.max()), 'scale %.4f' % s.scale, s.n)
    if '--on' in av:
        import cast; i = opt('--on'); m = Anim(i, base=None); b = Body(m); st = dict(soldier=cast.SOLDIER, robot=cast.BOT, undead=cast.DEAD, mech=cast.MECH, titan=cast.TITAN).get(opt('--style'), HUMAN); nm = opt('--name', s.name); cut = opt('--cut')
        if '--loop' in av: s.loop(name=nm); src = nm
        else: s.memo[nm] = s.still(1.5) if v.max() > .6 else s.o; src = nm
        b.take(s, src, nm, st, cut=tuple(map(float, cut.split(','))) if cut else None, **(dict(source=opt('--source')) if opt('--source') else {})); import check; check.look(m, b, only=[nm]); m.save(opt('--out'))
