"""Turn the GLB from bl_tripo.py (or any rigged GLB) into a Lab model. Plain Python: numpy + OpenCV, no Blender.

    python3 src/tripo/lab_import.py out.glb spec.json [--dest .] [--add]

  * Every texture becomes WebP (EXT_texture_webp), as the Lab's other models.
  * Parallax rule: each material with a colour map gets a height map made by the Parallax Texture Generator's
    photo path (remodel/pbr.height_map) and extras.parallax; a normal map is made from that height when the
    material has none.
  * Clips: the GLB's own clips are kept (Tripo animations). Then "Idle" and "Joint Test" are added (each bone
    swings through its spec "swing" in turn, so wrong pivots show at once), plus the spec's own "clips".
  * Glow: an emissive map from bright saturated texels (off with "glow": "off").
  * Part "material" presets (chrome, mirror, glass, gold, rubber, glow ...) give that part its own material.
  * Auto clips also include Walk (bones named leg...) and Drive (bones named wheel...). Spec clips may move bones ("move").
  * Checks size, ground, triangle budget and missing bones, and prints warnings.
  * --add also writes the spec's "fx" (thrusters) into fx.json. Textures are capped at --max-tex (2048).
  * Writes <dest>/<id>.js (window.<ID>_GLB_DEFLATE_B64 = base64(zlib(GLB))) and prints the MODELS entry;
    --add puts that entry at the end of MODELS in viewer.js.
"""
import sys, os, json, struct, zlib, base64, math, argparse, copy
import numpy as np, cv2

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'remodel'))
import pbr  # noqa: E402
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import specs  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('glb')
ap.add_argument('spec')
ap.add_argument('--dest', default='.')
ap.add_argument('--add', action='store_true')
ap.add_argument('--quality', type=int, default=90)
ap.add_argument('--max-tex', type=int, default=2048, help='largest texture side; bigger ones are scaled down (phone memory)')
A = ap.parse_args()
spec = specs.load(A.spec)
WARN = specs.check(spec)
MID = spec['id']
KEY = MID.upper() + '_GLB_DEFLATE_B64'


# ---------- GLB in ----------
def read_glb(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'glTF'
    n = struct.unpack_from('<I', b, 12)[0]
    J = json.loads(b[20:20 + n])
    o = 20 + n
    bn = struct.unpack_from('<I', b, o)[0]
    return J, bytearray(b[o + 8:o + 8 + bn])


J, BIN = read_glb(A.glb)
views = [bytes(BIN[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]) for v in J.get('bufferViews', [])]
J.setdefault('extensionsUsed', [])

# ---------- lighter copies (LOD): nodes named <part>__lodN hang on the part's mesh as extras.lod ----------
LOD_BELOW = spec.get('lod_below', [0.45, 0.2, 0.08])
_parent = {c: i for i, n in enumerate(J['nodes']) for c in n.get('children', [])}
_mesh_node = {n.get('name'): n for n in J['nodes'] if 'mesh' in n and '__lod' not in (n.get('name') or '')}
lod_count = 0
for i, n in enumerate(J['nodes']):
    nm = n.get('name') or ''
    if '__lod' not in nm or 'mesh' not in n:
        continue
    base_name, lvl = nm.rsplit('__lod', 1)
    base = _mesh_node.get(base_name)
    if base is None:
        continue
    lvl = int(lvl or 1)
    ex = J['meshes'][base['mesh']].setdefault('extras', {})
    ex.setdefault('lod', []).append({'mesh': n['mesh'], 'below': LOD_BELOW[min(lvl, len(LOD_BELOW)) - 1]})
    ex['lod'].sort(key=lambda l: -l['below'])
    if i in _parent:
        J['nodes'][_parent[i]]['children'].remove(i)
    for sc in J.get('scenes', []):
        if i in sc.get('nodes', []):
            sc['nodes'].remove(i)
    n.pop('mesh')
    n.pop('skin', None)
    lod_count += 1
if lod_count:
    print('lod meshes:', lod_count)
for k in ('accessors', 'bufferViews', 'images', 'textures', 'samplers', 'animations'):
    J.setdefault(k, [])


def add_view(data, target=None):
    views.append(bytes(data))
    v = {'buffer': 0, 'byteLength': len(data)}
    if target:
        v['target'] = target
    J['bufferViews'].append(v)
    return len(J['bufferViews']) - 1


def add_acc(arr, typ, minmax=False):
    arr = np.ascontiguousarray(arr, np.float32)
    a = {'bufferView': add_view(arr.tobytes()), 'componentType': 5126, 'count': int(arr.shape[0]), 'type': typ}
    if minmax:
        a['min'] = [float(x) for x in np.atleast_1d(arr.min(0))]
        a['max'] = [float(x) for x in np.atleast_1d(arr.max(0))]
    J['accessors'].append(a)
    return len(J['accessors']) - 1


# ---------- textures -> WebP, parallax height, normal ----------
def img_bytes(i):
    im = J['images'][i]
    return views[im['bufferView']] if 'bufferView' in im else None


def webp(arr, lossless=False):
    q = [cv2.IMWRITE_WEBP_QUALITY, 101 if lossless else A.quality]
    return cv2.imencode('.webp', arr, q)[1].tobytes()


def add_image(arr, name, lossless=False):
    J['images'].append({'bufferView': add_view(webp(arr, lossless)), 'mimeType': 'image/webp', 'name': name})
    J['textures'].append({'extensions': {'EXT_texture_webp': {'source': len(J['images']) - 1}}})
    return len(J['textures']) - 1


for i, im in enumerate(J['images']):
    raw = img_bytes(i)
    if raw is None or im.get('mimeType') == 'image/webp':
        continue
    arr = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_UNCHANGED)
    if max(arr.shape[:2]) > A.max_tex:
        k = A.max_tex / max(arr.shape[:2])
        arr = cv2.resize(arr, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    views[im['bufferView']] = webp(arr)
    J['bufferViews'][im['bufferView']]['byteLength'] = len(views[im['bufferView']])
    im['mimeType'] = 'image/webp'
for t in J['textures']:
    if 'source' in t:
        t.setdefault('extensions', {})['EXT_texture_webp'] = {'source': t.pop('source')}
if 'EXT_texture_webp' not in J['extensionsUsed']:
    J['extensionsUsed'].append('EXT_texture_webp')
# the same picture stored twice (Blender exports a shared texture once per material) is kept once
seen = {}
for i, im in enumerate(J['images']):
    raw = img_bytes(i)
    if raw is not None:
        seen.setdefault(hash(raw), i)
dupes = 0
for t in J['textures']:
    e = t['extensions']['EXT_texture_webp']
    raw = img_bytes(e['source'])
    if raw is not None and seen[hash(raw)] != e['source']:
        e['source'] = seen[hash(raw)]
        dupes += 1
if dupes:
    print('textures pointed at an identical picture:', dupes)


# ---------- one texture set per model (atlas): every material's maps packed into shared pictures ----------
def read_acc(i):
    a = J['accessors'][i]
    bv = J['bufferViews'][a['bufferView']]
    k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    if a['componentType'] != 5126:
        return None
    stride = bv.get('byteStride', 4 * k)
    raw = np.frombuffer(views[a['bufferView']], np.uint8)[a.get('byteOffset', 0):]
    return np.array([np.frombuffer(raw[j * stride:j * stride + 4 * k].tobytes(), np.float32) for j in range(a['count'])]) if stride != 4 * k \
        else np.frombuffer(raw[:a['count'] * 4 * k].tobytes(), np.float32).reshape(-1, k).copy()


SLOTS = [('base', ('pbrMetallicRoughness', 'baseColorTexture'), (255, 255, 255)), ('normal', ('normalTexture',), (255, 128, 128)),
         ('mr', ('pbrMetallicRoughness', 'metallicRoughnessTexture'), (255, 255, 255)), ('occ', ('occlusionTexture',), (255, 255, 255)),
         ('emis', ('emissiveTexture',), (0, 0, 0)), ('height', ('extras', 'heightTexture'), (128, 128, 128))]


def slot_get(m, path):
    d = m
    for k in path:
        d = d.get(k) if isinstance(d, dict) else None
    return d


def slot_set(m, path, val):
    d = m
    for k in path[:-1]:
        d = d.setdefault(k, {})
    d[path[-1]] = val


def tex_src(ti):
    return J['textures'][ti]['extensions']['EXT_texture_webp']['source']


def make_atlas():
    mats = [i for i, m in enumerate(J.get('materials', [])) if slot_get(m, SLOTS[0][1])]
    cells = {}
    for mi in mats:
        m = J['materials'][mi]
        key = tex_src(slot_get(m, SLOTS[0][1])['index'])
        maps = {s: tex_src(slot_get(m, p)['index']) for s, p, _ in SLOTS if slot_get(m, p)}
        if any(slot_get(m, p) and slot_get(m, p).get('texCoord', 0) for _, p, _ in SLOTS):
            return 'a material uses a second UV set'
        if key in cells and cells[key] != maps:
            return 'two materials share a colour map but not their other maps'
        cells[key] = maps
    if len(cells) < 2:
        return 'one texture set already'
    prims = []
    for me in J['meshes']:
        for prim in me['primitives']:
            if prim.get('material') in mats:
                uv = prim['attributes'].get('TEXCOORD_0')
                if uv is None:
                    continue
                a = J['accessors'][uv]
                if a['componentType'] != 5126:
                    return 'UVs are not float'
                if 'min' in a and (min(a['min']) < -0.01 or max(a['max']) > 1.01):
                    return 'UVs go outside 0..1 (tiling)'
                prims.append(prim)
    imgs = {k: cv2.imdecode(np.frombuffer(img_bytes(k), np.uint8), cv2.IMREAD_COLOR) for k in cells}
    P = 8

    def pack(side, k):
        sizes = sorted(((int(imgs[c].shape[1] * k) + 2 * P, int(imgs[c].shape[0] * k) + 2 * P, c) for c in cells), key=lambda x: -x[1])
        place, x, y, row = {}, 0, 0, 0
        for w, h, c in sizes:
            if w > side:
                return None
            if x + w > side:
                x, y, row = 0, y + row, 0
            place[c] = (x, y, w, h)
            x += w
            row = max(row, h)
        return place if y + row <= side else None

    area = sum((im.shape[0] + 2 * P) * (im.shape[1] + 2 * P) for im in imgs.values())
    side = 1
    while side * side < area:
        side *= 2
    place = None
    while place is None:   # shrink the pictures a little (down to 80%) before doubling the atlas
        for k in (1.0, 0.95, 0.9, 0.85, 0.8):
            place = pack(side, k)
            if place:
                break
        else:
            side *= 2
    used = [s for s in SLOTS if any(s[0] in cells[k] for k in cells)]
    atl = {}
    for sname, path, fill in used:
        A_ = np.zeros((side, side, 3), np.uint8)
        A_[:] = fill
        for k, (x, y, w, h) in place.items():
            if sname in cells[k]:
                im = cv2.imdecode(np.frombuffer(img_bytes(cells[k][sname]), np.uint8), cv2.IMREAD_COLOR)
                im = cv2.resize(im, (w - 2 * P, h - 2 * P), interpolation=cv2.INTER_AREA) if im.shape[:2] != (h - 2 * P, w - 2 * P) else im
                A_[y:y + h, x:x + w] = cv2.copyMakeBorder(im, P, P, P, P, cv2.BORDER_REPLICATE)
            else:
                A_[y:y + h, x:x + w] = fill
        if side > A.max_tex:
            A_ = cv2.resize(A_, (A.max_tex, A.max_tex), interpolation=cv2.INTER_AREA)
        atl[sname] = add_image(A_, f'{MID} atlas {sname}', lossless=False)
    done = {}
    for prim in prims:
        m = J['materials'][prim['material']]
        k = tex_src(slot_get(m, SLOTS[0][1])['index'])
        uvi = prim['attributes']['TEXCOORD_0']
        if (uvi, k) not in done:
            uv = read_acc(uvi)
            x, y, w, h = place[k]
            iw, ih = w - 2 * P, h - 2 * P
            nuv = np.stack([(x + P + uv[:, 0] * iw) / side, (y + P + uv[:, 1] * ih) / side], 1)
            done[(uvi, k)] = add_acc(nuv, 'VEC2', True)
        prim['attributes']['TEXCOORD_0'] = done[(uvi, k)]
    for mi in mats:
        m = J['materials'][mi]
        for sname, path, _ in used:
            cur = slot_get(m, path)
            if cur:
                cur['index'] = atl[sname]
            elif sname in ('base', 'normal'):
                slot_set(m, path, {'index': atl[sname]})
    return f'{len(cells)} texture sets packed into one {min(side, A.max_tex)} px set'


# ---------- height (for parallax) per material, before the atlas so it is packed with the other maps ----------
# A part given a Material Manager material brings its real relief (bl_tripo.py writes <clean>_bake/heights.json);
# every other colour map gets a height from the Parallax Texture Generator's photo path (remodel/pbr.height_map).
hj = os.path.join(A.glb.rsplit('.', 1)[0] + '_bake', 'heights.json')
REAL = json.load(open(hj)) if os.path.exists(hj) else {}
hmade = {}
for m in J.get('materials', []):
    bc = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
    if not bc:
        continue
    src = tex_src(bc['index'])
    real = REAL.get(m.get('name'))
    if real and os.path.exists(real['height']):
        h8 = cv2.imread(real['height'], cv2.IMREAD_GRAYSCALE)
        key = ('real', real['height'])
        how = f"Material Manager {real.get('material')}: Parallax Texture Generator relief"
    else:
        key = ('photo', src)
        how = 'parallax-texture-generator photo path (remodel/pbr.height_map)'
    if key not in hmade:
        if key[0] == 'photo':
            atlas_ = cv2.imdecode(np.frombuffer(img_bytes(src), np.uint8), cv2.IMREAD_COLOR)
            hf = pbr.height_map(atlas_, (atlas_.max(2) > 3).astype(np.uint8), fine=1.0, mid=0.6, large=0.3, edge=0.2)
            h8 = (hf * 255).round().astype(np.uint8)
        hmade[key] = (add_image(h8, (m.get('name') or 'mat') + ' height'), h8)
    hi, h8 = hmade[key]
    m.setdefault('extras', {})['heightTexture'] = {'index': hi}
    m['extras']['heightSource'] = how
    if 'normalTexture' not in m:
        m['normalTexture'] = {'index': add_image(pbr.normal_map(h8.astype(np.float32) / 255, 3.0), (m.get('name') or 'mat') + ' normal'), 'scale': 0.6}
print('height maps:', sum(1 for k in hmade if k[0] == 'real'), 'from materials,', sum(1 for k in hmade if k[0] == 'photo'), 'from colour')

if spec.get('atlas', True):
    print('atlas:', make_atlas())

depth = spec.get('parallax_depth', 0.004)
made = {}
for m in J.get('materials', []):
    ht = (m.get('extras') or {}).pop('heightTexture', None)
    if not ht:
        continue
    m['extras']['parallax'] = {'texture': ht['index'], 'depth': [depth, depth],
                               'source': m['extras'].pop('heightSource', 'parallax-texture-generator photo path (remodel/pbr.height_map)')}
    made[ht['index']] = 1
print('parallax maps on', len(made), 'textures')

# ---------- glow: emissive map from bright saturated texels (remodel/pbr.glow_mask), unless spec "glow": "off" ----------
glow = spec.get('glow', 'auto')
glow_made = {}
glow_masks = {}
if glow != 'off':
    strength = glow.get('strength', 2.0) if isinstance(glow, dict) else 2.0
    for m in J.get('materials', []):
        bc = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if not bc or 'emissiveTexture' in m:
            continue
        src = J['textures'][bc['index']]['extensions']['EXT_texture_webp']['source']
        if src not in glow_made:
            atlas = cv2.imdecode(np.frombuffer(img_bytes(src), np.uint8), cv2.IMREAD_COLOR)
            mask = pbr.glow_mask(atlas, (atlas.max(2) > 3).astype(np.uint8), warm_ok=bool(isinstance(glow, dict) and glow.get('warm')))
            cover = float(mask.mean())
            glow_made[src] = None
            glow_masks[src] = (mask, atlas)
            if cover > 0.0005:
                em = (atlas * cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.0)[..., None]).astype(np.uint8)
                glow_made[src] = (add_image(em, (m.get('name') or 'mat') + ' glow'), cover)
        if glow_made[src]:
            m['emissiveTexture'] = {'index': glow_made[src][0]}
            m['emissiveFactor'] = [1, 1, 1]
            m.setdefault('extensions', {})['KHR_materials_emissive_strength'] = {'emissiveStrength': strength}
            if 'KHR_materials_emissive_strength' not in J['extensionsUsed']:
                J['extensionsUsed'].append('KHR_materials_emissive_strength')
    print('glow maps:', {k: round(v[1], 4) for k, v in glow_made.items() if v})

# ---------- material presets per part ("material": "chrome" ...), matching lab-materials.js ----------
PRESETS = {
    'chrome': {'metal': 1, 'rough': 0.07, 'reflect': 'chrome'}, 'mirror': {'metal': 1, 'rough': 0.02, 'reflect': 'mirror'},
    'glass': {'metal': 0, 'rough': 0.05, 'glass': [1, 1, 1]}, 'tinted glass': {'metal': 0, 'rough': 0.05, 'glass': [0.45, 0.55, 0.6]},
    'gold': {'metal': 1, 'rough': 0.25, 'tint': [1.0, 0.78, 0.34]}, 'silver': {'metal': 1, 'rough': 0.2, 'tint': [0.97, 0.96, 0.92]},
    'copper': {'metal': 1, 'rough': 0.3, 'tint': [0.96, 0.64, 0.54]}, 'brass': {'metal': 1, 'rough': 0.3, 'tint': [0.89, 0.76, 0.45]},
    'bronze': {'metal': 1, 'rough': 0.35, 'tint': [0.8, 0.5, 0.3]}, 'aluminium': {'metal': 1, 'rough': 0.35, 'tint': [0.91, 0.92, 0.92]},
    'steel': {'metal': 1, 'rough': 0.4}, 'glossy': {'metal': 0, 'rough': 0.15}, 'plastic': {'metal': 0, 'rough': 0.45},
    'rubber': {'metal': 0, 'rough': 0.9}, 'glow': {'metal': 0, 'rough': 0.5, 'emit': 3.0},
}
mesh_of = {n.get('name'): n.get('mesh') for n in J['nodes'] if 'mesh' in n}
for p in spec.get('parts', []):
    pr = p.get('material', spec.get('material'))
    if not pr or isinstance(pr, dict) or p.get('_maps'):
        continue   # none, or a Material Manager material (laid on in Blender by bl_tripo.py material_overlay)
    if pr not in PRESETS or mesh_of.get(p['name']) is None:
        if pr not in PRESETS and (p.get('_maps') or isinstance(pr, dict)):
            continue   # a Material Manager material: laid on in Blender (bl_tripo.py material_overlay)
        WARN.append(f"part {p['name']}: material {pr!r} " + ('is not a preset' if pr not in PRESETS else 'has no mesh in the GLB'))
        continue
    P = PRESETS[pr]
    for prim in J['meshes'][mesh_of[p['name']]]['primitives']:
        base = copy.deepcopy(J['materials'][prim['material']]) if 'material' in prim else {'pbrMetallicRoughness': {}}
        base['name'] = f"{p['name']} {pr}"
        pb = base.setdefault('pbrMetallicRoughness', {})
        pb['metallicFactor'] = P['metal']
        pb['roughnessFactor'] = P['rough']
        pb.pop('metallicRoughnessTexture', None)
        ex = base.setdefault('extras', {})
        ex['preset'] = pr
        if 'tint' in P:
            pb['baseColorFactor'] = P['tint'] + [1]
        if 'reflect' in P:
            ex['reflect'] = {'type': P['reflect']}
        if 'glass' in P:
            ex['glass'] = {'tint': P['glass']}
        if 'emit' in P:
            base['emissiveFactor'] = [1, 1, 1]
            if 'baseColorTexture' in pb:
                base['emissiveTexture'] = dict(pb['baseColorTexture'])
            base.setdefault('extensions', {})['KHR_materials_emissive_strength'] = {'emissiveStrength': P['emit']}
        J['materials'].append(base)
        prim['material'] = len(J['materials']) - 1


# ---------- node rest pose ----------
def qmul(a, b):
    x1, y1, z1, w1 = a
    x2, y2, z2, w2 = b
    return np.array([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
                     w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2])


def qinv(q):
    return np.array([-q[0], -q[1], -q[2], q[3]])


def qaxis(ax, deg):
    ax = np.array(ax, float)
    ax /= np.linalg.norm(ax)
    s = math.sin(math.radians(deg) / 2)
    return np.array([ax[0] * s, ax[1] * s, ax[2] * s, math.cos(math.radians(deg) / 2)])


def qrot(q, v):
    return qmul(qmul(q, np.array([*v, 0.0])), qinv(q))[:3]


nodes = J['nodes']
parent = {}
for i, n in enumerate(nodes):
    for c in n.get('children', []):
        parent[c] = i
byname = {}
for i, n in enumerate(nodes):   # a bone and the part parented to it share a name: the bone (no mesh) wins
    if 'mesh' not in n or n.get('name') not in byname:
        byname[n.get('name')] = i


def world_rot(i):
    q = np.array(nodes[i].get('rotation', [0, 0, 0, 1]), float)
    return qmul(world_rot(parent[i]), q) if i in parent else q


def local_from_model(i, qm):
    """New local rotation that turns node i by qm (a model-space rotation) about its own origin."""
    wp = world_rot(parent[i]) if i in parent else np.array([0, 0, 0, 1.0])
    r = np.array(nodes[i].get('rotation', [0, 0, 0, 1]), float)
    return qmul(qmul(qmul(qinv(wp), qm), wp), r)


# ---------- clips ----------
FPS = 30
bones = {b['name']: b for b in spec.get('bones', [])}


def add_clip(name, tracks, loop=True):
    """tracks: list of (node, 'rotation'|'translation', times, values)."""
    if any(a['name'] == name for a in J['animations']):
        return   # a retargeted or Tripo clip of that name is already there
    ch, sm = [], []
    for node, path, t, v in tracks:
        sm.append({'input': add_acc(np.array(t, np.float32), 'SCALAR', True),
                   'output': add_acc(np.array(v, np.float32), 'VEC4' if path == 'rotation' else 'VEC3'),
                   'interpolation': 'LINEAR'})
        ch.append({'sampler': len(sm) - 1, 'target': {'node': node, 'path': path}})
    if ch:
        J['animations'].append({'name': name, 'channels': ch, 'samplers': sm, 'extras': {'loop': loop}})


def rot_track(node, axis, angles, times):
    return (node, 'rotation', times, [local_from_model(node, qaxis(axis, a)) for a in angles])


# Retarget: clips from another rig (X Bot's Mixamo clips) onto this one. spec "retarget":
# {"from": "xbot", "clips": ["Idle", "Walk", "Run"] | "all", "bone_map": {...}}; the biped template's Mixamo map is the default.
rt = spec.get('retarget')
if rt:
    import retarget as RT
    lab_dir = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
    sp = RT.source_path(rt.get('from', 'xbot'), lab_dir)
    sJ, sBIN = RT.load_glb(sp)
    bmap = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'templates', 'biped.json')))['bone_map']
    bmap = dict(bmap, **spec.get('bone_map', {}), **rt.get('bone_map', {}))
    want = rt.get('clips', ['Idle', 'Walk', 'Run'])
    got = RT.retarget(sJ, sBIN, J, bmap, None if want == 'all' else want)
    for name, tr in got.items():
        loop = name not in ('Jump', 'Agree', 'Head shake')
        add_clip(name, [(n, p, t, v) for n, p, t, v in tr], loop)
    if got:
        J['extras'] = dict(J.get('extras', {}), retargeted=f"clips {', '.join(got)} from {os.path.basename(sp)} (Mixamo assets: use inside the site only)")
    print('retargeted from', os.path.basename(sp) + ':', list(got), f"({len(got[next(iter(got))]) if got else 0} tracks each)")

root = next((byname[b['name']] for b in spec.get('bones', []) if not b.get('parent') and b['name'] in byname), None)
if spec.get('auto_clips', True) and bones:
    tr = []
    if root is not None:
        t = np.linspace(0, 4, 4 * FPS + 1)
        rest = np.array(nodes[root].get('translation', [0, 0, 0]), float)
        amp = spec.get('size', {}).get('metres', 2) * 0.006
        wp = world_rot(parent[root]) if root in parent else np.array([0, 0, 0, 1.0])
        tr.append((root, 'translation', t, [rest + qrot(qinv(wp), [0, amp * math.sin(2 * math.pi * x / 4), 0]) for x in t]))
    for b in spec.get('bones', []):
        if b['name'] in byname and b.get('idle'):
            ax, deg = b['idle']
            t = np.linspace(0, 4, 4 * FPS + 1)
            tr.append(rot_track(byname[b['name']], ax, [deg * math.sin(2 * math.pi * x / 4) for x in t], t))
    add_clip('Idle', tr)
    tr, t0 = [], 0.0
    swing = [b for b in spec.get('bones', []) if b.get('swing') and b['name'] in byname]
    for b in swing:
        ax, deg = b['swing']
        n = byname[b['name']]
        t = [0, t0, t0 + 0.4, t0 + 0.8, t0 + 1.2, len(swing) * 1.2 + 0.0001]
        a = [0, 0, deg, -deg, 0, 0]
        if t0 == 0:
            t, a = t[1:], a[1:]
        tr.append(rot_track(n, ax, a, t))
        t0 += 1.2
    add_clip('Joint Test', tr)

def bone_axis(name, default=(1, 0, 0)):
    return bones.get(name, {}).get('swing', [list(default), 0])[0]


def side(name):
    return 1 if name.endswith('.L') else -1 if name.endswith('.R') else 0


# Walk: for models with legs ("leg..." bones). Legs swing in turn (.L against .R; front against back on four legs),
# arms swing against the leg on their side, shins bend on the forward swing, the root bobs twice a step.
legs = [b['name'] for b in spec.get('bones', []) if b['name'].startswith('leg') and b['name'] in byname]
if spec.get('auto_clips', True) and legs and spec.get('walk', True) is not False:
    W = spec.get('walk', {}) if isinstance(spec.get('walk'), dict) else {}
    T = W.get('period', 1.1)
    amp = W.get('swing', 26)
    t = np.linspace(0, T, int(T * FPS) + 1)
    tr = []

    def phase(n):
        ph = 0.0 if side(n) >= 0 else 0.5
        if '_r' in n:
            ph += 0.5
        return ph

    for n in legs:
        ph = phase(n)
        tr.append(rot_track(byname[n], bone_axis(n), [amp * math.sin(2 * math.pi * (x / T + ph)) for x in t], t))
        shin = n.replace('leg', 'shin', 1)
        if shin in byname:
            sgn = -1 if bones.get(shin, {}).get('swing', [[1, 0, 0], -1])[1] < 0 else 1
            tr.append(rot_track(byname[shin], bone_axis(shin), [sgn * amp * 1.4 * max(0, math.sin(2 * math.pi * (x / T + ph) + 1.2)) for x in t], t))
    for n in [b['name'] for b in spec.get('bones', []) if b['name'].startswith('arm') and b['name'] in byname]:
        leg = next((l for l in legs if side(l) == side(n)), None)
        ph = (phase(leg) if leg else 0) + 0.5
        tr.append(rot_track(byname[n], W.get('arm_axis', [1, 0, 0]), [amp * 0.6 * math.sin(2 * math.pi * (x / T + ph)) for x in t], t))
    if root is not None:
        rest = np.array(nodes[root].get('translation', [0, 0, 0]), float)
        wp = world_rot(parent[root]) if root in parent else np.array([0, 0, 0, 1.0])
        bob = spec.get('size', {}).get('metres', 2) * 0.012
        tr.append((root, 'translation', t, [rest + qrot(qinv(wp), [0, bob * abs(math.cos(2 * math.pi * x / T)), 0]) for x in t]))
    add_clip('Walk', tr)
    J['animations'][-1]['extras']['speed'] = W.get('speed', spec.get('size', {}).get('metres', 2) * 0.7)

# Drive: wheels ("wheel..." bones) turn once per 2*pi*r metres; the clip is cyclic (whole turns).
wheels = [b['name'] for b in spec.get('bones', []) if b['name'].startswith('wheel') and b['name'] in byname]
if spec.get('auto_clips', True) and wheels:
    r = spec.get('wheel_radius', 0.34)
    speed = spec.get('drive_speed', 6.0)
    T = 2 * math.pi * r / speed
    t = np.linspace(0, T, 9)
    tr = [rot_track(byname[n], spec.get('wheel_axis', [1, 0, 0]), [360 * x / T for x in t], t) for n in wheels]
    add_clip('Drive', tr)
    J['animations'][-1]['extras'].update({'loop': True, 'cyclic': True, 'speed': speed})

for c in spec.get('clips', []):
    tr = []
    for bname, keys in c.get('keys', {}).items():
        if bname not in byname:
            WARN.append(f"clip {c['name']}: no bone {bname}")
            continue
        ax = c.get('axes', {}).get(bname, bone_axis(bname))
        tr.append(rot_track(byname[bname], ax, [k[1] for k in keys], [k[0] for k in keys]))
    for bname, keys in c.get('move', {}).items():   # model-space offsets in metres: [[t, [x, y, z]], ...]
        if bname not in byname:
            WARN.append(f"clip {c['name']}: no bone {bname}")
            continue
        n = byname[bname]
        rest = np.array(nodes[n].get('translation', [0, 0, 0]), float)
        wp = world_rot(parent[n]) if n in parent else np.array([0, 0, 0, 1.0])
        tr.append((n, 'translation', [k[0] for k in keys], [rest + qrot(qinv(wp), k[1]) for k in keys]))
    add_clip(c['name'], tr, c.get('loop', True))

print('clips:', [a['name'] for a in J['animations']])

# ---------- checks ----------
def trs(n):
    if 'matrix' in n:
        return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4)
    M[:3, :3] = R * np.array(n.get('scale', [1, 1, 1]))
    M[:3, 3] = n.get('translation', [0, 0, 0])
    return M


def world(i):
    return world(parent[i]) @ trs(nodes[i]) if i in parent else trs(nodes[i])


lo, hi, tri_count = np.full(3, 1e9), np.full(3, -1e9), 0
for i, n in enumerate(nodes):
    if 'mesh' not in n:
        continue
    Wm = world(i) if 'skin' not in n else np.eye(4)
    for prim in J['meshes'][n['mesh']]['primitives']:
        acc = J['accessors'][prim['attributes']['POSITION']]
        c = np.array([[x, y, z, 1] for x in (acc['min'][0], acc['max'][0]) for y in (acc['min'][1], acc['max'][1]) for z in (acc['min'][2], acc['max'][2])])
        p = (Wm @ c.T).T[:, :3]
        lo, hi = np.minimum(lo, p.min(0)), np.maximum(hi, p.max(0))
        tri_count += (J['accessors'][prim['indices']]['count'] if 'indices' in prim else acc['count']) // 3
dims = hi - lo
want = spec.get('size', {})
if want:
    got = dims[{'width': 0, 'height': 1, 'length': 2}[want.get('axis', 'height')]]
    if abs(got - want['metres']) > 0.05 * want['metres']:
        WARN.append(f"{want.get('axis', 'height')} is {got:.2f} m, the spec says {want['metres']} m")
if spec.get('origin', 'ground') == 'ground' and abs(lo[1]) > 0.02 * max(dims):
    WARN.append(f'lowest point is at y = {lo[1]:.3f} m, not on the ground')
if tri_count > spec.get('budget', 60000):
    WARN.append(f"{tri_count} triangles is over the budget of {spec.get('budget', 60000)}")
for b in spec.get('bones', []):
    if b['name'] not in byname:
        WARN.append(f"bone {b['name']} is not in the GLB")
print(f'size {dims[0]:.2f} x {dims[1]:.2f} x {dims[2]:.2f} m (w x h x l), {tri_count} triangles')

# ---------- thrusters: spec "fx": "auto" finds engine glow on the faces at the back (as src/find_thrusters.py) ----------
def read_any(i):
    a = J['accessors'][i]
    bv = J['bufferViews'][a['bufferView']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
    k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    isz = np.dtype(dt).itemsize
    st = bv.get('byteStride', 0)
    raw = np.frombuffer(views[a['bufferView']], np.uint8)[a.get('byteOffset', 0):]
    if st and st != k * isz:
        return raw[:a['count'] * st].reshape(a['count'], st)[:, :k * isz].copy().view(dt).reshape(a['count'], k)
    return np.frombuffer(raw[:a['count'] * k * isz].tobytes(), dt).reshape(a['count'], k)


def find_thrusters():
    warm_masks = {}
    C, N, G, COL = [], [], [], []
    for i, n in enumerate(nodes):
        if 'mesh' not in n or 'skin' in n:
            continue
        Wm = world(i)
        for prim in J['meshes'][n['mesh']]['primitives']:
            m = J['materials'][prim['material']] if 'material' in prim else {}
            bc = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
            uvi = prim['attributes'].get('TEXCOORD_0')
            if not bc or uvi is None:
                continue
            src = J['textures'][bc['index']]['extensions']['EXT_texture_webp']['source']
            if src not in glow_masks:
                continue
            if src not in warm_masks:   # engines often glow orange: count warm colours here, unlike the glow map
                atlas_ = glow_masks[src][1]
                warm_masks[src] = pbr.glow_mask(atlas_, (atlas_.max(2) > 3).astype(np.uint8), warm_ok=True)
            mask, atlas = warm_masks[src], glow_masks[src][1]
            P = read_any(prim['attributes']['POSITION']).astype(np.float64)
            P = (Wm @ np.c_[P, np.ones(len(P))].T).T[:, :3]
            UV = read_any(uvi).astype(np.float64)
            I = read_any(prim['indices']).ravel().reshape(-1, 3) if 'indices' in prim else np.arange(len(P)).reshape(-1, 3)
            tri = P[I]
            nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
            nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
            h, w = mask.shape
            tuv = UV[I]                                   # (n, 3, 2): sample the centre and the corners pulled in a little
            samples = [tuv.mean(1)] + [tuv[:, j] * 0.7 + tuv.mean(1) * 0.3 for j in range(3)]
            gl = np.zeros(len(I))
            for uv_ in samples:
                gl += mask[np.clip((uv_[:, 1] * h).astype(int), 0, h - 1), np.clip((uv_[:, 0] * w).astype(int), 0, w - 1)] > 0.5
            uv = tuv.mean(1)
            px = np.clip((uv[:, 0] * w).astype(int), 0, w - 1)
            py = np.clip((uv[:, 1] * h).astype(int), 0, h - 1)
            C.append(tri.mean(1))
            N.append(nrm)
            G.append(gl >= 2)
            COL.append(atlas[py, px][:, ::-1] / 255.0)
    if not C:
        return []
    C, N, G, COL = np.concatenate(C), np.concatenate(N), np.concatenate(G), np.concatenate(COL)
    zl, zh = C[:, 2].min(), C[:, 2].max()
    end = 0.2 * (zh - zl)                                # nozzles sit at the very end, not on hidden inner caps
    back = G & (N[:, 2] < -0.5) & (C[:, 2] < zl + end)
    if os.environ.get('TRIPO_DEBUG'):
        print('glow faces z/nz:', np.round(np.c_[C[G][:, 2], N[G][:, 2]][:12], 2).tolist())
    front = G & (N[:, 2] > 0.5) & (C[:, 2] > zh - end)
    sel, d = (back, -1) if back.sum() >= front.sum() else (front, 1)
    print(f'thruster search: {int(G.sum())} glowing faces, {int(back.sum())} at the back, {int(front.sum())} at the front')
    if sel.sum() < 1:
        return []
    cell = max(dims) * 0.025
    lo2 = C[sel][:, :2].min(0)
    g = ((C[sel][:, :2] - lo2) / cell).astype(int)
    img = np.zeros((g[:, 1].max() + 3, g[:, 0].max() + 3), np.uint8)
    img[g[:, 1] + 1, g[:, 0] + 1] = 1
    img = cv2.dilate(img, np.ones((3, 3), np.uint8))
    nlab, lab_ = cv2.connectedComponents(img)
    out = []
    pts, cols = C[sel], COL[sel]
    for k in range(1, nlab):
        member = lab_[g[:, 1] + 1, g[:, 0] + 1] == k
        if member.sum() < 1:
            continue
        p = pts[member]
        ext = p[:, :2].max(0) - p[:, :2].min(0)
        r = max(float(max(ext)) / 2, cell * 0.5)
        if min(ext) < 0.25 * max(ext):   # a long thin strip is a light bar, not a nozzle
            continue
        z = float(p[:, 2].min() if d < 0 else p[:, 2].max())
        out.append({'type': 'thruster', 'at': [round(float(p[:, 0].mean()), 3), round(float(p[:, 1].mean()), 3), round(z, 3)],
                    'dir': [0, 0, d], 'r': round(r, 3), 'len': round(r * 6, 3), 'color': [round(float(x), 2) for x in cols[member].mean(0)]})
    return out


if spec.get('fx') == 'auto' or spec.get('thrusters') == 'auto':
    spec['fx'] = find_thrusters()
    J['extras'] = dict(J.get('extras', {}), fx=spec['fx'])
    print('thrusters found:', len(spec['fx']), [e['at'] for e in spec['fx']])
for w in WARN:
    print('warning:', w)

# ---------- drop what nothing points at (old pictures after the atlas, old UVs) ----------
def prune():
    def tex_refs(o, out):
        if isinstance(o, dict):
            for k, v in o.items():
                if k.endswith('Texture') and isinstance(v, dict) and 'index' in v:
                    out.append(v)
                elif k == 'parallax' and isinstance(v, dict) and 'texture' in v:
                    out.append(v)
                else:
                    tex_refs(v, out)
        elif isinstance(o, list):
            for v in o:
                tex_refs(v, out)
    refs = []
    tex_refs(J.get('materials', []), refs)
    keep_t = sorted({r.get('index', r.get('texture')) for r in refs})
    tmap = {o: n for n, o in enumerate(keep_t)}
    for r in refs:
        if 'index' in r:
            r['index'] = tmap[r['index']]
        else:
            r['texture'] = tmap[r['texture']]
    J['textures'] = [J['textures'][i] for i in keep_t]
    keep_i = sorted({tex_src(i) for i in range(len(J['textures']))})
    imap = {o: n for n, o in enumerate(keep_i)}
    for t in J['textures']:
        t['extensions']['EXT_texture_webp']['source'] = imap[t['extensions']['EXT_texture_webp']['source']]
    J['images'] = [J['images'][i] for i in keep_i]
    acc_refs = []
    for me in J['meshes']:
        for prim in me['primitives']:
            for k in prim['attributes']:
                acc_refs.append((prim['attributes'], k))
            if 'indices' in prim:
                acc_refs.append((prim, 'indices'))
            for tg in prim.get('targets', []):
                for k in tg:
                    acc_refs.append((tg, k))
    for sk in J.get('skins', []):
        if 'inverseBindMatrices' in sk:
            acc_refs.append((sk, 'inverseBindMatrices'))
    for an in J['animations']:
        for sm in an['samplers']:
            acc_refs += [(sm, 'input'), (sm, 'output')]
    keep_a = sorted({d[k] for d, k in acc_refs})
    amap = {o: n for n, o in enumerate(keep_a)}
    for d, k in acc_refs:
        d[k] = amap[d[k]]
    J['accessors'] = [J['accessors'][i] for i in keep_a]
    vref = [a for a in J['accessors'] if 'bufferView' in a] + [im for im in J['images'] if 'bufferView' in im]
    keep_v = sorted({x['bufferView'] for x in vref})
    vmap = {o: n for n, o in enumerate(keep_v)}
    for x in vref:
        x['bufferView'] = vmap[x['bufferView']]
    J['bufferViews'] = [J['bufferViews'][i] for i in keep_v]
    views[:] = [views[i] for i in keep_v]


prune()

# ---------- GLB out ----------
J['asset']['generator'] = 'tripo-pipeline'
J['extras'] = dict(J.get('extras', {}), source=spec.get('source', 'Tripo mesh, cleaned and rigged by src/tripo'))
out = bytearray()
for i, v in enumerate(views):
    while len(out) % 4:
        out.append(0)
    J['bufferViews'][i]['byteOffset'] = len(out)
    J['bufferViews'][i]['byteLength'] = len(v)
    out += v
while len(out) % 4:
    out.append(0)
J['buffers'] = [{'byteLength': len(out)}]
js = json.dumps(J, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
glb = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(out))
glb += struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\x00') + bytes(out)
dest = os.path.join(A.dest, MID + '.js')
with open(dest, 'w') as f:
    f.write(f'window.{KEY}="{base64.b64encode(zlib.compress(glb, 9)).decode()}";\n')
print('wrote', dest, round(os.path.getsize(dest) / 1e6, 2), 'MB')

about = spec.get('about', f"{spec.get('name', MID)}: Tripo mesh, cleaned, split into parts and rigged with src/tripo. Clips: "
                 + ', '.join(a['name'] for a in J['animations']) + '.')
entry = ("  { id: %s, name: %s, src: %s, key: %s, deflate: true, env: %s, headZ: 0, lift: %s, view: '34',\n    about: %s },"
         % (json.dumps(MID), json.dumps(spec.get('name', MID)), json.dumps(MID + '.js'), json.dumps(KEY),
            json.dumps(spec.get('env', 'studio')), spec.get('lift', 0), json.dumps(about)))
print(entry)
if A.add:
    vp = os.path.join(A.dest, 'viewer.js')
    s = open(vp).read()
    a = s.index('const MODELS = [')
    b = s.index('\n];', a)
    if f"id: {json.dumps(MID)}" in s[a:b] or f"id: '{MID}'" in s[a:b]:
        print('viewer.js already lists', MID)
    else:
        open(vp, 'w').write(s[:b] + '\n' + entry + s[b:])
        print('added to viewer.js MODELS')
    if spec.get('fx'):
        fp = os.path.join(A.dest, 'fx.json')
        fx = json.load(open(fp)) if os.path.exists(fp) else {}
        fx[MID] = [dict({'type': 'thruster', 'dir': [0, 0, -1], 'r': 0.1, 'len': 0.7, 'color': [0.5, 0.8, 1.0]}, **e) for e in spec['fx']]
        json.dump(fx, open(fp, 'w'), indent=1)
        print('fx.json:', len(fx[MID]), 'emitters for', MID)
