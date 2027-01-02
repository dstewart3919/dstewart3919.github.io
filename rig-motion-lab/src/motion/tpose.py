"""RULE: every character rests in a T-pose, and every animation counts from there.   python3 src/motion/tpose.py [ids ...] [--out folder]
A scan or a sculpt comes in some stance. This takes the stance out of the body and keeps it as a clip, "Style Pose".
  uprights   trunk straight, head level, arms straight out with the palms down, legs straight, feet flat and forward
  beasts     the same idea on four legs: trunk level, head and tail in line, every foot under its own hip
How: the T-pose is found bone by bone (below). Then each point of the skin is taken back through its own mix of bones, exactly the way the viewer will bend it, so that in the sculpted stance the body looks as it was sculpted, to the last point.
Bones keep their own axes, so old clips still play as before; bones a clip did not mention get a key that holds the stance they had.
Order for a new model: tpose.py, soft.py (flesh), cast.py --as ... or beast.py, then the rest."""
from motion import *; import check
REF = dict(spine=(0, 1, 0), chest=(0, .995, -.06), neck=(0, .995, -.06), head=(0, .985, .17))      # the test figure's own T-pose: how each joint stands over the one below
LEVEL = {'tl002_hornedmech_white'}      # heads that are even already; their horns are not
LOOK = {}      # head: degrees to nod down (+) after levelling, for faces that were sculpted looking up or down
def level_head(m, b, name='head', rng=40):
    """the turn and tilt of a head, read from its own symmetry: degrees (turn, roll) that make it even left and right"""
    from scipy.spatial import cKDTree; from scipy.optimize import minimize; j = m.bones.index(name); V = np.vstack([q['A']['POSITION'][u][q['A']['JOINTS_0'][u, q['A']['WEIGHTS_0'][u].argmax(1)] == j] for q in m.P if len(q['F']) for u in [np.unique(q['F'])]]).astype(float)
    if len(V) < 60: return 0., 0.
    V = V[np.random.RandomState(1).permutation(len(V))[:1400]]; c = V.mean(0); V -= c; s = np.sqrt((V ** 2).sum(1).mean())
    def cost(x):
        q = mul(turn(Z, x[1]), turn(Y, x[0])); P = rot(np.tile(q, (len(V), 1)), V); P[:, 0] -= x[2] * s; M = P * [-1, 1, 1]; d, _ = cKDTree(P).query(M); return np.minimum(d / s, .25).mean() + 2e-5 * (abs(x[0]) + abs(x[1]))
    best = min((minimize(cost, [y, r, 0], method='Nelder-Mead', options=dict(maxiter=160, xatol=.1, fatol=1e-5)) for y in (-25, 0, 25) for r in (-12, 12)), key=lambda r: r.fun); y, r = best.x[:2]; return (float(y), float(r)) if abs(y) < rng and abs(r) < rng else (0., 0.)
def fr(d, h): return frame(np.asarray(d, float)[None], np.asarray(h, float)[None])[0]
def to(d0, h0, d1, h1): return nq(mat2q(fr(d1, h1) @ fr(d0, h0).T))      # the turn that takes direction and hinge to new ones
def upright(m, b):
    """world turns, stance -> T, for the named bones"""
    X = np.array([1., 0, 0]); D = {}; side = lambda p, q: unit(b.p(p) - b.p(q)); lh, lc = side('thigh.L', 'thigh.R'), side('arm.L', 'arm.R'); T = ['hips'] + [k for k in ('spine0', 'spine', 'chest', 'neck', 'head') if b.has(k)]; done = None
    for i, k in enumerate(T[:-1]):
        u = b.p(T[i + 1]) - b.p(k); w = min(1., i / max(T.index('chest'), 1)); lat = unit(lh * (1 - w) + lc * w); up = unit(u); key = 'spine' if T[i + 1] in ('spine0', 'spine') else T[i + 1]; D[k] = to(up, lat, Y if m.id.startswith(HARD) or m.id == 'mech' else unit(np.array(REF[key], float)), X)
    y, r = (0., 0.) if m.id in LEVEL else level_head(m, b, b.b['head']); D['head'] = nq(mul(turn(X, LOOK.get(m.id, 0.)), mul(turn(Z, r), turn(Y, y))))[0]; b.headturn = (y, r)
    for s, sg in (('L', 1.), ('R', -1.)):
        a, f = unit(b.p('fore.' + s) - b.p('arm.' + s)), unit(b.p('hand.' + s) - b.p('fore.' + s)) if b.has('hand.' + s) else None; o = np.array([sg, 0, 0]); hs = np.array([0, sg, 0])
        ca = D['chest']; h = rot(inv(arc(a, o))[None], hs[None])[0]      # shortest way up, unless the elbow is bent enough to say where its hinge is
        if f is not None:
            n = np.cross(a, f); bent = np.linalg.norm(n)
            if bent > .42: n = -unit(n); w = np.clip((bent - .42) / .3, 0, 1); n = n * np.sign(n @ h or 1); h = unit(h * (1 - w) + n * w)
        D['arm.' + s] = to(a, h, o, hs)
        if f is not None: D['fore.' + s] = to(f, h, o, hs); D['hand.' + s] = D['fore.' + s].copy()
        g, c = b.b['foot.' + s], b.ball[s]; bl = (b.p('toe.' + s) - b.p('foot.' + s) + c[1]) if b.has('toe.' + s) else c[1]; fz = unit(bl * [1, 0, 1]); fq = arc(fz, Z); hx = rot(inv(fq)[None], X[None])[0]; C = b.sole[s][c[0]] if not b.has('toe.' + s) else np.vstack([b.sole[s].get(g, np.zeros((0, 3))), b.sole[s].get(b.b['toe.' + s], np.zeros((0, 3))) + b.p('toe.' + s) - b.p('foot.' + s)]); low = C[C[:, 1] < C[:, 1].min() + .3 * max(np.ptp(C[:, 1]), 1e-3)]; lev = np.array([0, 0, 0, 1.])
        if len(low) >= 5: nrm = np.linalg.svd(low - low.mean(0), full_matrices=False)[2][2]; nrm = nrm * np.sign(nrm[1] or 1); lev = arc(nrm, Y) if nrm[1] > .8 else lev
        D['foot.' + s] = nq(mul(fq, lev)); t, n_ = unit(b.p('shin.' + s) - b.p('thigh.' + s)), unit(b.p('foot.' + s) - b.p('shin.' + s)); bn = np.cross(t, n_); k = np.linalg.norm(bn); h = hx
        if k > .42: bn = unit(bn); bn = bn * np.sign(bn @ hx or 1); w = np.clip((k - .42) / .3, 0, 1); h = unit(hx * (1 - w) + bn * w)
        down = np.array([0, -1., 0]); D['thigh.' + s], D['shin.' + s] = to(t, h, down, X), to(n_, h, down, X)
        if b.has('toe.' + s): D['toe.' + s] = D['foot.' + s].copy()
    return {b.b[k]: nq(q) for k, q in D.items()}
def beast(m, g):
    import beast as BS; n = 1; home = {k: v[None].copy() for k, v in g.home.items()}; loc = {}; yw, rl = level_head(m, None, 'head'); nk = unit(g.P0['head'] - g.P0['neck']); ny = -np.degrees(np.arctan2(nk[0], nk[2])); loc['neck'] = np.array([[0, ny, 0]]); loc['head'] = np.array([[0, yw - ny, rl]]); T = sorted(b for b in m.bones if re.match(r'tail\d$', b)); pa = 0.
    for a, b in zip(T, T[1:]): d = unit(g.P0[b] - g.P0[a]); y = -np.degrees(np.arctan2(-d[0], -d[2])) if np.hypot(d[0], d[2]) > .3 else pa; y = np.clip(y, -60, 60); loc[a] = np.array([[0, y - pa, 0]]); pa = y
    yaw = {k: np.array([-np.degrees(np.arctan2(g.ball[k][0], g.ball[k][2])) if g.ball[k][2] > abs(g.ball[k][0]) else 0.]) for k in BS.FEET}; o = g.solve(np.zeros(1), False, loc=loc, ball=home, yaw=yaw, down={k: np.ones(1, bool) for k in BS.FEET}); g.headturn = (yw, rl); return {b: q[0] for b, q in o.D.items()}, {b: x[0] for b, x in o.P.items()}
import re
def rebind(m, D, P=None, k=0., floor=None, style='Style Pose'):
    """D: world turns stance -> new rest (bones left out go with their parent). P: places, or worked out from the bones' lengths. k: softness of the skin (skin.extras.soft)"""
    N = m.J['nodes']; Wo = {b: m.W[m.node(b)].copy() for b in m.bones}; up = {b: N[m.par[m.node(b)]].get('name') if m.node(b) in m.par else None for b in m.bones}; order = []
    def add(b):
        if b in order: return
        if up[b] in m.bones: add(up[b])
        order.append(b)
    [add(b) for b in m.bones]; D = dict(D); P = dict(P or {}); own = bool(P)
    for b in order:
        u = up[b]; D.setdefault(b, D[u] if u in D else np.array([0, 0, 0, 1.]))
        if b not in P: P[b] = P[u] + rot(D[u][None], (Wo[b][:3, 3] - Wo[u][:3, 3])[None])[0] if u in P else Wo[b][:3, 3].copy()
    for b in order:      # pistons: both halves turn until they face each other again
        d = (N[m.node(b)].get('extras') or {}).get('drive')
        if d and d.get('type') == 'aim': q = d['at']; a0 = unit(rot(D[b][None], (Wo[q][:3, 3] - Wo[b][:3, 3])[None])[0]); D[b] = nq(mul(arc(a0, unit(P[q] - P[b])), D[b]))
    Rm = lambda q: np.stack([rot(np.asarray(q)[None], e[None])[0] for e in np.eye(3)], 1); Wn = {}
    for b in order: M = np.eye(4); M[:3, :3] = Rm(D[b]) @ Wo[b][:3, :3]; M[:3, 3] = P[b]; Wn[b] = M
    S = np.stack([Wo[b] @ np.linalg.inv(Wn[b]) for b in m.bones]); Qs = nq(mat2q(S[:, :3, :3])); ts = S[:, :3, 3]; dual = np.concatenate([.5 * mul(np.concatenate([ts, np.zeros((len(ts), 1))], 1), Qs)], 1); lo = 9e9
    for p in m.P:
        A = p['A']; J, W = A['JOINTS_0'].astype(int), A['WEIGHTS_0'].astype(float); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); M = np.einsum('ni,nijk->njk', W, S[J])
        if k > 0:
            q = Qs[J]; e = dual[J]; sg = np.where((q * q[:, :1]).sum(-1) < 0, -1., 1.) * W; r = (q * sg[..., None]).sum(1); d = (e * sg[..., None]).sum(1); l = np.linalg.norm(r, axis=1, keepdims=True); r /= l; d /= l; d -= r * (r * d).sum(1, keepdims=True); tt = 2 * mul(d, inv(r))[:, :3]; B = np.tile(np.eye(4), (len(r), 1, 1))
            from scipy.spatial.transform import Rotation; B[:, :3, :3] = Rotation.from_quat(r).as_matrix(); B[:, :3, 3] = tt; M = M * (1 - k) + B * k
        I = np.linalg.inv(M); V = A['POSITION'].astype(float); A['POSITION'] = (np.einsum('nij,nj->ni', I[:, :3, :3], V) + I[:, :3, 3]).astype(np.float32); I3 = np.linalg.inv(M[:, :3, :3]); n_ = np.einsum('nij,nj->ni', I3, A['NORMAL'].astype(float)); A['NORMAL'] = (n_ / np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-9)).astype(np.float32)
        if 'TANGENT' in A: q = np.einsum('nij,nj->ni', I3, A['TANGENT'][:, :3].astype(float)); A['TANGENT'] = np.c_[q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9), A['TANGENT'][:, 3:]].astype(np.float32)
        if len(p['F']):
            u = np.unique(p['F']); ft = [j_ for j_, b in enumerate(m.bones) if re.search(r'foot|toe', b, re.I)]; u = u[np.isin(A['JOINTS_0'][u, A['WEIGHTS_0'][u].argmax(1)], ft)] if ft else u
            if len(u): lo = min(lo, float(A['POSITION'][u, 1].min()))
    if floor is not None:      # soles on the floor again: only the skeleton's top moves
        dy = floor - lo
        for p in m.P: p['A']['POSITION'] = p['A']['POSITION'] + np.array([0, dy, 0], np.float32)
        for b in order:
            if b not in ('root', 'body'): Wn[b][1, 3] += dy
    # the new rest, and the old one as a clip
    old = {b: (N[m.node(b)].get('translation', [0, 0, 0]), N[m.node(b)].get('rotation', [0, 0, 0, 1])) for b in m.bones}; IB = []; clips = list(m.J['animations']); new = {}
    for b in order:
        i = m.node(b); wp = Wn[up[b]] if up[b] in Wn else (m.W[m.par[i]] if i in m.par else np.eye(4)); L = np.linalg.inv(wp) @ Wn[b]; sc = np.linalg.norm(L[:3, :3], axis=0); new[b] = (L[:3, 3], nq(mat2q(L[:3, :3] / sc)))
    hold = {}
    for b in m.bones:
        t0, r0 = np.array(old[b][0], float), nq(np.array(old[b][1], float)); t1, r1 = new[b]
        if abs(abs(r0 @ r1) - 1) > 1e-7: hold[b, 'rotation'] = r0
        if np.abs(t0 - t1).max() > 1e-5: hold[b, 'translation'] = t0
    for a in clips:
        has = {(c['target']['node'], c['target']['path']) for c in a['channels']}; T = max(float(m._val(s['input']).max()) for s in a['samplers'])
        for (b, path), v in hold.items():
            if (m.node(b), path) not in has: a['samplers'].append(dict(input=m._new(np.array([[0.], [T]])), output=m._new(np.tile(v, (2, 1))), interpolation='LINEAR')); a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=m.node(b), path=path)))
    for b in order: n = N[m.node(b)]; n['translation'] = [float(v) for v in new[b][0]]; n['rotation'] = [float(v) for v in new[b][1]]; n.pop('matrix', None)
    if style:
        a = dict(name=style, channels=[], samplers=[], extras=dict(loop=True, speed=0., pose='as sculpted'))
        for (b, path), v in hold.items(): a['samplers'].append(dict(input=m._new(np.array([[0.], [4.]])), output=m._new(np.tile(v, (2, 1))), interpolation='LINEAR')); a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=m.node(b), path=path)))
        m.J['animations'] = [x for x in m.J['animations'] if x['name'] != style]; k_ = next((i for i, x in enumerate(m.J['animations']) if x['name'] == 'Display'), len(m.J['animations'])); m.J['animations'].insert(k_, a)
    sk = m.J['skins'][0]; B0 = np.asarray(m.acc(sk['inverseBindMatrices'], raw=True) if '_new' not in m.J['accessors'][sk['inverseBindMatrices']] else m.J['accessors'][sk['inverseBindMatrices']]['_new'], float).reshape(-1, 4, 4).transpose(0, 2, 1)      # bind space stays what it was
    BM = Wo[m.bones[0]] @ B0[0]; I = np.stack([(np.linalg.inv(Wn[b]) @ BM).T.reshape(16) for b in m.bones]).astype(np.float32); m.J['accessors'].append(dict(_new=I, componentType=5126, count=len(I), type='MAT4')); sk['inverseBindMatrices'] = len(m.J['accessors']) - 1; sk.setdefault('extras', {})['rest'] = 'T'; m.world(); m.S = {b: Wo[b] @ np.linalg.inv(Wn[b]) for b in m.bones}; return hold
def _bend(m, back):
    """the skin between its two places: as sculpted (in the file) and in the T-pose (for the tools). m.S: T-pose -> sculpt, bone by bone"""
    sk = m.J['skins'][0]; k = (sk.get('extras') or {}).get('soft', 0.) or 0.; N = m.J['nodes']
    def of(b):
        while b not in m.S: b = N[m.par[m.node(b)]].get('name')
        return m.S[b]
    S = np.stack([of(b) for b in m.bones]); Qs = nq(mat2q(S[:, :3, :3])); ts = S[:, :3, 3]; dual = np.concatenate([.5 * mul(np.concatenate([ts, np.zeros((len(ts), 1))], 1), Qs)], 1); from scipy.spatial.transform import Rotation
    for p in m.P:
        A = p['A']
        if 'JOINTS_0' not in A or not len(A['POSITION']): continue
        J, W = A['JOINTS_0'].astype(int), A['WEIGHTS_0'].astype(float); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); M = np.einsum('ni,nijk->njk', W, S[J])
        if k > 0:
            q = Qs[J]; e = dual[J]; sg = np.where((q * q[:, :1]).sum(-1) < 0, -1., 1.) * W; r = (q * sg[..., None]).sum(1); d = (e * sg[..., None]).sum(1); l = np.linalg.norm(r, axis=1, keepdims=True); r /= l; d /= l; d -= r * (r * d).sum(1, keepdims=True); B = np.tile(np.eye(4), (len(r), 1, 1)); B[:, :3, :3] = Rotation.from_quat(r).as_matrix(); B[:, :3, 3] = 2 * mul(d, inv(r))[:, :3]; M = M * (1 - k) + B * k
        M = np.linalg.inv(M) if back else M; A['POSITION'] = (np.einsum('nij,nj->ni', M[:, :3, :3], A['POSITION'].astype(float)) + M[:, :3, 3]).astype(np.float32)
        for c in ('NORMAL', 'TANGENT'):
            if c in A: q = np.einsum('nij,nj->ni', M[:, :3, :3], A[c][:, :3].astype(float)); q /= np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9); A[c] = np.c_[q, A[c][:, 3:]].astype(np.float32)
    a_ = m.J['accessors'][sk['inverseBindMatrices']]; B = np.asarray(a_['_new'] if '_new' in a_ else m.acc(sk['inverseBindMatrices'], raw=True), float).reshape(-1, 4, 4).transpose(0, 2, 1); B = B @ (S if back else np.linalg.inv(S)); m.J['accessors'].append(dict(_new=B.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32), componentType=5126, count=len(B), type='MAT4')); sk['inverseBindMatrices'] = len(m.J['accessors']) - 1
def settle(m):
    """before saving: the skin goes back to the sculpt and is bound there; only the skeleton rests in the T-pose. Every clip then bends the skin once, from its best shape. (Bound in the T-pose it was bent twice, and joints tore.)"""
    if getattr(m, 'S', None): _bend(m, False); m.J['skins'][0]['extras']['bound'] = 'sculpt'
def lay_again(m): _bend(m, True)
def lay(m):
    """after loading such a file: the skin in the T-pose, where the tools measure"""
    sk = (m.J.get('skins') or [{}])[0]
    if (sk.get('extras') or {}).get('bound') == 'sculpt':
        B = m.acc(sk['inverseBindMatrices'], raw=True).astype(float).reshape(-1, 4, 4).transpose(0, 2, 1); m.S = {b: np.linalg.inv(m.W[m.node(b)] @ B[i]) for i, b in enumerate(m.bones)}; _bend(m, True)
JOINTS = dict(tl019_werewolf_gray={'shin.L': (.32, .58, -.24), 'foot.L': (.58, .28, -.72)}, tl002_hornedmech_white={'arm.R': (-1.9, 8.3, -.2), 'forearm.R': (-2.85, 7., -.85), 'hand.R': (-3., 6., -.35)})      # the rig had its right side mirrored from the left, beside the sculpted limb
def reseat(m, a, b, c, soft=.22):
    """a joint was moved: the skin of the two bones that meet there is shared out again, by which of them is nearer"""
    A, B, C = (m.W[m.node(x)][:3, 3] for x in (a, b, c)); ja, jb = m.bones.index(a), m.bones.index(b)
    def far(V, p, q): d = q - p; t = np.clip((V - p) @ d / (d @ d), 0, 1); return np.linalg.norm(V - p - np.outer(t, d), axis=1)
    for p in m.P:
        if 'JOINTS_0' not in p['A'] or not len(p['F']): continue
        V = p['A']['POSITION'].astype(float); J, W = p['A']['JOINTS_0'].astype(np.uint16).copy(), p['A']['WEIGHTS_0'].astype(np.float32).copy(); wa, wb = np.where(J == ja, W, 0).sum(1), np.where(J == jb, W, 0).sum(1); T = wa + wb; k = np.where(T > .02)[0]; f = np.clip((far(V[k], A, B) - far(V[k], B, C)) / soft + .5, 0, 1); f = f * f * (3 - 2 * f); D = np.zeros((len(k), len(m.bones))); np.add.at(D, (np.repeat(np.arange(len(k)), 4), J[k].ravel()), W[k].ravel()); D[:, ja], D[:, jb] = T[k] * (1 - f), T[k] * f; o = np.argsort(-D, 1)[:, :4]; X = np.take_along_axis(D, o, 1); J[k], W[k] = o, X / X.sum(1, keepdims=True); p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J, W
def place(m, at):
    """joints put where the sculpted limb has them; skin and axes stay"""
    N = m.J['nodes']; sk = m.J['skins'][0]; a_ = m.J['accessors'][sk['inverseBindMatrices']]; B = np.asarray(a_['_new'] if '_new' in a_ else m.acc(sk['inverseBindMatrices'], raw=True), float).reshape(-1, 4, 4).transpose(0, 2, 1).copy(); W0 = {b: m.W[m.node(b)].copy() for b in m.bones}; W1 = {}
    def go(b):
        if b in W1: return W1[b]
        i = m.node(b); u = N[m.par[i]].get('name') if i in m.par else None; M = W0[b].copy(); M[:3, 3] = at[b] if b in at else M[:3, 3] + (go(u)[:3, 3] - W0[u][:3, 3] if u in W0 else 0); W1[b] = M; return M
    for b in m.bones: go(b)
    for k, b in enumerate(sk['joints']): b = N[b].get('name'); B[k] = np.linalg.inv(W1[b]) @ W0[b] @ B[k]
    for b in m.bones:
        i = m.node(b); m.W[i] = W1[b]; u = m.par.get(i)
        if u is not None: N[i]['translation'] = [float(v) for v in (np.linalg.inv(m.W[u]) @ W1[b])[:3, 3]]
    sk['inverseBindMatrices'] = m._new(B.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32))
INSIDE = dict(tl004_gundam_style_mech=.02, tl002_hornedmech_white=.02, tl003_wingedmech_black=.02, tl005_mech_purple_white=.02, tl006_wingedmech_black_orange=.02, tl007_wingedmech_white_gray=.02)
def tidy(m, b):
    """points that follow the wrong part: loose bits and islands go to what they touch, the breast goes back to the chest"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from scipy.spatial import cKDTree; n = {}
    for p in m.P:
        if not len(p['F']): continue
        A = p['A']; V = A['POSITION']; J, W = A['JOINTS_0'], A['WEIGHTS_0']; L = J[np.arange(len(V)), W.argmax(1)].astype(int).copy(); L0 = L.copy(); _, w = np.unique(np.round(V, 4), axis=0, return_inverse=True); w = w.ravel(); nw = w.max() + 1; lw = np.zeros(nw, int); lw[w] = L; pos = np.zeros((nw, 3)); pos[w] = V; G = w[p['F']]; E = np.vstack([G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]]); used = np.zeros(nw, bool); used[G] = True
        x0 = INSIDE.get(m.id)
        if x0 is not None:
            for s, sg in (('L', 1), ('R', -1)): a = b.p('arm.' + s); c = b.p('chest'); k = (lw == m.bones.index(b.b['arm.' + s])) & ((pos[:, 0] - c[0]) * sg < abs(a[0] - c[0]) - x0 * m.H); lw[k] = m.bones.index(b.b['chest'])
        for k in [f'{x}.{s}' for s in 'LR' for x in ('arm', 'fore', 'hand', 'thigh', 'shin', 'foot')]:
            if not b.has(k): continue
            j = m.bones.index(b.b[k]); on = (lw == j) & used; e = E[on[E[:, 0]] & on[E[:, 1]]]; c, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (nw, nw)), False); sz = np.bincount(lab[on], minlength=c); main = sz.argmax(); big = on & (lab == main); tr = cKDTree(pos[big]); oth = used & (lw != j); to_ = cKDTree(pos[oth]); lo = lw[oth]
            for q in np.where((sz > 0) & (sz < .2 * sz.max()))[0]:
                I = np.where(on & (lab == q))[0]; t = np.isin(E[:, 0], I) ^ np.isin(E[:, 1], I); nb = lw[np.where(np.isin(E[t][:, 0], I), E[t][:, 1], E[t][:, 0])]
                if len(nb): lw[I] = np.bincount(nb).argmax(); continue
                d1, d2 = tr.query(pos[I])[0].min(), to_.query(pos[I]); 
                if d2[0].min() < d1: lw[I] = lo[d2[1][d2[0].argmin()]]
        L = lw[w]; ch = L != L0
        if ch.any(): J = J.astype(np.uint16).copy(); W = W.astype(np.float32).copy(); J[ch] = 0; W[ch] = 0; J[ch, 0] = L[ch]; W[ch, 0] = 1; A['JOINTS_0'], A['WEIGHTS_0'] = J, W
        for a in np.unique(L[ch]): n[m.bones[a]] = n.get(m.bones[a], 0) + int((ch & (L == a)).sum())
    return n
HARD = ('tl002', 'tl003', 'tl004', 'tl005', 'tl006', 'tl007', 'tl001')
def heal(m, most=60):
    """openings left where a limb was parted from the body: closed with skin that carries a bit of the neighbour's own picture"""
    from plates import loops; n = 0
    for p in m.P:
        A, F = p['A'], p['F']
        if not len(F) or 'JOINTS_0' not in A or 'TEXCOORD_0' not in A: continue
        V = A['POSITION'].astype(float); _, w = np.unique(np.round(V, 4), axis=0, return_inverse=True); w = w.ravel(); first = np.zeros(w.max() + 1, int); first[w] = np.arange(len(w)); Q = w[F]; own = {(a, b) for t in Q.tolist() for a, b in zip(t, t[1:] + t[:1])}; nx = {}
        [nx.setdefault(b, []).append(a) for a, b in own if (b, a) not in own]
        uv = A['TEXCOORD_0'].astype(float); T = uv[F]; e0, e1 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; ua = np.abs(e0[:, 0] * e1[:, 1] - e0[:, 1] * e1[:, 0]); C = V[F].mean(1)
        for L in loops(nx):
            k = len(L)
            if not 3 <= k <= most: continue
            I = first[L]; X = V[I]; c = X.mean(0); nr = np.cross(X - c, np.roll(X, -1, 0) - c).sum(0); nr = unit(nr); rr = np.linalg.norm(X - c, axis=1).mean(); near = np.argsort(np.linalg.norm(C - c, axis=1))[:400]; t = near[ua[near].argmax()]; a, b_, d = T[t]; la, lb, lc = np.linalg.norm(b_ - d), np.linalg.norm(a - d), np.linalg.norm(a - b_); z = (la * a + lb * b_ + lc * d) / (la + lb + lc); ri = ua[t] / max(la + lb + lc, 1e-9); th = 2 * np.pi * np.arange(k) / k; circ = lambda r: z + ri * r * np.c_[np.cos(th), np.sin(th)]
            mid = c + (X - c) * .5 + nr * rr * .08; N = len(V); new = dict(POSITION=np.vstack([X, mid, c + nr * rr * .1]), TEXCOORD_0=np.vstack([circ(.95), circ(.5), z]), NORMAL=np.vstack([unit(A['NORMAL'][I] + nr), np.tile(nr, (k + 1, 1))])); J = A['JOINTS_0'][I]; W = A['WEIGHTS_0'][I]; j = np.arange(k); far = [int(W[:, 0].argmax())]
            new['JOINTS_0'] = np.vstack([J, J, J[far]]); new['WEIGHTS_0'] = np.vstack([W, W, W[far]])
            for q in A:
                if q not in new: new[q] = np.repeat(A[q][I[:1]], 2 * k + 1, 0)
            f = [[i, (i + 1) % k, k + (i + 1) % k] for i in j] + [[i, k + (i + 1) % k, k + i] for i in j] + [[k + i, k + (i + 1) % k, 2 * k] for i in j]; p['A'] = A = {q: np.vstack([A[q], np.asarray(new[q], A[q].dtype)]) for q in A}; p['F'] = F = np.vstack([F, np.array(f) + N]); V = A['POSITION'].astype(float); n += 1
    m._lab(); return n
def relax(m, n=12, lam=.5):
    """flesh: the change from one bone to the next spread over more skin, so that no single triangle takes all of it"""
    from scipy.sparse import coo_matrix, diags; nb = len(m.bones); Pw = []; off = 0
    for p in m.P:
        if not len(p['F']) or 'JOINTS_0' not in p['A']: continue
        A = p['A']; V = A['POSITION']; J, W = A['JOINTS_0'].astype(int), A['WEIGHTS_0'].astype(float); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); _, w = np.unique(np.round(V, 4), axis=0, return_inverse=True); w = w.ravel(); N = w.max() + 1; D = np.zeros((N, nb)); c = np.bincount(w, minlength=N)[:, None]
        for j in range(W.shape[1]): np.add.at(D, (w, J[:, j]), W[:, j])
        D /= c; F = w[p['F']]; E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); G = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (N, N)).tocsr(); G.data[:] = 1; G = diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G
        for _ in range(n): D = (1 - lam) * D + lam * (G @ D)
        o = np.argsort(-D, 1)[:, :4]; X = np.take_along_axis(D, o, 1); X[X < .004] = 0; X /= X.sum(1, keepdims=True); A['JOINTS_0'], A['WEIGHTS_0'] = o[w].astype(np.uint16), X[w].astype(np.float32)
RELAX = {i: 30 for i in ('tl019_werewolf_gray', 'tl020_werewolf_black_spiked', 'tl031_zombie_blue_carrying', 'tl048_soldier_olive_green', 'tl030_zombie_gray_suit', 'tl032_zombie_exposed_torso', 'tl033_zombie_hoodie', 'tl049_zombie_ragged_tpose')}
STEEL = ('tl008', 'tl009', 'tl010', 'tl011', 'tl012', 'tl013')      # robot beasts
def harden(m, p=6.):
    """machines do not stretch: where two parts share a point, the stronger one takes nearly all of it"""
    for q in m.P: W = q['A']['WEIGHTS_0'].astype(float); W /= np.maximum(W.max(1, keepdims=True), 1e-9); W = W ** p; q['A']['WEIGHTS_0'] = (W / W.sum(1, keepdims=True)).astype(np.float32)
def tee(m):
    if (m.J['skins'][0].get('extras') or {}).get('rest') == 'T': return None
    k = (m.J['skins'][0].get('extras') or {}).get('soft', 0.)
    if m.id in JOINTS: place(m, JOINTS[m.id])
    if m.id == 'tl019_werewolf_gray': reseat(m, 'thigh.L', 'shin.L', 'foot.L')
    if m.id.startswith(HARD + STEEL):
        from plates import plates; m.H = float(np.ptp(m.P[0]['A']['POSITION'][:, 1]))
        if 'thigh.FL' not in m.bones: print('  given back:', tidy(m, Body(m)))
        plates(m)
    if m.id in RELAX: m.id == 'tl019_werewolf_gray' and print('  closed', heal(m)); relax(m, RELAX[m.id])
    if 'thigh.FL' in m.bones: import beast as BS; g = BS.Beast(m); D, P = beast(m, g); rebind(m, D, P, k); return g.headturn
    b = Body(m); D = upright(m, b); sp = [round(float(np.clip((b.p('foot.' + s) - b.p('thigh.' + s))[0], *((0, 9) if s == 'L' else (-9, 0)))), 4) for s in 'LR']; rebind(m, D, None, k, floor=b.floor); m.J['skins'][0]['extras'].update(dict(spread=sp) if m.id.startswith(HARD) else {}); return b.headturn
if __name__ == '__main__':
    av = sys.argv[1:]; out = av[av.index('--out') + 1] if '--out' in av else None
    for i in [x for x in av if x not in ('--out', out)]: m = Anim(i, base=None); print(i, 'head was turned, tilted:', tee(m)); m.save(out)
