"""Legged motion for the hero models: full-body poses with planted feet (two-bone leg IK), gait curves and lagging chains, on top of animate.py.

    b = Body(m, legs={'L': Leg('thigh.L', 'shin.L', 'foot.L', 'toe.L')}, hips='hips', base=('Idle', 0))
    b.clip('Bow', 2.4, {'spine1': dict(rot=...)}, feet={'L': dict(pos=..., pitch=..., yaw=..., toe=...)})
Tracks are the kit's (rot in degrees about the model axes, move in metres), laid over the base pose. A foot not named stays planted.
foot pos: offset of the ball of the foot from its base place; pitch: heel up positive (turns on the ball), toe up negative (turns on the heel)."""
import sys, os; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from animate import *
from animate import _s, _c
from scipy.spatial.transform import Rotation as Rt
O3 = (0, 0, 0)
def E(v): return Rt.from_euler('YXZ', np.asarray(v, float)[:, [1, 0, 2]], degrees=True).as_matrix()
def ev(v, t):
    if v is None: return np.zeros((len(t), 3))
    x = keys(v, t) if isinstance(v, (list, tuple)) else np.asarray(v(t), float)
    return np.broadcast_to(x, (len(t), 3)) if x.ndim < 2 or x.shape[1] == 1 else x
def k1(K, t):
    """Scalar keys [(t, v[, ease])] as a column."""
    return keys([(a[0], (a[1], 0, 0)) + tuple(a[2:]) for a in K], np.asarray(t, float))[:, :1]
def sm(K, t):
    """Scalar keys through a smooth curve (shape-preserving spline: no stops at every key, no overshoot)."""
    from scipy.interpolate import PchipInterpolator as P; K = [(K[0][0] - 1, K[0][1])] + list(K) + [(K[-1][0] + 1, K[-1][1])]; a = np.array([k[0] for k in K], float); return P(a, [k[1] for k in K], extrapolate=False)(np.clip(t, a[1], a[-2]))[:, None]
def loopc(K, u):
    """Periodic smooth curve of phase 0..1 through keys [(phase, value)]."""
    from scipy.interpolate import CubicSpline; a = np.array([k[0] for k in K] + [K[0][0] + 1], float); v = np.array([k[1] for k in K] + [K[0][1]], float); return CubicSpline(a, v, bc_type='periodic')(np.mod(np.asarray(u) - a[0], 1) + a[0])[:, None]
def rot3(x=None, y=None, z=None):
    """rot track from up to three scalar functions of t."""
    return lambda t: np.hstack([(f(t) if callable(f) else np.zeros((len(t), 1))) for f in (x, y, z)])
def add(*fs): return lambda t: sum(ev(f, t) for f in fs)
def lag(f, d, k=1.): return lambda t: ev(f, np.asarray(t) - d) * k
def align(u, v):
    """Smallest turn that takes direction u to v (n x 3 each)."""
    u, v = unit(u), unit(v); c = np.cross(u, v); w = 1 + (u * v).sum(1, keepdims=True); q = np.hstack([c, np.maximum(w, 1e-6)]); return rmat(unit(q))
class Leg:
    def __init__(s, a, b, c, toe=None, ball=None, heel=None, digit=False): s.a, s.b, s.c, s.toe, s.ball, s.heel, s.digit = a, b, c, toe, ball, heel, digit
class Body:
    def __init__(g, m, legs, base=('Idle', 0), hips='hips', flat=False):
        g.m = m; g.legs = legs; N = m.J['nodes']; g.idx = {b: j for b, j in zip(m.bones, m.joints)}; g.names = {j: b for b, j in g.idx.items()}; par = m.par
        o = []; [o.append(b) for b in sorted(m.bones, key=lambda b: g._depth(g.idx[b]))]; g.order = o; g.pa = {b: g.names.get(par.get(g.idx[b])) for b in o}
        rn = lambda M: M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0)
        cl = next((a for a in m.J['animations'] if a['name'] == base[0]), None) if base else None; W = m.pose(cl, base[1]) if cl else m.W
        g.r0 = {b: m.W[g.idx[b]][:3, 3] for b in o}; g.p0 = {b: W[g.idx[b]][:3, 3] for b in o}; g.B = {b: rn(W[g.idx[b]]) @ rn(m.W[g.idx[b]]).T for b in o}
        for L in legs.values():
            L.C0 = g.p0[L.c]; L.T0 = np.asarray(L.ball, float) if L.ball is not None else g.p0[L.toe]; L.H0 = np.asarray(L.heel, float) if L.heel is not None else np.array([L.C0[0], 0, L.C0[2] - .3 * abs(L.T0[2] - L.C0[2])])
    def _depth(g, i): return 0 if i not in g.m.par else 1 + g._depth(g.m.par[i])
    def reach(g, t, R, P, k, h):
        """Hand to a point: h = dict(at=(points in the resting model, carried along by the chest), w=0..1 how much, pole=where the elbow points)."""
        a, f, c = g.arms[k]; p = g.pa[a]; Q = R[p] @ g.B[p].T; w = np.asarray(h['w'](t), float).reshape(len(t), 1); at = P[p] + np.einsum('nij,nj->ni', Q, ev(h['at'], t) - g.p0[p]); A = P[a]; C = P[c] + (at - P[c]) * w; po = np.einsum('nij,nj->ni', Q, ev(h['pole'], t) if callable(h['pole']) or isinstance(h['pole'], list) else np.broadcast_to(np.asarray(h['pole'], float), (len(t), 3)))
        l1, l2 = np.linalg.norm(g.p0[f] - g.p0[a]), np.linalg.norm(g.p0[c] - g.p0[f]); d = C - A; D = np.linalg.norm(d, axis=1, keepdims=True); D2 = np.clip(D, abs(l1 - l2) * 1.02, (l1 + l2) * .998); u = d / D; C = A + u * D2; e0 = unit(P[f] - A); e = e0 - (e0 * u).sum(1, keepdims=True) * u; po = unit(po); e = unit(unit(e) * (1 - w) * np.minimum(1, np.linalg.norm(e, axis=1, keepdims=True) * 8) + unit(po - (po * u).sum(1, keepdims=True) * u) * np.maximum(w, 1e-4))
        ca = np.clip((l1 * l1 + D2 * D2 - l2 * l2) / (2 * l1 * D2), -1, 1); K = A + u * l1 * ca + e * l1 * np.sqrt(1 - ca * ca); K = np.where(w < 1e-3, P[f], K); C = np.where(w < 1e-3, P[c], C)
        r1 = align(P[f] - A, K - A); r2 = align(np.einsum('nij,nj->ni', r1, P[c] - P[f]), C - K) @ r1; kids = [b for b in g.order if g._under(b, f)]
        for b in kids: x = np.einsum('nij,nj->ni', r2, P[b] - P[f]) + K; P[b] = x; R[b] = r2 @ R[b]
        P[f] = K; R[a] = r1 @ R[a]; R[f] = r2 @ R[f]
    def _under(g, b, a):
        b = g.pa[b]
        while b: 
            if b == a: return True
            b = g.pa[b]
        return False
    def solve(g, t, tracks, feet, skip=(), hands=None):
        t = np.asarray(t, float); n = len(t); R, P = {}, {}; ik = {}; g.err = 0.
        for k, L in g.legs.items():
            if k not in skip: ik[L.a] = (k, L)
        done = set()
        for b in g.order:
            if b in done: continue
            p = g.pa[b]; Rp = R[p] if p else np.broadcast_to(np.eye(3), (n, 3, 3)); Pp = P[p] if p else np.zeros((n, 3)); Bp = g.B[p] if p else np.eye(3); q0 = g.p0[p] if p else np.zeros(3); tr = tracks.get(b, {}); Q = Rp @ Bp.T
            P[b] = Pp + np.einsum('nij,nj->ni', Q, g.p0[b] - q0 + ev(tr.get('move'), t))
            if b not in ik: R[b] = Q @ E(ev(tr.get('rot'), t)) @ g.B[b]; continue
            k, L = ik[b]; f = feet.get(k, {}); pos = ev(f.get('pos'), t); s1 = lambda v: np.zeros((n, 1)) if v is None else (k1(v, t) if isinstance(v, (list, tuple)) else np.asarray(v(t), float).reshape(n, -1)[:, :1])
            pit, yaw, rol, toe = s1(f.get('pitch')), s1(f.get('yaw')), s1(f.get('roll')), s1(f.get('toe')); F = E(np.hstack([pit, yaw, rol])); Yw = E(np.hstack([0 * yaw, yaw, 0 * yaw]))
            up = np.einsum('nij,j->ni', F, L.C0 - L.T0) + L.T0; dn = np.einsum('nij,j->ni', F, L.C0 - L.H0) + np.einsum('nij,j->ni', Yw, L.H0 - L.T0) + L.T0; C = pos + np.where((pit >= 0) | L.digit, up, dn)
            A0, B0, C0 = g.p0[L.a], g.p0[L.b], L.C0; A = P[b]; l1, l2 = np.linalg.norm(B0 - A0), np.linalg.norm(C0 - B0); d = C - A; D = np.linalg.norm(d, axis=1, keepdims=True); mx = (l1 + l2) * .9995; g.err = max(g.err, float((D - mx).max()))
            C = A + d * np.minimum(1, mx / D); d = C - A; D = np.linalg.norm(d, axis=1, keepdims=True); u = d / D
            u0 = unit(C0 - A0); w0 = (B0 - A0) - ((B0 - A0) @ u0) * u0
            if np.linalg.norm(w0) < .02 * l1: w0 = np.array([0, 0, 1.]) - u0[2] * u0
            w0 = unit(w0); h = E(ev(tr.get('knee'), t)); w = np.einsum('nij,j->ni', .5 * (Q + Yw) @ h, w0); w = unit(w - (w * u).sum(1, keepdims=True) * u); ca = (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D); ca = np.clip(ca, -1, 1); K = A + u * l1 * ca + w * l1 * np.sqrt(1 - ca * ca)
            def fr(x, w): x = unit(x); s = unit(np.cross(x, w)); return np.stack([x, s, np.cross(x, s)], -1)
            R[L.a] = fr(K - A, w) @ fr(B0 - A0, w0).T @ g.B[L.a]; P[L.b] = K; R[L.b] = fr(C - K, w) @ fr(C0 - B0, w0).T @ g.B[L.b]; P[L.c] = C; R[L.c] = F @ g.B[L.c]; done |= {L.a, L.b, L.c}
            if L.toe: P[L.toe] = C + np.einsum('nij,j->ni', F, g.p0[L.toe] - L.C0); R[L.toe] = (E(np.hstack([toe + np.minimum(pit, 0), yaw, rol]))) @ g.B[L.toe]; done.add(L.toe)
        for k, h in (hands or {}).items(): g.reach(t, R, P, k, h)
        return R, P
    def clip(g, name, dur, tracks, feet=None, loop=False, skip=(), hands=None, **kw):
        """tracks over the base pose; feet planted. skip: legs that follow plain tracks instead."""
        feet = feet or {}; ref = {}; bad = [k for k in tracks if k not in g.idx]; assert not bad, f'no bone {bad}'
        def at(t):
            key = (len(t), float(t[-1]), float(t[len(t) // 2]))
            if key not in ref: ref.clear(); ref[key] = g.solve(t, tracks, feet, skip, hands)
            return ref[key]
        def rf(b):
            def f(t): R, P = at(t); p = g.pa[b]; D = (np.swapaxes(R[p], 1, 2) if p else 1) @ R[b] if p else R[b]; e = Rt.from_matrix(D).as_euler('YXZ', degrees=True); return e[:, [1, 0, 2]]
            return f
        def mf(b):
            def f(t): R, P = at(t); p = g.pa[b]; return (np.einsum('nji,nj->ni', R[p], P[b] - P[p]) - (g.r0[b] - g.r0[p])) if p else P[b] - g.r0[b]
            return f
        T = {}; tt = np.linspace(0, dur, 61)
        for b in g.order:
            T[b] = dict(rot=rf(b)); x = mf(b)(tt)
            if np.abs(x).max() > 1e-4: T[b]['move'] = mf(b)
        a = g.m.play(name, dur, T, loop=loop, **kw); print(f'   {name}: leg over-stretch {g.err:+.3f} m' + (' *** TOO FAR' if g.err > .004 else '')); return a
def floor(b, bones, at, name, dur, tracks, feet=None, gap=.02, rounds=4, sign=1, **kw):
    """Body.clip, then lift: wherever the skin of `bones` would go below the ground, the bone `at` turns up just enough (smoothed in time)."""
    from scipy.ndimage import gaussian_filter1d; m = b.m; y0 = min(p['A']['POSITION'][:, 1].min() for p in m.P); T = np.linspace(0, dur, 61); ex = np.zeros(61); tr = dict(tracks); old = dict(tr.get(at, {}))
    s = m.sel(bone=list(bones)); keep = m.P; sub = []
    for p, k in zip(m.P, s): i = np.where(k)[0][::5]; sub.append({**p, 'A': {a: p['A'][a][i] for a in ('POSITION', 'JOINTS_0', 'WEIGHTS_0') if a in p['A']}})
    for r in range(rounds + 1):
        E0 = ex.copy(); tr[at] = {**old, 'rot': (lambda t, E0=E0: ev(old.get('rot'), t) - np.interp(t, T, E0)[:, None] * X * sign)}; a = b.clip(name, dur, tr, feet, **kw)
        m.P = sub; W = [np.vstack(m.points(a, t)) for t in T]; pv = [m.pose(a, t)[b.idx[at]][:3, 3] for t in T]; m.P = keep
        lo = np.array([w[w[:, 1].argmin()] for w in W]); need = np.maximum(y0 + gap - lo[:, 1], 0); print(f'      floor round {r}: lowest {lo[:, 1].min() - y0:+.3f}')
        if need.max() < .01 or r == rounds: return a
        ex = ex + np.maximum(gaussian_filter1d(np.degrees(need / np.maximum(np.hypot(*(lo - np.array(pv))[:, [0, 2]].T), .2)) * 1.25, 1.5), 0)
def gait(off, duty, T, v, lift, off_pitch=35, strike=-12, back=.5, side=0., toe=None, swing_pitch=None, droop=0.):
    """Foot curves of a walk or run: stands still on ground that runs at v m/s, then swings forward. Returns dict(pos, pitch, toe) for Body.clip."""
    L = v * duty * T
    def ph(t): return np.mod(np.asarray(t) / T + off, 1.)
    def pos(t):
        u = ph(t); z = np.where(u < duty, L * (1 - back) - L * u / duty, 0.); s = np.clip((u - duty) / (1 - duty), 0, 1); m0 = -L / duty * (1 - duty); a, b = -L * back, L * (1 - back); H = (2 * s ** 3 - 3 * s * s + 1) * a + (s ** 3 - 2 * s * s + s) * m0 + (-2 * s ** 3 + 3 * s * s) * b + (s ** 3 - s * s) * m0
        y = lift * np.sin(np.pi * np.clip(s, 0, 1) ** .85) ** 1.5; return np.c_[side * np.sin(np.pi * s) ** 2, y, np.where(u < duty, z, H)]
    d = duty; w = 1 - d
    def pitch(t): return loopc([(0, strike), (d * .16, 0), (d * .3, 0), (d * .55, off_pitch * .06), (d * .8, off_pitch * .45), (d, off_pitch), (d + w * .3, off_pitch * (.95 if swing_pitch is None else swing_pitch)), (d + w * .65, off_pitch * .25), (d + w * .88, strike * .9)], ph(t)) * np.where(1, 1, 1)
    def pf(t): u = ph(t); x = pitch(t)[:, 0]; k = (u > d * .16) & (u < d * .32); return np.where(k, 0, np.where((u >= d * .32) & (u < d * .55), np.maximum(x, 0), np.where(u <= d * .16, np.minimum(x, 0), x)))[:, None]
    def tf(t): u = ph(t); s = np.clip((u - d) / w, 0, 1); return (droop * np.sin(np.pi * np.clip((s - .12) / .76, 0, 1)) ** 1.6)[:, None]
    return dict(pos=pos, pitch=pf, toe=tf, L=L)
def about(H, R0, f):
    """move track that keeps point H in place while the bone at R0 turns by the rot track f."""
    return lambda t: np.einsum('nij,j->ni', E(ev(f, t)), np.asarray(R0, float) - H) - (np.asarray(R0, float) - H)
def chain(names, fx=None, fy=None, fz=None, d=.05, k=None):
    """rot tracks for a chain: every bone gets the same curves, each a bit later (d seconds) and k[i] times as strong."""
    z = lambda t: np.zeros((len(t), 1)); k = k or [1.] * len(names); return {n: dict(rot=lambda t, i=i: k[i] * np.hstack([(f or z)(np.asarray(t) - d * i) for f in (fx, fy, fz)])) for i, n in enumerate(names)}
def slide(m, name, bones, y=.03, n=40):
    """How far soles that touch the ground slip against the running ground: worst speed (m/s) of the lowest point of each foot while it touches."""
    a = next(a for a in m.J['animations'] if a['name'] == name); dur = max(m._val(s['input']).max() for s in a['samplers']); v = (a.get('extras') or {}).get('speed', 0.); out = []; e = 1 / 240
    y0 = min(p['A']['POSITION'][:, 1].min() for p in m.P)
    for b in bones:
        s = m.sel(bone=b); w = []; pen = 0
        for t in np.linspace(0, dur - e, n):
            A, B = np.vstack([x[k] for x, k in zip(m.points(a, t), s)]), np.vstack([x[k] for x, k in zip(m.points(a, t + e), s)]); i = A[:, 1].argmin(); pen = min(pen, A[i, 1] - y0)
            if A[i, 1] - y0 < y and abs(B[i, 1] - A[i, 1]) / e < .25 * max(v, 1): w.append(np.hypot(B[i, 0] - A[i, 0], B[i, 2] - A[i, 2] + v * e) / e)
        out.append(f'{b}: slip {max(w) if w else 0:.2f} (mean {np.mean(w) if w else 0:.2f}) m/s touch {len(w)}/{n} low {pen:+.3f}')
    print('   ', name, 'v', round(v, 2), '|', ' | '.join(out))
def report(mid, parts, clips, left=()):
    import json; f = '/tmp/an/reports/heroes.json'; os.makedirs(os.path.dirname(f), exist_ok=True); d = json.load(open(f)) if os.path.exists(f) else {}; d[mid] = dict(parts=list(parts), clips=list(clips), left=list(left)); json.dump(d, open(f, 'w'), indent=1)
__all__ = [n for n in dict(globals()) if not n.startswith('__')]
