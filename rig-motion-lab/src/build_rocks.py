"""Rock set for scene placement (v2). Two of the user's tools feed it:
  - Rock Smasher gives the SHAPES (run_rock_tool.py saves its export zips into out2/): boulders, smooth stones,
    slabs, spires, hoodoos, lava rocks, arches
  - Parallax Texture Generator gives the SURFACES: rock face, cliff strata, mossy cliff and lava presets, applied
    tri-planar with their height maps for parallax (so the rocks need no texture sheet of their own)
Each exported rock is poly-reduced (quadric edge collapse, seams welded first), its shading normals are carried
over from the full-detail rock, and a simple contact/cavity occlusion is baked into vertex colour. Small rocks are
also combined into piles, pebble patches and cairns.
   LD_LIBRARY_PATH=/home/claude/rocks/shim python3 -I build_rocks.py     -> rocks.glb, rocks.js, prints a table"""
import json, struct, io, sys, zlib, base64, glob, os
import numpy as np, cv2, pymeshlab
from PIL import Image
from scipy.spatial import cKDTree
SRC = '/home/claude/rocks/out2/'; OUT = '/home/claude/rocks/'; PX = '/home/claude/ptool/out_'
MATS = {'granite': ('rockface', 'Granite rock face', 1.5, 0.05), 'strata': ('cliff', 'Cliff strata', 2.0, 0.06), 'mossy': ('mossycliff', 'Mossy cliff', 1.8, 0.05), 'basalt': ('lava', 'Lava flow', 1.6, 0.05)}   # preset, name, metres per repeat, relief metres
KIND = {'boulder': (700, ['granite', 'mossy', 'granite', 'mossy', 'strata', 'granite'], (1.0, 1.0, 1.0)), 'smooth': (400, ['granite'], (1.08, 1.05, 1.0)), 'slab': (500, ['strata'], (0.78, 0.82, 0.9)),
        'spire': (900, ['basalt', 'strata', 'granite'], (0.9, 0.9, 0.92)), 'hoodoo': (1000, ['strata'], (1.0, 0.95, 0.86)), 'lava': (800, ['basalt'], (1.0, 0.97, 0.95)), 'arch': (1200, ['strata'], (1.0, 0.95, 0.87))}
def read_glb(path):
    b = open(path, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + jl]); bin0 = 20 + jl + 8
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a['componentType']]
        return np.frombuffer(b, dt, a['count'] * n, bin0 + v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n).copy()
    p = g['meshes'][0]['primitives'][0]; at = p['attributes']; return acc(at['POSITION']).astype(np.float64), acc(at['NORMAL']).astype(np.float64), acc(p['indices']).reshape(-1, 3).astype(np.int32)
def reduce(V, F, target, measure=True):
    ms = pymeshlab.MeshSet(); ms.add_mesh(pymeshlab.Mesh(vertex_matrix=V, face_matrix=F)); ms.meshing_merge_close_vertices(threshold=pymeshlab.PercentageValue(0.002))
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(target), qualitythr=0.4, preserveboundary=True, optimalplacement=True, preservenormal=True, planarquadric=True)
    m = ms.current_mesh(); v, f = m.vertex_matrix().copy(), m.face_matrix().astype(np.uint32); err = 0.0
    if measure: ms.add_mesh(pymeshlab.Mesh(vertex_matrix=V, face_matrix=F)); err = ms.get_hausdorff_distance(sampledmesh=1, targetmesh=0, samplenum=8000)['max']
    return v, f, err
def finish(v, f, n, tint):
    """Seat the rock a little into the ground and bake contact + cavity occlusion into vertex colour."""
    h = v[:, 1].max() - v[:, 1].min(); v = v - [0, v[:, 1].min() + 0.06 * h, 0]; c = v.mean(0); d = v - c; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    ao = (0.5 + 0.5 * np.clip((v[:, 1] + 0.06 * h) / (0.35 * h), 0, 1) ** 0.8) * (0.72 + 0.28 * np.clip((n * d).sum(1), 0, 1)); col = np.clip(np.asarray(tint)[None] * ao[:, None], 0, 1)
    return v, f, n, col
def webp(a, q):
    o = io.BytesIO(); Image.fromarray(a).save(o, 'WEBP', quality=q, method=6); return o.getvalue()
def rot(yaw, tilt=0.0):
    c, s = np.cos(yaw), np.sin(yaw); ct, st = np.cos(tilt), np.sin(tilt); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]) @ np.array([[1, 0, 0], [0, ct, -st], [0, st, ct]])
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
# ---------------------------------------------------------------- materials from the Parallax Texture Generator
images = []; textures = []; materials = []; MI = {}
for key, (preset, label, tile, relief) in MATS.items():
    g = lambda k, fl=cv2.IMREAD_UNCHANGED: cv2.imread(glob.glob(PX + preset + '/*_' + k + '.png')[0], fl); rs = lambda a: cv2.resize(a, (512, 512), interpolation=cv2.INTER_AREA)
    alb = cv2.cvtColor(g('albedo')[..., :3], cv2.COLOR_BGR2RGB); nrm = cv2.cvtColor(g('normal_gl')[..., :3], cv2.COLOR_BGR2RGB); hg = g('height16'); hg = (hg if hg.ndim == 2 else hg[..., 0]).astype(np.float32); hg = (hg / (65535 if hg.max() > 255 else 255) * 255).astype(np.uint8)
    if preset == 'lava': gy = alb.mean(2, keepdims=True); alb = np.clip((0.2 * alb + 0.8 * gy) * 0.6, 0, 255).astype(np.uint8)      # cooled basalt: the glowing cracks are toned down to dark stone
    i0 = len(images)
    for nm, blob in (('albedo', webp(rs(alb), 88)), ('normal', webp(rs(nrm), 90)), ('height', webp(cv2.cvtColor(rs(hg), cv2.COLOR_GRAY2RGB), 88))):
        images.append({'bufferView': view(blob), 'mimeType': 'image/webp', 'name': preset + '_' + nm}); textures.append({'extensions': {'EXT_texture_webp': {'source': len(images) - 1}}})
    SRCL = 'parallax-texture-generator: ' + label; MI[key] = len(materials)
    materials.append({'name': label, 'pbrMetallicRoughness': {'baseColorTexture': {'index': i0}, 'metallicFactor': 0.0, 'roughnessFactor': 0.92}, 'normalTexture': {'index': i0 + 1, 'scale': 0.9},
                      'extras': {'texTile': round(2.0 / tile, 4), 'source': SRCL, 'parallax': {'texture': i0 + 2, 'depth': [round(relief / tile, 4)] * 2, 'source': SRCL}}})
# ---------------------------------------------------------------- rocks
meshes = []; nodes = []; table = {}; tiny = {}; rowz = {}; rng = np.random.default_rng(11)
def add(name, kind, v, f, n, col, mat, size):
    at = {'POSITION': acc(v.astype(np.float32), F32, 'VEC3', target=34962, mm=True), 'NORMAL': acc(n.astype(np.float32), F32, 'VEC3', target=34962), 'COLOR_0': acc(np.round(np.c_[col, np.ones(len(col))] * 255).astype(np.uint8), U8, 'VEC4', True, 34962)}
    meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': acc(f.astype(np.uint32).ravel(), U32, 'SCALAR', target=34963), 'material': MI[mat]}]})
    r = rowz.setdefault(kind, [len(rowz), 0.0]); nodes.append({'name': name, 'mesh': len(meshes) - 1, 'translation': [r[1] + size / 2, 0.0, 0.0], 'extras': {'row': r[0], 'material': mat, 'triangles': int(len(f))}}); r[1] += size + 0.35
for d in sorted(glob.glob(SRC + '*/')):
    name = os.path.basename(d[:-1]); kind = name.split('_')[0]; idx = int(name.split('_')[1]) - 1; tris, mats, tint = KIND[kind]; V, N, F = read_glb(d + name + '.glb'); tree = cKDTree(V)
    v, f, err = reduce(V, F, tris); n = N[tree.query(v)[1]]; n /= np.linalg.norm(n, axis=1, keepdims=True); tt = np.asarray(tint) * rng.uniform(0.9, 1.06)
    v, f, n, col = finish(v, f, n, tt); add(name, kind, v, f, n, col, mats[idx % len(mats)], float(np.ptp(v[:, 0])))
    t = table.setdefault(kind, [0, 0, 0, 0.0]); t[0] += 1; t[1] += len(F); t[2] += len(f); t[3] = max(t[3], err)
    if kind in ('boulder', 'smooth', 'slab'):
        v2, f2, _ = reduce(V, F, 150, False); n2 = N[tree.query(v2)[1]]; n2 /= np.linalg.norm(n2, axis=1, keepdims=True); v2 = v2 - [v2[:, 0].mean(), v2[:, 1].min(), v2[:, 2].mean()]; tiny.setdefault(kind, []).append((v2, f2, n2))
# ---------------------------------------------------------------- piles, pebble patches and cairns, made from the small versions
def cluster(name, kind, pieces, mat, tint):
    Vs = []; Fs = []; Ns = []; off = 0
    for (v, f, n), sc, pos, yaw, tilt in pieces:
        R = rot(yaw, tilt); Vs.append(v * sc @ R.T + pos); Ns.append(n @ R.T); Fs.append(f + off); off += len(v)
    v = np.vstack(Vs); n = np.vstack(Ns); f = np.vstack(Fs); h = np.ptp(v[:, 1]); ao = 0.55 + 0.45 * np.clip(v[:, 1] / max(0.5 * h, 1e-6), 0, 1) ** 0.7; v = v - [0, 0.03 * h, 0]
    add(name, kind, v, f, n, np.clip(np.asarray(tint)[None] * ao[:, None], 0, 1), mat, float(np.ptp(v[:, 0])))
pk = lambda kinds: (lambda L: L[rng.integers(len(L))])([p for k in kinds for p in tiny.get(k, [])])
for i in range(3):       # rubble piles
    cluster('pile_%d' % (i + 1), 'pile', [(pk(['boulder', 'slab']), rng.uniform(0.22, 0.46), np.array([rng.normal(0, 0.28), rng.uniform(0, 0.05) + (0.18 if j == 0 else 0), rng.normal(0, 0.28)]), rng.uniform(0, 6.28), rng.uniform(-0.5, 0.5)) for j in range(6)], ['granite', 'mossy', 'strata'][i], (1, 1, 1))
for i in range(3):       # pebble patches
    cluster('pebbles_%d' % (i + 1), 'pebbles', [(pk(['smooth']), rng.uniform(0.07, 0.17), np.array([rng.normal(0, 0.32), 0.0, rng.normal(0, 0.32)]), rng.uniform(0, 6.28), rng.uniform(-0.3, 0.3)) for j in range(10)], 'granite', (1.08, 1.05, 1.0))
for i in range(2):       # cairns: flat stones stacked, each smaller than the one below
    y = 0.0; ps = []
    for j, sc in enumerate((0.5, 0.4, 0.31, 0.23, 0.15)[:5 - i]):
        p = pk(['smooth', 'slab']); hh = np.ptp(p[0][:, 1]) * sc * 0.55; ps.append((p, sc * np.array([1, 0.55, 1]), np.array([rng.normal(0, 0.02), y, rng.normal(0, 0.02)]), rng.uniform(0, 6.28), rng.uniform(-0.06, 0.06))); y += hh * 0.9
    cluster('cairn_%d' % (i + 1), 'cairn', ps, 'granite', (1.0, 0.98, 0.95))
for n in nodes:
    r = [v for v in rowz.values() if v[0] == n['extras']['row']][0]; n['translation'][0] -= r[1] / 2; n['translation'][2] = 2.6 * (n['extras']['row'] - (len(rowz) - 1) / 2)
nodes.append({'name': 'Rocks', 'children': list(range(len(nodes)))}); blob = b''.join(chunks)
gltf = {'asset': {'version': '2.0', 'generator': 'rock-smasher-pack'}, 'extensionsUsed': ['EXT_texture_webp'], 'scene': 0, 'scenes': [{'nodes': [len(nodes) - 1]}], 'nodes': nodes, 'meshes': meshes, 'materials': materials, 'images': images, 'textures': textures,
        'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}]}
js = json.dumps(gltf, separators=(',', ':')).encode(); js += b' ' * ((-len(js)) % 4)
out = struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob
open(OUT + 'rocks.glb', 'wb').write(out); open(OUT + 'rocks.js', 'w').write('window.ROCKS_GLB_DEFLATE_B64="' + base64.b64encode(zlib.compress(out, 9)).decode() + '";\n')
print('kind      rocks  tool tris  reduced  kept  worst error')
for k, (c, a, b, e) in table.items(): print('%-9s %4d %10d %8d %4.1f%% %8.0f mm' % (k, c, a, b, 100 * b / a, e * 1000))
print('pieces %d (rocks %d + piles, pebble patches, cairns %d), %d triangles, rocks.glb %.2f MB' % (len(meshes), sum(t[0] for t in table.values()), len(meshes) - sum(t[0] for t in table.values()), sum(n['extras']['triangles'] for n in nodes[:-1]), len(out) / 1e6))
