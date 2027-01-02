"""Wings as real machines: a shoulder, and every feather on a joint of its own (hidden cut, dark covers, a hub over it), so a wing can fold, fan out, sweep back and beat.
   rig(m)            cuts the feathers of the winged mechs loose and gives each a bone: wing.L, feather1.L ... ; shoulder cannons: cannon.L / .R
   Wings(b).pose(n, fan, lift, sweep, pitch)       turns for all wing bones from four curves:
       fan   -1 folded, 0 as sculpted, 1 spread for flight        lift   degrees up        sweep   degrees back        pitch   degrees, nose of the wing down
Feathers are laid out by hand in WING (x outwards from the middle line, y up; back view); depth and exact axis are read off the mesh."""
from motion import *; from animate import _thin
# root: the shoulder joint; each feather: base, tip, folded angle, spread angle (degrees in the wing's own plane, 0 = straight out, 90 = up)
WING = {
 'tl001_wingedmech_dark': dict(c=.019, root=(.85, 7.8), part=True, hub=.16, F=[((1.62, 8.52), (4.24, 10.5), -52, 52), ((1.22, 8.55), (2.0, 9.85), 78, 82), ((1.68, 7.9), (2.5, 8.13), -58, 20), ((1.78, 7.5), (4.1, 6.2), -66, -8), ((1.6, 7.25), (3.77, 3.08), -74, -38), ((1.12, 7.1), (1.64, 5.32), -80, -66)]),
 'tl003_wingedmech_black': dict(c=-.25, root=(1.15, 8.35), hub=.2, arm=((1.7, 8.3), (3.2, 7.1)), F=[((1.75, 8.75), (3.35, 10.4), 56, 66), ((3.85, 6.75, -1.45), (6.32, 2.52, -1.95), -62, 24), ((3.25, 6.6, -2.1), (5.28, 2.45, -3.25), -66, 4), ((2.5, 6.45, -.55), (3.85, 1.2, -1.05), -74, -18), ((1.75, 6.2, -1.3), (2.95, 1.05, -2.4), -80, -40)],
    FR=[((1.72, 8.72), (3.2, 10.33)), ((3.5, 6.6, -1.1), (5.83, 1.76, -1.6)), ((3.0, 6.45, -1.6), (4.92, 1.76, -2.95)), ((2.3, 6.4, -.6), (3.33, .86, -1.0)), ((1.6, 6.15, -1.15), (2.5, .9, -2.35))]),
 'tl006_wingedmech_black_orange': dict(c=.019, root=(1.55, 7.75), hub=.2, inner=1.52, junk=(1.9, 5.6, 2.62, 6.75), F=[((3.1, 8.72), (6.75, 10.5), -40, 46), ((2.35, 8.75), (3.75, 9.93), 62, 74), ((3.2, 8.32), (5.33, 8.43), -46, 22), ((3.05, 7.95), (6.6, 6.25), -54, 2), ((2.85, 7.55), (4.25, 6.1), -62, -18), ((2.42, 7.35), (3.85, 4.4), -72, -42)]),
 'tl007_wingedmech_white_gray': dict(c=.006, root=(1.45, 7.95), hub=.15, inner=1.3, F=[((3.45, 8.92), (7.57, 10.5), -36, 34), ((2.45, 8.95), (3.8, 9.75), 40, 52), ((3.62, 8.66), (6.9, 8.5), -44, 10), ((3.42, 8.42), (5.25, 8.0), -50, -4), ((3.12, 8.28), (5.85, 7.1), -56, -16), ((2.9, 8.06), (4.27, 7.17), -62, -28), ((2.72, 7.92), (4.55, 5.97), -68, -40), ((2.5, 7.8), (3.27, 6.6), -74, -50), ((2.2, 7.6), (3.4, 5.05), -80, -62)])}
def prims(m): return [p for p in m.P if 'JOINTS_0' in p['A'] and len(p['F'])]
def who(m, p): return p['A']['JOINTS_0'][np.arange(len(p['A']['JOINTS_0'])), p['A']['WEIGHTS_0'].argmax(1)].astype(int)
def isw(m, p, s): I = [i for i, b in enumerate(m.bones) if b.startswith(('wing', 'feather')) and b.endswith('.' + s)]; return np.isin(who(m, p), I)
def layout(m, i, s):
    """axes of the feathers in model space: [(base, tip)], refined on the mesh"""
    w = WING[i]; sg = 1. if s == 'L' else -1.; c = w['c']; p = prims(m)[0]; V = p['A']['POSITION'].astype(float); k = isw(m, p, s) & ((V[:, 0] - c) * sg > w.get('inner', .8)); P = V[k]; X = np.stack([(P[:, 0] - c) * sg, P[:, 1], P[:, 2]], 1); L = []
    for (b, t, *_) in w.get('F' + s, w['F']):
        b, t = np.array(b, float), np.array(t, float)
        if len(b) == 2:
            z = lambda q, r: np.median(X[np.linalg.norm(X[:, :2] - q, axis=1) < r][:, 2]); a = t - b; b, t = np.r_[b, z(b + a * .25, .3)], np.r_[t, z(t - a * .03, .25)]; b[2] = b[2] - (t[2] - b[2]) * .33
        L.append([b, t])
    for _ in range(6):
        D = np.stack([dist(X, *q) for q in L]); lab = D.argmin(0)
        for j, (b, t) in enumerate(L):
            a = unit(t - b); ln = np.linalg.norm(t - b); u = (X - b) @ a; o = (lab == j) & (D[j] < .22 * ln + .12) & (u > .1 * ln)
            if o.sum() < 20: continue
            U = X[o]; u = u[o]; B = np.linspace(.1, 1, 9) * ln; C = np.array([(U[(u >= x) & (u < y)].min(0) + U[(u >= x) & (u < y)].max(0)) / 2 if ((u >= x) & (u < y)).sum() > 3 else [np.nan] * 3 for x, y in zip(B, B[1:])]); q = np.isfinite(C[:, 0]); mid = (B[:-1] + B[1:]) / 2
            if q.sum() < 3: continue
            f = np.stack([np.polyval(np.polyfit(mid[q], C[q][:, e], 1), [0, u.max()]) for e in range(3)], 1); L[j] = [np.r_[b[:2], .5 * b[2] + .5 * f[0, 2]], np.r_[t[:2], .5 * t[2] + .5 * f[1, 2]]]      # only the depth comes from the mesh
    back = lambda x: np.array([x[0] * sg + c, x[1], x[2]]); return [(back(b), back(t)) for b, t in L]
def dist(X, b, t, lo=-.05, hi=1.05): a = t - b; u = np.clip(((X - b) @ a) / (a @ a), lo, hi); return np.linalg.norm(X - b - u[:, None] * a, axis=1)
def drop_bones(m, names):
    """joints nobody listens to any more"""
    N = m.J['nodes']; I = [m.bones.index(n) for n in names]; J = [m.joints[i] for i in I]
    for a in m.J['animations']: a['channels'] = [c for c in a['channels'] if c['target'].get('node') not in J]
    keep = [i for i in range(len(m.bones)) if i not in I]; new = {o: n for n, o in enumerate(keep)}
    for p in m.P:
        if 'JOINTS_0' in p['A']: q = p['A']['JOINTS_0'].astype(int); W = p['A']['WEIGHTS_0']; ch = m.bones.index('chest'); p['A']['JOINTS_0'] = np.array([new.get(x, new[ch]) for x in range(len(m.bones))])[q].astype(p['A']['JOINTS_0'].dtype)
    for sk in m.J['skins']:
        ac = m.J['accessors'][sk['inverseBindMatrices']]; M = ac['_new'] if '_new' in ac else m.acc(sk['inverseBindMatrices'], raw=True); M = np.asarray(M, np.float32).reshape(-1, 16); sk['joints'] = [sk['joints'][i] for i in keep]; m.J['accessors'].append(dict(_new=M[keep], componentType=5126, count=len(keep), type='MAT4')); sk['inverseBindMatrices'] = len(m.J['accessors']) - 1
    for n in N:
        if 'children' in n: n['children'] = [c for c in n['children'] if c not in J]; n.pop('children') if not n['children'] else None
    for j in J: N[j]['name'] = 'unused'
    m.world(); m.joints = m.J['skins'][0]['joints']; m.bones = [N[j].get('name', str(j)) for j in m.joints]; m._lab()
def follow(m, p, who_, like):
    """these points take the weights of the nearest of those"""
    from scipy.spatial import cKDTree; V = p['A']['POSITION']; r = np.where(like)[0]; k = r[cKDTree(V[r]).query(V[who_])[1]]
    for a in ('JOINTS_0', 'WEIGHTS_0'): p['A'][a] = p['A'][a].copy(); p['A'][a][who_] = p['A'][a][k]
def tidy(z, lf, wing):
    """small loose bits of a feather's share go to the piece they are joined to"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    lf = lf.copy(); lf[~wing] = -2; F = z['F']; _, w = np.unique(np.round(z['A']['POSITION'] * 2e4).astype(np.int64), axis=0, return_inverse=True); Q = w.ravel()[F]; n = len(F); E = np.sort(np.vstack([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]), 1); ids = np.tile(np.arange(n), 3); o = np.lexsort((E[:, 1], E[:, 0])); E, ids = E[o], ids[o]; same = (E[1:] == E[:-1]).all(1); a, b = ids[:-1][same], ids[1:][same]
    for _ in range(4):
        k = lf[a] == lf[b]; c = connected_components(coo_matrix((np.ones(k.sum()), (a[k], b[k])), (n, n)), False)[1]; size = np.bincount(c); big = {l: np.bincount(c[lf == l]).max() for l in np.unique(lf)}; moved = 0; x = ~k; P = np.r_[c[a[x]], c[b[x]]]; L = np.r_[lf[b[x]], lf[a[x]]]; o = np.argsort(P); P, L = P[o], L[o]; u, st = np.unique(P, return_index=True)
        new = {}
        for p_, i0, i1 in zip(u, st, np.r_[st[1:], len(P)]):
            l = lf[np.argmax(c == p_)] if size[p_] < 400 else None
            if l is None or l == -2 or size[p_] >= big[l] * .5: continue
            q = L[i0:i1]; q = q[q > -2]
            if len(q): new[p_] = np.bincount(q + 1).argmax() - 1
        for p_, l in new.items(): lf[c == p_] = l; moved += 1
        if not moved: break
    return lf
def rig(m, i, say=print):
    w = WING[i]; AX = {}; old = [b for b in m.bones if b.startswith('wing')]
    for s, sg in (('L', 1.), ('R', -1.)):
        c = w['c']; A = layout(m, i, s); p = prims(m)[0]; V = p['A']['POSITION'].astype(float); k = isw(m, p, s); x = (V[:, 0] - c) * sg
        # what is not wing goes back to its neighbours: the pack beside the spine, crumbs of an arm
        near = np.min([dist(V, *q) for q in A] + [dist(V, np.r_[w['root'][0] * sg + c, w['root'][1], A[0][0][2]], q[0]) for q in A] + ([dist(V, *(np.r_[e[0] * sg + c, e[1], A[1][0][2] * .6] for e in w['arm']))] if 'arm' in w else []), 0); far = k & ((near > 1.15) | (x < w.get('inner', .0)))
        if w.get('part'):      # wing and body are separate shells: the shell decides
            _, q = np.unique(np.round(V * 1e4).astype(np.int64), axis=0, return_inverse=True); q = q.ravel(); E = q[p['F']]; from_ = np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 2]]
            from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
            l = connected_components(coo_matrix((np.ones(len(from_[0])), from_), (q.max() + 1,) * 2), False)[1][q]; main = np.bincount(l[k & (x > 1.5)]).argmax(); far = k & (l != main); more = (l == main) & ~k
            if more.any(): m.rig([more if z is p else np.zeros(len(z['A']['POSITION']), bool) for z in m.P], old[0] if old[0].endswith(s) else next(o for o in old if o.endswith(s)))
        if 'junk' in w:      # shreds of the scan between wing and elbow
            q = w['junk']; f = p['F']; C_ = V[f].mean(1); bad = k[f].all(1) & ((C_[:, 0] - c) * sg > q[0]) & ((C_[:, 0] - c) * sg < q[2]) & (C_[:, 1] > q[1]) & (C_[:, 1] < q[3]) & (dist(C_, *A[5]) > .3); p['F'] = f[~bad]
        if far.any(): follow(m, p, far, ~isw(m, p, 'L') & ~isw(m, p, 'R'))
        root = np.r_[w['root'][0] * sg + c, w['root'][1], np.median(V[k & (np.hypot(x - w['root'][0], V[:, 1] - w['root'][1]) < .5)][:, 2])]; W = f'wing.{s}'; m.bone(W, 'chest', root); m.rig([isw(m, z, s) if len(z['F']) else np.zeros(len(z['A']['POSITION']), bool) for z in m.P], W); AX[s] = (root, A)
        z0 = lambda z: np.zeros(len(z['A']['POSITION']), bool); LN = np.array([np.linalg.norm(t - b) for b, t in A]); AXI = np.array([unit(t - b) for b, t in A]); Bp = np.array([b for b, _ in A])
        def label(P, slack=0.):
            D = np.stack([dist(P, *q) for q in A]) + np.stack([np.where((P - b_) @ a_ > l_ * 1.1 + .05, 9., 0) for b_, a_, l_ in zip(Bp, AXI, LN)]); j = D.argmin(0); u = ((P - Bp[j]) * AXI[j]).sum(1); return np.where((u > slack) & (D[j, np.arange(len(j))] < .34 * LN[j] + .35), j, -1)
        for j, (b, t) in enumerate(A): m.slice(b, AXI[j], [isw(m, z, s) & (label(z['A']['POSITION'].astype(float), -.5) == j) if len(z['F']) else z0(z) for z in m.P])
        for z in m.P:      # every triangle belongs to one feather: points on a border are doubled
            if z is not m.P[0]: continue
            F = z['F']; lf = tidy(z, label(z['A']['POSITION'][F].astype(float).mean(1)), isw(m, z, s)[F].all(1)); key = F.astype(np.int64) * 64 + (lf[:, None] + 2); uq, inv_ = np.unique(key, return_inverse=True); v = uq // 64; z['A'] = {a: x[v] for a, x in z['A'].items()}; z['F'] = inv_.reshape(-1, 3); z['A']['LABEL'] = (uq % 64 - 2)[:, None].astype(float)
        z = m.P[0]; lb = z['A'].pop('LABEL')[:, 0].astype(int); V_ = z['A']['POSITION']; F = z['F']; lf = lb[F[:, 0]]; _, wd = np.unique(np.round(V_ * 2e4).astype(np.int64), axis=0, return_inverse=True); wd = wd.ravel(); Q = wd[F]
        body = (lb == -2) & isw(m, z, s)
        if body.any(): follow(m, z, body, (lb == -2) & ~isw(m, z, 'L') & ~isw(m, z, 'R'))      # triangles that lay across the shoulder stay with the body
        own = {}; [own.setdefault((a_, b_), l) for (x_, y_, z_), l in zip(Q.tolist(), lf.tolist()) for a_, b_ in ((x_, y_), (y_, z_), (z_, x_))]; at = np.zeros((wd.max() + 1, 3)); at[wd] = V_; caps = []
        for j, (b, t) in enumerate(A): m.bone(f'feather{j + 1}.{s}', W, b); m.rig([lb == j if x is z else z0(x) for x in m.P], f'feather{j + 1}.{s}')
        for l in range(-2, len(A)):      # every piece closes its own openings, with its own cover
            nx = {}; [nx.setdefault(a_, []).append(b_) for (a_, b_), o in own.items() if o == l and own.get((b_, a_), l) != l and own.get((b_, a_)) is not None]
            while nx:
                L = [next(iter(nx))]; seen = {L[0]: 0}
                while nx.get(L[-1]):
                    q = nx[L[-1]].pop(); nx.pop(L[-1]) if not nx[L[-1]] else None
                    if q in seen: break
                    seen[q] = len(L); L.append(q)
                else: nx.pop(L[-1], None)
                if len(L) > 2: caps.append((l, at[L]))
        for l, X in caps: k_ = len(X); m.add(np.vstack([X, X.mean(0)]), [[k_, (i_ + 1) % k_, i_] for i_ in range(k_)], bone='chest' if l < -1 else W if l < 0 else f'feather{l + 1}.{s}', color=(.03, .03, .035), rough=.6, metal=.5, wear=0)
        n = normal(A)
        for j, (b, t) in enumerate(A): r = w['hub'] * (.75 if LN[j] < 2.2 else 1.); m.cyl(b - n * r * 1.25, b + n * r * 1.25, r, bev=r * .2, segs=14, bone=f'feather{j + 1}.{s}', color=(.05, .05, .055), rough=.35, metal=.8, wear=.2)
    drop_bones(m, old); return AX
def normal(A):
    """of the plane the feathers lie in, towards the back"""
    d = np.array([unit(t - b) for b, t in A]); n = np.linalg.svd(d - 0 * d.mean(0))[2][2]; return n * (-np.sign(n[2]) or 1)
class Wings:
    """turns of the wing bones from a few curves; angles are measured in the plane the feathers lie in"""
    def __init__(g, b, i, axes): 
        g.b, g.i, g.ax = b, i, axes; g.F = {}; w = WING[i]
        for s, sg in (('L', 1.), ('R', -1.)):
            root, A = axes[s]; n = normal(A); out = np.array([sg, 0, 0]); e1 = unit(out - (out @ n) * n); e2 = np.cross(n, e1); e2 = e2 * np.sign(e2[1]); L = []
            for j, (p, t) in enumerate(A): d = unit(t - p); rest = np.degrees(np.arctan2(d @ e2, d @ e1)); L.append((rest, w['F'][j][2], w['F'][j][3]))
            g.F[s] = (n, np.sign(np.cross(e1, e2) @ n), L)
    def pose(g, n, fan=0., lift=0., sweep=0., pitch=0., ripple=0.):
        """-> {bone: turns against the parent, n x 4}; ripple: degrees n x 1 passed from feather to feather (an array n x feathers, or a function of the feather's number)"""
        v = lambda x: np.broadcast_to(np.asarray(x, float).reshape(-1) if np.ndim(x) else np.array([float(x)]), (n,)); o = {}; fan, lift, sweep, pitch = map(v, (fan, lift, sweep, pitch))
        for s, sg in (('L', 1.), ('R', -1.)):
            nv, hand, L = g.F[s]; o['wing.' + s] = mul(mul(turn(Y, sweep * sg), turn(Z, lift * sg)), turn(np.array([1., 0, 0]), pitch)); N_ = len(L)
            for j, (r, c, op) in enumerate(L):
                a = np.where(fan >= 0, fan * (op - r), -fan * (c - r)) + (v(ripple(j)) if callable(ripple) else 0.); o[f'feather{j + 1}.{s}'] = turn(nv * hand, a)
        return o
def tracks(b, A, o, t, loop):
    """adds turns (against the parent, in model axes) to a clip that is there; A: the clip"""
    m = b.m; N = m.J['nodes']
    for k, d in o.items():
        i = m.node(k); W0 = nq(mat2q(m.W[i][:3, :3] / np.linalg.norm(m.W[i][:3, :3], axis=0))); Wp = nq(mat2q(m.W[m.par[i]][:3, :3] / np.linalg.norm(m.W[m.par[i]][:3, :3], axis=0))); n = len(t); d = np.broadcast_to(d, (n, 4)); q = fixsign(nq(mul(mul(np.tile(inv(Wp), (n, 1)), d), np.tile(W0, (n, 1)))))
        if loop: q = q.copy(); q[-1] = q[0] * (np.sign(q[0] @ q[-2]) or 1)
        put(b, A, k, 'rotation', t, q, 1.2e-3)
def put(b, A, bone, path, t, v, eps):
    m = b.m; i = m.node(bone); A['channels'] = [c for c in A['channels'] if (c['target']['node'], c['target']['path']) != (i, path)]; q, x = _thin(t, np.asarray(v, float), eps); A['samplers'].append(dict(input=m._new(q[:, None]), output=m._new(x), interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=i, path=path)))
