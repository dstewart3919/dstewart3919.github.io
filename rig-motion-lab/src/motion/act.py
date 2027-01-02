"""Clips made by hand on a solved body: say where hips, hands and feet go, the rest is worked out.   a = Act(body, base, seconds)
   a.hips (n x 3, leg lengths), a.turn / a.chest / a.head (n x 3 degrees: nod forward, turn left, lean left), a.arms(side, [(time, pose), ...]), a.legs(side, [(time, pose), ...]), a.foot[side] (n x 3 leg lengths), a.pitch[side]
   An arm pose is (upper arm, forearm): directions in the chest's frame, x away from the body, y up, z ahead; None = as in the base stance. A leg pose is (thigh, shin, foot pitch); None = the foot stands where a.foot says.
   a.write(name) makes the clip. The first and last frame of a clip that starts and ends in the base stance are that stance."""
from motion import *; import check
E3 = lambda v: mul(mul(turn(Y, v[:, 1]), turn(np.array([1., 0, 0]), v[:, 0])), turn(Z, -v[:, 2]))
ease = lambda u: np.clip(u, 0, 1) ** 3 * (np.clip(u, 0, 1) * (np.clip(u, 0, 1) * 6 - 15) + 10)
def curve(t, K):
    """keys [(time, value)] with soft stops"""
    T = [k[0] for k in K]; V = np.array([np.atleast_1d(np.asarray(k[1], float)) for k in K]); o = np.zeros((len(t), V.shape[1])); o[:] = V[0]
    for a, b, p, q in zip(T, T[1:], V, V[1:]): k = t >= a; o[k] = p + (q - p) * ease((t[k] - a) / max(b - a, 1e-6))[:, None]
    return o if V.shape[1] > 1 else o[:, 0]
def hump(t, a, b, up=.3, dn=.3): return ease((t - a) / up) * (1 - ease((t - b + dn) / dn))
def kick(t, t0, f=2., d=5.): u = np.maximum(t - t0, 0); return np.where(t >= t0, np.exp(-d * u) * np.sin(2 * np.pi * f * u), 0)
def share(bf, Qh, f, f0, wrist=62., most=70.):
    """forearm and hand for a wanted hand turn: the twist goes to the forearm until no more than `most` degrees are left for the wrist; the bend stops at `wrist`"""
    n = len(f); d = rot(Qh, np.tile(f0, (n, 1))); a = np.degrees(np.arccos(np.clip((d * f).sum(1), -1, 1))); ax = np.cross(d, f); ax = ax / np.maximum(np.linalg.norm(ax, axis=1, keepdims=True), 1e-9); q_ = lambda g_: np.concatenate([ax * np.sin(np.radians(g_) / 2)[:, None], np.cos(np.radians(g_) / 2)[:, None]], 1); Qh = mul(q_(np.maximum(a - wrist, 0)), Qh); a = np.minimum(a, wrist); al = mul(q_(a), Qh); rel = nq(mul(al, inv(bf))); tw = 2 * np.arctan2((rel[:, :3] * f).sum(1), rel[:, 3]); tw = np.unwrap((tw + np.pi) % (2 * np.pi) - np.pi); tw = tw - 2 * np.pi * np.round(np.median(tw) / (2 * np.pi)); part_ = np.maximum(.6, 1 - np.radians(most) / np.maximum(np.abs(tw), 1e-6)); h = (tw * part_ / 2)[:, None]; return fixsign(mul(np.concatenate([f * np.sin(h), np.cos(h)], 1), bf)), fixsign(nq(Qh))
def jolt(t, times, rise=.03, fall=.35): return sum((np.clip((t - q) / rise, 0, 1) * np.exp(-np.maximum(t - q - rise, 0) / (fall / 3)) for q in times), np.zeros(len(t)))
class Base:
    """a standing pose of the body to start from: one frame of a solved clip"""
    def __init__(g, b, o, k=0): g.Q = {a: v[k] for a, v in o.Q.items()}; g.H = o.H[k]; g.feet = {s: o.feet[s][k] for s in 'LR'}; g.mid0 = o.mid0; g.hp = o.hp[k]
def clav(sg, u):
    """turn of the collarbone for an upper arm that points along u (chest's frame): forward and up with the arm"""
    f = np.clip(u[:, 2], -1, 1); h = np.clip(u[:, 1] + .35, 0, 1.2); return mul(turn(Y, -sg * 17 * f), turn(Z, sg * 15 * h))
class Act:
    def __init__(g, b, base, T, fps=30, loop=False):
        g.b, g.B, g.T, g.loop = b, base, T, loop; g.t = np.linspace(0, T, int(round(T * fps)) + 1); n = g.n = len(g.t); z = lambda: np.zeros((n, 3)); g.hips, g.turn, g.chest, g.head = z(), z(), z(), z(); g.foot = {s: z() for s in 'LR'}; g.pitch = {s: np.zeros(n) for s in 'LR'}; g.yaw = {s: np.zeros(n) for s in 'LR'}; g.A, g.L = {}, {}; g.nod = {s: np.zeros(n) for s in 'LR'}; g.bend = {s: np.zeros(n) for s in 'LR'}; g.low = True
    def arms(g, s, K): 
        for x in s: g.A[x] = K
        return g
    def legs(g, s, K):
        for x in s: g.L[x] = K
        return g
    def c(g, *K): return curve(g.t, K)
    def frames(g, s, sg, pose, kind):
        """turns away from rest that bring a limb into a pose, in the frame of chest or hips"""
        b = g.b; X = np.array([1., 0, 0]); f = np.array([sg, 1, 1])
        if kind == 'arm':
            A, B, C = (f'{k}.{s}' for k in ('arm', 'fore', 'hand')); u, v = unit(np.array(pose[0], float) * f), unit(np.array(pose[1], float) * f); h = -np.cross(u, v) if np.linalg.norm(np.cross(u, v)) > .05 else np.array([-1., 0, 0]) if abs(u[1]) > .8 else np.array([0, sg, 0.]); o = []; ds = np.array([sg, 0, 0.]); hs = np.array([0, sg, 0.])
            for a0, d in ((unit(b.p(B) - b.p(A)), u), (unit(b.p(C) - b.p(B)), v)): h0 = rot(inv(arc(a0, ds))[None], hs[None])[0]; o.append(mat2q(frame(d, h) @ frame(a0, h0).T))
            return o
        A, B, C = (f'{k}.{s}' for k in ('thigh', 'shin', 'foot')); u, v = unit(np.array(pose[0], float) * f), unit(np.array(pose[1], float) * f); h = np.cross(u, v); h = X if np.linalg.norm(h) < .05 else h * (np.sign(h @ X) or 1); return [mat2q(frame(d, h) @ frame(a0, X).T) for a0, d in ((unit(b.p(B) - b.p(A)), u), (unit(b.p(C) - b.p(B)), v))] + [turn(X, pose[2])[0]]
    def seq(g, K, rest, make):
        """quaternions through the keys; None = rest (n x 4 arrays)"""
        n = g.n; P = [rest if p is None else [np.tile(q, (n, 1)) for q in make(p)] for _, p in K]; out = [x.copy() for x in P[0]]; w = np.zeros(n)
        for (a, _), (c, _), p, q in zip(K, K[1:], P, P[1:]):
            k = g.t >= a; u = ease((g.t - a) / max(c - a, 1e-6))[:, None]
            for i in range(len(out)): out[i][k] = slerp(p[i], q[i], u)[k]
        return out
    def solve(g):
        b, B, n, t = g.b, g.B, g.n, g.t; one = lambda q: np.tile(q, (n, 1)); Q = {}; X = np.array([1., 0, 0]); eh, ec, ed = E3(g.turn), E3(g.chest), E3(g.head); hc = mul(eh, ec); Q['hips'] = hp = mul(eh, one(B.hp)); Q['chest'] = mul(hc, one(B.Q['chest'])); half = mul(eh, part(ec, .5))
        for k in ('spine', 'spine0'):
            if b.has(k): Q[k] = mul(half, one(B.Q[k]))
        Q['head'] = mul(mul(hc, ed), one(B.Q['head']))
        if b.has('neck'): Q['neck'] = mul(mul(hc, part(ed, .5)), one(B.Q['neck']))
        ci = one(inv(B.Q['chest']))      # limbs are posed in the chest's own frame, as if it stood straight
        for s, sg in (('L', 1.), ('R', -1.)):
            rest = [mul(ci, one(B.Q[f'{k}.{s}'])) for k in ('arm', 'fore')]; u, f = g.seq(g.A.get(s, [(0, None)]), rest, lambda p: g.frames(s, sg, p, 'arm')); nd = turn(X, g.nod[s]); u = mul(nd, u); f = mul(nd, f)
            if np.any(g.bend[s]): d = rot(f, one(unit(b.p('hand.' + s) - b.p('fore.' + s)))); e = rot(u, one(unit(b.p('fore.' + s) - b.p('arm.' + s)))); ax = np.cross(e, d); ax = unit(np.where(np.linalg.norm(ax, axis=1, keepdims=True) < .05, -X, ax)); h = np.radians(g.bend[s])[:, None] / 2; f = mul(np.concatenate([ax * np.sin(h), np.cos(h)], 1), f)
            Q['arm.' + s], Q['fore.' + s] = mul(Q['chest'], u), mul(Q['chest'], f); Q['hand.' + s] = mul(Q['fore.' + s], one(mul(inv(B.Q['fore.' + s])[None], B.Q['hand.' + s][None])[0]))
        for s, sg in (('L', 1.), ('R', -1.)):
            if b.has('clav.' + s): Q['clav.' + s] = mul(Q['chest'], clav(sg, rot(inv(Q['chest']), rot(Q['arm.' + s], one(unit(b.p('fore.' + s) - b.p('arm.' + s)))))))
        H = B.H + g.hips * b.leg; off = {s: rot(hp, one(b.p('thigh.' + s) - B.mid0)) for s in 'LR'}; feet, orient, W = {}, {}, {}
        for s, sg in (('L', 1.), ('R', -1.)):
            K = g.L.get(s); w = np.ones(n); W[s] = w
            if K: w = np.zeros(n) + (K[0][1] is None); [w.__setitem__(t >= a, ((p is None) + ((q is None) * 1. - (p is None)) * ease((t - a) / max(c - a, 1e-6)))[t >= a]) for (a, p), (c, q) in zip(K, K[1:])]; W[s] = w
            orient[s] = mul(mul(turn(Y, g.yaw[s]), turn(X, g.pitch[s])), one(B.Q['foot.' + s])); F = b.b['foot.' + s]; T_ = b.b.get('toe.' + s); ft = B.feet[s] + g.foot[s] * b.leg; flat_ = mul(turn(Y, g.yaw[s]), one(B.Q['toe.' + s])) if T_ else None; lo = lambda q: np.minimum(np.min(np.stack([rot(q, one(v))[:, 1] for v in b.sole[s][F]]), 0) if F in b.sole[s] else np.full(n, 9e9), np.min(np.stack([(rot(q, one(b.P0[T_] - b.P0[F])) + rot(flat_, one(v)))[:, 1] for v in b.sole[s][T_]]), 0) if T_ in b.sole[s] else np.full(n, 9e9)); ft[:, 1] = np.maximum(ft[:, 1], b.floor - lo(orient[s])); feet[s] = ft
        drop = np.zeros(n)
        for s in 'LR': d = H + off[s] - feet[s]; r = sum(b.L[s]) * .992; hz = np.hypot(d[:, 0], d[:, 2]); drop = np.maximum(drop, np.maximum(d[:, 1] - np.sqrt(np.maximum(r * r - hz * hz, 0)), 0) * (W[s] > .98))
        H[:, 1] -= np.maximum(smooth(drop, 2, g.loop), drop)
        for s, sg in (('L', 1.), ('R', -1.)):
            l1, l2 = b.L[s]; hip = H + off[s]; d = feet[s] - hip; r = np.linalg.norm(d, axis=1); rc = np.clip(r, abs(l1 - l2) + .05 * l1, (l1 + l2) * .995); e = d / r[:, None]; side = rot(hp, one(X)); pole = unit(np.cross(e, side)); ca = np.clip((l1 * l1 + rc * rc - l2 * l2) / (2 * l1 * rc), -1, 1); knee = hip + e * (l1 * ca)[:, None] + pole * (l1 * np.sqrt(1 - ca * ca))[:, None]; ank = hip + e * rc[:, None]; hg = unit(np.cross(pole, e)); dt, ds = b.p('shin.' + s) - b.p('thigh.' + s), b.p('foot.' + s) - b.p('shin.' + s); sgn = 1. if np.cross(Z, [0, -1., 0]) @ X > 0 else -1.
            ik = [fixsign(mat2q(frame(a1, hg) @ frame(a0, X * sgn).T)) for a0, a1 in ((dt, knee - hip), (ds, ank - knee))] + [orient[s]]; K = g.L.get(s)
            if K: ih = inv(mul(eh, one(nq(B.hp)))); ih = inv(eh); rest = [mul(ih, x) for x in ik]; q = g.seq(K, rest, lambda p: g.frames(s, sg, p, 'leg')[:2] + [g.frames(s, sg, p, 'leg')[2]]); ik = [mul(eh, x) for x in q]
            for k, x in zip(('thigh', 'shin', 'foot'), ik): Q[f'{k}.{s}'] = x
            if b.has('toe.' + s): Q['toe.' + s] = slerp(Q['foot.' + s], mul(turn(Y, g.yaw[s]), one(B.Q['toe.' + s])), W[s][:, None])      # toes stay flat while the heel lifts
        o = Clip(); o.Q = {k: fixsign(nq(v)) for k, v in Q.items()}; o.H = H; o.mid0 = B.mid0; o.t = t; o.loop = g.loop; o.hp = hp; o.feet = feet; o.speed = 0.; g.o = o; return o
    def joints(g, o):
        """where a joint is, for a solved clip: at(bone)"""
        b = g.b; n = len(o.t); D = {b.b[k]: v for k, v in o.Q.items() if k in b.b}; hb = b.b['hips']; P = {hb: o.H + rot(o.hp, np.tile(b.P0[hb] - o.mid0, (n, 1)))}
        def turn_of(x): return D[x] if x in D else turn_of(b.up[x])
        def at(x):
            if x not in P: u = b.up[x]; P[x] = at(u) + rot(turn_of(u), np.tile(b.P0[x] - b.P0[u], (n, 1)))
            return P[x]
        return at
    def reach(g, o, s, fist, Qh, w, wrist=62., pole=None, rigid=False):
        """the middle of the fist goes to a place, the hand turned Qh (from the T-pose); arm and collarbone follow, the forearm takes most of the twist, the wrist bends no further than `wrist`"""
        b = g.b; n = len(o.t); one = lambda q: np.tile(q, (n, 1)); sg = 1. if s == 'L' else -1.; Q = o.Q; k = lambda x: f'{x}.{s}'; cq = Q['chest']; w = np.asarray(w, float); off = getattr(b, 'fist', {}).get(s, np.zeros(3)); l1, l2 = np.linalg.norm(b.p(k('fore')) - b.p(k('arm'))), np.linalg.norm(b.p(k('hand')) - b.p(k('fore'))); a0, f0 = unit(b.p(k('fore')) - b.p(k('arm'))), unit(b.p(k('hand')) - b.p(k('fore'))); hs = np.array([0, sg, 0.]); wp = fist - rot(Qh, one(off)); at = g.joints(o); sh = at(b.b[k('arm')])
        if b.has(k('clav')): u = unit(rot(inv(cq), wp - sh)); old = Q[k('clav')]; Q[k('clav')] = fixsign(slerp(old, mul(cq, clav(sg, u)), w[:, None])); sh = g.joints(o)(b.b[k('arm')])
        v = wp - sh; r = np.linalg.norm(v, axis=1); rc = np.clip(r, abs(l1 - l2) + .22 * l1, (l1 + l2) * .99); e = v / np.maximum(r, 1e-6)[:, None]; po = rot(cq, one(unit(np.array([sg * .75, -.8, -.45]) if pole is None else np.array(pole) * [sg, 1, 1]))); po = unit(po - (po * e).sum(1)[:, None] * e); ca = np.clip((l1 * l1 + rc * rc - l2 * l2) / (2 * l1 * rc), -1, 1); el = e * (l1 * ca)[:, None] + po * (l1 * np.sqrt(1 - ca * ca))[:, None]; ha = e * rc[:, None]; h = unit(np.cross(e, po)); f = unit(ha - el); N = {k('arm'): mat2q(frame(el, h) @ frame(a0, hs).T)}; bf = mat2q(frame(f, h) @ frame(f0, hs).T)
        N[k('fore')], N[k('hand')] = (bf, bf) if rigid else share(bf, Qh, f, f0, wrist)
        for a, q in N.items(): Q[a] = fixsign(nq(slerp(Q[a], q, w[:, None])))
        return o
    def write(g, name, speed=0., **extra): tr, g.b.trails = g.b.trails, []; A = g.b.write(g.solve(), name, speed, **extra); g.b.trails = tr; A['extras'].pop('motion', None); return A
