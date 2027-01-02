"""Arms that grew together with the body they hang beside (one-piece meshes): points of the trunk that follow an arm are given back to the trunk, what still bridges the two is cut,
old cuts across the trunk are sewn up again.   reskin(body) -> counts.   Run before the clips are made."""
from motion import *
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def reskin(b, arm=1.12, armpit=.07, blend=.05, say=print, sides='LR', zr=.01, back=.7):
    """arm: how much wider than its outer half an arm may be towards the trunk; armpit: metres below the shoulder joint where the arm leaves the trunk (for a 1.8 m figure)"""
    m = b.m; P = m.P; off = np.cumsum([0] + [len(p['A']['POSITION']) for p in P]); V = np.vstack([p['A']['POSITION'] for p in P]).astype(float); H = np.ptp(V[:, 1]); u = H / 1.8; n = len(V); nb = len(m.bones)
    J, W = np.vstack([p['A']['JOINTS_0'] for p in P]).astype(int), np.vstack([p['A']['WEIGHTS_0'] for p in P]).astype(float); D = np.zeros((n, nb)); np.add.at(D, (np.arange(n)[:, None], J), W); D /= np.maximum(D.sum(1, keepdims=True), 1e-9)
    F = np.vstack([p['F'].astype(int) + o for p, o in zip(P, off)]); mat = np.concatenate([np.full(len(p['F']), i) for i, p in enumerate(P)]); _, w = np.unique(np.round(V / H * 2e5).astype(np.int64), axis=0, return_inverse=True); w = w.ravel(); N = w.max() + 1
    idx = lambda k: m.bones.index(b.b[k]); moved = np.zeros(n, bool); isarm = np.zeros(n, bool); xc = b.p('hips')[0]
    sp = [k for k in ('hips', 'spine0', 'spine', 'chest') if b.has(k)]; ys = np.array([b.p(k)[1] for k in sp]); mids = np.r_[(ys[:-1] + ys[1:]) / 2 + .02 * u]
    # trunk weights by height: each bone from the middle below to the middle above it, soft
    st = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); T = np.zeros((n, nb)); up = [np.ones(n)] + [st((V[:, 1] - c) / (.12 * u) + .5) for c in mids] + [np.zeros(n)]
    for i, k in enumerate(sp): T[:, idx(k)] = up[i] - up[i + 1]
    for s, sg in (('L', 1.), ('R', -1.)):
        if s not in sides: isarm |= D[:, [idx(f'{k}.{s}') for k in ('arm', 'fore', 'hand')]].sum(1) > .35; continue
        a = D[:, [idx(f'{k}.{s}') for k in ('arm', 'fore', 'hand')]].sum(1); lab = a > .35; L = [b.p(f'{k}.{s}') for k in ('arm', 'fore', 'hand')]; L.append(L[-1] + (L[-1] - L[-2]) * .6); best = np.full(n, 9e9); rel = np.zeros((n, 3)); tt = np.zeros(n)
        for i, (p, q) in enumerate(zip(L, L[1:])):
            e = q - p; t = np.clip(((V - p) @ e) / (e @ e), 0, 1); r = V - p - t[:, None] * e; d = np.linalg.norm(r, axis=1); k = d < best; best[k] = d[k]; rel[k] = r[k]; tt[k] = i + t[k]
        lat = rel[:, 0] * sg; bins = np.round(tt * 8).astype(int); R_ = np.zeros(33); zlo, zhi = np.zeros(33), np.zeros(33); core = lab & (lat > 0)
        for q in range(33):
            k = core & (np.abs(bins - q) <= 1)
            if k.sum() > 8: R_[q] = np.quantile(lat[k], .97); k2 = k & (lat > .25 * R_[q]); zlo[q], zhi[q] = (np.quantile(rel[k2, 2], .03), np.quantile(rel[k2, 2], .97)) if k2.sum() > 8 else (-R_[q], R_[q])
        r0 = R_[bins]; out = (lat < -arm * r0) | (rel[:, 2] < zlo[bins] * 1.25 - zr * u) | (rel[:, 2] > zhi[bins] * 1.25 + zr * u); low = V[:, 1] < L[0][1] - armpit * u; go = lab & out & low & (tt < 1.9) & (lat < 0); moved |= go; isarm |= lab & ~go
        # and the other way: points inside the sleeve that follow the trunk
        inn = ~lab & low & (tt > .25) & (tt < 1.95) & (lat > -back * r0) & (lat < 1.3 * r0) & (rel[:, 2] > zlo[bins] * 1.1 - .005 * u) & (rel[:, 2] < zhi[bins] * 1.1 + .005 * u); f = st((tt - 1) / .3 + .5); D[inn] = 0; D[inn, idx('arm.' + s)] = 1 - f[inn]; D[inn, idx('fore.' + s)] = f[inn]; moved |= inn; isarm |= inn; lab = lab | inn
        # above the armpit the arm's pull fades towards the chest
        D[go] = T[go]; k = ~low & lab & (lat < -arm * r0); f = np.clip((-lat[k] - arm * r0[k]) / (blend * u), 0, 1)[:, None]; D[k] = D[k] * (1 - f) + T[k] * f
        # trunk points keep no share of the arm below the armpit
        ar = [idx(f'{x}.{s}') for x in ('arm', 'fore', 'hand')]; k = low & ~lab; D[np.ix_(k, ar)] = 0
    D /= np.maximum(D.sum(1, keepdims=True), 1e-9)
    # one place, one weight; then soft along the skin, arm and trunk apart
    M = np.zeros((N, nb)); np.add.at(M, w, D); cnt = np.bincount(w, minlength=N)[:, None]; M /= cnt; A = np.zeros(N, bool); A[w[isarm]] = True; mv = np.zeros(N, bool); mv[w[moved]] = True; y = np.zeros(N); y[w] = V[:, 1]; Fw = w[F]
    lowf = np.zeros(N, bool); lim = min(b.p('arm.L')[1], b.p('arm.R')[1]) - armpit * u; lowf = y < lim; cut = (A[Fw].any(1) & ~A[Fw].all(1)) & lowf[Fw].all(1); cut &= mv[Fw].any(1) | (len(sides) == 2)
    def sizes(f): l = connected_components(coo_matrix((np.ones(2 * len(f)), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (N, N)), False)[1]; return np.bincount(l[f[:, 0]], minlength=N)[l]
    s0 = sizes(Fw); s1 = sizes(Fw[~cut]); cut |= (s1[Fw[:, 0]] < 400) & (s0[Fw[:, 0]] > 2 * s1[Fw[:, 0]])      # crumbs of the bridge
    E = np.vstack([Fw[~cut][:, [0, 1]], Fw[~cut][:, [1, 2]], Fw[~cut][:, [2, 0]]]); G = coo_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (N, N)).tocsr(); G.data[:] = 1; dg = np.maximum(np.asarray(G.sum(1)).ravel(), 1)[:, None]
    near = mv.copy()
    for _ in range(4): near |= (G @ near.astype(float)) > 0
    for _ in range(6): M[near] = (.5 * M + .5 * (G @ M) / dg)[near]
    F2, mat2 = F[~cut], mat[~cut]; new, nm = sew(V, w, F2, mat2, N, A, near | lowf, lim, P, off); say(f'  reskin: {int(moved.sum())} points back to the trunk, {int(cut.sum())} bridging triangles cut, {len(new)} sewn in')
    D = M[w]; o = np.argsort(-D, 1)[:, :4]; W = np.take_along_axis(D, o, 1); W[W < .02] = 0; q = W.sum(1) < 1e-6; W[q, 0] = 1; W /= W.sum(1, keepdims=True); o = np.where(W > 0, o, 0)
    for i, p in enumerate(P):
        k = slice(off[i], off[i + 1]); p['A']['JOINTS_0'] = o[k].astype(p['A']['JOINTS_0'].dtype); p['A']['WEIGHTS_0'] = W[k].astype(np.float32); f = F2[mat2 == i] - off[i]; g = new[nm == i] - off[i] if len(new) else np.zeros((0, 3), int); p['F'] = np.vstack([f, g]).astype(p['F'].dtype); uv = p['A'].get('TEXCOORD_0')
        if len(g) and uv is not None:                       # a patch across two islands of the texture takes its colour from one corner
            e = np.linalg.norm(uv[g] - uv[g][:, [1, 2, 0]], axis=2).max(1); z = np.linalg.norm(p['A']['POSITION'][g] - p['A']['POSITION'][g][:, [1, 2, 0]], axis=2).max(1); far = e > 1.2 * z / u
            if far.any():
                q = g[far]; base = len(p['A']['POSITION']); ids = q.ravel()
                for a in p['A']: p['A'][a] = np.concatenate([p['A'][a], p['A'][a][ids]])
                p['A']['TEXCOORD_0'][base:] = np.repeat(uv[q[:, 0]], 3, 0) + np.tile([[0, 0], [1e-3, 0], [0, 1e-3]], (len(q), 1)); p['F'] = np.vstack([f, g[~far], np.arange(base, base + len(ids)).reshape(-1, 3)]).astype(p['F'].dtype)
    m._lab() if hasattr(m, '_lab') else None; return int(moved.sum())
def sew(V, w, F, mat, N, A, where, lim, P, off):
    """closes the openings of trunk and arms: always the ear with the shortest new edge"""
    Q = w[F]; E = np.vstack([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]); C = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); M = np.tile(mat, 3); has = set(map(tuple, E.tolist())); nx = {}
    for (a, b), (ca, cb), q in zip(E.tolist(), C.tolist(), M.tolist()):
        if a != b and (b, a) not in has and where[a] and where[b]: nx.setdefault(b, []).append((a, cb, q))
    new, nm = [], []; same = {}
    for v in range(len(w)): same.setdefault(w[v], []).append(v)
    mi = np.searchsorted(off, np.arange(len(w)), 'right') - 1
    while nx:
        s0 = next(iter(nx)); path = []; v = s0; at = {}
        while v in nx and v not in at and len(path) < 900: at[v] = len(path); a, c, q = nx[v].pop(); nx.pop(v) if not nx[v] else None; path.append((c, q)); v = a
        if v not in at: continue
        path = path[at[v]:]
        if len(path) < 3 or len(path) > 600: continue
        X = V[[c for c, _ in path]]; q = np.bincount([x for _, x in path]).argmax(); ids = [next((z for z in same[w[c]] if mi[z] == q), c) for c, _ in path]
        if any(mi[i] != q for i in ids): continue
        arm = A[w[ids]] & (X[:, 1] < lim); parts = [np.where(arm)[0].tolist(), np.where(~arm)[0].tolist()] if arm.any() and not arm.all() else [list(range(len(path)))]      # an opening that runs over arm and trunk is closed on each side by itself: no web between them
        for L in parts:
            while len(L) > 2:
                x = X[L]; d = np.linalg.norm(np.roll(x, 1, 0) - np.roll(x, -1, 0), axis=1); e1, e2 = x - np.roll(x, 1, 0), np.roll(x, -1, 0) - x; cs = (e1 * e2).sum(1) / np.maximum(np.linalg.norm(e1, axis=1) * np.linalg.norm(e2, axis=1), 1e-12); i = int((d + np.where(cs > .98, 9., 0)).argmin()); new.append((ids[L[i - 1]], ids[L[i]], ids[L[(i + 1) % len(L)]])); nm.append(q); L.pop(i)
    return np.array(new, int).reshape(-1, 3), np.array(nm, int)
if __name__ == '__main__':
    for i in sys.argv[1:]: m = Anim(i, base=None); print(i); reskin(Body(m)); m.save('/tmp/f/w/rs')
