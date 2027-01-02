"""Sculpt an existing Lab model in place: load <id>.js, edit its own mesh, textures, materials and clips, save it back.

    from sculpt import *
    m = Model('v091_titanfortressship')          # always starts from the reviewed version in git (BASE), so a pass can be re-run
    m.info()                                     # numbered parts (connected pieces): bone, material, triangles, centre, size, colour
    s = m.sel(parts=[3, 4])                      # or bone='wheel.*', mat='Hull*', box=[[x0,y0,z0],[x1,y1,z1]], fn=lambda P: P[:, 1] > 2; filters combine
    m.move(s, [0, .2, 0]); m.scale(s, [1.1, 1, 1], pivot='centre'); m.rotate(s, 'x', 15, pivot=[0, 1, 0]); m.delete(s); m.mirror(s)
    m.brush([0, 2, 5], r=1.5, k=.3, mode='inflate')   # grab(dir) | inflate | smooth | flatten | pinch; k in metres (smooth/flatten: 0..1)
    m.smooth(s, it=8); m.sharpen(s, axis...); m.normals(s, angle=35); m.subdivide(s); m.warp(s, fn)
    m.box(...), m.cyl(...), m.tube(...), m.plate(...), m.lathe(...)    # new hard-surface parts, each on a bone
    img = m.image('base', mat=0); m.set_image('base', img, mat=0)     # numpy BGR; m.fill_pale() repairs backdrop bleed on projected skins
    m.material(0, rough=.5, metal=.8, color=[r,g,b], normal=.6, glow=2)
    m.clip('Walk', 'arm.L', lambda t, q: ...)    # edit keys of a clip
    m.save()                                     # writes <id>.js in the repo (same key, same file format)
Coordinates are model (rest pose) metres: +Y up, front +Z, the model's left +X. Colours are linear 0..1."""
import sys, os, re, io, json, struct, zlib, base64, subprocess, fnmatch
import numpy as np, cv2
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
GLASSBASE = '7f6608c'  # the models after that review: the glass and glow passes start from these
BASE = '0269c62'      # the reviewed version of every model (2026-12-25)
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}; TN = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}
MAXV = {5120: 127., 5121: 255., 5122: 32767., 5123: 65535.}
SLOT = {'base': ('pbrMetallicRoughness', 'baseColorTexture'), 'mr': ('pbrMetallicRoughness', 'metallicRoughnessTexture'), 'normal': ('normalTexture',), 'occ': ('occlusionTexture',), 'emis': ('emissiveTexture',)}
lin = lambda *c: np.array([((v / 255) if max(c) > 1 else v) ** 2.2 for v in c])      # sRGB (0..255 or 0..1) to linear
def unit(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def rotm(axis, deg):
    a = unit({'x': [1, 0, 0], 'y': [0, 1, 0], 'z': [0, 0, 1]}.get(axis, axis) if isinstance(axis, str) else axis); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
_MM = None
def mm(i):
    """A Material Manager library entry by id."""
    global _MM
    if _MM is None: _MM = {m['id']: m for m in json.load(open(os.path.join(REPO, 'src/tripo/materials/matlib.json')))['materials']}
    return _MM[i]
class Model:
    def __init__(g, mid, base=BASE):
        g.id = mid; g.base = base; s = open(os.path.join(REPO, 'viewer.js')).read(); a = s.index('const MODELS = ['); i = re.search(r"id: ['\"]%s['\"]" % re.escape(mid), s[a:]).start() + a; e = s[i:i + 6000]
        g.src = re.search(r"src: ['\"]([^'\"]+)", e)[1]; g.key = re.search(r"key: ['\"]([^'\"]+)", e)[1]
        t = subprocess.run(['git', '-C', REPO, 'show', f'{base}:{g.src}'], capture_output=True).stdout.decode() if base else open(os.path.join(REPO, g.src)).read()
        g.head = t[:re.search(r'"[A-Za-z0-9+/=]{200}', t).start()]; q = re.search(r'"([A-Za-z0-9+/=]{200,})"', t); g.tail = t[q.end():]
        b = zlib.decompress(base64.b64decode(q[1])); n = struct.unpack_from('<I', b, 12)[0]; g.J = J = json.loads(b[20:20 + n]); g.B = b[28 + n:]; g.finished = 'finished' in (J['asset'].get('extras') or {})
        if 'EXT_meshopt_compression' in J.get('extensionsRequired', []):      # packed (src/reduce/finish.mjs): unpacked for work; save() finishes it again
            import tempfile
            with tempfile.TemporaryDirectory() as d: open(d + '/a.glb', 'wb').write(b); subprocess.run(['node', os.path.join(REPO, 'src/reduce/slim_cli.mjs'), '--unpack', d + '/a.glb', d + '/b.glb'], check=True); b = open(d + '/b.glb', 'rb').read()
            n = struct.unpack_from('<I', b, 12)[0]; g.J = J = json.loads(b[20:20 + n]); g.B = b[28 + n:]
        far = {l['mesh'] for me in J['meshes'] for l in (me.get('extras') or {}).get('lod', [])}      # the copies for distance are made again from the result
        if far and g.finished and min(far) >= len(J['meshes']) - len(far): J['meshes'] = J['meshes'][:min(far)]; [me['extras'].pop('lod', None) for me in J['meshes'] if 'extras' in me]
        g.world(); g.P = []
        for ni, nd in enumerate(J['nodes']):
            if 'mesh' not in nd: continue
            W = np.eye(4) if 'skin' in nd else g.W[ni]
            for pi, p in enumerate(J['meshes'][nd['mesh']]['primitives']):
                d = dict(node=ni, mesh=nd['mesh'], pi=pi, mat=p.get('material'), W=W, A={}, T={}); 
                for k, ai in p['attributes'].items(): x = J['accessors'][ai]; d['T'][k] = (x['componentType'], x.get('normalized', False)); d['A'][k] = g.acc(ai)
                d['F'] = (g.acc(p['indices'], raw=True).ravel() if 'indices' in p else np.arange(len(d['A']['POSITION']))).astype(np.int64).reshape(-1, 3)
                if 'skin' not in nd: d['A']['POSITION'] = d['A']['POSITION'] @ W[:3, :3].T + W[:3, 3]; d['A']['NORMAL'] = unit(d['A']['NORMAL'] @ W[:3, :3].T)
                g.P.append(d)
        sk = J.get('skins', []); g.joints = sk[0]['joints'] if sk else []; g.bones = [J['nodes'][j].get('name', str(j)) for j in g.joints]; g.off = np.cumsum([0] + [len(p['F']) for p in g.P]); g._lab()
    # ---- glTF
    def acc(g, i, raw=False):
        a = g.J['accessors'][i]; v = g.J['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); k = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or k * dt.itemsize
        r = np.frombuffer(g.B, np.uint8, (a['count'] - 1) * st + k * dt.itemsize, o); r = np.lib.stride_tricks.as_strided(r, (a['count'], k * dt.itemsize), (st, 1)).copy().view(dt).reshape(a['count'], k)
        return r if raw else (np.maximum(r / MAXV[a['componentType']], -1) if a.get('normalized') else r.astype(float) if a['componentType'] == 5126 else r)
    def world(g):
        N = g.J['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; W = {}
        def trs(n):
            if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
            x, y, z, w = n.get('rotation', [0, 0, 0, 1]); M = np.eye(4); M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
        def f(i):
            if i not in W: W[i] = f(par[i]) @ trs(N[i]) if i in par else trs(N[i])
            return W[i]
        for i in range(len(N)): f(i)
        g.W = W; g.par = par
    def pivot(g, bone): return g.W[g.joints[g.bones.index(bone)]][:3, 3].copy()
    # ---- parts and selections: a selection is a list of vertex masks, one per primitive
    def _lab(g):
        g.L = []; n0 = 0
        for p in g.P:
            V = p['A']['POSITION']
            if not len(p['F']): p['w'] = np.zeros(len(V), int); g.L.append(np.full(len(V), -1)); continue
            _, w = np.unique(np.round(V / max(np.ptp(V, 0).max(), 1e-9) * 2e5).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); F = w[p['F']]; n = w.max() + 1
            k, l = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(n, n)), directed=False); p['w'] = w; lab = l[w]; used = np.unique(lab); g.L.append(np.searchsorted(used, lab) + n0); n0 += len(used)
        g.np = n0
    def bone_of(g, i):
        p = g.P[i]; 
        if 'JOINTS_0' not in p['A'] or not len(p['A']['POSITION']): return np.zeros(len(p['A']['POSITION']), int)
        return np.take_along_axis(p['A']['JOINTS_0'].astype(int), p['A']['WEIGHTS_0'].argmax(1)[:, None], 1)[:, 0]
    def info(g, big=0, rows=80):
        J = g.J; print(g.id, 'bones', g.bones); print('clips', [a['name'] for a in J.get('animations', [])])
        for i, m in enumerate(J.get('materials', [])): b = m.get('pbrMetallicRoughness', {}); print(f"mat {i} {m.get('name')!r} metal {b.get('metallicFactor', 1)} rough {b.get('roughnessFactor', 1)} maps {[k for k in SLOT if g._slot(m, k)]} {'parallax' if 'parallax' in (m.get('extras') or {}) else ''}")
        R = []
        for i, p in enumerate(g.P):
            V = p['A']['POSITION']; bo = g.bone_of(i); fl = g.L[i][p['F'][:, 0]] if len(p['F']) else []
            for l, n in zip(*np.unique(fl, return_counts=True)):
                k = g.L[i] == l; lo, hi = V[k].min(0), V[k].max(0); c = p['A'].get('COLOR_0'); R.append((n, l, i, p['mat'], g.bones[np.bincount(bo[k]).argmax()] if g.bones else '-', (lo + hi) / 2, hi - lo, c[k, :3].mean(0) if c is not None else None))
        R = [r for r in R if r[0] >= big]; print(len(R), 'parts;', sum(len(p['F']) for p in g.P), 'triangles; part | prim/mat | bone | tris | centre | size | colour')
        for n, l, i, mt, bn, c, s, col in sorted(R, key=lambda r: -np.prod(np.maximum(r[6], 1e-3)))[:rows]: print(f"{l:4d} | {i}/{mt} | {bn} | {n} | {np.round(c, 3).tolist()} | {np.round(s, 3).tolist()} | {np.round(col, 2).tolist() if col is not None else ''}")
    def sel(g, parts=None, bone=None, mat=None, prim=None, box=None, fn=None, tris=None):
        out = []
        for i, p in enumerate(g.P):
            V = p['A']['POSITION']; k = np.ones(len(V), bool)
            if parts is not None: k &= np.isin(g.L[i], parts)
            if bone is not None: ids = [j for j, b in enumerate(g.bones) if any(fnmatch.fnmatch(b, x) for x in ([bone] if isinstance(bone, str) else bone))]; k &= np.isin(g.bone_of(i), ids)
            if mat is not None: k &= (p['mat'] == mat) if isinstance(mat, int) else fnmatch.fnmatch(g.J['materials'][p['mat']].get('name', ''), mat)
            if prim is not None: k &= i == prim
            if box is not None: k &= ((V >= np.array(box[0])) & (V <= np.array(box[1]))).all(1)
            if fn is not None: k &= fn(V)
            out.append(k)
        return out
    def pts(g, s=None): return np.vstack([p['A']['POSITION'][k] for p, k in zip(g.P, s or g.sel())])
    def bounds(g, s=None): v = g.pts(s); return v.min(0), v.max(0)
    def _pv(g, s, pivot):
        if isinstance(pivot, str):
            if pivot in g.bones: return g.pivot(pivot)
            lo, hi = g.bounds(s); c = (lo + hi) / 2
            if pivot == 'top': c[1] = hi[1]
            if pivot == 'bottom': c[1] = lo[1]
            return c
        return np.asarray(pivot, float)
    def warp(g, s, fn, normals=None):
        """fn(P) -> new positions. normals: crease angle to recompute them, None keeps them."""
        for p, k in zip(g.P, s or g.sel()):
            if k.any(): p['A']['POSITION'][k] = fn(p['A']['POSITION'][k].copy())
        if normals: g.normals(s, normals)
    def move(g, s, d): g.warp(s, lambda P: P + np.asarray(d, float))
    def scale(g, s, f, pivot='centre'):
        f = np.broadcast_to(np.asarray(f, float), 3); c = g._pv(s, pivot); g.warp(s, lambda P: c + (P - c) * f)
        for p, k in zip(g.P, s or g.sel()): p['A']['NORMAL'][k] = unit(p['A']['NORMAL'][k] / f)
    def rotate(g, s, axis, deg, pivot='centre'):
        c = g._pv(s, pivot); R = rotm(axis, deg); g.warp(s, lambda P: c + (P - c) @ R.T)
        for p, k in zip(g.P, s or g.sel()): p['A']['NORMAL'][k] = p['A']['NORMAL'][k] @ R.T
    def delete(g, s):
        for p, k in zip(g.P, s): p['F'] = p['F'][~k[p['F']].all(1)]
    def mirror(g, s, rename=True):
        """Copy the selection to the other side (x -> -x); bones .L <-> .R when they exist."""
        sw = {}
        for i, b in enumerate(g.bones):
            o = re.sub(r'\.L\b', '.\0', b).replace('.R', '.L').replace('.\0', '.R') if re.search(r'\.[LR]\b', b) else b; sw[i] = g.bones.index(o) if o in g.bones and rename else i
        for i, (p, k) in enumerate(zip(g.P, s)):
            f = k[p['F']].all(1)
            if not f.any(): continue
            u, F = np.unique(p['F'][f], return_inverse=True); n = len(p['A']['POSITION'])
            for a in p['A']:
                x = p['A'][a][u].copy()
                if a in ('POSITION', 'NORMAL'): x[:, 0] *= -1
                if a == 'JOINTS_0': x = np.vectorize(lambda j: sw.get(int(j), int(j)))(x).astype(x.dtype)
                p['A'][a] = np.vstack([p['A'][a], x])
            p['F'] = np.vstack([p['F'], F.reshape(-1, 3)[:, ::-1] + n])
        g._lab()
    # ---- surface sculpting
    def _nb(g, p):
        w = p['w']; F = w[p['F']]; n = w.max() + 1; e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); A.data[:] = 1; return A, np.maximum(np.asarray(A.sum(1)).ravel(), 1)
    def smooth(g, s=None, it=6, k=0.5, weight=None, normals=60):
        """Taubin smoothing (keeps volume) of the welded surface; weight(P) 0..1 fades it."""
        for p, m in zip(g.P, s or g.sel()):
            if not m.any(): continue
            A, d = g._nb(p); w = p['w']; n = len(d); X = np.zeros((n, 3)); X[w] = p['A']['POSITION']; M = np.zeros(n); M[w] = np.maximum(M[w], m * 1.0)
            if weight is not None: M *= weight(X)
            for _ in range(it):
                for l in (k, -k * 1.04): X += (l * M)[:, None] * ((A @ X) / d[:, None] - X)
            p['A']['POSITION'][m] = X[w][m]
        if normals: g.normals(s, normals)
    def brush(g, c, r, k=0.1, mode='inflate', dir=None, s=None, mirror=False, normals=60):
        """Soft round brush at c. inflate/grab/pinch k in metres, smooth/flatten k 0..1. mirror: also at -x."""
        for sg in ((1, -1) if mirror else (1,)):
            c_ = np.asarray(c, float) * [sg, 1, 1]; fall = lambda P: np.clip(1 - (np.linalg.norm(P - c_, axis=1) / r) ** 2, 0, 1) ** 2
            if mode == 'smooth': g.smooth([m & (np.linalg.norm(p['A']['POSITION'] - c_, axis=1) < r) for p, m in zip(g.P, s or g.sel())], 8, k, fall, None); continue
            for p, m in zip(g.P, s or g.sel()):
                V = p['A']['POSITION']; q = m & (np.linalg.norm(V - c_, axis=1) < r)
                if not q.any(): continue
                w = p['w']; N = np.zeros((w.max() + 1, 3)); np.add.at(N, w, p['A']['NORMAL']); N = unit(N)[w][q]; f = fall(V[q])[:, None]
                if mode == 'inflate': V[q] += N * f * k
                elif mode == 'grab': V[q] += np.asarray(dir, float) * [sg, 1, 1] * f * k
                elif mode == 'pinch': V[q] += unit(c_ - V[q]) * f * k
                elif mode == 'flatten': n = unit((N * f).sum(0)); o = (V[q] * f).sum(0) / f.sum(); V[q] -= ((V[q] - o) @ n)[:, None] * n * f * k
        if normals: g.normals([m & (np.minimum(np.linalg.norm(p['A']['POSITION'] - np.asarray(c), axis=1), np.linalg.norm(p['A']['POSITION'] * [-1, 1, 1] - np.asarray(c), axis=1)) < r * 1.2) for p, m in zip(g.P, s or g.sel())], normals)
    def normals(g, s=None, angle=35):
        """Recompute normals: area-weighted, faces meeting at more than `angle` degrees keep a hard edge (vertices are split)."""
        for i, (p, m) in enumerate(zip(g.P, s or g.sel())):
            F = p['F']; f = m[F].any(1)
            if not f.any(): continue
            V = p['A']['POSITION']; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); un = unit(fn); w = p['w']; idx = np.where(f)[0]; co = F[idx].ravel(); fc = np.repeat(idx, 3); allc = F.ravel(); allf = np.repeat(np.arange(len(F)), 3); o = np.argsort(w[allc], kind='stable'); sw = w[allc][o]; st = np.searchsorted(sw, w[co]); en = np.searchsorted(sw, w[co], 'right'); ca = np.cos(np.radians(angle)); out = np.zeros((len(co), 3)); mx = int((en - st).max())
            for j in range(mx): q = st + j < en; ff = allf[o[np.minimum(st + j, len(o) - 1)]]; ok = q & ((un[ff] * un[fc]).sum(1) >= ca); out[ok] += fn[ff[ok]]
            bad = np.linalg.norm(out, axis=1) < 1e-14; out[bad] = [0, 1, 0]; out = unit(out); key = np.c_[co, np.round(out * 200)].astype(np.int64); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); n0 = len(V)
            for a in p['A']: x = p['A'][a][co[fi]].copy(); p['A'][a] = np.vstack([p['A'][a], out[fi] if a == 'NORMAL' else x])
            g.L[i] = np.r_[g.L[i], g.L[i][co[fi]]]; p['w'] = np.r_[p['w'], p['w'][co[fi]]]; F[idx] = (inv.ravel() + n0).reshape(-1, 3)
            if s is not None: s[i] = np.r_[m, np.ones(len(fi), bool)]
            p['F'] = F
        g._compact(s)
    def _compact(g, s=None):
        for i, p in enumerate(g.P):
            u, F = np.unique(p['F'], return_inverse=True); p['F'] = F.reshape(-1, 3); p['A'] = {a: x[u] for a, x in p['A'].items()}; g.L[i] = g.L[i][u]; p['w'] = np.unique(p['w'][u], return_inverse=True)[1].ravel()
            if s is not None: s[i] = s[i][u]
    def subdivide(g, s=None):
        """Split every selected triangle in four (flat; brush or smooth afterwards). Selections made before are stale."""
        for i, (p, m) in enumerate(zip(g.P, s or g.sel())):
            F = p['F']; f = m[F].all(1)
            if not f.any(): continue
            # closed under neighbours by welded edge: a neighbour sharing a split edge gets split at that edge too
            w = p['w']; ek = lambda a, b: np.minimum(w[a], w[b]) * (w.max() + 1) + np.maximum(w[a], w[b]); E = np.stack([ek(F[:, 0], F[:, 1]), ek(F[:, 1], F[:, 2]), ek(F[:, 2], F[:, 0])], 1); sp = np.isin(E, np.unique(E[f])); n = len(p['A']['POSITION']); pr = np.vstack([F[:, [0, 1]][sp[:, 0]], F[:, [1, 2]][sp[:, 1]], F[:, [2, 0]][sp[:, 2]]]); so = np.sort(pr, 1); uq, inv = np.unique(so, axis=0, return_inverse=True); inv = inv.ravel() + n; M = np.full(F.shape, -1); c = np.cumsum(sp.sum(0)); M[sp[:, 0], 0] = inv[:c[0]]; M[sp[:, 1], 1] = inv[c[0]:c[1]]; M[sp[:, 2], 2] = inv[c[1]:]
            for a in list(p['A']):
                x = p['A'][a]; y = x[uq[:, 0]] if a in ('JOINTS_0', 'WEIGHTS_0') else (x[uq[:, 0]] + x[uq[:, 1]]) / 2; p['A'][a] = np.vstack([x, unit(y) if a == 'NORMAL' else y])
            out = [F[~sp.any(1)]]; cnt = sp.sum(1); q = cnt == 3; a, b, c_ = F[q].T; x, y, z = M[q].T; out += [np.stack(t, 1) for t in ((a, x, z), (x, b, y), (z, y, c_), (x, y, z))]
            for r in range(3):
                R = np.roll(np.arange(3), -r); G = F[:, R]; S = sp[:, R]; H = M[:, R]; q = (cnt == 1) & S[:, 0]; a, b, c_ = G[q].T; x = H[q, 0]; out += [np.stack([a, x, c_], 1), np.stack([x, b, c_], 1)]; q = (cnt == 2) & S[:, 0] & S[:, 1]; a, b, c_ = G[q].T; x, y = H[q, 0], H[q, 1]; out += [np.stack([x, b, y], 1), np.stack([a, x, y], 1), np.stack([a, y, c_], 1)]
            p['F'] = np.vstack(out)
        g._lab()
    def surface(g, P, s=None):
        """Nearest surface vertex and its normal for each point: to seat new parts on the hull."""
        k = s or g.sel(); V = g.pts(k); N = np.vstack([p['A']['NORMAL'][q] for p, q in zip(g.P, k)]); _, i = cKDTree(V).query(np.atleast_2d(P)); return V[i], N[i]
    def ray(g, o, d, s=None):
        """First hit of a ray on the model: point or None. E.g. top of the hull at (x, z): m.ray([x, 1e3, z], [0, -1, 0])."""
        best = None; o = np.asarray(o, float); d = unit(d)
        for p, k in zip(g.P, s or g.sel()):
            F = p['F'][k[p['F']].all(1)]; V = p['A']['POSITION']
            if not len(F): continue
            a, e1, e2 = V[F[:, 0]], V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]; h = np.cross(d, e2); det = (e1 * h).sum(1); ok = np.abs(det) > 1e-14; iv = 1 / np.where(ok, det, 1); t0 = o - a; u = (t0 * h).sum(1) * iv; q = np.cross(t0, e1); v = (q @ d) * iv; t = (e2 * q).sum(1) * iv; ok &= (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (t > 1e-9)
            if ok.any() and (best is None or t[ok].min() < best): best = t[ok].min()
        return None if best is None else o + d * best
    # ---- new parts
    def newmat(g, name, rough=0.5, metal=0.0, glow=None, alpha=None):
        M = g.J.setdefault('materials', []); 
        for i, m in enumerate(M):
            if m.get('name') == name: return i
        m = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, alpha or 1], metallicFactor=metal, roughnessFactor=rough)); 
        if glow is not None: m['emissiveFactor'] = [float(min(v, 1)) for v in glow]; m['extensions'] = {'KHR_materials_emissive_strength': {'emissiveStrength': float(max(1, max(glow)))}}; g._ext('KHR_materials_emissive_strength')
        if alpha: m['alphaMode'] = 'BLEND'
        M.append(m); return len(M) - 1
    def _ext(g, e): u = g.J.setdefault('extensionsUsed', []); u.append(e) if e not in u else None
    def add(g, V, F, bone=None, color=(.2, .2, .2), mat=None, rough=0.5, metal=0.6, glow=None, angle=35, wear=0.25):
        """New geometry. bone: a bone name (rigid). color: linear rgb. mat: existing material index without maps, or None for a plain one."""
        V = np.asarray(V, float); F = np.asarray(F, np.int64); n = len(V); bone = bone or ('body' if 'body' in g.bones else g.bones[min(1, len(g.bones) - 1)] if g.bones else None)
        if mat is None: mat = g.newmat('Sculpt r%.2f m%.2f%s' % (rough, metal, ' glow ' + ','.join('%.2f' % v for v in glow) if glow is not None else ''), rough, metal, glow)
        node = next(p['node'] for p in g.P); q = next((p for p in g.P if p.get('new') and p['mat'] == mat), None); sk = bool(g.joints)
        if q is None:
            q = dict(new=1, node=node, mesh=g.P[0]['mesh'], pi=None, mat=mat, W=g.P[0]['W'], F=np.zeros((0, 3), np.int64), A=dict(POSITION=np.zeros((0, 3)), NORMAL=np.zeros((0, 3)), COLOR_0=np.zeros((0, 4))), T=dict(POSITION=(5126, False), NORMAL=(5126, False), COLOR_0=(5121, True)))
            if sk: q['A'].update(JOINTS_0=np.zeros((0, 4), np.uint8), WEIGHTS_0=np.zeros((0, 4))); q['T'].update(JOINTS_0=(5121, False), WEIGHTS_0=(5121, True))
            g.P.append(q)
        F = F + len(q['A']['POSITION']); c = np.broadcast_to(np.asarray(color, float), (n, 3)).copy(); h = np.sin(V @ [12.9, 78.2, 37.7] * 3) * .5 + .5; c *= (1 - wear * .3 + wear * .6 * h)[:, None]
        new = dict(POSITION=V, NORMAL=np.tile([0, 1., 0], (n, 1)), COLOR_0=np.c_[np.clip(c, 0, 1), np.ones(n)])
        if sk: j = np.zeros((n, 4), np.uint8); j[:, 0] = g.bones.index(bone); w = np.zeros((n, 4)); w[:, 0] = 1; new.update(JOINTS_0=j, WEIGHTS_0=w)
        n0 = len(q['A']['POSITION']); q['A'] = {a: np.vstack([q['A'][a], new[a]]) for a in q['A']}; q['F'] = np.vstack([q['F'], F]); g._lab(); s = [np.zeros(len(p['A']['POSITION']), bool) for p in g.P]; s[[i for i, p in enumerate(g.P) if p is q][0]][n0:] = True; g.normals(s, angle); return s
    def _ori(g, V, T, rot, at): V = np.asarray(V, float); return (V if rot is None else V @ np.asarray(rot).T) + np.asarray(at, float)
    def box(g, at, size, bev=None, rot=None, mirror=False, **kw):
        """Box centred at `at`, edges bevelled by bev. rot: 3x3 (rotm('x', 20)). mirror: also at -x (bone .L -> .R)."""
        h = np.asarray(size, float) / 2; b = min(bev if bev is not None else h.min() * .15, h.min() * .95); V = []
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1): c = np.array([sx, sy, sz]); V += [c * [h[0], h[1] - b, h[2] - b], c * [h[0] - b, h[1], h[2] - b], c * [h[0] - b, h[1] - b, h[2]]]
        from scipy.spatial import ConvexHull
        V = np.array(V); H = ConvexHull(V); F = H.simplices.copy(); f = (np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) * V[F].mean(1)).sum(1) < 0; F[f] = F[f][:, ::-1]; kw.setdefault('angle', 20); return g._put(g._ori(V, F, rot, at), F, mirror, kw)
    def _put(g, V, F, mirror, kw):
        s = g.add(V, F, **kw)
        if mirror: k = dict(kw); k['bone'] = kw['bone'].replace('.L', '.\0').replace('.R', '.L').replace('.\0', '.R') if kw.get('bone') else None; g.add(np.asarray(V) * [-1, 1, 1], np.asarray(F)[:, ::-1], **k)
        return s
    def lathe(g, a, b, prof, segs=28, mirror=False, **kw):
        """Turned part from a to b: prof rows (0..1 along the axis, radius), closed at both ends."""
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = unit(d); u = unit(np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0])); v = np.cross(t, u); th = np.arange(segs) * 2 * np.pi / segs; C = np.outer(np.cos(th), u) + np.outer(np.sin(th), v); V = [a + d * prof[0][0]]
        for q, r in prof: V += list(a + d * q + C * r)
        V.append(a + d * prof[-1][0]); n = len(prof); F = []; i = np.arange(segs); j = (i + 1) % segs
        F += list(np.stack([0 * i, 1 + j, 1 + i], 1))
        for k in range(n - 1): p, q = 1 + k * segs, 1 + (k + 1) * segs; F += list(np.stack([p + i, p + j, q + j], 1)) + list(np.stack([p + i, q + j, q + i], 1))
        e = 1 + (n - 1) * segs; F += list(np.stack([0 * i + e + segs, e + i, e + j], 1)); return g._put(np.array(V), np.array(F), mirror, kw)
    def cyl(g, a, b, r, r2=None, bev=None, segs=28, mirror=False, **kw):
        L = np.linalg.norm(np.subtract(b, a)); r2 = r if r2 is None else r2; e = min(bev if bev is not None else min(r, r2) * .08, L * .45); return g.lathe(a, b, [(0, r - e), (e / L, r), (1 - e / L, r2), (1, r2 - e)] if e > 0 else [(0, r), (1, r2)], segs, mirror, **kw)
    def tube(g, path, r, segs=12, mirror=False, **kw):
        """Round tube along points; r a number or one per point."""
        P = np.asarray(path, float); n = len(P); r = np.broadcast_to(np.asarray(r, float), n); T = unit(np.gradient(P, axis=0)); u = unit(np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0])); th = np.arange(segs) * 2 * np.pi / segs; V = [P[0]]
        for i in range(n): u = unit(u - T[i] * (u @ T[i])); v = np.cross(T[i], u); V += list(P[i] + r[i] * (np.outer(np.cos(th), u) + np.outer(np.sin(th), v)))
        V.append(P[-1]); i = np.arange(segs); j = (i + 1) % segs; F = list(np.stack([0 * i, 1 + j, 1 + i], 1))
        for k in range(n - 1): p, q = 1 + k * segs, 1 + (k + 1) * segs; F += list(np.stack([p + i, p + j, q + j], 1)) + list(np.stack([p + i, q + j, q + i], 1))
        e = 1 + (n - 1) * segs; F += list(np.stack([0 * i + e + segs, e + i, e + j], 1)); kw.setdefault('angle', 50); return g._put(np.array(V), np.array(F), mirror, kw)
    def plate(g, outline, th, bev=None, mirror=False, **kw):
        """Flat part from a planar convex-ish outline (n x 3 points in order), thickness th, bevelled rim."""
        P = np.asarray(outline, float); c = P.mean(0); nr = unit(np.cross(P - c, np.roll(P, -1, 0) - c).sum(0)); b = th * .4 if bev is None else bev; ins = P + unit(c - P) * b; n = len(P); V = np.vstack([ins + nr * th / 2, P + nr * (th / 2 - min(b, th * .45)), P - nr * (th / 2 - min(b, th * .45)), ins - nr * th / 2, [c + nr * th / 2], [c - nr * th / 2]]); i = np.arange(n); j = (i + 1) % n; F = [np.stack([0 * i + 4 * n, i, j], 1), np.stack([0 * i + 4 * n + 1, 3 * n + j, 3 * n + i], 1)]
        for k in range(3): p, q = k * n, (k + 1) * n; F += [np.stack([p + i, q + i, q + j], 1), np.stack([p + i, q + j, p + j], 1)]
        return g._put(V, np.vstack(F), mirror, kw)
    # ---- textures and materials
    def _slot(g, m, k):
        d = m
        for x in SLOT[k]: d = (d or {}).get(x)
        return d
    def _tex(g, t): t = g.J['textures'][t]; return t.get('extensions', {}).get('EXT_texture_webp', {}).get('source', t.get('source'))
    def _imi(g, k, mat): m = g.J['materials'][mat]; return g._tex(m['extras']['parallax']['texture'] if k == 'height' else g._slot(m, k)['index'])
    def image(g, k='base', mat=0):
        im = g.J['images'][g._imi(k, mat)]
        if '_new' in im: return cv2.imdecode(np.frombuffer(im['_new'], np.uint8), cv2.IMREAD_COLOR)
        v = g.J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); return cv2.imdecode(np.frombuffer(g.B[o:o + v['byteLength']], np.uint8), cv2.IMREAD_COLOR)
    def set_image(g, k, img, mat=0, q=90): im = g.J['images'][g._imi(k, mat)]; im['_new'] = cv2.imencode('.webp', np.clip(img, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes(); im['mimeType'] = 'image/webp'
    def used_mask(g, shape, mat=0, s=None):
        """Texels the mesh really uses."""
        M = np.zeros(shape[:2], np.uint8)
        for p, k in zip(g.P, s or g.sel()):
            if p['mat'] == mat and 'TEXCOORD_0' in p['A']:
                for t in (p['A']['TEXCOORD_0'][p['F'][k[p['F']].all(1)]] * [shape[1], shape[0]]).round().astype(np.int32): cv2.fillConvexPoly(M, t, 1)
        return M > 0
    def fill_pale(g, mat=0, lum=(150, 256), sat=26, flat=5.0, grow=5, extra=None):
        """Backdrop bleed on sheet-projected skins: used texels that are pale, grey and featureless take the colours beside them. extra: more texels (bool mask)."""
        a = g.image('base', mat).astype(np.float32); L = a.mean(2); S = a.max(2) - a.min(2); d = cv2.GaussianBlur(np.abs(cv2.Laplacian(cv2.GaussianBlur(L, (0, 0), 1), cv2.CV_32F)), (0, 0), 3); u = g.used_mask(a.shape, mat); bad = u & (L >= lum[0]) & (L < lum[1]) & (S < sat) & (d < flat)
        if extra is not None: bad |= extra
        bad = cv2.dilate(cv2.morphologyEx(bad.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), np.ones((grow, grow), np.uint8)) > 0; ok = (u & ~bad).astype(np.float32); c, w = a * ok[..., None], ok; lv = []
        while min(w.shape) > 4: lv.append((c, w)); c, w = cv2.pyrDown(c), cv2.pyrDown(w)
        f = c / np.maximum(w, 1e-6)[..., None]
        for c, w in reversed(lv): up = cv2.resize(f, w.shape[::-1]); k = np.clip(w * 4, 0, 1)[..., None]; f = c / np.maximum(w, 1e-6)[..., None] * k + up * (1 - k)
        hp = a - cv2.GaussianBlur(a, (0, 0), 6); rs = np.random.RandomState(3); 
        if ok.sum() > 400:                                  # give the repair the grain of a good patch rather than a smear
            ys, xs = np.where(cv2.erode(ok, np.ones((25, 25), np.uint8)) > 0)
            if len(ys): f = f + np.where(bad[..., None], np.roll(hp, (rs.randint(20, 90), rs.randint(20, 90)), (0, 1)) * np.roll(ok, (40, 40), (0, 1))[..., None] * .7, 0)
        a[bad] = np.clip(f, 0, 255)[bad]; g.set_image('base', a, mat); print('fill_pale:', round(100 * (bad & u).sum() / max(u.sum(), 1), 1), '% of the used skin'); return bad
    def tint(g, s, mul=(1, 1, 1), color=None):
        """Vertex colours: multiply, or set (linear rgb)."""
        for p, k in zip(g.P, s or g.sel()):
            if 'COLOR_0' in p['A'] and k.any(): p['A']['COLOR_0'][k, :3] = np.clip(np.asarray(color, float) if color is not None else p['A']['COLOR_0'][k, :3] * np.asarray(mul, float), 0, 1)
    def material(g, i, rough=None, metal=None, color=None, normal=None, glow=None, depth=None):
        m = g.J['materials'][i]; b = m.setdefault('pbrMetallicRoughness', {})
        if rough is not None: b['roughnessFactor'] = rough
        if metal is not None: b['metallicFactor'] = metal
        if color is not None: b['baseColorFactor'] = [float(v) for v in color] + [b.get('baseColorFactor', [1, 1, 1, 1])[3]]
        if normal is not None and 'normalTexture' in m: m['normalTexture']['scale'] = normal
        if depth is not None and 'parallax' in m.get('extras', {}): m['extras']['parallax']['depth'] = [depth, depth]
        if glow is not None: m.setdefault('extensions', {})['KHR_materials_emissive_strength'] = {'emissiveStrength': glow}; g._ext('KHR_materials_emissive_strength')
    # ---- glass and light (Material Manager recipes: src/tripo/materials/matlib.json; list them with python3 src/review/sculpt.py --lib glass)
    def glassmat(g, lib='glass.window', name=None, tint=None, alpha=0.08, solid=None, depth=None, coat=None, rough=None):
        """A glass material from a library id (glass.*, gem.*, car.windscreen, car.privacy_glass, tank.optic, liquid.*) or a tint (linear rgb).
        solid 0 = a pane you look through (canopy, window); 1 = a lens, crystal or filled tube that shows the bent surroundings in its colour.
        alpha: how much of the pane is film or dirt. coat: lens coating colour (linear), e.g. [.12,.05,.4] violet, [.05,.35,.15] green, [.5,.2,.03] amber."""
        L = mm(lib); hx = lambda h: [round(float(v), 4) for v in lin(*[int(h[i:i + 2], 16) for i in (1, 3, 5)])]; t = tint if tint is not None else hx(L['absorb']) if L['trans'] else hx(L['color'])
        if solid is None: solid = 1.0 if lib.startswith(('gem.', 'tank.optic', 'liquid.', 'fx.')) else 0.0
        if coat is None: coat = [.10, .04, .34] if lib == 'tank.optic' else [0, 0, 0]
        n = name or 'Pane ' + lib + ('' if tint is None else ' ' + ','.join('%.2f' % v for v in tint)) + (' solid' if solid else '') + (' coat ' + ','.join('%.2f' % v for v in coat) if max(coat) > 0 else '') + ('' if alpha == .08 else ' a%.2f' % alpha); i = g.newmat(n, L['rough'] if rough is None else rough, 0.0, None, alpha if solid < .5 else 1.0); m = g.J['materials'][i]
        m['alphaMode'] = 'BLEND'; m['doubleSided'] = solid < .5; m['extras'] = dict(glass=dict(tint=[float(v) for v in t], ior=float(L['ior']), solid=float(solid), depth=float(depth or L['depth']), coat=[float(v) for v in coat]), matlib=lib); return i
    def lightmat(g, color, strength=3.0, light=None, name=None, core=True):
        """An emitting material. color: linear rgb 0..1 (keep it saturated: the bloom whitens it). strength 1.5 (dim panel) .. 6 (engine).
        light: a moving light, dict(mode='breathe'|'pulse'|'blink'|'strobe'|'flicker', rate=per second, amt=0..1, phase=0..1)."""
        c = [float(v) for v in color]; q = max(c); c = [round((v / q) ** 1.5, 4) for v in c]; n = name or 'Light %s x%.1f%s' % (','.join('%.2f' % v for v in c), strength, ' ' + '-'.join(str(v) for v in light.values()) if light else ''); i = g.newmat(n, 0.4, 0.0); m = g.J['materials'][i]
        m['emissiveFactor'] = c; m.setdefault('extensions', {})['KHR_materials_emissive_strength'] = {'emissiveStrength': float(strength)}; g._ext('KHR_materials_emissive_strength'); m['pbrMetallicRoughness']['baseColorFactor'] = [v * .25 for v in c] + [1]
        if light: m['extras'] = dict(light=light)
        return i
    def reassign(g, s, mat):
        """Give the faces of a selection another (map-less) material: turn painted windows or vials into real glass or light. Returns their new selection."""
        P0 = []; 
        for i, (p, k) in enumerate(zip(list(g.P), s)):
            f = k[p['F']].all(1)
            if not f.any() or p['mat'] == mat: continue
            u, F = np.unique(p['F'][f], return_inverse=True); q = dict(p); q.pop('w', None); q.update(new=1, pi=None, mat=mat, T={a: v for a, v in p['T'].items() if a in ('POSITION', 'NORMAL', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0')}); q['A'] = {a: p['A'][a][u].copy() for a in q['T']}; q['F'] = F.reshape(-1, 3)
            if 'COLOR_0' in q['A']: q['A']['COLOR_0'][:] = 1
            p['F'] = p['F'][~f]; P0.append(q)
        n = len(g.P); g.P += P0; g._lab(); return [np.full(len(p['A']['POSITION']), i >= n) for i, p in enumerate(g.P)]
    def _fr(g, d, up=None):
        d = unit(d); u = np.asarray([0, 1, 0] if abs(d[1]) < .95 else [0, 0, 1], float) if up is None else np.asarray(up, float); u = unit(u - d * (u @ d)); return np.cross(u, d), u, d       # side, up, out
    def lens(g, at, dir, r, bone=None, lib='tank.optic', tint=None, light=None, color=(.03, .03, .035), depth=None, mirror=False, ring=True, segs=32, coat=None):
        """Round optic or lamp seated in a surface: bezel ring, recessed bowl, domed glass; light=(rgb, strength[, moving light]) puts a lit reflector and bulb behind clear glass."""
        d = unit(dir); at = np.asarray(at, float); h = depth or r * .6; kw = dict(bone=bone, mirror=mirror, segs=segs)
        if ring: g.lathe(at - d * h, at + d * r * .42, [(0, r * 1.0), (.5, r * 1.16), (.94, r * 1.16), (1, r * 1.08), (1, r * .93), (.70, r * .90), (.66, r * .55), (.655, r * .02)], color=color, rough=.42, metal=.8, angle=28, **kw)
        if light:
            i = g.lightmat(light[0], light[1], light[2] if len(light) > 2 else None); g.lathe(at + d * r * .07, at + d * r * .24, [(0, r * .86), (.35, r * .80), (.8, r * .5), (1, r * .1)], mat=i, color=(1, 1, 1), wear=0, angle=60, **kw)
        gm = g.glassmat(lib if not light else ('car.headlight' if lib == 'tank.optic' else lib), tint=tint, coat=coat, solid=None if not light else 0.0); return g.lathe(at + d * r * .22, at + d * r * .56, [(0, r * .92), (.35, r * .86), (.70, r * .62), (.92, r * .32), (1, r * .05)], mat=gm, color=(1, 1, 1), wear=0, angle=80, **kw)
    def window(g, at, size, dir, up=None, bone=None, lib=None, tint=None, light=None, frame=.12, color=(.03, .03, .035), deep=.5, mirror=False, round_=.18):
        """Framed window set in a surface: at = centre on the surface, size (width, height), dir = outward. A bevelled frame, a dark (or lit) room behind, a pane of glass in front.
        light=(rgb, strength[, moving light]) lights the room: cabin windows, screens, reactor ports."""
        S_, U_, D_ = g._fr(dir, up); w, h = np.asarray(size, float) / 2; at = np.asarray(at, float); f = min(w, h) * 2 * frame; c = min(w, h) * round_; O = lambda w, h, c, z: np.array([at + S_ * x + U_ * y + D_ * z for x, y in ((-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c))])
        q = f * deep; R = [O(w + f, h + f, c + f, -q), O(w + f, h + f, c + f, q * .7), O(w + f * .6, h + f * .6, c + f * .6, q), O(w, h, c, q), O(w, h, c, -q * .8)]; V = np.vstack(R); i = np.arange(8); j = (i + 1) % 8; F = np.vstack([np.vstack([np.stack([k * 8 + i, k * 8 + j, k * 8 + 8 + j], 1), np.stack([k * 8 + i, k * 8 + 8 + j, k * 8 + 8 + i], 1)]) for k in range(4)]); g._put(V, F, mirror, dict(bone=bone, color=color, rough=.45, metal=.7, angle=25))
        fan = lambda z, ww, hh: (np.vstack([O(ww, hh, c, z), [at + D_ * z]]), np.stack([0 * i + 8, i, j], 1)); V, F = fan(q * .12, w, h); k = dict(bone=bone, wear=0)
        if light: k.update(mat=g.lightmat(light[0], light[1], light[2] if len(light) > 2 else None), color=(1, 1, 1))
        else: k.update(color=(.006, .007, .009), rough=.8, metal=0)
        g._put(V, F, mirror, k); V, F = fan(q * .62, w * 1.01, h * 1.01); return g._put(V, F, mirror, dict(bone=bone, wear=0, color=(1, 1, 1), mat=g.glassmat(lib or ('glass.window' if light else 'glass.tinted'), tint=tint)))
    def lightbar(g, a, b, w, color, strength=3, dir=(0, 1, 0), bone=None, light=None, glass=True, mirror=False, frame=(.03, .03, .035)):
        """Straight light strip from a to b, w wide, facing dir: dark channel, lit strip, clear cover."""
        a, b = np.asarray(a, float), np.asarray(b, float); L = b - a; D_ = unit(np.asarray(dir, float) - unit(L) * (unit(L) @ np.asarray(dir, float))); R = np.stack([unit(L), np.cross(D_, unit(L)), D_], 1); n = np.linalg.norm(L); c = (a + b) / 2; k = dict(rot=R, bone=bone, mirror=mirror)
        g.box(c, (n + w * .7, w * 1.7, w * .5), bev=w * .12, color=frame, rough=.45, metal=.7, **k); s = g.box(c + D_ * w * .22, (n, w, w * .3), bev=w * .1, mat=g.lightmat(color, strength, light), color=(1, 1, 1), wear=0, **k)
        if glass: g.box(c + D_ * w * .26, (n + w * .25, w * 1.25, w * .5), bev=w * .2, mat=g.glassmat('plastic.polycarbonate'), color=(1, 1, 1), wear=0, **k)
        return s
    def vial(g, a, b, r, color, strength=2.5, bone=None, light=None, tint=None, caps=(.05, .05, .055), fill=.62, mirror=False, segs=24, rings=0):
        """Glass cylinder with a glowing core and metal end caps: energy cells, coolant tubes, plasma chambers."""
        a, b = np.asarray(a, float), np.asarray(b, float); n = np.linalg.norm(b - a); d = (b - a) / n; e = min(r * .55, n * .14); k = dict(bone=bone, mirror=mirror, segs=segs)
        for p, q in ((a, d), (b, -d)): g.lathe(p - q * e * .3, p + q * e, [(0, r * .85), (.12, r * 1.1), (.85, r * 1.1), (1, r * 1.0)], color=caps, rough=.35, metal=.9, angle=28, **k)
        for i in range(rings): c = a + (b - a) * (i + 1) / (rings + 1); g.lathe(c - d * e * .22, c + d * e * .22, [(0, r * 1.02), (.2, r * 1.09), (.8, r * 1.09), (1, r * 1.02)], color=caps, rough=.35, metal=.9, angle=28, **k)
        s = g.cyl(a + d * e * .8, b - d * e * .8, r * fill, bev=0, mat=g.lightmat(color, strength, light), color=(1, 1, 1), wear=0, **k)
        t = tint if tint is not None else [0.35 + .65 * v / max(color) for v in color]; g.cyl(a + d * e * .7, b - d * e * .7, r, bev=0, mat=g.glassmat('glass.window', tint=t, alpha=.10), color=(1, 1, 1), wear=0, angle=60, **k); return s
    def glow_from_paint(g, mat=0, hue=None, sat=.35, val=.45, s=None, strength=2.2, light=None, gain=1.0, mask=None, soft=1.5, minarea=6, add=False):
        """Make painted lights glow: texels of the colour map inside a hue band (degrees lo, hi; may wrap), above a saturation and a value, become the material's
        emissive map. mask: your own 0..1 mask instead or as well. add: keep the current emissive map and add to it. Prints how much of the skin is lit: 0.3 to 4 % looks right."""
        a = g.image('base', mat); hsv = cv2.cvtColor(a.astype(np.float32) / 255, cv2.COLOR_BGR2HSV); H_, S_, V_ = hsv[..., 0], hsv[..., 1], hsv[..., 2]; k = (S_ >= sat) & (V_ >= val)
        if hue is not None: k &= ((H_ >= hue[0]) & (H_ <= hue[1])) if hue[0] <= hue[1] else ((H_ >= hue[0]) | (H_ <= hue[1]))
        if hue is None and mask is not None: k = np.ones_like(k)
        u = g.used_mask(a.shape, mat, s); k = k & u; n, lb, st, _ = cv2.connectedComponentsWithStats(k.astype(np.uint8)); k = np.isin(lb, 1 + np.where(st[1:, 4] >= minarea)[0]).astype(np.float32); k = cv2.GaussianBlur(k, (0, 0), soft) if soft else k
        if mask is not None: k = k * mask if hue is not None else mask * u
        e = np.clip(a.astype(np.float32) * k[..., None] * gain, 0, 255); m = g.J['materials'][mat]; old = g._slot(m, 'emis')
        if add and old: b = g.image('emis', mat).astype(np.float32); e = np.maximum(e, cv2.resize(b, e.shape[1::-1]))
        J = g.J; J.setdefault('images', []).append(dict(_new=cv2.imencode('.webp', e.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])[1].tobytes(), mimeType='image/webp', name='glow')); t = dict(extensions={'EXT_texture_webp': {'source': len(J['images']) - 1}}); q = J['textures'][g._slot(m, 'base')['index']]; t.update({'sampler': q['sampler']} if 'sampler' in q else {}); J['textures'].append(t); g._ext('EXT_texture_webp')
        m['emissiveTexture'] = {'index': len(J['textures']) - 1}; m['emissiveFactor'] = [1, 1, 1]; m.setdefault('extensions', {})['KHR_materials_emissive_strength'] = {'emissiveStrength': float(strength)}; g._ext('KHR_materials_emissive_strength')
        if light: m.setdefault('extras', {})['light'] = light
        print('glow_from_paint: %.2f %% of the used skin is lit' % (100 * (k * u).sum() / max(u.sum(), 1))); return k
    # ---- clips
    def clip(g, name, bone, fn, path='rotation'):
        """fn(times, values) -> new values for one bone's keys (rotation: xyzw rows)."""
        a = next(a for a in g.J['animations'] if a['name'] == name); j = g.joints[g.bones.index(bone)] if bone in g.bones else next(i for i, n in enumerate(g.J['nodes']) if n.get('name') == bone)
        for c in a['channels']:
            if c['target'].get('node') == j and c['target']['path'] == path: s = a['samplers'][c['sampler']]; t = g.acc(s['input']).ravel(); v = np.asarray(fn(t, g.acc(s['output'])), np.float32); g.J['accessors'].append(dict(_new=v, componentType=5126, count=len(v), type=TN[v.shape[1]])); s['output'] = len(g.J['accessors']) - 1; return
        raise KeyError(f'{name}/{bone}/{path} has no keys')
    # ---- save
    def save(g, out=None):
        J = g.J; blobs = []; views = []; amap = {}; acs = []
        def view(b, target=None): v = dict(buffer=0, byteOffset=sum(len(x) for x in blobs), byteLength=len(b)); v.update(target=target) if target else None; views.append(v); blobs.append(b + b'\0' * (-len(b) % 4)); return len(views) - 1
        def put(x, ct, nrm=False, target=None, mm=False):
            x = np.asarray(x); y = np.round(np.clip(x, -1 if ct in (5120, 5122) else 0, 1) * MAXV[ct]).astype(CT[ct]) if nrm else x.astype(CT[ct]); a = dict(bufferView=0, componentType=ct, count=len(y), type=TN[y.shape[1]]); st = y.shape[1] * y.dtype.itemsize
            if st % 4 and target == 34962: y = np.pad(y.view(np.uint8).reshape(len(y), -1), ((0, 0), (0, 4 - st % 4))); a['bufferView'] = view(y.tobytes(), target); views[-1]['byteStride'] = y.shape[1]
            else: a['bufferView'] = view(y.tobytes(), target)
            if nrm: a['normalized'] = True
            if mm: a['min'], a['max'] = [float(v) for v in np.asarray(x, np.float32).min(0)], [float(v) for v in np.asarray(x, np.float32).max(0)]
            acs.append(a); return len(acs) - 1
        def old(i):
            if i not in amap:
                a = J['accessors'][i]
                if '_new' in a: amap[i] = put(a['_new'], 5126, False, None, 'min' in a)
                else: r = g.acc(i, raw=True); amap[i] = put(r, a['componentType'], False, None, 'min' in a); acs[amap[i]].update({'normalized': True} if a.get('normalized') else {})
            return amap[i]
        g._compact(); ms = {}
        for p in g.P:
            if not len(p['F']): continue
            V, N = p['A']['POSITION'], unit(p['A']['NORMAL']); nd = J['nodes'][p['node']]
            if 'skin' not in nd: I = np.linalg.inv(p['W']); V = V @ I[:3, :3].T + I[:3, 3]; N = unit(N @ p['W'][:3, :3])
            assert np.isfinite(V).all() and np.isfinite(N).all(), 'broken vertices'
            at = {}
            for a, x in p['A'].items():
                ct, nr = p['T'][a]; x = V if a == 'POSITION' else N if a == 'NORMAL' else x
                if a == 'WEIGHTS_0': x = x / np.maximum(x.sum(1, keepdims=True), 1e-9)
                at[a] = put(x, ct, nr, 34962, a == 'POSITION')
            q = dict(attributes=at, indices=put(p['F'].reshape(-1, 1), 5123 if len(V) < 65535 else 5125, False, 34963)); q.update(material=p['mat']) if p['mat'] is not None else None
            o = J['meshes'][p['mesh']]['primitives'][p['pi']] if p['pi'] is not None else {}; q.update({k: v for k, v in o.items() if k not in ('attributes', 'indices', 'material', 'targets')}); ms.setdefault(p['mesh'], []).append(q)
        for i, me in enumerate(J['meshes']):
            if i in ms: me['primitives'] = ms[i]
            else:
                for n in J['nodes']: n.pop('mesh', None) if n.get('mesh') == i else None
                for q in me['primitives']: q['attributes'] = {k: old(v) for k, v in q['attributes'].items()}; q.update(indices=old(q['indices'])) if 'indices' in q else None
        for s in J.get('skins', []): s.update(inverseBindMatrices=old(s['inverseBindMatrices'])) if 'inverseBindMatrices' in s else None
        for a in J.get('animations', []):
            for s in a['samplers']: s['input'], s['output'] = old(s['input']), old(s['output'])
        for im in J.get('images', []):
            if '_new' in im: im['bufferView'] = view(im.pop('_new'))
            elif 'bufferView' in im: v = J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); im['bufferView'] = view(g.B[o:o + v['byteLength']])
        J['accessors'], J['bufferViews'] = acs, views; (J['asset'].get('extras') or {}).pop('finished', None); bl = b''.join(blobs); J['buffers'] = [dict(byteLength=len(bl))]; J.setdefault('asset', {}).setdefault('extras', {})['sculpt'] = 'src/review/%s/%s.py' % ('passes' if g.base == BASE else 'passes_glass' if g.base == GLASSBASE else 'passes_anim', g.id); js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        b = b'glTF' + struct.pack('<III4s', 2, 28 + len(js) + len(bl), len(js), b'JSON') + js + struct.pack('<I4s', len(bl), b'BIN\0') + bl; f = os.path.join(out or REPO, g.src); open(f, 'w').write(g.head + '"' + base64.b64encode(zlib.compress(b, 9)).decode() + '"' + g.tail); print('saved', g.src, round(os.path.getsize(f) / 1e6, 2), 'MB,', sum(len(p['F']) for p in g.P), 'triangles')
        if g.finished and not out: subprocess.run(['node', os.path.join(REPO, 'src/reduce/finish.mjs'), f], check=True)
if __name__ == '__main__' and sys.argv[1] == '--lib':
    mm('glass.window'); w = sys.argv[2] if len(sys.argv) > 2 else ''
    for i, m in _MM.items():
        if w in i + m['name'].lower() and (m['trans'] or m['glow'] or w): print(i, '|', m['name'], '| absorb', m['absorb'], '| color', m['color'], '| emit', m['emit'], m['glow'], '| ior', m['ior'])
elif __name__ == '__main__': Model(sys.argv[1]).info(rows=int(sys.argv[2]) if len(sys.argv) > 2 else 80)
