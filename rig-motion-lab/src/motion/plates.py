"""Machines are made of plates: nothing on them stretches.   python3 src/motion/plates.py ids... [--out folder]   (winged.py and beast.py do it by themselves)
An AI scan of a robot is one closed skin from head to toe. With soft weights it bends like rubber: panels stretch at every joint. Here every triangle gets exactly one bone:
  label   which bone a triangle follows: its old weights have a say, and the border likes to run along grooves between panels (minimum cut, bone by bone)
  split   points on a border are doubled, weights become 1
  cap     every piece closes its own openings, dark inside, so nothing is hollow when a joint opens
  joint   a dark metal ball in the joint, as big as the opening allows"""
from motion import *; import sys
from scipy.sparse import coo_matrix, csr_matrix; from scipy.sparse.csgraph import connected_components, maximum_flow
def near(F, w):
    """pairs of triangles that share an edge: a, b, the edge's two welded points"""
    Q = w[F]; n = len(F); E = np.vstack([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]); ids = np.tile(np.arange(n), 3); S = np.sort(E, 1); o = np.lexsort((S[:, 1], S[:, 0])); S, ids = S[o], ids[o]; same = (S[1:] == S[:-1]).all(1) & (S[1:, 0] != S[1:, 1]); return ids[:-1][same], ids[1:][same], S[1:][same]
def cut(U, a, b, c, lab, k, free):
    """one step: which triangles had better change to bone k. U: cost of each bone, c: cost of a border on edge a-b"""
    idx = -np.ones(len(lab), int); idx[free] = np.arange(len(free)); n = len(free); s, t = n, n + 1; cs = U[free, lab[free]].copy(); ct = U[free, k].copy()      # cut to the sink side = keep; cost of keeping / of changing
    # pair: keep-keep c*(la != lb), keep a-change b c*(la != k), change a-keep b c*(lb != k), change-change 0
    la, lb = lab[a], lab[b]; A, B, C = c * (la != lb), c * (la != k), c * (lb != k); ia, ib = idx[a], idx[b]; R, Cc, V = [], [], []
    both = (ia >= 0) & (ib >= 0); oa = (ia >= 0) & (ib < 0); ob = (ia < 0) & (ib >= 0)
    np.add.at(cs, ia[oa], np.where(True, A, 0)[oa]); np.add.at(ct, ia[oa], C[oa]); np.add.at(cs, ib[ob], A[ob]); np.add.at(ct, ib[ob], B[ob])
    x, y, a_, b_, c_ = ia[both], ib[both], A[both], B[both], C[both]      # E = A kk + B kc + C ck + 0 cc ; 1 = change
    np.add.at(cs, x, a_ - b_ * 0 - 0); np.add.at(ct, x, c_ * 0)           # a kept: A; then b changed while a kept: B - A + C on the edge, a changed: C, b changed: -C
    np.add.at(ct, x, c_); np.add.at(cs, y, c_ * 0); np.add.at(ct, y, -c_); w = np.maximum(b_ + c_ - a_, 0); R += [x]; Cc += [y]; V += [w]
    lo = np.minimum(cs, ct); cs, ct = cs - lo, ct - lo; z = np.arange(n)
    # source side = keep : cost of changing is paid by the edge source -> i, cost of keeping by i -> sink
    R = np.concatenate(R + [np.full(n, s), z]); Cc = np.concatenate(Cc + [z, np.full(n, t)]); V = np.concatenate(V + [ct, cs]); V = np.round(V * 1000).astype(np.int32); G = csr_matrix((V, (R, Cc)), (n + 2, n + 2), dtype=np.int32); G.sum_duplicates(); f = maximum_flow(G, s, t, method='dinic').flow; res = G - f; res.data = np.maximum(res.data, 0); res.eliminate_zeros()
    from scipy.sparse.csgraph import breadth_first_order; keep = np.zeros(n + 2, bool); keep[breadth_first_order(res, s, directed=True, return_predecessors=False)] = True; out = lab.copy(); out[free[~keep[:n]]] = k; return out
def energy(U, a, b, c, lab): return U[np.arange(len(lab)), lab].sum() + (c * (lab[a] != lab[b])).sum()
def labels(m, p, smooth_=3.6, say=print):
    A, F = p['A'], p['F']; V = A['POSITION'].astype(float); _, w = np.unique(np.round(V, 4), axis=0, return_inverse=True); w = w.ravel(); nb = len(m.bones); J, W = A['JOINTS_0'].astype(int), A['WEIGHTS_0'].astype(float); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); D = np.zeros((len(V), nb)); [np.add.at(D, (np.arange(len(V)), J[:, j]), W[:, j]) for j in range(W.shape[1])]; T = D[F].mean(1)
    U = np.minimum(-np.log(T + 1e-4), 7.); a, b, E = near(F, w); X = V[F]; N = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]); ar = np.linalg.norm(N, axis=1); N /= np.maximum(ar, 1e-12)[:, None]; C = X.mean(1); P = np.zeros((w.max() + 1, 3)); P[w] = V; l = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1); l = l / max(np.median(l), 1e-9)
    ang = np.degrees(np.arccos(np.clip((N[a] * N[b]).sum(1), -1, 1))); inn = ((C[b] - C[a]) * N[a]).sum(1) > 0; c = smooth_ * np.minimum(l, 4) * np.where(inn, np.exp(-ang / 18.), .35 + .65 * np.exp(-ang / 40.)) + .03
    U = U * np.clip(ar / np.median(ar), .3, 3)[:, None]; lab = U.argmin(1); e = energy(U, a, b, c, lab); first = e
    for turn_ in range(3):
        e0 = e
        for k in np.where(T.max(0) > .05)[0]:
            free = np.where((T[:, k] > .012) & (lab != k))[0]
            if not len(free): continue
            q = cut(U, a, b, c, lab, k, free); eq = energy(U, a, b, c, q)
            if eq < e - 1e-6: lab, e = q, eq
        if e0 - e < 1e-3 * e0: break
    # crumbs go to the piece around them
    for _ in range(6):
        k = lab[a] == lab[b]; n = len(F); g = connected_components(coo_matrix((np.ones(k.sum()), (a[k], b[k])), (n, n)), False)[1]; size = np.bincount(g); best = {x: np.bincount(g[lab == x]).max() for x in np.unique(lab)}; small = np.array([size[q] < max(.25 * best[lab[i]], 60) for q, i in enumerate(np.unique(g, return_index=True)[1])]); moved = 0
        x = ~k; S_ = np.r_[g[a[x]], g[b[x]]]; L_ = np.r_[lab[b[x]], lab[a[x]]]; W_ = np.r_[l[x], l[x]]
        for q in np.where(small)[0][np.argsort(size[small])]:
            z = S_ == q
            if z.any(): lab[g == q] = np.bincount(L_[z], W_[z]).argmax(); moved += 1
        if not moved: break
    return lab, w, (a, b), P
DARK = (.012, .012, .014)
LIMB = ('arm', 'forearm', 'thigh', 'shin')
def loops(nx):
    out = []
    while nx:
        L = [next(iter(nx))]; seen = {L[0]: 0}
        while nx.get(L[-1]):
            q = nx[L[-1]].pop(); nx.pop(L[-1]) if not nx[L[-1]] else None
            if q in seen: out.append(L[seen[q]:]); [seen.pop(x) for x in L[seen[q] + 1:]]; L = L[:seen[q] + 1]; continue
            seen[q] = len(L); L.append(q)
        nx.pop(L[-1], None)
    return [x for x in out if len(x) > 2]
def plates(m, say=print, ball=True):
    """every scanned skin of the model (the ones with soft weights) into rigid plates"""
    done = {}; H = max(float(np.ptp(q['A']['POSITION'][:, 1])) for q in m.P if len(q['F'])); up = lambda x: m.J['nodes'][m.par[m.node(x)]].get('name')
    for p in list(m.P):
        if not len(p['F']) or 'JOINTS_0' not in p['A']: continue
        L0 = p['A']['JOINTS_0'][np.arange(len(p['A']['POSITION'])), p['A']['WEIGHTS_0'].argmax(1)]; whole = p['A']['WEIGHTS_0'].max(1) > .995; mixed = np.ptp(L0[p['F']], axis=1) > 0
        if whole[np.unique(p['F'])].all() and not mixed.any(): continue
        if 'COLOR_0' in p['A'] and whole.mean() > .9:      # built parts: only their few shared points are parted
            l = np.array([np.bincount(x).argmax() for x in L0[p['F']]]); uq, iv = np.unique(p['F'].astype(np.int64) * 256 + l[:, None], return_inverse=True); p['A'] = {k: x[uq // 256] for k, x in p['A'].items()}; p['F'] = iv.reshape(-1, 3); J = np.zeros((len(uq), 4), np.uint16); J[:, 0] = uq % 256; W = np.zeros((len(uq), 4), np.float32); W[:, 0] = 1; p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J, W; continue
        lab, w, (a, b), P = labels(m, p, say=say); F = p['F']; key = F.astype(np.int64) * 256 + lab[:, None]; uq, iv = np.unique(key, return_inverse=True); v = uq // 256; bl = uq % 256; p['A'] = {k: x[v] for k, x in p['A'].items()}; p['F'] = iv.reshape(-1, 3); J = np.zeros((len(v), 4), np.uint16); J[:, 0] = bl; W = np.zeros((len(v), 4), np.float32); W[:, 0] = 1; p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J, W
        Q = w[F]; own = {}
        for (x, y, z), l in zip(Q.tolist(), lab.tolist()):
            for e in ((x, y), (y, z), (z, x)): own.setdefault(e, l)
        ring = {}
        for l in np.unique(lab):
            nx = {}
            for (x, y), o in own.items():
                t = own.get((y, x))
                if o == l and t is not None and t != l: nx.setdefault(x, []).append(y); ring.setdefault(tuple(sorted((int(l), int(t)))), set()).update((x, y))
            tri = lab == l; X_ = P[Q[tri]]; ar = np.linalg.norm(np.cross(X_[:, 1] - X_[:, 0], X_[:, 2] - X_[:, 0]), axis=1); mid = (X_.mean(1) * ar[:, None]).sum(0) / ar.sum()
            for L in loops(nx):
                X = P[L]; n_ = len(X); c = X.mean(0); rr = float(np.median(np.linalg.norm(X - c, axis=1)))
                if n_ == 3 or rr < .004 * H: m.add(np.vstack([X, c]), [[n_, (i + 1) % n_, i] for i in range(n_)], bone=m.bones[l], color=DARK, rough=.9, metal=1., wear=0, angle=180); continue
                # a socket that goes into the piece (nothing sticks out when the joint opens), its inner ring with a third of the points
                d = mid - c; ln = np.linalg.norm(d); d = d / max(ln, 1e-9) * min(.75 * rr, .7 * ln); k_ = max(5, min(n_ // 4, 24)); at = [int(round(q * n_ / k_)) for q in range(k_)]; r1 = c + (X[at] - c) * .6 + d * .75; f = [[n_ + k_, n_ + (q + 1) % k_, n_ + q] for q in range(k_)]
                for q in range(k_):
                    i0, i1 = at[q], at[q + 1] if q + 1 < k_ else n_; h = (i0 + i1) // 2; f += [[n_ + q, (i + 1) % n_, i] for i in range(i0, h)] + [[n_ + (q + 1) % k_, (i + 1) % n_, i] for i in range(h, i1)] + [[n_ + q, n_ + (q + 1) % k_, h % n_]]
                m.add(np.vstack([X, r1, c + d]), f, bone=m.bones[l], color=DARK, rough=.9, metal=1., wear=0, angle=180)
        if ball:
            balls = {}
            for (x, y), s in ring.items():
                x, y = m.bones[x], m.bones[y]; kid = y if up(y) == x else x if up(x) == y else None
                if kid is None or len(s) < 12: continue
                X = P[list(s)]; c = X.mean(0); pv = m.W[m.node(kid)][:3, 3]; q = np.linalg.svd(X - c, full_matrices=False); e = np.abs((X - c) @ q[2][1]); r = .62 * float(np.percentile(e, 70)); d = np.linalg.norm(pv - c); r = min(r, .055 * H)
                if r < .006 * H: continue
                done[kid] = round(r, 3); z = c if d > r else (c + pv) / 2; balls[kid] = (z, r); sphere(m, z, r, kid)
            for k, (z, r) in balls.items():      # the inner frame: a rod through each limb, seen when its joints open
                u = up(k)
                if u in balls and u.split('.')[0] in LIMB: y, q = balls[u]; rr = .62 * min(r, q); dd = unit(z - y); np.linalg.norm(z - y) > 2 * rr and m.cyl(y, z, rr, segs=12, bev=0, bone=u, color=(.05, .05, .055), rough=.35, metal=.85, wear=.1)
    say('  plates: balls', done); return m
def sphere(m, c, r, bone, n=14):
    V = [[0, r, 0]] + [[r * np.sin(np.pi * i / (n // 2)) * np.cos(2 * np.pi * j / n), r * np.cos(np.pi * i / (n // 2)), r * np.sin(np.pi * i / (n // 2)) * np.sin(2 * np.pi * j / n)] for i in range(1, n // 2) for j in range(n)] + [[0, -r, 0]]; k = lambda i, j: 1 + (i - 1) * n + j % n; h = n // 2; F = [[0, k(1, j + 1), k(1, j)] for j in range(n)] + [f for i in range(1, h - 1) for j in range(n) for f in ([k(i, j), k(i, j + 1), k(i + 1, j)], [k(i, j + 1), k(i + 1, j + 1), k(i + 1, j)])] + [[len(V) - 1, k(h - 1, j), k(h - 1, j + 1)] for j in range(n)]
    m.add(np.array(V) + c, F, bone=bone, color=(.09, .09, .1), rough=.3, metal=.9, wear=.15)
if __name__ == '__main__':
    av = sys.argv[1:]; out = av[av.index('--out') + 1] if '--out' in av else None
    for i in [x for x in av if x not in ('--out', out)]: m = Anim(i, base='80d7b8e'); print(i); plates(m); m.save(out)
