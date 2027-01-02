"""Does the skin tear or stretch?   python3 src/motion/skin_check.py [ids...] [--clips]
check.py looks at bones and feet; this looks at the skin itself, in every clip, with the page's own bending. A triangle counts as stretched when an edge is more than 2.5 times as long as in the sculpt and longer than 2 % of the model.
Robots must have none (plates.py). Flesh may have a few at an armpit in the widest poses: more than 1.2 % of the triangles in a clip is wrong (exit code 1). Run it on the finished files, after finish.mjs."""
import sys; from motion import *; import check, tpose; from scipy.spatial.transform import Rotation as Ro
def soft(M, X, J, w, k):
    if k <= 0: return M
    Q = Ro.from_matrix(X[:, :3, :3] / np.linalg.norm(X[:, :3, :3], axis=1)[:, None]).as_quat(); ts = X[:, :3, 3]; dual = .5 * mul(np.concatenate([ts, np.zeros((len(ts), 1))], 1), Q); q = Q[J]; e = dual[J]; sg = np.where((q * q[:, :1]).sum(-1) < 0, -1., 1.) * w; r = (q * sg[..., None]).sum(1); d = (e * sg[..., None]).sum(1); l = np.linalg.norm(r, axis=1, keepdims=True); r /= l; d /= l; d -= r * (r * d).sum(1, keepdims=True); B = np.tile(np.eye(4), (len(r), 1, 1)); B[:, :3, :3] = Ro.from_quat(r).as_matrix(); B[:, :3, 3] = 2 * mul(d, inv(r))[:, :3]; return M * (1 - k) + B * k
def measure(i, base=None, frames=8):
    """{clip: (most stretched triangles in one picture, where)}, triangles"""
    m = Anim(i, base=base); m.S and tpose.settle(m); sk = m.J['skins'][0]; a_ = m.J['accessors'][sk['inverseBindMatrices']]; IB = np.asarray(a_['_new'] if '_new' in a_ else m.acc(sk['inverseBindMatrices'], raw=True), float).reshape(-1, 4, 4).transpose(0, 2, 1); k = (sk.get('extras') or {}).get('soft', 0.) or 0.; sc = [np.linalg.norm(m.W[m.node(b)][:3, :3], axis=0) for b in m.bones]; out = {}
    G = []
    for p in m.P:
        if len(p['F']) and 'JOINTS_0' in p['A']: A = p['A']; w = A['WEIGHTS_0'].astype(float); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); V = A['POSITION'].astype(float); F = p['F']; G.append((A['JOINTS_0'].astype(int), w, V, F, np.linalg.norm(V[F] - V[np.roll(F, -1, 1)], axis=2)))
    H = max(float(np.ptp(g[2][np.unique(g[3]), 1])) for g in G); n = sum(len(g[3]) for g in G)
    for a in m.J['animations']:
        if a['name'] in ('Display', 'Style Pose'): continue
        ts, P, W = check.fk(m, a); worst = 0; at = ''
        for f in np.linspace(0, len(ts) - 1, frames).astype(int):
            X = np.tile(np.eye(4), (len(m.bones), 1, 1))
            for q, b in enumerate(m.bones): X[q, :3, :3] = Ro.from_quat(W[b][f]).as_matrix() * sc[q]; X[q, :3, 3] = P[b][f]
            X = X @ IB; bad = 0; wh = {}
            for J, w, V, F, E0 in G:
                M = soft(np.einsum('ni,nijk->njk', w, X[J]), X, J, w, k); Q = np.einsum('nij,nj->ni', M[:, :3, :3], V) + M[:, :3, 3]; E = np.linalg.norm(Q[F] - Q[np.roll(F, -1, 1)], axis=2); z = np.where(((E > 2.5 * E0 + .004 * H) & (E > .02 * H)).any(1))[0]; bad += len(z)
                for t in z: b = m.bones[J[F[t, 0], w[F[t, 0]].argmax()]]; wh[b] = wh.get(b, 0) + 1
            if bad > worst: worst, at = bad, max(wh, key=wh.get)
        out[a['name']] = (worst, at)
    return out, n
if __name__ == '__main__':
    import cast, beast, winged; av = sys.argv[1:]; ids = [x for x in av if not x.startswith('--')] or sorted({*cast.CAST, *beast.CAST}); wrong = 0
    for i in ids:
        r, n = measure(i); w = max(r, key=lambda c: r[c][0]); rigid = i.startswith(tpose.HARD + tpose.STEEL); lim = 0 if rigid else .012 * n; bad = r[w][0] > lim; wrong += bad; print(f"{i:32s} {n:6d} triangles, {len(r):2d} clips, worst {r[w][0]:4d}{' in ' + w + ' at ' + r[w][1] if r[w][0] else ''}{'   TORN' if bad else ''}")
        if '--clips' in av: [print(f'    {c:16s} {v[0]:5d} {v[1]}') for c, v in r.items() if v[0]]
    print('wrong:', wrong); sys.exit(bool(wrong))
