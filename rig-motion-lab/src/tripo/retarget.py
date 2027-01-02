"""Move clips from one skeleton to another (X Bot's Mixamo clips onto a biped rig). Plain Python + numpy.

Used by lab_import.py for spec "retarget": {"from": "xbot", "clips": ["Walk", "Run", "Idle"]}.
"from" is "xbot" (the Lab's xbot.js), another Lab model file (<id>.js) or a .glb path.

Method: each mapped bone copies the source bone's turn away from its rest pose in world space
(delta = source world now x source world rest^-1, target world = delta x target world rest), then that is turned
back into the target's local rotations down its own chain. Bones the target has but the source map lacks follow
their parents. The hips also copy the source hips' movement, scaled by the two hip heights.
If the rest poses differ (an A-pose or arms-down body against X Bot's T-pose), each limb's rest direction is
lined up with the source's first, so the clips still fit. Mixamo clips stay Mixamo assets: fine inside the site.
"""
import os, json, struct, zlib, base64, re
import numpy as np


def load_glb(path):
    if path.endswith('.js'):
        s = open(path).read()
        b = zlib.decompress(base64.b64decode(re.search(r'"([A-Za-z0-9+/=]+)"', s).group(1)))
    else:
        b = open(path, 'rb').read()
    n = struct.unpack_from('<I', b, 12)[0]
    J = json.loads(b[20:20 + n])
    o = 20 + n
    bn = struct.unpack_from('<I', b, o)[0]
    return J, b[o + 8:o + 8 + bn]


def accessor(J, BIN, i):
    a = J['accessors'][i]
    v = J['bufferViews'][a['bufferView']]
    k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = v.get('byteStride', 4 * k)
    raw = np.frombuffer(BIN, np.uint8, count=stride * (a['count'] - 1) + 4 * k, offset=off)
    return np.lib.stride_tricks.as_strided(raw.view(np.float32), (a['count'], k), (stride, 4)).copy()


def qmul(a, b):
    """Hamilton product of (..., 4) arrays, xyzw."""
    x1, y1, z1, w1 = np.moveaxis(a, -1, 0)
    x2, y2, z2, w2 = np.moveaxis(b, -1, 0)
    return np.stack([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
                     w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2], -1)


def qinv(q):
    return q * np.array([-1, -1, -1, 1.0])


def qrot(q, v):
    p = np.concatenate([v, np.zeros(v.shape[:-1] + (1,))], -1)
    return qmul(qmul(q, p), qinv(q))[..., :3]


def slerp_track(times, vals, t):
    """Sample a linear rotation (VEC4) or translation (VEC3) track at times t."""
    times = times.ravel()
    i = np.clip(np.searchsorted(times, t, side='right') - 1, 0, len(times) - 1)
    j = np.minimum(i + 1, len(times) - 1)
    span = np.where(j > i, times[j] - times[i], 1)
    f = np.clip((t - times[i]) / span, 0, 1)[:, None]
    a, b = vals[i], vals[j]
    if vals.shape[1] == 4:
        b = np.where((a * b).sum(1, keepdims=True) < 0, -b, b)
        q = a * (1 - f) + b * f
        return q / np.linalg.norm(q, axis=1, keepdims=True)
    return a * (1 - f) + b * f


class Rig:
    def __init__(self, J, BIN=None):
        self.J, self.BIN = J, BIN
        self.nodes = J['nodes']
        self.parent = {c: i for i, n in enumerate(self.nodes) for c in n.get('children', [])}
        self.byname = {}
        for i, n in enumerate(self.nodes):
            if 'mesh' not in n or n.get('name') not in self.byname:
                self.byname[n.get('name')] = i
        self.rest_r = np.array([n.get('rotation', [0, 0, 0, 1]) for n in self.nodes], float)
        self.rest_t = np.array([n.get('translation', [0, 0, 0]) for n in self.nodes], float)
        self.rest_s = np.array([n.get('scale', [1, 1, 1]) for n in self.nodes], float)
        self.order = []
        seen = set()

        def visit(i):
            if i in seen:
                return
            if i in self.parent:
                visit(self.parent[i])
            seen.add(i)
            self.order.append(i)
        for i in range(len(self.nodes)):
            visit(i)

    def world_rest(self):
        W = np.zeros((len(self.nodes), 4))
        P = np.zeros((len(self.nodes), 3))
        S = np.ones((len(self.nodes), 3))
        for i in self.order:
            if i in self.parent:
                p = self.parent[i]
                W[i] = qmul(W[p], self.rest_r[i])
                P[i] = P[p] + qrot(W[p], self.rest_t[i] * S[p])
                S[i] = S[p] * self.rest_s[i]
            else:
                W[i], P[i], S[i] = self.rest_r[i], self.rest_t[i], self.rest_s[i]
        return W, P, S


def arc(a, b):
    """Shortest rotation (xyzw) turning unit vector a onto unit vector b."""
    c = float(np.clip(a @ b, -1, 1))
    if c < -0.9999:
        ax = np.cross(a, [1, 0, 0]) if abs(a[0]) < 0.9 else np.cross(a, [0, 1, 0])
        ax /= np.linalg.norm(ax)
        return np.array([ax[0], ax[1], ax[2], 0.0])
    ax = np.cross(a, b)
    q = np.array([ax[0], ax[1], ax[2], 1 + c])
    return q / np.linalg.norm(q)


def retarget(src_J, src_BIN, dst_J, bone_map, clips=None, fps=30, hips=('hips',), max_corr_free=8.0):
    """Returns {clip name: [(dst node, path, times, values), ...]} for lab_import.add_clip."""
    S, D = Rig(src_J, src_BIN), Rig(dst_J)
    inv = {}
    for src_name, dst_name in bone_map.items():
        if src_name in S.byname and dst_name in D.byname and dst_name not in inv:
            inv[dst_name] = S.byname[src_name]
    Ws_rest, Ps_rest, Ss_rest = S.world_rest()
    Wd_rest, Pd_rest, _ = D.world_rest()
    hip = next((h for h in hips if h in inv), None)
    hk = 1.0
    if hip:
        sh = Ps_rest[inv[hip]][1] - min(Ps_rest[:, 1].min(), 0)
        dh = Pd_rest[D.byname[hip]][1]
        hk = dh / sh if sh > 1e-6 else 1.0
    # rest-pose correction: when the two rigs rest in different poses (an A-pose or arms-down body against X Bot's
    # T-pose), each limb also gets the turn that lines its rest direction up with the source bone's rest direction.
    kids = {}
    for i, nd in enumerate(D.nodes):
        for c in nd.get('children', []):
            if 'mesh' not in D.nodes[c]:
                kids.setdefault(i, []).append(c)
    corr = {}
    for i, nd in enumerate(D.nodes):
        name = nd.get('name')
        if name not in inv:
            continue
        c = next((c for c in kids.get(i, []) if D.nodes[c].get('name') in inv), None)
        if c is None:
            continue
        ds = Ps_rest[inv[D.nodes[c]['name']]] - Ps_rest[inv[name]]
        dt = Pd_rest[c] - Pd_rest[i]
        if np.linalg.norm(ds) < 1e-9 or np.linalg.norm(dt) < 1e-9:
            continue
        ds, dt = ds / np.linalg.norm(ds), dt / np.linalg.norm(dt)
        if np.degrees(np.arccos(np.clip(ds @ dt, -1, 1))) > max_corr_free:
            corr[i] = arc(dt, ds)
    out = {}
    for anim in src_J.get('animations', []):
        if clips and anim['name'] not in clips:
            continue
        dur = 0
        tracks = {}
        for ch in anim['channels']:
            smp = anim['samplers'][ch['sampler']]
            t = accessor(src_J, src_BIN, smp['input'])
            v = accessor(src_J, src_BIN, smp['output'])
            dur = max(dur, float(t.max()))
            tracks[(ch['target']['node'], ch['target']['path'])] = (t, v)
        T = np.linspace(0, dur, max(2, int(round(dur * fps)) + 1))
        n = len(T)
        # source world rotations through time
        Ws = {}
        Ps = {}
        for i in S.order:
            r = slerp_track(*tracks[(i, 'rotation')], T) if (i, 'rotation') in tracks else np.tile(S.rest_r[i], (n, 1))
            tr = slerp_track(*tracks[(i, 'translation')], T) if (i, 'translation') in tracks else np.tile(S.rest_t[i], (n, 1))
            if i in S.parent:
                p = S.parent[i]
                Ws[i] = qmul(Ws[p], r)
                Ps[i] = Ps[p] + qrot(Ws[p], tr * Ss_rest[p])
            else:
                Ws[i], Ps[i] = r, tr * S.rest_s[i]
        # target local rotations down its chain
        Wd = {}
        res = []
        for i in D.order:
            name = D.nodes[i].get('name')
            wp = Wd[D.parent[i]] if i in D.parent else np.tile([0, 0, 0, 1.0], (n, 1))
            if name in inv:
                s = inv[name]
                delta = qmul(Ws[s], qinv(np.tile(Ws_rest[s], (n, 1))))
                restq = qmul(corr[i], Wd_rest[i]) if i in corr else Wd_rest[i]
                Wd[i] = qmul(delta, np.tile(restq, (n, 1)))
                loc = qmul(qinv(wp), Wd[i])
                res.append((i, 'rotation', T, loc))
            else:
                Wd[i] = qmul(wp, np.tile(D.rest_r[i], (n, 1)))
        if hip:
            i, s = D.byname[hip], inv[hip]
            move = (Ps[s] - Ps_rest[s]) * hk
            wpr = Wd_rest[D.parent[i]] if i in D.parent else np.array([0, 0, 0, 1.0])
            res.append((i, 'translation', T, D.rest_t[i] + qrot(np.tile(qinv(wpr), (n, 1)), move)))
        out[anim['name']] = res
    return out


def source_path(name, lab_dir):
    if name.endswith('.glb') or name.endswith('.js'):
        return name
    return os.path.join(lab_dir, name + '.js')
