"""Work out which way a Tripo model faces, from its outline against the reference views. numpy + OpenCV, no Blender.

    python3 src/tripo/facing.py tripo.glb --front front.png --side side.png
    (pipeline.py runs it when the spec says "turn": "auto")

The model is turned 0, 90, 180 and 270 degrees about up; for each turn its front and side outlines are drawn straight
from the GLB's triangles and scored against the references (score_sheet.score_masks). The side reference must show
the model's left side with its front on the LEFT of the picture, the way the previews do; then the side view also
tells front from back (a front view alone cannot: front and back outlines are mirror images).
Prints the best turn in degrees, the "turn" bl_tripo.py takes.
"""
import sys, os, json, struct, math, argparse
import numpy as np, cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import score_sheet  # noqa: E402


def glb_triangles(path, limit=120000):
    b = open(path, 'rb').read()
    n = struct.unpack_from('<I', b, 12)[0]
    J = json.loads(b[20:20 + n])
    o = 20 + n
    BIN = b[o + 8:o + 8 + struct.unpack_from('<I', b, o)[0]]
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

    def acc(i):
        a = J['accessors'][i]
        bv = J['bufferViews'][a['bufferView']]
        dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}[a['componentType']]
        k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        st = bv.get('byteStride', 0)
        isz = np.dtype(dt).itemsize
        if st and st != k * isz:
            raw = np.frombuffer(BIN, np.uint8, a['count'] * st, off).reshape(a['count'], st)[:, :k * isz].copy()
            return raw.view(dt).reshape(a['count'], k)
        return np.frombuffer(BIN, dt, a['count'] * k, off).reshape(a['count'], k)

    tris = []
    for i, nd in enumerate(nodes):
        if 'mesh' not in nd or '__lod' in (nd.get('name') or ''):
            continue
        W = world(i) if 'skin' not in nd else np.eye(4)
        for prim in J['meshes'][nd['mesh']]['primitives']:
            if prim.get('mode', 4) != 4:
                continue
            P = acc(prim['attributes']['POSITION']).astype(np.float64)
            P = (W @ np.c_[P, np.ones(len(P))].T).T[:, :3]
            I = acc(prim['indices']).ravel() if 'indices' in prim else np.arange(len(P))
            tris.append(P[I.reshape(-1, 3)])
    T = np.concatenate(tris)
    if len(T) > limit:
        T = T[np.random.default_rng(0).choice(len(T), limit, replace=False)]
    return T


def outline(T, turn, view, H=400):
    """Outline of triangles T (n, 3, 3), turned `turn` degrees about +Y, seen from the front or the left side."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    x = T[..., 0] * c + T[..., 2] * s
    z = -T[..., 0] * s + T[..., 2] * c
    y = T[..., 1]
    u = x if view == 'front' else -z          # side: front (+z) on the left
    lo_u, hi_u, lo_y, hi_y = u.min(), u.max(), y.min(), y.max()
    k = (H - 20) / max(hi_y - lo_y, 1e-9)
    Wd = int((hi_u - lo_u) * k) + 20
    pts = np.stack([(u - lo_u) * k + 10, (hi_y - y) * k + 10], -1).round().astype(np.int32)
    m = np.zeros((H, max(Wd, 20)), np.uint8)
    for t in pts:   # one call per triangle: fillPoly on many at once cancels where they overlap
        cv2.fillConvexPoly(m, t, 1)
    return m


def best_turn(glb, refs):
    T = glb_triangles(glb)
    ref = {v: score_sheet.ref_mask(p) for v, p in refs.items() if v in ('front', 'side') and p and os.path.exists(p)}
    if not ref:
        return None, {}
    res = {}
    for turn in (0, 90, 180, 270):
        sc = [score_sheet.score_masks(outline(T, turn, v), m, allow_mirror=(v == 'front'))['score'] for v, m in ref.items()]
        res[turn] = round(float(np.mean(sc)), 3)
    return max(res, key=res.get), res


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('glb')
    ap.add_argument('--front')
    ap.add_argument('--side')
    A = ap.parse_args()
    t, r = best_turn(A.glb, {'front': A.front, 'side': A.side})
    print(json.dumps({'turn': t, 'scores': r}))
