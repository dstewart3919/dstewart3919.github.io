"""The body of something alive: the joints a scan's simple skeleton leaves out, and flesh that moves over them.   add(m) -> what was done      python3 src/motion/anatomy.py --show id
Run on a model that rests in its T-pose (tpose.py), before cast.py / beast.py make the clips; they do it by themselves. Nothing of the sculpt changes: Style Pose is still the sculpt to the last point.
  spine      two joints more between hips and chest (spine0, ribs): the back bends as a curve, not at two places
  clav       collarbones: the shoulder itself comes up and forward with the arm
  toe        the foot rolls over its ball
  fingers    fa1 fa2 (index, middle), fb1 fb2 (ring, little), th1: closed by one number a clip sets on node grip.L / grip.R (fingers, second pair, thumb; GRIP0 = as sculpted)
  jaw        where a mouth is open (JAW)
  halves     half.arm, half.thigh: take half the turn of a shoulder or a hip, so the skin between keeps its volume
  flesh      small bones in the skin that follow rules in the page (lab-anim.js, node.extras.drive), no keys: bulge (a muscle that swells as its joint bends), jig (weight on a spring), breath, swing (a shoulder
             blade that slides with the leg), blink (eyelids)
Rules carry their own numbers, so a new body only needs its rows in the tables below."""
from motion import *; import tpose, check
GRIP0 = .30
NO_FLESH = ('trooper',)
DEAD = ('walker', 'tl030', 'tl031', 'tl032', 'tl033', 'tl049')      # they do not breathe or blink
# mouth: hinge and lower lip, from the head joint in shares of the body's height (up, ahead); drop: degrees of a wide open mouth, over what it is sculpted
JAW = {'tl032_zombie_exposed_torso': dict(hinge=(.025, .014), lip=(.003, .086), k=1.), 'tl033_zombie_hoodie': dict(hinge=(.033, .043), lip=(-.023, .111), k=.8), 'tl030_zombie_gray_suit': dict(hinge=(.035, .033), lip=(-.010, .075), k=.8),
       'tl031_zombie_blue_carrying': dict(hinge=(.005, .046), lip=(-.025, .095), k=.7, soft=.004), 'walker': dict(hinge=(-.011, -.008), lip=(-.028, .044), k=.8), 'tl049_zombie_ragged_tpose': dict(hinge=(.033, -.005), lip=(.021, .059), k=.4)}
# how much of it: bare skin moves more than a coat over it
FLESH = {'tl019_werewolf_gray': 1.3, 'tl032_zombie_exposed_torso': 1., 'tl033_zombie_hoodie': 1., 'tl049_zombie_ragged_tpose': .5, 'tl030_zombie_gray_suit': .5, 'tl031_zombie_blue_carrying': .5, 'walker': .5, 'tl048_soldier_olive_green': .45}
hat = lambda x, a, b: np.clip((x - a) / max(b - a, 1e-9), 0, 1)
sm_ = lambda u: u * u * (3 - 2 * u)
class Skin:
    """all weights as one table: points that share a place share their row"""
    def __init__(g, m):
        g.m = m; g.Q = [p for p in m.P if len(p['F']) and 'JOINTS_0' in p['A']]; V = np.vstack([p['A']['POSITION'] for p in g.Q]).astype(float); _, g.w = np.unique(np.round(V, 4), axis=0, return_inverse=True); g.w = g.w.ravel(); n = g.w.max() + 1; g.V = np.zeros((n, 3)); g.V[g.w] = V; g.D = np.zeros((n, len(m.bones))); J = np.vstack([p['A']['JOINTS_0'] for p in g.Q]).astype(int); W = np.vstack([p['A']['WEIGHTS_0'] for p in g.Q]).astype(float); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); c = np.bincount(g.w, minlength=n)[:, None]
        for j in range(W.shape[1]): np.add.at(g.D, (g.w, J[:, j]), W[:, j])
        g.D /= c; off = np.cumsum([0] + [len(p['A']['POSITION']) for p in g.Q]); g.F = np.vstack([g.w[p['F'] + o] for p, o in zip(g.Q, off)]); g.off = off
    def i(g, b): return g.m.bones.index(b)
    def grow(g): k = len(g.m.bones) - g.D.shape[1]; g.D = np.hstack([g.D, np.zeros((len(g.D), k))]) if k > 0 else g.D
    def write(g):
        g.grow(); o = np.argsort(-g.D, 1)[:, :4]; X = np.take_along_axis(g.D, o, 1); X[X < .004] = 0; X /= np.maximum(X.sum(1, keepdims=True), 1e-9)
        for p, a, b in zip(g.Q, g.off, g.off[1:]): p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = o[g.w[a:b]].astype(np.uint16), X[g.w[a:b]].astype(np.float32)
    def smooth(g, cols, n=6, on=None):
        """the weights of these bones among themselves, spread over the surface"""
        from scipy.sparse import coo_matrix, diags; N = len(g.V); E = np.vstack([g.F[:, [0, 1]], g.F[:, [1, 2]], g.F[:, [2, 0]]]); G = coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (N, N)).tocsr(); G.data[:] = 1; G = diags(1 / np.maximum(np.asarray(G.sum(1)).ravel(), 1)) @ G; T = g.D[:, cols].sum(1); X = g.D[:, cols].copy()
        for _ in range(n): X = .5 * X + .5 * (G @ X)
        X *= (T / np.maximum(X.sum(1), 1e-9))[:, None]; k = T > 0 if on is None else (T > 0) & on; g.D[np.ix_(k, cols)] = X[k]
def graft(m, name, parent, child, pivot):
    """a joint between two others. Returns nothing: clips are written again by retrack"""
    N = m.J['nodes']; m.bone(name, parent, pivot); i, c = m.node(name), m.node(child); u = m.par[c]; N[u]['children'].remove(c); N[i].setdefault('children', []).append(c); L = np.linalg.inv(m.W[i]) @ m.W[c]; sc = np.linalg.norm(L[:3, :3], axis=0); N[c]['translation'] = L[:3, 3].tolist(); N[c]['rotation'] = nq(mat2q(L[:3, :3] / sc)).tolist(); N[c].pop('matrix', None); m.world()
def world_turns(m):
    """every clip before the change: times, world turns away from rest"""
    R0 = {b: nq(mat2q(m.W[m.node(b)][:3, :3] / np.linalg.norm(m.W[m.node(b)][:3, :3], axis=0))) for b in m.bones}; o = {}
    for a in m.J['animations']: ts, P, W = check.fk(m, a, max(2, int(check.length(m, a) * 30) + 1)); o[a['name']] = (ts, {b: fixsign(nq(mul(W[b], np.tile(inv(R0[b]), (len(ts), 1))))) for b in W}, P)
    return o
half = lambda a, b, k=.5: slerp(a, b, k)
def retrack(m, old, rule, touched, pin=()):
    """rule: {new bone: f(world turns) -> its world turns}; touched: bones whose parent is another now; pin: these stay exactly where they were (front legs stand under them)"""
    N = m.J['nodes']; R0 = {b: nq(mat2q(m.W[m.node(b)][:3, :3] / np.linalg.norm(m.W[m.node(b)][:3, :3], axis=0))) for b in m.bones}
    for a in m.J['animations']:
        ts, D, P = old[a['name']]; n = len(ts); D = dict(D); P = dict(P)
        for b, f in rule.items(): D[b] = fixsign(nq(f(D)))
        for b in [*rule, *touched]:
            i = m.node(b); u = N[m.par[i]].get('name'); r = fixsign(nq(mul(inv(mul(D[u], np.tile(R0[u], (n, 1)))), mul(D[b], np.tile(R0[b], (n, 1)))))); a['channels'] = [c for c in a['channels'] if c['target'].get('node') != i or c['target']['path'] == 'scale']; t, v = _thin(ts, r, 7e-4); a['samplers'].append(dict(input=m._new(t[:, None]), output=m._new(v), interpolation='LINEAR')); a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=i, path='rotation')))
            if b in rule: P[b] = P[u] + rot(D[u], np.tile(m.W[i][:3, 3] - m.W[m.par[i]][:3, 3], (n, 1)))
            if b in pin: x = (rot(inv(mul(D[u], np.tile(R0[u], (n, 1)))), P[b] - P[u])) / np.linalg.norm(m.W[m.par[i]][:3, :3], axis=0); t, v = _thin(ts, x, 3e-4 * max(1., np.abs(x).max())); a['samplers'].append(dict(input=m._new(t[:, None]), output=m._new(v), interpolation='LINEAR')); a['channels'].append(dict(sampler=len(a['samplers']) - 1, target=dict(node=i, path='translation')))
CLAV = .17
def clav_of(s, arm, top): return lambda D: mul(D[top], _lim(part(mul(inv(D[top]), D[arm]), CLAV), 24))
def _lim(q, deg): a = 2 * np.degrees(np.arccos(np.clip(np.abs(q[:, 3]), 0, 1))); return np.stack([part(q[j:j + 1], min(1., deg / max(a[j], 1e-6)))[0] for j in range(len(q))])
def drive(m, b, **k): m.J['nodes'][m.node(b)]['extras'] = dict(drive={('from' if x == 'of' else x): ([round(float(z), 5) for z in v] if isinstance(v, (list, tuple, np.ndarray)) else round(float(v), 5) if isinstance(v, (float, np.floating)) else v) for x, v in k.items()})
def split_half(g, name, arm, pars, r):
    """a bone that takes half the turn of `arm`: the place where both meet is given to it"""
    m = g.m; N = m.J['nodes']; u = N[m.par[m.node(arm)]].get('name'); c = m.W[m.node(arm)][:3, 3].copy(); m.bone(name, u, c); g.grow(); drive(m, name, type='half', of=arm); ja, jp = g.i(arm), [g.i(p) for p in pars]; wp = g.D[:, jp].sum(1); wa = g.D[:, ja].copy(); T = wa + wp; f = wa / np.maximum(T, 1e-9); k = (T > .05) & (f > .002) & (f < .998); near = 1 - sm_(hat(np.linalg.norm(g.V - c, axis=1), r, 1.6 * r)); h = np.where(k, T * (1 - np.abs(2 * f - 1)) * near, 0); na = np.where(k, wa - h * .5, wa); np_ = np.where(k, wp - h * .5, wp); na, np_ = np.maximum(na, 0), np.maximum(np_, 0); s = np.where(k, T / np.maximum(na + np_ + h, 1e-9), 1); g.D[:, ja] = na * s; g.D[:, jp] *= (np_ * s / np.maximum(wp, 1e-9))[:, None]; g.D[:, g.i(name)] = h * s; return int((h > .05).sum())
def lump(g, name, parent, c, r, share=.55, **rule):
    """flesh: a small bone at c; skin within r (x, y, z) that follows `parent` follows it up to `share`"""
    m = g.m; m.bone(name, parent, c); g.grow(); drive(m, name, **rule); j = g.i(parent); d = (((g.V - c) / np.asarray(r, float)) ** 2).sum(1); w = np.exp(-d * 1.4) * share * g.D[:, j]; w[d > 2.6] = 0; g.D[:, j] -= w; g.D[:, g.i(name)] = w; return int((w > .05).sum())
def skin_at(g, c, d, bones, r):
    """the surface seen from c in direction d: how far out"""
    k = g.D[:, [g.i(b) for b in bones if b in g.m.bones]].sum(1) > .4; q = g.V - c; a = q @ d; o = np.linalg.norm(q - np.outer(a, d), axis=1); k &= (o < r) & (a > 0); return float(np.median(a[k])) if k.sum() > 5 else r
def trunk(g, B, ax=Y):
    """hips .. chest: weight by height (beasts: length) between the joints, soft"""
    m = g.m; B = [x for x in B if x in m.bones]; C = [g.i(x) for x in B]; y = np.array([m.W[m.node(x)][:3, 3] @ ax for x in B]); g.grow(); T = g.D[:, C].sum(1); v = g.V @ ax; W = np.zeros((len(v), len(B))); up = np.zeros((len(v), len(B) - 1))
    for i in range(1, len(B)): h = .55 * min(y[i] - y[i - 1], (y[i + 1] if i + 1 < len(B) else y[i] + (y[i] - y[i - 1])) - y[i]); up[:, i - 1] = sm_(hat(v, y[i] - h, y[i] + h))
    W[:, 0] = 1 - up[:, 0]
    for i in range(1, len(B) - 1): W[:, i] = up[:, i - 1] - up[:, i]
    W[:, -1] = up[:, -1]; W = np.maximum(W, 0); W /= W.sum(1, keepdims=True); k = T > .02; g.D[np.ix_(k, C)] = W[k] * T[k, None]
def fingers(g, b, s, H, rigid=False):
    m = g.m; hb = b.b['hand.' + s]; j = g.i(hb); sg = 1. if s == 'L' else -1.; on = g.D[:, j] > .5; V = g.V[on]; w0 = b.p('hand.' + s); x = (V[:, 0] - w0[0]) * sg
    if len(V) < 40: return None
    L = np.quantile(x, .995); pk = (x > .22 * L) & (x < .55 * L); palm = V[pk]; o = np.array([sg, 0, 0.]); K0 = np.median(V[(x > .44 * L) & (x < .58 * L)], 0); T = np.median(V[x > .86 * L], 0)
    # the palm's own plane: across the knuckles, and the side the fingers close to
    q = palm - palm.mean(0); q = q - np.outer(q @ o, o); ev, U = np.linalg.eigh(q.T @ q); n = unit(U[:, 1]) if abs(U[:, 0] @ o) > .5 else unit(U[:, 0]); n = unit(n - (n @ o) * o); wr = np.median(V[x < .2 * L], 0) if (x < .2 * L).sum() > 5 else w0; dev = (T - K0) @ n - unit(K0 - wr) @ n * np.linalg.norm(T - K0) * .0; n = n * np.sign(dev) if abs(dev) > .06 * L else n * np.sign(n @ [0, -1, 0] or 1); cr = unit(np.cross(n, o)); cv = V @ cr; z0, z1 = np.quantile(palm @ cr, [.06, .94]); zc, hw = (z0 + z1) / 2, (z1 - z0) / 2; mid_ = (x > .15 * L) & (x < .75 * L); out = [(cv[mid_] - zc).max(), (zc - cv[mid_]).max()]; flip = out[1] > out[0]      # the thumb says which side is the front
    if flip: cr, cv, zc = -cr, -cv, -zc
    K = K0 + cr * (zc - K0 @ cr); T = T + cr * (zc - T @ cr); d = unit(T - K); ax = unit(np.cross(d, unit(n - (n @ d) * d))); th = (x < .74 * L) & (x > .12 * L) & (cv > zc + hw * 1.0); M = K + (T - K) * .46; q = V[(x > .68 * L) & (x < .78 * L)]; M += n * ((np.median(q, 0) - M) @ n if len(q) else 0) * .5; across = g.V @ cr
    names = []; ln = np.linalg.norm(T - K); N = m.J['nodes']; u = (g.V - K) @ d; bw = .10 * ln if not rigid else .02 * ln; f1 = sm_(hat(u, -bw - .1 * ln, bw)); f2 = sm_(hat((g.V - M) @ d, -bw - .02 * ln, bw + .06 * ln)) * (not rigid); side = sm_(hat(across, zc - .25 * hw, zc + .25 * hw)); thumb = np.zeros(len(g.V)); gx = (g.V[:, 0] - w0[0]) * sg
    TH = None
    if th.sum() > 6: tv = V[th]; c = tv.mean(0); TH = c + cr * (zc + hw * .72 - c @ cr); TH[0] = w0[0] + sg * max(.16 * L, np.quantile((tv[:, 0] - w0[0]) * sg, .05)); thumb = sm_(hat(across, zc + hw * .75, zc + hw * 1.2)) * (1 - sm_(hat(gx, .74 * L, .86 * L))) * sm_(hat(gx, .08 * L, .22 * L))
    base = g.D[:, j].copy(); left = base * (1 - thumb)
    for nm, sd, ch in (('fa', side, 0), ('fb', 1 - side, 1)):
        a, c = f'{nm}1.{s}', f'{nm}2.{s}'; dz = cr * hw * (.45 if nm == 'fa' else -.45); m.bone(a, hb, K + dz); m.bone(c, a, M + dz); g.grow(); drive(m, a, type='curl', of='grip.' + s, ch=ch, axis=ax, deg=[-26., 60.7]); drive(m, c, type='curl', of='grip.' + s, ch=ch, axis=ax, deg=[-16., 37.3]); g.D[:, g.i(a)] = left * sd * f1 * (1 - f2); g.D[:, g.i(c)] = left * sd * f1 * f2; names += [a, c]
    g.D[:, j] = left * (1 - f1)
    if TH is not None: a = f'th1.{s}'; m.bone(a, hb, TH); g.grow(); drive(m, a, type='curl', of='grip.' + s, ch=2, axis=unit(ax * .5 + np.cross(o, -cr)), deg=[-10., 23.3]); g.D[:, g.i(a)] = base * thumb; names.append(a)
    if rigid: lumps(g, [hb, *names])
    i = m.node(hb); N.append(dict(name='grip.' + s, translation=[GRIP0] * 3)); N[i].setdefault('children', []).append(len(N) - 1); m.world(); return dict(length=round(float(L), 3), bones=names)
def lumps(g, names):
    """parts that are solid: every loose piece follows the bone most of it follows"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; C = [g.i(x) for x in names]; k = g.D[:, C].sum(1) > .9; E = np.vstack([g.F[:, [0, 1]], g.F[:, [1, 2]]]); E = E[k[E].all(1)]; n, lab = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(k), len(k))), False)
    for q in np.unique(lab[k]): r = k & (lab == q); w = g.D[np.ix_(r, C)].sum(0); g.D[np.ix_(r, C)] = np.eye(len(C))[w.argmax()]
def toes(g, b, s, H):
    m = g.m; ft = b.b['foot.' + s]; j = g.i(ft); V = g.V[g.D[:, j] > .5]; lo = V[V[:, 1] < b.floor + .05 * H]; z0, z1 = lo[:, 2].min(), lo[:, 2].max(); zb = z1 - .30 * (z1 - z0); x = lo[lo[:, 2] > zb][:, 0]; m.bone('toe.' + s, ft, [(x.min() + x.max()) / 2, b.floor + .014 * H, zb]); g.grow(); r = .09 * (z1 - z0); w = sm_(hat(g.V[:, 2], zb - r, zb + r)) * g.D[:, j]; g.D[:, j] -= w; g.D[:, g.i('toe.' + s)] = w; return round(float(zb), 3)
def jaw(g, b, H):
    t = JAW.get(g.m.id)
    if not t or 'jaw' in g.m.bones: return None
    m = g.m; hd = b.b['head']; h = b.p('head'); j = g.i(hd); hinge = h + np.array([0, t['hinge'][0], t['hinge'][1]]) * H; lip = h + np.array([0, t['lip'][0], t['lip'][1]]) * H; d = unit(lip - hinge); n = np.array([0, d[2], -d[1]]); m.bone('jaw', hd, hinge); g.grow(); q = g.V - hinge; u, v = q @ d, -(q @ n); L = np.linalg.norm(lip - hinge); soft = t.get('soft', .012) * H; w = sm_(hat(v, -soft * .2, soft)) * sm_(hat(u, .05 * L, .5 * L)); w = w * (1 - sm_(hat(v, t.get('deep', .075) * H, t.get('deep', .075) * 1.5 * H))) * g.D[:, j]; g.D[:, j] -= w; g.D[:, g.i('jaw')] = w; return int((w > .5).sum())
def remember(m):
    """the sculpt itself, to put back at the end"""
    if not m.S: return None
    tpose._bend(m, False); keep = [{k: p['A'][k].copy() for k in ('POSITION', 'NORMAL', 'TANGENT') if k in p['A']} for p in m.P]; tpose._bend(m, True); return keep
def sculpt(m, keep):
    """new joints and weights, the same sculpt: bound again in Style Pose"""
    if m.S:
        st = next(a for a in m.J['animations'] if a['name'] == 'Style Pose'); _, P, W = check.fk(m, st, 2); S = {}
        for x in m.bones: M = np.eye(4); q = np.asarray(W[x][0]); M[:3, :3] = np.stack([rot(q[None], e[None])[0] for e in np.eye(3)], 1); M[:3, 3] = P[x][0]; R_ = m.W[m.node(x)].copy(); R_[:3, :3] /= np.linalg.norm(R_[:3, :3], axis=0); S[x] = M @ np.linalg.inv(R_)
        m.S = S; tpose._bend(m, False)
        for p, k in zip(m.P, keep): p['A'].update(k)
        tpose._bend(m, True)
def upright(m, say=print):
    b = Body(m); H = b.P0[b.b['head']][1]; has = lambda x: x in m.bones; top = b.b['chest']; old = world_turns(m); rule, touched = {}, []; out = {}; flesh = FLESH.get(m.id, 0.); dead = m.id.startswith(DEAD); keep = None
    keep = remember(m)
    g = Skin(m); mid = lambda a, c, k=.5: m.W[m.node(a)][:3, 3] * (1 - k) + m.W[m.node(c)][:3, 3] * k; kids = {}
    if has('chest') and has('spine') and not has('spine0'):
        graft(m, 'spine0', 'hips', 'spine', mid('hips', 'spine', .5)); graft(m, 'ribs', 'spine', 'chest', mid('spine', 'chest', .5)); rule['spine0'] = lambda D: half(D['hips'], D['spine']); rule['ribs'] = lambda D: half(D['spine'], D['chest']); touched += ['spine', 'chest']; trunk(g, ['hips', 'spine0', 'spine', 'ribs', 'chest']); out['spine'] = 2
    for s in 'LR':
        ar = b.b['arm.' + s]
        if not has('clav.' + s):
            A = b.p('arm.' + s); hx = b.p('head')[0]; pv = np.array([hx + (A[0] - hx) * .2, A[1] - .012 * H, A[2] + .012 * H]); graft(m, 'clav.' + s, top, ar, pv); g.grow(); rule['clav.' + s] = clav_of(s, ar, top); touched.append(ar); ab = A - pv; L2 = ab @ ab; u = np.clip((g.V - pv) @ ab / L2, 0, 1.15); dist = np.linalg.norm(g.V - pv - np.outer(np.clip(u, 0, 1), ab), axis=1); w = .7 * sm_(hat(u, .1, .95)) * np.exp(-(dist / (.085 * H)) ** 2); j = g.i(top); d = w * g.D[:, j]; g.D[:, j] -= d; g.D[:, g.i('clav.' + s)] = d
        if not has('toe.' + s) and not m.id.startswith('tl019'): out.setdefault('toe', {})[s] = toes(g, b, s, H); ft = b.b['foot.' + s]; rule['toe.' + s] = lambda D, f=ft: D[f]
        if b.has('hand.' + s): out.setdefault('hand', {})[s] = fingers(g, b, s, H, rigid=m.id in NO_FLESH); hb = b.b['hand.' + s]
    out['jaw'] = jaw(g, b, H)
    if m.id not in NO_FLESH:
        k = flesh
        for s in 'LR':
            sg = 1. if s == 'L' else -1.; ar, fo, th, sh = (b.b[x + '.' + s] for x in ('arm', 'fore', 'thigh', 'shin')); a0, a1, t0, t1, f0 = b.p('arm.' + s), b.p('fore.' + s), b.p('thigh.' + s), b.p('shin.' + s), b.p('foot.' + s); la, lt, ls = np.linalg.norm(a1 - a0), np.linalg.norm(t1 - t0), np.linalg.norm(f0 - t1)
            out.setdefault('half', []).append(split_half(g, 'half.arm.' + s, ar, ['clav.' + s, top], .11 * H)); out['half'].append(split_half(g, 'half.thigh.' + s, th, [x for x in ('hips', 'spine0') if has(x)], .12 * H))
            if k: 
                c = a0 + (a1 - a0) * .48; r = skin_at(g, c, Z, [ar], .05 * H); lump(g, 'bicep.' + s, ar, c + Z * r * .75, (.24 * la, 1.1 * r, .9 * r), .7, type='bulge', of=fo, deg=[15., 115.], by=Z * .30 * r * k + np.array([-sg, 0, 0]) * .05 * la)
                c = t0 + (t1 - t0) * .42; r = skin_at(g, c, Z, [th], .06 * H); lump(g, 'quad.' + s, th, c + Z * r * .7, (1.1 * r, .28 * lt, .8 * r), .6, type='jig', f=5.2, z=.22, most=.20 * r * k, give=.75)
                c = t1 + (f0 - t1) * .27; r = skin_at(g, c, -Z, [sh], .05 * H); lump(g, 'calf.' + s, sh, c - Z * r * .7, (1.1 * r, .24 * ls, .8 * r), .65, type='bulge', of=b.b['foot.' + s], deg=[8., 42.], by=-Z * .24 * r * k + np.array([0, .03 * ls, 0]))
                hp = b.p('hips'); c = np.array([t0[0] * .95, t0[1] + .015 * H, t0[2]]); r = skin_at(g, c, -Z, ['hips', th, 'spine0', 'half.thigh.' + s], .05 * H); lump(g, 'glute.' + s, 'hips', c - Z * r * .75, (.06 * H, .055 * H, .7 * r), .6, type='jig', f=4.6, z=.24, most=.16 * r * k, give=.7)
        ch = m.W[m.node(top)][:3, 3]; c = ch + np.array([0, .035 * H, 0]); r = skin_at(g, c, Z, [top, 'ribs', 'clav.L', 'clav.R'], .07 * H)
        if not dead: lump(g, 'lung', top, c + Z * r * .6, (.12 * H, .09 * H, .9 * r), .8, type='breath', by=np.array([0, .0035, .0075]) * H)
        sp = 'spine' if has('spine') else 'spine2' if has('spine2') else top; c = b.p('hips') * .45 + m.W[m.node(sp)][:3, 3] * .55; pr = 'spine0' if has('spine0') else 'spine1' if has('spine1') else 'hips'; r = skin_at(g, c, Z, ['hips', 'spine0', 'spine', 'spine1', 'spine2'], .07 * H)
        if k: lump(g, 'belly', pr, c + Z * r * .7, (.10 * H, .075 * H, .75 * r), .7, type='jig', f=3.6, z=.22, most=.13 * r * k, give=.8, **({} if dead else dict(breath=[0., 0., .006 * H])))
    if m.id.startswith(('tl019', 'tl031')):
        for s in 'LR': g.smooth([g.i(x) for x in (top, 'ribs', 'clav.' + s, 'half.arm.' + s, b.b['arm.' + s])], 50 if 'tl019' in m.id else 24)
    g.write(); m.world(); retrack(m, old, rule, touched); ex = m.J['skins'][0].setdefault('extras', {}); ex['alive'] = dict(breath=0. if dead else .27 if 'tl019' not in m.id else .2, dead=bool(dead))
    sculpt(m, keep)
    m._lab(); say('  anatomy:', len(m.bones), 'joints', {k: v for k, v in out.items() if k not in ('hand',)}, 'fingers', {s: v and v['length'] for s, v in out.get('hand', {}).items()}); return out
LID = {'rex': dict(c=(.411, 4.411, 4.615), r=.0745, color=(.050, .037, .023), open=56.), 'stego': dict(c=(.150, 1.070, 3.861), r=.0530, color=(.062, .050, .025), open=54.)}
def lids(m):
    """upper eyelids: a piece of a shell round the eyeball, rolled up under the brow until it blinks"""
    t = LID.get(m.id)
    if not t: return 0
    for s, sg in (('L', 1.), ('R', -1.)):
        c = np.array(t['c']) * [sg, 1, 1]; nm = 'lid.' + s; m.bone(nm, 'head', c); m.J['nodes'][m.node(nm)]['extras'] = dict(drive=dict(type='blink', axis=[0., 0., float(-sg)], deg=float(t['open'] + 36))); nu, nv = 25, 15; V = []
        for q in (1., .93):
            for u in np.linspace(0, 1, nu):
                for v in np.linspace(-1, 1, nv): a, b_ = np.radians(t['open'] + 104 * u - 10 * (1 - u) * v * v * 0), np.radians(70 * v); d = np.array([np.cos(a) * np.cos(b_), np.sin(a) * np.cos(b_), np.sin(b_)]); V.append(c + d * [sg, 1, 1] * t['r'] * (q + .014 * np.sin(u * 34) * (1 - u) * (q > .95)))
        V = np.array(V); n = nu * nv; F = []
        for i in range(nu - 1):
            for j in range(nv - 1): a, b_, e, f = i * nv + j, i * nv + j + 1, (i + 1) * nv + j, (i + 1) * nv + j + 1; F += [[a, e, b_], [b_, e, f], [n + a, n + b_, n + e], [n + b_, n + f, n + e]]
        F += [x for j in range(nv - 1) for x in ([j, j + 1, n + j], [j + 1, n + j + 1, n + j])]; F = np.array(F); F = F if sg > 0 else F[:, ::-1]; m.add(V, F, bone=nm, color=t['color'], rough=.75, metal=0., wear=0.)
    return 2
def quadruped(m, say=print):
    """beasts and dinosaurs: runs last, on finished clips"""
    has = lambda x: x in m.bones; W = lambda x: m.W[m.node(x)][:3, 3].copy(); old = world_turns(m); rule, touched, pin, out = {}, [], [], {}; keep = remember(m); lid = lids(m); g = Skin(m); H = float(np.ptp(g.V[:, 1])); i = m.id; between = lambda a, c, k: (lambda D: slerp(D[a], D[c], k)); lerp = lambda a, c, k: W(a) * (1 - k) + W(c) * k
    if i == 'tl020_werewolf_black_spiked':
        p0, p1 = lerp('hips', 'spine', .5), lerp('spine', 'chest', .5); graft(m, 'spine0', 'hips', 'spine', p0); graft(m, 'ribs', 'spine', 'chest', p1); rule = dict(spine0=between('hips', 'spine', .5), ribs=between('spine', 'chest', .5)); touched = ['spine', 'chest']; pin = ['chest']; trunk(g, ['hips', 'spine0', 'spine', 'ribs', 'chest'], unit(W('chest') - W('hips')))
    if i == 'stego':
        p0, p1 = lerp('root', 'chest', .33), lerp('root', 'chest', .66); graft(m, 'back', 'root', 'chest', p0); graft(m, 'ribs', 'back', 'chest', p1); rule = dict(back=between('root', 'chest', .33), ribs=between('root', 'chest', .66)); touched = ['chest']; pin = ['chest']; trunk(g, ['root', 'back', 'ribs', 'chest'], unit(W('chest') - W('root')))
    g.grow(); legs = [(f'thigh.{k}', f'shin.{k}', f'foot.{k}', k) for k in ('FL', 'FR', 'HL', 'HR') if has('thigh.' + k)] or [(f'thigh.{s}', f'shin.{s}', f'ankle.{s}', 'H' + s) for s in 'LR' if has('thigh.' + s)] or [x for s in 'LR' if has('thigh_' + s) for x in ((f'thigh_{s}', f'shin_{s}', f'foot_{s}', 'H' + s), (f'arm_{s}', f'fore_{s}', f'hand_{s}', 'F' + s))]
    for th, sh, ft, k in legs:
        sg = 1. if k[1] == 'L' else -1.; a, b_, c = W(th), W(sh), W(ft); l = np.linalg.norm(b_ - a); up = m.J['nodes'][m.par[m.node(th)]].get('name'); fam = [x for x in (up, 'spine0', 'back', 'ribs') if has(x)][:2]; out.setdefault('half', []).append(split_half(g, 'half.' + th, th, fam, .9 * l)); sd = np.array([sg, 0, 0]); r = skin_at(g, a * .6 + b_ * .4, sd, [th, 'half.' + th], .6 * l)
        if k[0] == 'F': lump(g, 'scap.' + k, up, a + np.array([0, .30 * l, -.1 * l]) + sd * r * .5, (1.2 * r, .55 * l, .5 * l), .75, type='swing', of=th, by=[0, 0, .11 * l], up=[0, .05 * l, 0]); lump(g, 'flex.' + k, th, a * .62 + b_ * .38 + sd * r * .7, (1. * r, .42 * l, .4 * l), .6, type='bulge', of=sh, deg=[10., 75.], by=sd * .13 * r)
        else: lump(g, 'flex.' + k, th, a * .60 + b_ * .40 + sd * r * .7, (1. * r, .48 * l, .5 * l), .6, type='bulge', of=sh, deg=[10., 75.], by=sd * .12 * r); q = a * .35 + b_ * .65 + sd * r * .5; lump(g, 'sway.' + k, th, q + [0, 0, -.12 * l], (1.1 * r, .4 * l, .45 * l), .45, type='jig', f=3.4 if H < 3 else 2.2, z=.2, most=.07 * l, give=.8)
    low = lambda c, fam: float(-skin_at(g, c, -Y, fam, .12 * H)); k = {'rex': ('spine1', ['hips', 'spine1', 'spine2'], 2.0), 'stego': ('back', ['root', 'back', 'ribs', 'chest'], 2.2), 'tl020_werewolf_black_spiked': ('spine', ['hips', 'spine0', 'spine', 'ribs', 'chest'], 3.2), 'tl018_celestial_wolf_purple': ('hips', ['hips', 'chest'], 3.)}[i]; L = {'rex': 1.5, 'stego': 1.5, 'tl020_werewolf_black_spiked': .6, 'tl018_celestial_wolf_purple': .3}[i]; c = W(k[0])
    if i != 'tl018_celestial_wolf_purple': d = -low(c, k[1]); lump(g, 'belly', k[0], c - Y * d * .72, (.55 * L, .6 * d, .55 * L), .75, type='jig', f=k[2], z=.2, most=.07 * d, give=.85, breath=[0, -.035 * d, 0])
    ch = {'rex': 'spine2', 'stego': 'ribs'}.get(i, 'ribs' if has('ribs') else 'chest'); c = W(ch)
    for s, sg in (('L', 1.), ('R', -1.)): sd = np.array([sg, 0, 0]); r = skin_at(g, c, sd, k[1], .15 * H); lump(g, 'lung.' + s, ch, c + sd * r * .8, (.55 * r, .9 * r, .45 * L), .75, type='breath', by=sd * .045 * r + Y * .01 * r)
    if i == 'rex': c = (W('neck1') + W('neck0')) / 2; d = -low(c, ['neck0', 'neck1', 'spine2']); lump(g, 'throat', 'neck1', c - Y * d * .8 + Z * .1, (.45, .5 * d, .6), .6, type='jig', f=2.6, z=.18, most=.10 * d, give=.9, breath=[0, -.03 * d, .0])
    if i in ('rex', 'stego'):      # the change from trunk to leg takes more skin
        for th, sh, ft, k in legs: up = m.J['nodes'][m.par[m.node(th)]].get('name'); g.smooth([g.i(x) for x in (up, 'spine1' if i == 'rex' else 'back', 'ribs', 'half.' + th, th) if has(x)], 110)
    g.write(); m.world(); rule and retrack(m, old, rule, touched, pin); m.J['skins'][0].setdefault('extras', {})['alive'] = dict(breath={'rex': .12, 'stego': .13}.get(i, .24), dead=False); sculpt(m, keep); m._lab(); say('  anatomy:', len(m.bones), 'joints', 'spine', list(rule), 'lids', lid, out); return out
def add(m, say=print):
    if (m.J['skins'][0].get('extras') or {}).get('alive'): return None
    return upright(m, say) if any(x in m.bones for x in ('arm.L', 'upperarm.L')) and 'ankle.L' not in m.bones else None
from animate import _thin
if __name__ == '__main__':
    av = sys.argv[1:]; o = av[av.index('--out') + 1] if '--out' in av else None
    for i in [x for x in av if x not in ('--out', o)] or ['rex', 'stego', 'tl018_celestial_wolf_purple']: print(i); m = Anim(i, base='1bb3537'); quadruped(m); m.save(o)
