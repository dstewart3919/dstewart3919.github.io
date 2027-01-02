"""Draft a spec.json from a Tripo GLB, so a spec starts from what Tripo actually made. Plain Python + numpy.

    python3 src/tripo/spec_from_glb.py tripo.glb --id r01_scout --name "Scout Bot" --axis height --metres 2.4 [--template mech] > spec.json

  * Segmented GLB (one mesh per part): one part per mesh, matched by its name, each on its own bone. The bone's
    pivot is a guess (the top centre of the part for limbs hanging down, else its centre): move it to the real joint.
  * Rigged GLB (Tripo Auto-Rig): kind "skinned", and a bone_map from Tripo's bone names to the Lab's names where
    the names are known (Mixamo-style); unknown bones are listed in "_unmapped".
  * Positions are already scaled to --metres and stood on the ground, in Lab coordinates (+Y up, front +Z).
"""
import sys, os, json, struct, re, argparse
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('glb')
ap.add_argument('--id')
ap.add_argument('--name')
ap.add_argument('--axis', default='height', choices=['height', 'length', 'width'])
ap.add_argument('--metres', type=float, default=2.0)
ap.add_argument('--template')
A = ap.parse_args()

b = open(A.glb, 'rb').read()
n = struct.unpack_from('<I', b, 12)[0]
J = json.loads(b[20:20 + n])
nodes = J.get('nodes', [])
parent = {c: i for i, nd in enumerate(nodes) for c in nd.get('children', [])}


def trs(nd):
    if 'matrix' in nd:
        return np.array(nd['matrix'], float).reshape(4, 4).T
    x, y, z, w = nd.get('rotation', [0, 0, 0, 1])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4)
    M[:3, :3] = R * np.array(nd.get('scale', [1, 1, 1]))
    M[:3, 3] = nd.get('translation', [0, 0, 0])
    return M


def world(i):
    return world(parent[i]) @ trs(nodes[i]) if i in parent else trs(nodes[i])


def slug(s):
    s = re.sub(r'[^A-Za-z0-9_.]+', '_', s).strip('_').lower()
    return s or 'part'


boxes = []
for i, nd in enumerate(nodes):
    if 'mesh' not in nd:
        continue
    W = world(i) if 'skin' not in nd else np.eye(4)
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    for prim in J['meshes'][nd['mesh']]['primitives']:
        acc = J['accessors'][prim['attributes']['POSITION']]
        c = np.array([[x, y, z, 1] for x in (acc['min'][0], acc['max'][0]) for y in (acc['min'][1], acc['max'][1]) for z in (acc['min'][2], acc['max'][2])])
        p = (W @ c.T).T[:, :3]
        lo, hi = np.minimum(lo, p.min(0)), np.maximum(hi, p.max(0))
    boxes.append((nd.get('name') or J['meshes'][nd['mesh']].get('name') or f'mesh{i}', lo, hi))
LO = np.min([x[1] for x in boxes], 0)
HI = np.max([x[2] for x in boxes], 0)
ax = {'width': 0, 'height': 1, 'length': 2}[A.axis]
k = A.metres / max(HI[ax] - LO[ax], 1e-9)
off = np.array([(LO[0] + HI[0]) / 2, LO[1], (LO[2] + HI[2]) / 2])


def lab(p):
    return [round(float(v), 3) for v in (np.asarray(p) - off) * k]


mid = A.id or slug(os.path.splitext(os.path.basename(A.glb))[0])
spec = {'id': mid, 'name': A.name or mid, 'size': {'axis': A.axis, 'metres': A.metres}, 'turn': 0}
if A.template:
    spec['template'] = A.template
skins = J.get('skins', [])
if skins:
    spec['kind'] = 'skinned'
    here = os.path.dirname(os.path.abspath(__file__))
    known = json.load(open(os.path.join(here, 'templates', 'biped.json')))['bone_map']
    names = [nodes[j].get('name', f'joint{j}') for j in skins[0]['joints']]
    spec['bone_map'] = {nm: known[nm] for nm in names if nm in known}
    spec['_unmapped'] = [nm for nm in names if nm not in known]
    spec.setdefault('template', 'biped')
    spec['parts'] = []
else:
    spec['kind'] = 'rigid'
    spec.setdefault('retopo', {'mode': 'decimate', 'faces': 8000})
    bones = [{'name': 'root', 'head': [0, 0, 0]}]
    parts = []
    used = set()
    for name, lo, hi in boxes:
        s = slug(name)
        while s in used:
            s += '_'
        used.add(s)
        L, H = lab(lo), lab(hi)
        dims = [H[i] - L[i] for i in range(3)]
        tall = dims[1] > 1.5 * max(dims[0], dims[2])
        head = [round((L[0] + H[0]) / 2, 3), H[1] if tall else round((L[1] + H[1]) / 2, 3), round((L[2] + H[2]) / 2, 3)]
        bones.append({'name': s, 'parent': 'root', 'head': head, 'swing': [[1, 0, 0], 30], '_pivot': 'guess: move to the joint, set parent'})
        parts.append({'name': s, 'bone': s, 'match': [name], 'box': [L, H]})
    spec['bones'] = bones
    spec['parts'] = parts
print(json.dumps(spec, indent=1))
print(f'{len(boxes)} meshes, {"rigged, " + str(len(skins[0]["joints"])) + " bones" if skins else "no rig"}; scale {k:.4f}', file=sys.stderr)
