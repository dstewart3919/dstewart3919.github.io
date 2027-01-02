"""Test help: turn a GLB into an absurdly dense one (like raw AI output): split every triangle until --tris is passed, add bumps and scan noise.
    python3 src/reduce/make_dense.py in.glb out.glb --tris 2000000"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from big import *
def main(a, b, tris):
    G = Glb(a); W = G.world(); P = [(p, W[i]) for i, n in enumerate(G.J['nodes']) if 'mesh' in n for p in G.J['meshes'][n['mesh']]['primitives']]; n0 = sum(G.J['accessors'][p['indices']]['count'] // 3 for p, _ in P)
    for p, M in P:
        F = G.raw(p['indices']).astype(np.int64).reshape(-1, 3); A = {k: np.asarray(G.val(p['attributes'][k]), np.float64) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0') if k in p['attributes']}; n = n0
        while n < tris:
            e = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, inv = np.unique(e[:, 0] * len(A['POSITION']) + e[:, 1], return_inverse=True); c = len(A['POSITION']); i, j = u // c, u % c; m = inv.reshape(3, -1) + c; A = {k: np.vstack([x, (x[i] + x[j]) / 2]) for k, x in A.items()}; a_, b_, c_ = F.T; x, y, z = m; F = np.vstack([np.stack(q, 1) for q in ((a_, x, z), (x, b_, y), (z, y, c_), (x, y, z))]); n *= 4
        V = A['POSITION'] ; S = np.ptp(V, 0).max(); _, w = np.unique(np.round(V / S * 1e6).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); N = np.stack([np.bincount(w, A['NORMAL'][:, k]) for k in range(3)], 1); N = unit(N)[w]; r = np.random.RandomState(3); h = np.zeros(len(V))
        for f, amp in ((14, .0025), (45, .0012), (140, .0005)): d = r.normal(size=(3, 3)); d = unit(d) * f / S * 2 * np.pi; h += amp * S * np.sin(V @ d[0] + 1) * np.sin(V @ d[1]) * np.sin(V @ d[2] + 2)
        h += r.normal(size=w.max() + 1)[w] * S * 2e-5; V = V + N * h[:, None]; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N2 = unit(np.stack([np.bincount(w[F].ravel(), np.repeat(fn[:, k], 3), w.max() + 1) for k in range(3)], 1))[w]; q = p['attributes']; p['attributes'] = {}
        for k, x in (('POSITION', V), ('NORMAL', N2), ('TEXCOORD_0', A.get('TEXCOORD_0'))):
            if x is None: continue
            x = x.astype(np.float32); G.J['accessors'].append(dict(componentType=5126, count=len(x), type='VEC3' if x.shape[1] == 3 else 'VEC2', **({'min': x.min(0).tolist(), 'max': x.max(0).tolist()} if k == 'POSITION' else {}))); G.new[len(G.J['accessors']) - 1] = x; p['attributes'][k] = len(G.J['accessors']) - 1
        G.J['accessors'].append(dict(componentType=5125, count=F.size, type='SCALAR')); G.new[len(G.J['accessors']) - 1] = F.reshape(-1, 1).astype(np.uint32); p['indices'] = len(G.J['accessors']) - 1; print(len(F), 'triangles')
    G.write(b, {})
if __name__ == '__main__': main(sys.argv[1], sys.argv[2], int(sys.argv[sys.argv.index('--tris') + 1]) if '--tris' in sys.argv else 2000000)
