"""GLB files for the Python side (tests, make_dense.py). The slimmer itself is slim.mjs."""
import sys, os, json, struct, subprocess, tempfile, time
import numpy as np
from reduce import HERE
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16); MX = {5120: 127., 5121: 255., 5122: 32767., 5123: 65535.}
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

class Glb:
    def __init__(g, path):
        b = open(path, 'rb').read(); assert b[:4] == b'glTF', path + ' is not a GLB file'; n = struct.unpack_from('<I', b, 12)[0]; g.J = json.loads(b[20:20 + n]); g.B = b[28 + n:] if len(b) > 28 + n else b''; g.new = {}
        bad = [e for e in g.J.get('extensionsRequired', []) if e in ('KHR_draco_mesh_compression', 'EXT_meshopt_compression')]
        if bad:                                                            # packed: let the slimmer's reader unpack it
            with tempfile.TemporaryDirectory() as d: subprocess.run(['node', os.path.join(HERE, 'slim_cli.mjs'), '--unpack', path, d + '/u.glb'], check=True); g.__init__(d + '/u.glb')
    def raw(g, i):
        if i in g.new: return g.new[i]
        a = g.J['accessors'][i]; dt = np.dtype(CT[a['componentType']]); k = NC[a['type']]
        if 'bufferView' not in a: return np.zeros((a['count'], k), dt)
        v = g.J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or k * dt.itemsize
        if st == k * dt.itemsize: return np.frombuffer(g.B, dt, a['count'] * k, o).reshape(-1, k)
        r = np.frombuffer(g.B, np.uint8, (a['count'] - 1) * st + k * dt.itemsize, o); return np.lib.stride_tricks.as_strided(r, (a['count'], k * dt.itemsize), (st, 1)).copy().view(dt).reshape(-1, k)
    def val(g, i): a = g.J['accessors'][i]; r = g.raw(i); return np.maximum(r / MX[a['componentType']], -1).astype(np.float32) if a.get('normalized') else r
    def world(g):
        N = g.J.get('nodes', []); par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; W = {}
        def m(n):
            if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
            x, y, z, w = n.get('rotation', [0, 0, 0, 1]); M = np.eye(4); M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * n.get('scale', [1, 1, 1]); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
        def f(i):
            if i not in W: W[i] = (f(par[i]) if i in par else np.eye(4)) @ m(N[i])
            return W[i]
        return {i: f(i) for i in range(len(N))}
    def image(g, tex):
        import cv2; im = g.J['images'][g.J['textures'][tex].get('source', (g.J['textures'][tex].get('extensions', {}).get('EXT_texture_webp') or {}).get('source'))]; v = g.J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); return cv2.cvtColor(cv2.imdecode(np.frombuffer(g.B, np.uint8, v['byteLength'], o), cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
    def write(g, path, images):
        """images: {material index: RGB normal map}. Only what is still used is written."""
        import cv2, copy; J = copy.deepcopy(g.J); out = []; views = []; size = 0; vm = {}
        def view(b, **k): nonlocal size; views.append(dict(buffer=0, byteOffset=size, byteLength=len(b), **k)); p = b + b'\0' * (-len(b) % 4); out.append(p); size += len(p); return len(views) - 1
        used = set()
        for m in J.get('meshes', []):
            for p in m['primitives']: used.update(p['attributes'].values()); used.update([p['indices']] if 'indices' in p else []); [used.update(t.values()) for t in p.get('targets', [])]
        for s in J.get('skins', []): used.update([s['inverseBindMatrices']] if 'inverseBindMatrices' in s else [])
        for a in J.get('animations', []): [used.update((s['input'], s['output'])) for s in a['samplers']]
        am = {}; acs = []
        for i in sorted(used):
            a = {k: v for k, v in J['accessors'][i].items() if k not in ('byteOffset', 'bufferView', 'sparse')}; r = np.ascontiguousarray(g.raw(i)); a['count'] = len(r); st = r.shape[1] * r.itemsize
            if st % 4 and i in g.new and a['type'] != 'SCALAR': r = np.pad(r.view(np.uint8).reshape(len(r), -1), ((0, 0), (0, 4 - st % 4))); a['bufferView'] = view(r.tobytes(), byteStride=r.shape[1])
            else: a['bufferView'] = view(r.tobytes())
            am[i] = len(acs); acs.append(a)
        J['accessors'] = acs
        for m in J.get('meshes', []):
            for p in m['primitives']:
                p['attributes'] = {k: am[v] for k, v in p['attributes'].items()}
                if 'indices' in p: p['indices'] = am[p['indices']]
                for t in p.get('targets', []): t.update({k: am[v] for k, v in t.items()})
        for s in J.get('skins', []):
            if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = am[s['inverseBindMatrices']]
        for a in J.get('animations', []): [s.update(input=am[s['input']], output=am[s['output']]) for s in a['samplers']]
        for mi, im in images.items():
            ok, b = cv2.imencode('.png', cv2.cvtColor(im, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_PNG_COMPRESSION, 6]); J.setdefault('images', []).append(dict(mimeType='image/png', _data=b.tobytes())); J.setdefault('textures', []).append(dict(source=len(J['images']) - 1, **({'sampler': 0} if J.get('samplers') else {}))); J['materials'][mi]['normalTexture'] = dict(index=len(J['textures']) - 1)
        # images nobody points at any more (the old normal map) are left out
        ref = set(); 
        def walk(x):
            if isinstance(x, dict):
                for k, v in x.items():
                    if k.endswith('Texture') and isinstance(v, dict) and 'index' in v: ref.add(v['index'])
                    walk(v)
            elif isinstance(x, list): [walk(v) for v in x]
        walk(J.get('materials', [])); live = {t.get('source', (t.get('extensions', {}).get('EXT_texture_webp') or {}).get('source')) for i, t in enumerate(J.get('textures', [])) if i in ref}
        for i, im in enumerate(J.get('images', [])):
            d = im.pop('_data', None)
            if 'uri' in im and d is None: continue
            if d is None: v = g.J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); d = bytes(g.B[o:o + v['byteLength']])
            if i not in live: d = b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\0\1\0\0\0\1\10\6\0\0\0\x1f\x15\xc4\x89\0\0\0\nIDATx\x9cc\0\1\0\0\5\0\1\r\n-\xb4\0\0\0\0IEND\xaeB`\x82'; im['mimeType'] = 'image/png'
            im['bufferView'] = view(d)
        J['bufferViews'] = views; J['buffers'] = [dict(byteLength=size)]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); body = b''.join(out)
        with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(body)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(body), b'BIN\0') + body)

def weld(A, F, size):
    """Equal corners (place, texture, shading, skin) become one; triangles with no area and exact doubles go. Returns new attributes, faces, and what went."""
    q = [np.round(A['POSITION'] / (size * 1e-6)).astype(np.int64)]; q += [np.round(A[k] * s).astype(np.int64) for k, s in (('NORMAL', 200), ('TEXCOORD_0', 16384), ('COLOR_0', 255), ('JOINTS_0', 1), ('WEIGHTS_0', 255)) if k in A]; K = np.hstack(q); K = np.ascontiguousarray(K)
    h = np.zeros(len(K), np.uint64); p = np.uint64(1099511628211)
    for c in range(K.shape[1]): h = (h ^ K[:, c].astype(np.uint64)) * p; h ^= h >> np.uint64(29)
    _, first, inv = np.unique(h, return_index=True, return_inverse=True); inv = inv.ravel(); assert (K[first][inv] == K).all(), 'hash clash'; A = {k: v[first] for k, v in A.items()}; F = inv[F]; n = len(F)
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; r = np.argmin(F, 1); G = np.take_along_axis(F, (r[:, None] + np.arange(3)) % 3, 1); _, i = np.unique(G, axis=0, return_index=True); return A, F[np.sort(i)], n - len(i)
