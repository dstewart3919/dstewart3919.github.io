"""A mesh's fine shape moved into a normal map with a layout of its own (TEXCOORD_1), so its triangles only carry the outline. For meshes whose own texture
layout can't take a baked map (both sides share a picture, tiles repeat, or there is none). The texture itself is untouched: material.extras.bump {texture}."""
import sys, os, io, json, subprocess, tempfile, contextlib, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
from reduce import run, dress
def bake(V, N, F, v, n, u, i, w, h, C=None, cage=0, ao=0):
    """the normal map, or with C (vertex paint, four numbers a corner) the paint, for the light mesh v, n, u, i"""
    blob = []; o = 0
    def put(x, dt):
        nonlocal o; b = np.ascontiguousarray(x, dt).tobytes(); q = [o, len(b) // np.dtype(dt).itemsize]; b += b'\0' * (-len(b) % 4); blob.append(b); o += len(b); return q
    J = dict(cage=cage, ao=ao, kind='paint' if C is not None else 'bump', w=w, h=h, V=put(V, np.float32), **(dict(C=put(C, np.float32)) if C is not None else dict(N=put(N, np.float32))), I=put(F, np.uint32), v=put(v, np.float32), n=put(n, np.float32), u=put(u, np.float32), i=put(i, np.uint32))
    with tempfile.TemporaryDirectory() as d:
        J.update(bin=d + '/b', out=d + '/o'); open(d + '/b', 'wb').write(b''.join(blob)); json.dump(J, open(d + '/j', 'w')); r = subprocess.run(['node', '--stack-size=4000', os.path.join(HERE, 'core.mjs'), d + '/j'], capture_output=True, text=True); assert not r.returncode, r.stderr[-800:]
        if C is not None: return np.fromfile(d + '/o', np.uint8).reshape(h, w, 4), json.load(open(d + '/o.json'))['off']
        return np.fromfile(d + '/o', np.uint8).reshape(h, w, 3), json.load(open(d + '/o.json'))['steep']
def settle(V, N, F):
    """shading directions that lean far away from the light mesh's faces follow the faces instead"""
    f = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); f /= np.maximum(np.linalg.norm(f, axis=1, keepdims=True), 1e-20); bad = np.zeros(len(V), bool)
    for k in range(3): bad[F[:, k][(f * N[F[:, k]]).sum(1) < .45]] = 1
    _, q = np.unique(V.round(6), axis=0, return_inverse=True); q = q.ravel(); lean = np.zeros(q.max() + 1, bool); lean[q[bad]] = 1; S = np.zeros((q.max() + 1, 3))
    for k in range(3):
        a, b = V[F[:, (k + 1) % 3]] - V[F[:, k]], V[F[:, (k + 2) % 3]] - V[F[:, k]]; w = np.arccos(np.clip((a * b).sum(1) / np.maximum(np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1), 1e-20), -1, 1)); np.add.at(S, q[F[:, k]], f * w[:, None])
    l = np.linalg.norm(S, axis=1, keepdims=True); out = N.copy(); m = lean[q] & (l[q, 0] > 1e-6); out[m] = (S / np.maximum(l, 1e-20))[q[m]]; return out.astype(np.float32)
def light(J, p, dim, tol=.0010, size=1024, rough=.6, poses=None, gain=.8, bent=(.5, 58., 100.), paint=True, tear=.002):
    """makes mesh p light in place; returns (from, to) or None when it isn't worth a picture"""
    import xatlas; from PIL import Image; A, F0 = p['A'], p['F']; (F, rep), = run([(A, F0)], dim, tol, poses=[poses] if poses is not None else None, rough=[rough], waive=[True], bent=bent, tear=tear)
    c = A.get('COLOR_0'); tries = []
    if paint and c is not None and len(F) > 6000 and 'paint' not in J['materials'][p['mat']].get('extras', {}):              # is it the vertex paint that holds the triangles? then that goes into a picture too
        (F2, rep2), = run([({k: v for k, v in A.items() if k != 'COLOR_0'}, F0)], dim, tol, poses=[poses] if poses is not None else None, rough=[rough], waive=[True], bent=bent, tear=tear)
        if os.environ.get("BUMPLOG"): print("paint out would give", len(F2), "against", len(F), "of", len(F0), file=sys.stderr)
        if len(F2) < .82 * len(F) and len(F) - len(F2) > 2500: tries.append((F2, rep2, c if c.shape[1] == 4 else np.hstack([c, np.ones((len(c), 1))])))
    tries.append((F, rep, None)); D = A; webp = lambda im, **k: (lambda q: (im.save(q, 'WEBP', method=6, **k), q.getvalue())[1])(io.BytesIO())
    def tex(b): J.setdefault('images', []).append(dict(mimeType='image/webp', _new=b)); J.setdefault('textures', []).append(dict(extensions={'EXT_texture_webp': dict(source=len(J['images']) - 1)})); return len(J['textures']) - 1
    for F, rep, col in tries:
        if len(F) > gain * len(F0): return None
        A = dress(D, rep); u, G = np.unique(F, return_inverse=True); G = G.reshape(-1, 3); V = A['POSITION'][u].astype(np.float32); N = settle(V, A['NORMAL'][u].astype(np.float32), G); cage = 3 * tol * dim; at = xatlas.Atlas(); at.add_mesh(V, G.astype(np.uint32), N); co, po = xatlas.ChartOptions(), xatlas.PackOptions(); co.max_iterations = 2; po.resolution = size; po.padding = 3; po.bilinear = True
        with contextlib.redirect_stdout(io.StringIO()): at.generate(co, po)
        if at.atlas_count != 1: continue
        vm, I, U = at[0]; w, h = at.width, at.height; n = N[vm]; k = size / max(w, h); small = lambda x: x.resize((round(w * k), round(h * k)), Image.LANCZOS) if k < 1 else x; off = 0
        if col is not None:
            im, off = bake(D['POSITION'], None, F0, V[vm], n, U, I, w, h, col, cage=cage)
            if os.environ.get("BUMPLOG"): print("paint off", round(off, 4), len(F), file=sys.stderr)
            if off > .015: continue                                    # the picture shows another layer's colour somewhere: the paint stays in the corners
            pic = webp(small(Image.fromarray(im, 'RGBA')), quality=86, alpha_quality=60)
        im, steep = bake(D['POSITION'], D['NORMAL'], F0, V[vm], n, U, I, w, h, cage=cage, ao=.02 * dim); q = webp(small(Image.fromarray(im)), quality=88); break
    else: return None
    p['A'] = {k: v[u][vm] for k, v in A.items()}; p['A']['NORMAL'] = n; p['A']['TEXCOORD_1'] = U.astype(np.float32); p['T'] = {**p['T'], 'TEXCOORD_1': (5126, False), 'NORMAL': (5126, False)}; p['F'] = I.astype(np.int64)
    M = json.loads(json.dumps(J['materials'][p['mat']])); M.setdefault('extras', {})['bump'] = dict(texture=tex(q), ao=1)
    if col is not None: M['extras']['paint'] = dict(texture=tex(pic), uv=1); p['A'].pop('COLOR_0'); p['T'] = {k: v for k, v in p['T'].items() if k != 'COLOR_0'}
    J['materials'].append(M); p['mat'] = len(J['materials']) - 1; return len(F0), len(F), len(vm), len(q) // 1024, round(steep, 3), len(pic) // 1024 if col is not None else 0, round(off, 4)
