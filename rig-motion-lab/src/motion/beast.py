"""Motion for four-legged bodies.   python3 src/motion/beast.py [ids ...] [--out folder] [--only Walk,Run] [--check]
The gaits are worked out, not drawn: say when each foot is down (PH), how long (duty) and how far it travels; the rest follows.
  trunk   every standing foot pushes with a soft force; weight against push, summed twice over the stride, gives the rise and fall and the nodding of the trunk. A gallop leaves the ground by itself.
  spine   rounds up when the feet gather under the body and stretches when they reach out (gallop); sways with the hind feet (walk)
  feet    planted: the ball of the foot runs back exactly with the ground while the heel peels off; in the air: a smooth curve whose ends already move with the ground, so nothing snaps on landing
  legs    solved from the feet up: front legs fold back at the elbow, hind legs forward at the knee, always; soles stand on the floor by the real mesh
  head    stays level while the body works; the tail follows late (the viewer's springs add the rest)
One-shots (Roar, Pounce, Swipe ...) use the same solver: give the trunk and the paws, the legs are found.
New beast: bones hips spine chest neck head, thigh/shin/foot .FL .FR .HL .HR (jaw, tail1.. if there); add it to CAST.   The checks at the end are the ones of check.py: floor, slip, folding side, loop."""
from motion import *; from motion import _thin; import check, re
FEET = ('FL', 'FR', 'HL', 'HR'); X = np.array([1., 0, 0]); TAU = 2 * np.pi
def E(v): v = np.asarray(v, float); return mul(mul(turn(Y, v[:, 1]), turn(X, v[:, 0])), turn(Z, v[:, 2]))      # degrees: nod (down +), turn (left +), roll
ease = lambda u: np.clip(u, 0, 1) ** 3 * (np.clip(u, 0, 1) * (np.clip(u, 0, 1) * 6 - 15) + 10)
hump = lambda t, a, b, up=.3, dn=.3: ease((t - a) / up) * (1 - ease((t - b + dn) / dn))
def kick(t, t0, f=2., d=5.): u = np.maximum(t - t0, 0); return np.exp(-d * u) * np.sin(TAU * f * u)
def arcs(a, b):
    """shortest turns taking directions a to b (n x 3 each)"""
    w = 1 + (a * b).sum(1); c = np.cross(a, b); return nq(np.concatenate([c, np.maximum(w, 1e-6)[:, None]], 1))
def vec(x=0., y=0., z=0.): return np.stack(np.broadcast_arrays(*(np.asarray(v, float) for v in (x, y, z))), 1)
class Beast:
    def __init__(g, m):
        g.m = m; N = m.J['nodes']; g.P0 = {b: m.W[m.node(b)][:3, 3].copy() for b in m.bones}; g.W0 = {b: nq(mat2q(m.W[m.node(b)][:3, :3] / np.linalg.norm(m.W[m.node(b)][:3, :3], axis=0))) for b in m.bones}; g.up = {b: N[m.par[m.node(b)]].get('name') if m.node(b) in m.par else None for b in m.bones}; g.order = []; [g._o(b) for b in m.bones]
        g.floor = min(float(q['A']['POSITION'][np.unique(q['F']), 1].min()) for q in m.P if len(q['F'])); g.sole, g.ball, g.L = {}, {}, {}; g.H = max(float(q['A']['POSITION'][np.unique(q['F']), 1].max()) for q in m.P if len(q['F'])) - g.floor
        for k in FEET:
            V = np.vstack([q['A']['POSITION'][u][q['A']['JOINTS_0'][u, q['A']['WEIGHTS_0'][u].argmax(1)] == m.bones.index('foot.' + k)] for q in m.P if len(q['F']) for u in [np.unique(q['F'])]]); lo = V[V[:, 1] < V[:, 1].min() + .25 * np.ptp(V[:, 1])]
            try: from scipy.spatial import ConvexHull; lo = lo[ConvexHull(lo).vertices]
            except Exception: lo = lo[::max(1, len(lo) // 300)]
            g.sole[k] = lo - g.p('foot', k); c = g.sole[k]; f = c[c[:, 1] < c[:, 1].min() + .04 * g.H]; g.ball[k] = np.array([f[:, 0].mean(), f[:, 1].min(), np.quantile(f[:, 2], .72)]); g.L[k] = (np.linalg.norm(g.p('shin', k) - g.p('thigh', k)), np.linalg.norm(g.p('foot', k) - g.p('shin', k)))
        g.h = np.mean([g.p('thigh', k)[1] - g.floor for k in FEET]); g.mid = (g.P0['hips'] + g.P0['chest']) / 2 * [0, 1, 1]; g.flat = {k: g.p('foot', k)[1] - g.floor - (g.p('foot', k)[1] + g.sole[k][:, 1].min() - g.floor) for k in FEET}
        # where a foot belongs when the body walks: under its own hip, halfway to how it was sculpted, left and right alike
        g.home = {}
        for a in 'FH':
            dz = np.mean([(g.p('foot', a + s) + g.ball[a + s] - g.p('thigh', a + s))[2] for s in 'LR']); dx = np.mean([abs((g.p('foot', a + s) + g.ball[a + s])[0]) for s in 'LR']); hx = np.mean([abs(g.p('thigh', a + s)[0]) for s in 'LR'])
            for s, q in (('L', 1), ('R', -1)): g.home[a + s] = np.array([q * (hx + .45 * (dx - hx)), g.floor, g.p('thigh', a + s)[2] + .18 * dz + (.02 if a == 'F' else -.05) * g.h])      # the ball of the foot
        g.stand = {k: np.array([g.p('foot', k)[0] + g.ball[k][0], g.floor, g.p('foot', k)[2] + g.ball[k][2]]) for k in FEET}
    def _o(g, b):
        if b in g.order: return
        if g.up[b] in g.m.bones: g._o(g.up[b])
        g.order.append(b)
    def p(g, k, f): return g.P0[f'{k}.{f}']
    def solve(g, t, loop, body=None, turnb=None, flex=None, loc=None, ball=None, pitch=None, yaw=None, down=None, root=None, reach=True, given=None):
        """body: path of the trunk's middle (n x 3, metres away from rest); turnb: its turns; flex: chest against hips; loc: {bone: turns against its parent}; ball: {foot: n x 3 places of the ball}; pitch, yaw: {foot: degrees}; down: {foot: n bool}; root: path of everything"""
        n = len(t); z3 = np.zeros((n, 3)); body = z3 if body is None else body; D0 = E(z3 if turnb is None else turnb); fl = z3 if flex is None else flex; loc = dict(loc or {}); ball = ball or {k: np.tile(g.stand[k], (n, 1)) for k in FEET}; pitch = pitch or {}; yaw = yaw or {}; down = down or {k: np.ones(n, bool) for k in FEET}
        ang = lambda d: {k: d.get(k, np.zeros(n)) + np.zeros(n) for k in FEET}; pitch, yaw = ang(pitch), ang(yaw); loc.setdefault('spine', fl * .5); loc.setdefault('chest', fl * .5)
        F = {k: mul(turn(Y, yaw[k]), turn(X, pitch[k])) for k in FEET}; A = {}
        for k in FEET:      # ankle from ball and foot; the sole never under the floor, and on it while the foot is down
            a = ball[k] - rot(F[k], np.tile(g.ball[k], (n, 1))); lo = np.min(np.stack([rot(F[k], np.tile(v, (n, 1)))[:, 1] for v in g.sole[k]]), 0) + a[:, 1] - g.floor; w = smooth(down[k].astype(float), 1.5, loop); a[:, 1] += np.where(lo < 0, -lo, -lo * np.where(down[k], 1, 0) * w); A[k] = a
        def trunk(dy):
            if given: return {b: q.copy() for b, q in given[0].items() if b.split('.')[-1] not in FEET or b.startswith('thigh')}, {b: x + dy for b, x in given[1].items()}
            D, P = {}, {}
            for b in g.order:
                u = g.up[b]
                if b.split('.')[0] in ('thigh', 'shin', 'foot') and '.' in b and b.split('.')[1] in FEET and not b.startswith('thigh'): continue
                if b == 'hips': D[b] = mul(D0, E(-fl * .25)); P[b] = g.mid + body + dy + rot(D0, np.tile(g.P0['hips'] - g.mid, (n, 1))); continue
                if u is None or u not in D: D[b] = np.tile([0, 0, 0, 1.], (n, 1)); P[b] = np.tile(g.P0[b], (n, 1)); continue
                P[b] = P[u] + rot(D[u], np.tile(g.P0[b] - g.P0[u], (n, 1))); D[b] = mul(D[u], E(loc[b] + z3)) if b in loc else D[u].copy()
            return D, P
        D, P = trunk(z3)
        if reach:      # the trunk comes down where a standing foot could not be reached
            low = np.zeros(n)
            for k in FEET: d = P['thigh.' + k] - A[k]; r = sum(g.L[k]) * .985; top = np.sqrt(np.maximum(r * r - d[:, 0] ** 2 - d[:, 2] ** 2, .01)); w = smooth(down[k].astype(float), 2, loop); low = np.maximum(low, np.maximum(d[:, 1] - top, 0) * w)
            lo = np.maximum(smooth(low, 2.5, loop), low) if low.max() > 0 else low; D, P = trunk(vec(0 * lo, -lo, 0)) if low.max() > 0 else (D, P); hi = np.zeros(n)
            for k in FEET: d = P['thigh.' + k] - A[k]; r = abs(g.L[k][0] - g.L[k][1]) + .14 * g.L[k][0]; hi = np.maximum(hi, np.maximum(np.sqrt(np.maximum(r * r - d[:, 0] ** 2 - d[:, 2] ** 2, 0)) - d[:, 1], 0) * np.clip(2 - (A[k][:, 1] - g.p('foot', k)[1]) / (.04 * g.h), 0, 1))      # and never so low that a leg cannot fold any further
            if hi.max() > 0: D, P = trunk(vec(0 * lo, np.maximum(smooth(hi, 2.5, loop), hi) - lo, 0))
        if given: P = {b: x for b, x in P.items() if b.split('.')[-1] not in FEET or b.startswith('thigh')}
        g.lift(D, P, n, loop)
        for k in FEET:
            hip = P['thigh.' + k]; par = D[g.up['thigh.' + k]]; l1, l2 = g.L[k]; sg = -1. if k[0] == 'F' else 1.; d = A[k] - hip; r = np.linalg.norm(d, axis=1); rc = np.clip(r, abs(l1 - l2) + .08 * l1, (l1 + l2) * .997); e = d / r[:, None]
            a0, b0 = g.p('shin', k) - g.p('thigh', k), g.p('foot', k) - g.p('shin', k); e0 = unit(a0 + b0); q0 = a0 - (a0 @ e0) * e0; q0 = q0 / np.linalg.norm(a0); q0 = unit(np.array([q0[0], 0, sg * max(.35, abs(q0[2]))]))      # which way the joint folds, in the trunk's frame
            el = rot(inv(par), e); pole = rot(par, rot(arcs(np.tile(e0, (n, 1)), el), np.tile(q0, (n, 1)))); pole = unit(pole - (pole * e).sum(1)[:, None] * e); ca = np.clip((l1 * l1 + rc * rc - l2 * l2) / (2 * l1 * rc), -1, 1); kn = hip + e * (l1 * ca)[:, None] + pole * (l1 * np.sqrt(1 - ca * ca))[:, None]; an = hip + e * rc[:, None]; h1 = unit(np.cross(pole, e)); pr = unit(q0 - (q0 @ e0) * e0); h0 = unit(np.cross(pr, e0))
            for b, x0, x1 in (('thigh', a0, kn - hip), ('shin', b0, an - kn)): D[f'{b}.{k}'] = nq(mat2q(frame(x1, h1) @ frame(x0, h0).T))
            D['foot.' + k] = F[k]; P['shin.' + k] = kn; P['foot.' + k] = an; g.miss = max(getattr(g, 'miss', 0) if k != 'FL' else 0, float((np.linalg.norm(an - A[k], axis=1) * down[k]).max()))
        for b in g.order:      # parts on the legs
            if b not in D: u = g.up[b]; D[b] = D[u].copy(); P[b] = P[u] + rot(D[u], np.tile(g.P0[b] - g.P0[u], (n, 1)))
        o = Clip(); o.t, o.loop, o.D, o.P, o.root = t, loop, {b: fixsign(nq(q)) for b, q in D.items()}, P, root; return o
    def lift(g, D, P, n, loop):
        """a tail never goes through the floor: its root turns up by as much as is needed"""
        T = [b for b in g.order if re.match(r'tail\d$', b)]
        if not T: return
        if not hasattr(g, 'tailpts'):
            g.tailpts = {}
            for b in T: V = np.vstack([q['A']['POSITION'][u][q['A']['JOINTS_0'][u, q['A']['WEIGHTS_0'][u].argmax(1)] == g.m.bones.index(b)] for q in g.m.P if len(q['F']) for u in [np.unique(q['F'])]]); g.tailpts[b] = V[np.argsort(V[:, 1])[::max(1, len(V) // 60)]] - g.P0[b] if len(V) else np.zeros((1, 3))
            g.taillow = min(float((g.P0[b] + v)[1]) for b in T for v in g.tailpts[b])
        o = P[T[0]]; Q = np.concatenate([P[b][None] + np.stack([rot(D[b], np.tile(v, (n, 1))) for v in g.tailpts[b]]) for b in T]) - o; ax = rot(D['hips'], np.tile(X, (n, 1))); best = np.zeros(n); lim = min(g.floor, g.taillow) + .004 * g.H
        for a in range(0, 64, 4):
            q = np.concatenate([ax * np.sin(np.radians(a) / 2), np.full((n, 1), np.cos(np.radians(a) / 2))], 1); y = np.stack([rot(q, v)[:, 1] for v in Q]).min(0) + o[:, 1]; bad = y < lim; best = np.where(bad, a + 4, best)
            if not bad.any(): break
        if best.max() == 0: return
        from scipy.ndimage import maximum_filter1d; best = smooth(maximum_filter1d(best, 7, mode='wrap' if loop else 'nearest'), 2.5, loop); q = np.concatenate([ax * np.sin(np.radians(best) / 2)[:, None], np.cos(np.radians(best) / 2)[:, None]], 1)
        for b in T: P[b] = o + rot(q, P[b] - o); D[b] = mul(q, D[b])
    def write(g, o, name, speed=0., **ex):
        m = g.m; N = m.J['nodes']; n = len(o.t); t = o.t; W = {b: mul(o.D[b], np.tile(g.W0[b], (n, 1))) for b in g.order}; A = dict(name=name, channels=[], samplers=[])
        def add(b, path, v, eps):
            q, x = _thin(t, v, eps); A['samplers'].append(dict(input=m._new(q[:, None]), output=m._new(x), interpolation='LINEAR')); A['channels'].append(dict(sampler=len(A['samplers']) - 1, target=dict(node=m.node(b), path=path)))
        for b in g.order:
            i = m.node(b); u = g.up[b]; l0 = np.array(N[i].get('rotation', [0, 0, 0, 1.]), float); wp = W[u] if u in W else np.tile(nq(mat2q(m.W[m.par[i]][:3, :3] / np.linalg.norm(m.W[m.par[i]][:3, :3], axis=0))) if i in m.par else np.array([0, 0, 0, 1.]), (n, 1)); l = fixsign(nq(mul(inv(wp), W[b]))); l = l * np.sign((l[0] @ l0) or 1)
            if o.loop: l[-1] = l[0] * np.sign((l[0] @ l[-2]) or 1)
            if np.abs(l - l0).max() > 4e-4: add(b, 'rotation', l, 8e-4)
        i = m.node('hips'); Mp = m.W[m.par[i]]; x = (o.P['hips'] - Mp[:3, 3]) @ np.linalg.inv(Mp[:3, :3]).T
        if o.loop: x[-1] = x[0]
        add('hips', 'translation', x, 3e-4 * g.H)
        if o.root is not None: i = m.node('root'); s = np.linalg.norm(m.W[m.par[i]][:3, 0]) if i in m.par else 1.; add('root', 'translation', np.array(N[i].get('translation', [0, 0, 0.])) + o.root / s, 3e-4 * g.H)
        A['extras'] = dict(loop=bool(o.loop), speed=round(float(speed), 3), motion='beast', **{k: v for k, v in ex.items() if v is not None}); L = m.J['animations']; old = next((k for k, a in enumerate(L) if a['name'] == name), None)
        if old is None: L.append(A)
        else: L[old] = A
# touch-down of each foot (share of the stride), share of the stride on the ground, reach of a step and stride time (by hip height)
GAIT = dict(Walk=dict(PH=dict(HL=0., FL=.24, HR=.5, FR=.74), duty=.64, step=.62, T=1.06, lift=.15, sway=.030, wag=4.0, flex=0., low=.03, peel=20),
            Trot=dict(PH=dict(HL=0., FR=.03, HR=.5, FL=.53), duty=.44, step=.66, T=.66, lift=.20, sway=.010, wag=3.0, flex=0., low=.05, peel=24),
            Run=dict(PH=dict(HL=0., HR=.11, FR=.47, FL=.59), duty=.27, step=.74, T=.53, lift=.24, sway=.0, wag=1.5, flex=12., low=.08, peel=30),
            Stalk=dict(PH=dict(HL=0., FL=.25, HR=.5, FR=.75), duty=.76, step=.52, T=1.75, lift=.12, sway=.022, wag=5.5, flex=0., low=.24, peel=14))
def gait(g, name, soft=1., tail=0, quick=1., head=(0., 0.), jaw=0., fps=60, **over):
    q = {**GAIT[name], **over}; h = g.h; T = q['T'] * np.sqrt(h) / quick; n = int(round(T * fps)) + 1; t = np.linspace(0, T, n); u = t / T; duty = q['duty']; S = q['step'] * h; v = S / (duty * T); ball, pit, down = {}, {}, {}; force = np.zeros(n); torque = np.zeros(n); zb = g.P0['hips'][2] * .5 + g.P0['chest'][2] * .5; half = (g.P0['chest'][2] - g.P0['hips'][2]) / 2
    for k in FEET:
        a = (u - q['PH'][k]) % 1; on = a < duty; s = np.clip((a - duty) / (1 - duty), 0, 1); dz = np.where(on, S * (.5 - a / duty), 0); m0 = -v * T * (1 - duty) * .62; s2, s3 = s * s, s ** 3; air = (2 * s3 - 3 * s2 + 1) * (-S / 2) + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * (S / 2) + (s3 - s2) * m0; up = np.sin(np.pi * s) ** 1.3 * (1 - .25 * s) * q['lift'] * h * (1.15 if k[0] == 'H' and name == 'Run' else 1)
        peel = q['peel']; pt = np.where(on, peel * ease((a / duty - .62) / .38), peel * (1 - ease(s / .55)) + 1.1 * peel * hump(s, .02, .8, .3, .4) - 9 * hump(s, .62, 1.0001, .25, .06)); c = g.home[k]; ball[k] = vec(c[0] * (1 if name != 'Run' else .8), c[1] + np.where(on, 0, up), c[2] + np.where(on, dz, air)); pit[k] = pt; down[k] = on; w = np.where(on, np.sin(np.pi * a / duty), 0) * np.pi / 2 / duty / 4; force += w; torque += w * (1. if k[0] == 'F' else -1.)
    def twice(f):      # periodic double sum, zero mean
        f = f[:-1] - f[:-1].mean(); c = np.fft.rfft(f); w = TAU * np.arange(len(c)) / T; w[0] = 1; c = -c / w ** 2; c[0] = 0; x = np.fft.irfft(c, len(f)); return np.r_[x, x[0]]
    grav = 9.81; y = np.clip(twice(force * grav), -.12 * h, .12 * h) * (.9 if name != 'Walk' else .8); nod = -np.degrees(twice(torque * grav * half / (half ** 2 * 1.25 + .1 * h * h))); nod = nod * min(1., 7. / max(np.abs(nod).max(), 1e-6)); ph = TAU * u; hind = ph - TAU * (duty / 2)                                     # at 0 the left hind foot is under the body
    sway = q['sway'] * h * np.cos(hind); wag = q['wag']; fx = q['flex'] * soft; gather = np.cos(ph - TAU * .90); flex = vec(fx * gather + (1.5 * np.cos(2 * hind) if not fx else 0), -wag * np.sin(ph + .3) * 1.2, 0)
    body = vec(sway, y - q['low'] * h, (.03 * h * np.cos(2 * hind) if not fx else .05 * h * np.sin(ph))); tb = vec(nod, wag * np.sin(ph + .3) * .55, 1.1 * wag * .35 * np.cos(hind)); nk = vec(head[0] * .5 - .55 * nod - .35 * flex[:, 0], .5 * wag * np.sin(ph + .3), 0); hd = vec(head[0] * .5 + head[1] - .35 * nod - .25 * flex[:, 0] + (1.6 * np.cos(2 * hind + 1.) if not fx else 0), .3 * wag * np.sin(ph + .1), -.3 * tb[:, 2])
    loc = dict(neck=nk, head=hd)
    if 'jaw' in g.m.bones: loc['jaw'] = vec(jaw * (1 + .35 * np.cos(ph * (1 if fx else 2))))
    for i in range(1, 9):
        if f'tail{i}' in g.m.bones: loc[f'tail{i}'] = vec((tail if i == 1 else 0) + (.25 * fx * np.cos(ph - TAU * .9 - .5 * i) if fx else 1.2 * np.cos(2 * hind - .5 * i)), wag * (.9 + .35 * i) * np.sin(ph - .55 * i + 2.4), 0)
    for b in g.m.bones:
        if b.startswith(('gun', 'blade')): loc[b] = vec(.9 * np.cos(ph * (1 if fx else 2) - .9) - .12 * nod)
    o = g.solve(t, True, body, tb, flex, loc, ball, pit, None, down); g.write(o, name, v); print('  %s: feet missed by %.3f m' % (name, g.miss)); return v
def act(g, name, T, fn, loop=False, fps=30, **ex):
    """a one-shot: fn(t, a) fills a dict(body, turn, flex, loc, ball, pitch, yaw, down, root)"""
    t = np.linspace(0, T, int(round(T * fps)) + 1); n = len(t); a = dict(body=np.zeros((n, 3)), turn=np.zeros((n, 3)), flex=np.zeros((n, 3)), loc={}, ball={k: np.tile(g.stand[k], (n, 1)) for k in FEET}, pitch={k: np.zeros(n) for k in FEET}, yaw={k: np.zeros(n) for k in FEET}, down={k: np.ones(n, bool) for k in FEET}, root=None); fn(t, a); g.write(g.solve(t, loop, a['body'], a['turn'], a['flex'], a['loc'], a['ball'], a['pitch'], a['yaw'], a['down'], a['root']), name, 0., **ex)
def standards(g, s, want):
    m = g.m; h = g.h; B = m.bones; jaw = 'jaw' in B; nt = sum(b.startswith('tail') for b in B); mouth = lambda a, x: a['loc'].__setitem__('jaw', vec(x)) if jaw else None; soft = s.get('soft', 1.); tk = s.get('tail', 1.); nk = s.get('neck', 1.)
    def tail(a, t, side=0., up=0.):
        for i in range(1, nt + 1): d = .09 * (i - 1); f = lambda x: np.interp(t - d, t, x + 0 * t); a['loc'][f'tail{i}'] = vec(tk * f(up) * (1. if i == 1 else .45), f(side) * (.7 + .3 * i), 0)
    def step(a, k, t, t0, t1, to, lift=.13):      # one foot goes somewhere and stays there
        w = ease((t - t0) / (t1 - t0)); a['ball'][k] = a['ball'][k] + w[:, None] * np.asarray(to, float) + vec(0, lift * h * np.sin(np.pi * np.clip((t - t0) / (t1 - t0), 0, 1)) ** 1.2, 0); a['down'][k] &= ~((t > t0) & (t < t1)); a['pitch'][k] = a['pitch'][k] + 22 * np.sin(np.pi * np.clip((t - t0) / (t1 - t0), 0, 1))
    def other(a, x):      # guns and blades
        for b in B:
            if b.startswith(('gun', 'blade')): a['loc'][b] = vec(x)
    def idle(t, a):
        T = t[-1]; br = .5 - .5 * np.cos(TAU * t / 4); lk = 24 * (hump(t, .8, 3.3, .6, .6) - .85 * hump(t, 4.3, 6.9, .7, .7)); sh = hump(t, 2.2, 6., 1.1, 1.2); a['body'] = vec(.05 * h * sh, -.012 * h * br - .02 * h - .012 * h * sh, 0); a['turn'] = vec(.5 * br, 0, -1.2 * sh); a['flex'] = vec(-.6 * br, .12 * lk, 0); a['loc'].update(neck=vec(nk * (1.5 * np.sin(TAU * t / 4 + 1)), .45 * lk, 0), head=vec(nk * (2.5 * hump(t, 1.2, 3) - 3 * hump(t, 4.8, 6.6)), .5 * lk, .18 * lk)); mouth(a, 1.5 + 3 * hump(t, 5, 6.4)); tail(a, t, 8 * np.sin(TAU * t / 4) + 2.5 * np.sin(TAU * t / 2 + 1)); other(a, 1.2 * np.sin(TAU * t / 4 + .5))
        for b in B:
            if b.startswith('gun') and not s.get('fused'): a['loc'][b] = vec(-1.5 * hump(t, 3.2, 6.8), 9 * hump(t, 2.4, 6.6, .8, .8), 0)
    def sniff(t, a):
        dn = hump(t, .1, 5.4, 1., 1.); sw = np.interp(t, [0, 1.2, 2., 3.2, 4.3, 5.5, 6], [0, 0, -1, 1, .4, 0, 0]); sw = smooth(sw, 5, False); q = np.sin(TAU * 3.2 * t) * hump(t, 1.1, 4.5, .3, .3); a['body'] = vec(-.04 * h * sw * dn, -.13 * h * dn, .09 * h * dn); a['turn'] = vec(9 * dn, 0, 1.5 * sw); a['flex'] = vec(7 * dn, 7 * sw * dn, 0); a['loc'].update(neck=vec(nk * (20 * dn + 1.2 * q), 14 * sw, 0), head=vec(nk * (6 * dn - 2.2 * q) - 6 * hump(t, 4.6, 5.9, .4, .5), 16 * sw, 6 * sw)); mouth(a, 2 + 2 * np.maximum(q, 0)); tail(a, t, 9 * np.sin(TAU * t / 1.6) * hump(t, .2, 5.8, .5, .6), -4 * dn); other(a, -2 * dn); step(a, 'FL', t, 1.9, 2.4, [0, 0, .16 * h], .09); step(a, 'FL', t, 4.9, 5.4, [0, 0, -.16 * h], .09)
    def shake(t, a):
        e = hump(t, .35, 2.5, .4, .8); lw = hump(t, .05, 2.8, .4, .6); w = lambda d, A: A * np.sin(TAU * 3.3 * (t - d)) * np.interp(t - d, t, e); a['body'] = vec(w(.16, .02) * h, -.09 * h * lw, 0); a['turn'] = vec(2 * lw, 0, w(.16, 6 * soft)); a['flex'] = vec(2 * lw, w(.12, 2), w(.08, 7 * soft)); a['loc'].update(neck=vec(nk * 7 * lw, w(.04, 4), w(.04, 9)), head=vec(0 * t, w(0, 5), w(0, 13))); mouth(a, 4 * e + np.abs(w(.05, 3))); [a['loc'].__setitem__(f'tail{i}', vec(0 * t, w(.26 + .06 * i, 9 + 3 * i), 0)) for i in range(1, nt + 1)]; other(a, 0 * t)
    def roar(t, a):
        c, b = hump(t, .1, 1.05, .5, .25), hump(t, .85, 3., .3, .7); q = b * np.sin(TAU * 9 * t); a['body'] = vec(0 * t, -.09 * h * c - .06 * h * b, -.13 * h * c + .10 * h * b); a['turn'] = vec(-6 * c + 3 * b, 0, 0); a['flex'] = vec(-3 * c - 3 * b, 0, .5 * q); a['loc'].update(neck=vec(nk * (13 * c - 16 * b), 2 * q, 0), head=vec(nk * (12 * c - 10 * b), 0, 1.8 * q)); mouth(a, 3 * c + s.get('gape', 20) * b + .8 * q); tail(a, t, 5 * np.sin(9 * t) * hump(t, .9, 3), -12 * b); other(a, -9 * b); step(a, 'FR', t, .75, 1.05, [0, 0, .17 * h], .12); step(a, 'FR', t, 2.75, 3.15, [0, 0, -.17 * h], .08)
    def howl(t, a):
        c, b = hump(t, .1, 1.3, .6, .5), hump(t, 1., 4.4, .8, .9); q = b * np.sin(TAU * 7 * t); a['body'] = vec(0 * t, -.05 * h * c - .05 * h * b, -.07 * h * b); a['turn'] = vec(4 * c - 7 * b, 0, 0); a['flex'] = vec(4 * c - 7 * b, 0, 0); a['loc'].update(neck=vec(nk * (12 * c - 24 * b), 0, 0), head=vec(nk * (8 * c - 26 * b) + .5 * q, 4 * b * np.sin(1.4 * t), 0)); mouth(a, 3 * c + .6 * s.get('gape', 20) * b + .7 * q); tail(a, t, 4 * np.sin(TAU * t / 2.6) * hump(t, .1, 4.9), -8 * b); other(a, -4 * b)
    def bite(t, a):
        c, l = hump(t, .05, .75, .45, .14), hump(t, .6, 1.5, .16, .5); q = kick(t, .8, 3.2, 3.5) * (t > .8); a['body'] = vec(0 * t, -.12 * h * c - .05 * h * l, -.17 * h * c + .24 * h * l); a['turn'] = vec(4 * c + 2 * l, 0, 0); a['flex'] = vec(6 * c - 5 * l, 7 * q, 0); a['loc'].update(neck=vec(nk * (-16 * c + 13 * l), 13 * q, 5 * q), head=vec(nk * (-7 * c + 3 * l), 9 * q, 9 * q)); mouth(a, 24 * hump(t, .3, .86, .3, .09) + 2 * l); tail(a, t, 6 * q, 9 * c - 7 * l); other(a, 3 * l - 4 * c); step(a, 'FL', t, .55, .8, [0, 0, .24 * h], .13); step(a, 'FL', t, 1.45, 1.85, [0, 0, -.24 * h], .1)
    def swipe(t, a):
        c, r, x = hump(t, .05, .95, .5, .2), hump(t, .35, 1.35, .35, .3), ease((t - .78) / .24) * (1 - ease((t - 1.2) / .45)); w = hump(t, .1, 1.7, .4, .5); a['body'] = vec(.10 * h * w, -.05 * h * w, -.08 * h * c + .08 * h * x); a['turn'] = vec(-7 * c - 1 * x, 7 * c - 9 * x, -4 * w); a['flex'] = vec(-4 * c, 7 * c - 12 * x, 0); a['loc'].update(neck=vec(nk * (5 * c), -6 * c + 8 * x, 0), head=vec(nk * (3 * c), -5 * c + 6 * x, 0)); mouth(a, 13 * hump(t, .5, 1.5)); tail(a, t, 9 * x - 6 * c, -3 * w); other(a, 0 * t); k = 'FR'; a['ball'][k] = a['ball'][k] + vec(-.28 * h * c * (1 - x) + .42 * h * x, .55 * h * r, .22 * h * r + .28 * h * x); a['pitch'][k] = 26 * r * (1 - x) - 16 * x; a['down'][k] = (t < .22) | (t > 1.55)
    def pounce(t, a):
        c = hump(t, .1, 1.02, .6, .14); air = ease((t - .92) / .16) * (1 - ease((t - 1.5) / .2)); rise = np.where((t > .95) & (t < 1.65), 1 - ((t - 1.3) / .35) ** 2, 0); fw = ease((t - .9) / .8) * (1 - ease((t - 2.2) / .9)); ln = np.maximum(kick(t, 1.62, .8, 3.2), 0) * (t > 1.62); up = hump(t, .88, 1.28, .14, .22); dn = hump(t, 1.3, 1.85, .2, .35)
        a['body'] = vec(0 * t, -.26 * h * soft * c - .2 * h * soft * ln + .05 * h * air, -.12 * h * c + .05 * h * air); a['turn'] = vec(4 * c - 13 * up + 10 * dn, 0, 0); a['flex'] = vec(9 * c * soft - 9 * soft * air + 5 * ln, 0, 0); a['root'] = vec(0 * t, .42 * h * rise, .62 * h * fw); a['loc'].update(neck=vec(nk * (-9 * c - 3 * air - 6 * ln), 0, 0), head=vec(nk * (-5 * c - 4 * air - 4 * ln), 0, 0)); mouth(a, 17 * air); tail(a, t, 3 * np.sin(8 * t) * hump(t, .1, 1), 9 * c - 14 * air + 8 * ln); other(a, -8 * air + 3 * ln)
        for k in FEET: f = k[0] == 'F'; d0, d1 = (.93, 1.56) if f else (1.0, 1.72); q = ease((t - d0) / .15) * (1 - ease((t - d1 + .14) / .14)); a['ball'][k] = a['ball'][k] + vec(0, .17 * h * q, (.34 if f else -.30) * h * q); a['pitch'][k] = (26 if f else 34) * q; a['down'][k] = (t < d0) | (t > d1)
        b = ease((t - 2.2) / .9); mv = (t > 2.2) & (t < 3.1)                                      # back to its place in small steps
        for j, k in enumerate(('HL', 'FR', 'HR', 'FL')): t0 = 2.2 + .19 * j; x = ease((t - t0) / .32); st = .62 * h * ease((t - .9) / .8); a['ball'][k] = a['ball'][k] + vec(0, .09 * h * np.sin(np.pi * np.clip((t - t0) / .32, 0, 1)), np.where(t > 1.7, st * (1 - x) - a['root'][:, 2], 0)); a['down'][k] &= ~((t > t0) & (t < t0 + .32))
    def sit(t, a):
        w = hump(t, .3, 6.2, 1.3, 1.1); lk = 20 * (hump(t, 1.8, 3.6, .5, .6) - hump(t, 3.9, 5.5, .6, .6)); br = .5 - .5 * np.cos(TAU * t / 3.2); hl = g.P0['chest'][2] - g.P0['hips'][2]; an = 24.; dy = -.36 * h; a['turn'] = vec(-an * w, 0, 0); a['body'] = vec(0 * t, (dy + .5 * hl * np.sin(np.radians(an)) - .02 * h * br) * w, (.02 * h) * w); a['flex'] = vec(-3 * w, .15 * lk, 0); a['loc'].update(neck=vec(nk * 9 * w, .45 * lk, 0), head=vec(nk * (11 * w), .5 * lk, .2 * lk)); mouth(a, 3 * w + 3 * br * w); tail(a, t, 12 * np.sin(TAU * t / 1.1) * w, 14 * w); other(a, 4 * w)
        under = np.mean([g.p('thigh', 'H' + x)[2] + .10 * h - g.stand['H' + x][2] for x in 'LR'])      # the hind feet come under the hips before they sink
        for k, d, t0, t1 in (('HL', under + g.stand['HL'][2] * 0, .15, 5.6), ('HR', under, .5, 5.95), ('FL', -.10 * h, .9, 5.15), ('FR', -.10 * h, 1.2, 4.9)): step(a, k, t, t0, t0 + .36, [0, 0, d], .09); step(a, k, t, t1, t1 + .36, [0, 0, -d], .09)
    V = dict(Idle=(8., idle, dict(loop=True)), Sniff=(6., sniff, dict(sound='hiss', soundAt=1.3)), **{'Shake Off': (3., shake, dict(sound='hiss', soundAt=.5))}, Roar=(3.4, roar, dict(sound='roar', soundAt=.9, glow=[(0, 1), (1.1, 2), (2.6, 1.6), (3.4, 1)])), Howl=(5., howl, dict(sound='roar', soundAt=1.1)), Bite=(2.1, bite, dict(sound='snap', soundAt=.82)), Swipe=(2., swipe, dict(sound='whoosh', soundAt=.75)), Pounce=(3.3, pounce, dict(sound='whoosh', soundAt=.92)), Sit=(6.6, sit, {}))
    for n in want: T, f, k = V[n]; act(g, n, T, f, **k)
WOLF = ['Idle', 'Sniff', 'Shake Off', 'Roar', 'Howl', 'Bite', 'Swipe', 'Pounce', 'Sit']; CAT = [x for x in WOLF if x != 'Howl']
CAST = {'tl008_quadruped_white': (dict(tail=4), CAT), 'tl009_robotic_wolf_white_gold': (dict(fused=True), WOLF), 'tl010_robotic_beast_blue': ({}, CAT), 'tl011_robotic_lion_olive': (dict(soft=.6), CAT), 'tl012_robotic_wolf_brown': ({}, WOLF), 'tl013_robotic_wolf_white_gray': ({}, WOLF), 'tl020_werewolf_black_spiked': (dict(gape=15, tail=.3), WOLF)}
def look(g, only=None, quiet=False):
    m = g.m; bad = 0
    for a in m.J['animations']:
        if only and a['name'] not in only: continue
        ts, P, W = check.fk(m, a); n = len(ts); ex = a.get('extras') or {}; w = []; lo, slip, fold = 9., 0., 180.
        for k in FEET:
            f = 'foot.' + k; D = mul(W[f], np.tile(inv(g.W0[f]), (n, 1))); pts = np.stack([P[f] + rot(D, np.tile(c, (n, 1))) for c in g.sole[k]]); y = pts[:, :, 1] - g.floor; lo = min(lo, y.min()); v = np.gradient(pts, ts[1] - ts[0], axis=1); v[..., 2] += ex.get('speed', 0) or 0; r = np.hypot(v[..., 0], v[..., 2]); r[y > .008 * g.H] = 99; r = r.min(0); on = (r < 99) & (y.min(0) < .0022 * g.H); on &= np.roll(on, 1) & np.roll(on, -1); slip = max(slip, np.median(r[on]) / g.h if on.sum() > 3 else 0.)
            pr = g.up['thigh.' + k]; dp = mul(W[pr], np.tile(inv(g.W0[pr]), (n, 1))); e = rot(inv(dp), unit(P[f] - P['thigh.' + k])); fw = rot(dp, rot(arcs(np.tile(-Y, (n, 1)), e), np.tile(Z * (-1 if k[0] == 'F' else 1), (n, 1)))); q = check.bend(P['thigh.' + k], P['shin.' + k], P[f], fw); fold = min(fold, q.min())
        j = max(np.linalg.norm(P[x][0] - P[x][-1]) for x in m.bones) / g.h
        if lo < -.012 * g.H: w.append('PAW THROUGH THE FLOOR')
        if fold < -3 and a['name'] not in ('Display', 'Style Pose'): w.append('LEG FOLDS THE WRONG WAY')
        if slip > .15 and ex.get('motion'): w.append('paw slides')
        if ex.get('loop', True) and j > .01: w.append('LOOP JUMPS')
        quiet or print('  %-10s %5.2fs %5.2f m/s floor %+.3f slip %.2f fold %4d seam %.3f %s' % (a['name'][:10], ts[-1], ex.get('speed', 0) or 0, lo, slip, fold, j, ' '.join(w))); bad += any(x.isupper() for x in w)
    return bad
def build(i, out=None, only=None):
    s, want = CAST[i]; m = Anim(i, base='1bb3537' if i == 'tl020_werewolf_black_spiked' else None); import tpose; t_ = tpose.tee(m); g = Beast(m); g.stand = {k: v * [1, 0, 1] + [0, g.floor, 0] for k, v in g.home.items()}; t_ is not None and print('  square stand; head was turned, tilted', np.round(t_, 1)); old = {a['name'] for a in m.J['animations']}
    for n in GAIT:
        if not only or n in only: gait(g, n, soft=s.get('soft', 1.), **s.get(n, {}), **(dict(head=(s.get('neck', 1.) * 24, -8.)) if n == 'Stalk' else {}), jaw=dict(Walk=2, Trot=4, Run=7, Stalk=1)[n])
    for a in [a for a in m.J['animations'] if a['name'] == 'Fire' and (t_ is not None or (a.get('extras') or {}).get('motion') != 'beast')]:
        ts, P, W = check.fk(m, a, 60); n = len(ts); D = {b: nq(mul(W[b], np.tile(inv(g.W0[b]), (n, 1)))) for b in m.bones}; o = g.solve(ts, False, given=(D, {b: x.copy() for b, x in P.items()})); legs = {m.node(b) for b in m.bones if b.split('.')[-1] in FEET}; ex = dict(a.get('extras') or {}); g.write(o, '_', 0.); new = m.J['animations'].pop(); base = [c for c in a['channels'] if c['target']['node'] not in legs]
        for c in new['channels']:
            if c['target']['node'] in legs: a['samplers'].append(new['samplers'][c['sampler']]); base.append(dict(sampler=len(a['samplers']) - 1, target=c['target']))
        a['channels'] = base; a['extras'] = {**ex, 'motion': 'beast'}
    standards(g, s, [x for x in want if not only or x in only]); m.order(*GAIT, 'Idle'); m.order('Idle', 'Walk', 'Trot', 'Run', 'Stalk', *[x for x in want if x != 'Idle'], 'Fire', 'Style Pose', 'Display'); bad = look(g); i == 'tl020_werewolf_black_spiked' and __import__('anatomy').quadruped(m); m.save(out); return bad
if __name__ == '__main__':
    av = sys.argv[1:]; opt = lambda k: av[av.index(k) + 1] if k in av else None; out = opt('--out'); only = opt('--only'); ids = [x for x in av if x not in ('--out', out, '--only', only, '--check')] or list(CAST); n = 0
    for i in ids: print(i); n += look(Beast(Anim(i, base=None))) if '--check' in av else build(i, out, only.split(',') if only else None)
    print('wrong:', n); sys.exit(bool(n))
