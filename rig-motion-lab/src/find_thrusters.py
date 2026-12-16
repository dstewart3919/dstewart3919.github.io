"""Find engine nozzles on the pipeline-built vehicles and write fx.json (thruster emitters for lab-fx.js).
A nozzle is where the sheet painted an engine glow (bright, saturated or near-white texels of the colour atlas) on faces
that look backwards. The back is the end with more such glow. Glowing rear faces are clustered on a grid; each roundish
cluster becomes a thruster at its centre, at its rearmost point, with the radius of its area and its mean colour.
Only jets, space fighters, capital ships and other flying categories get thrusters; ground and sea vehicles are left alone.
    python3 src/find_thrusters.py            (run from the repo root)"""
import re, base64, zlib, json, struct, glob, os, numpy as np
from PIL import Image
FLY = ('jets', 'space-fighters', 'capital-ships', 'spaceships', 'aircraft', 'hover')
def glb(path):
    s = open(path).read(); m = re.search(r"['\"`]([A-Za-z0-9+/=]{1000,})['\"`]", s); b = base64.b64decode(m.group(1))
    for w in (15, -15):
        try: b = zlib.decompress(b, w); break
        except Exception: pass
    n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[20 + n + 8:]; return j, bin_
def acc(j, bin_, i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    st = bv.get('byteStride', 0); n = a['count']
    if st and st != k * np.dtype(dt).itemsize:
        raw = np.frombuffer(bin_, np.uint8, n * st, off).reshape(n, st)[:, :k * np.dtype(dt).itemsize].copy(); return raw.view(dt).reshape(n, k)
    return np.frombuffer(bin_, dt, n * k, off).reshape(n, k) if k > 1 else np.frombuffer(bin_, dt, n, off)
def trs(n):
    M = np.eye(4)
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M[:3, :3] = R * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
out = {}
CAT_COL = {'jets': [1, 0.55, 0.2], 'space-fighters': [0.45, 0.72, 1], 'capital-ships': [0.5, 0.75, 1]}
for side in sorted(glob.glob('*.materials.json')):
    d = json.load(open(side)); mid = side[:-len('.materials.json')]; cat = d.get('category') or ''
    if not any(c in cat for c in FLY) or not os.path.exists(mid + '.js'): continue
    j, bin_ = glb(mid + '.js'); W = [None] * len(j['nodes'])
    def world(i, P=np.eye(4)):
        W[i] = P @ trs(j['nodes'][i])
        for c in j['nodes'][i].get('children', []): world(c, W[i])
    for r in j['scenes'][j.get('scene', 0)]['nodes']: world(r)
    TR = []; GL = []
    for ni, n in enumerate(j['nodes']):
        if 'mesh' not in n: continue
        for p in j['meshes'][n['mesh']]['primitives']:
            P = acc(j, bin_, p['attributes']['POSITION']).astype(np.float64); I = acc(j, bin_, p['indices']).astype(np.int64).reshape(-1, 3) if 'indices' in p else np.arange(len(P)).reshape(-1, 3)
            P = (W[ni] @ np.c_[P, np.ones(len(P))].T).T[:, :3]; TR.append(P[I])
            if 'glass' in j['materials'][p.get('material', 0)].get('name', '').lower(): GL.append(P)
    UVs = []
    for ni, n in enumerate(j['nodes']):
        if 'mesh' not in n: continue
        for p in j['meshes'][n['mesh']]['primitives']:
            P = acc(j, bin_, p['attributes']['POSITION']); I = acc(j, bin_, p['indices']).astype(np.int64).reshape(-1, 3) if 'indices' in p else np.arange(len(P)).reshape(-1, 3)
            UVs.append(acc(j, bin_, p['attributes']['TEXCOORD_0']).astype(np.float64)[I].mean(1) if 'TEXCOORD_0' in p['attributes'] else np.full((len(I), 2), -1.0))
    UV = np.vstack(UVs)
    T = np.vstack(TR); f = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); a = np.linalg.norm(f, axis=1) / 2; ok = a > 1e-10; T, f, a, UV = T[ok], f[ok] / (2 * a[ok, None]), a[ok], UV[ok]
    alb = np.asarray(Image.open(os.path.join(d.get('textureDir', 'textures/%s/' % mid), 'albedo.webp')).convert('RGB'), np.float32) / 255
    hh, ww = alb.shape[:2]; px = np.clip((UV[:, 0] % 1) * ww, 0, ww - 1).astype(int); py = np.clip((UV[:, 1] % 1) * hh, 0, hh - 1).astype(int); cc = alb[py, px]
    mx, mn = cc.max(1), cc.min(1); hot = ((mx > 0.78) & ((mx - mn) / np.maximum(mx, 1e-3) > 0.3)) | (mx > 0.93)          # engine glow painted in the sheet: bright and saturated, or near white
    hot &= UV[:, 0] >= 0
    C = T.mean(1); lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); ext = hi - lo; L = ext[2]
    def flat_area(sg):
        end = hi[2] if sg > 0 else lo[2]; sel = (f[:, 2] * sg > 0.7) & (np.abs(C[:, 2] - end) < 0.14 * L); return a[sel].sum()
    def hot_area(sg): e_ = hi[2] if sg > 0 else lo[2]; return a[(f[:, 2] * sg > 0.6) & hot & (np.abs(C[:, 2] - e_) < 0.3 * L)].sum()
    rear = 1.0 if hot_area(1) >= hot_area(-1) else -1.0
    end = hi[2] if rear > 0 else lo[2]; sel = (f[:, 2] * rear > 0.6) & hot & (np.abs(C[:, 2] - end) < 0.3 * L)
    if not sel.any(): continue
    Cs, As = C[sel], a[sel]; g = max(ext) * 0.03; key = [tuple(k) for k in np.floor(Cs[:, :2] / g).astype(int)]
    idx = {}; [idx.setdefault(k, []).append(i) for i, k in enumerate(key)]; keys = list(idx); par = {k: k for k in keys}
    def root(k):
        while par[k] != k: par[k] = par[par[k]]; k = par[k]
        return k
    for k in keys:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (k[0] + dx, k[1] + dy)
                if q in par: par[root(k)] = root(q)
    cl = {}
    for k in keys: cl.setdefault(root(k), []).extend(idx[k])
    em = []
    for mm in cl.values():
        m = np.array(mm); area = As[m].sum(); pts = T[sel][m].reshape(-1, 3); bx = pts.max(0) - pts.min(0)
        if area < (max(ext) * 0.006) ** 2 or bx[0] < 1e-6 or bx[1] < 1e-6: continue
        if not 0.25 < bx[0] / bx[1] < 4: continue                                         # roundish patches, not light strips
        c = (Cs[m] * As[m, None]).sum(0) / area; zr = pts[:, 2].max() if rear > 0 else pts[:, 2].min()
        r = float(np.sqrt(area / np.pi))
        em.append({'type': 'thruster', 'at': [round(float(c[0]), 3), round(float(c[1]), 3), round(float(zr + 0.01 * rear), 3)], 'dir': [0, 0, rear], 'r': round(r, 3), 'len': round(r * 7, 3), 'color': [round(float(v), 2) for v in (lambda q: q / max(q.max(), 1e-6))((cc[sel][m] * As[m, None]).sum(0) / area)]})
    em = sorted(em, key=lambda e: -e['r'])
    if em: em = [e for e in em if e['r'] > em[0]['r'] * 0.3][:8]
    if em: out[mid] = em
    print(mid, cat, 'rear %+d' % rear, 'glass' if GL else 'no glass', len(em), [e['r'] for e in em])
json.dump(out, open('fx.json', 'w'), indent=1); print(len(out), 'vehicles with thrusters')
