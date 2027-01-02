"""Sword fighting for upright bodies. The hand and the blade are drawn through space; arm, shoulders, hips and feet follow.
    a = Fight(body, base, seconds)            base: the Idle stance; every attack starts and ends in the guard (READY), so attacks chain
    a.blade('R', [(time, hand, blade), ...])   hand: (out, up, ahead) in arm lengths from between the shoulders; out is away from the body on that hand's side. blade: where it points, same axes.
                                              A cut is three keys: wound up, contact, follow through, 0.08 to 0.1 s apart; the curve through them does not stop at the contact
    a.dash([(time, way), ...])                 the body rushes forward (leg lengths). It stays in view: the ground runs (clip extras "run"), feet that stand stand on that ground
    a.steps((t0, t1, 'R', ahead), ...)         a foot goes to this far ahead of the body
    a.two((t0, t1))                            the other hand takes the hilt too
Rest is the T-pose (tpose.py): a closed fist there has the blade straight ahead and the arm line outward, on every body alike. That is why one set of attacks fits all.
Bones: sword.R / sword.L under the hand, extras.socket (lab-arms.js puts a sword of the library, or any file, there). Scale draws and sheathes it."""
from act import *; from motion import _thin; from scipy.interpolate import PchipInterpolator as PC
READY = ((.42, -.52, .52), (-.18, .78, .6)); X_ = np.array([1., 0, 0])
def spline(t, T, V): V = np.asarray(V, float); return PC(T, V, axis=0)(np.clip(t, T[0], T[-1]))
def yawq(d): h = np.radians(np.asarray(d, float)) / 2; return np.stack([h * 0, np.sin(h), h * 0, np.cos(h)], 1)
class Fight(Act):
    def __init__(g, b, base, T, fps=60, loop=False, ready=True):
        super().__init__(b, base, T, fps=fps, loop=loop); g.K = {}; g.way = np.zeros(g.n); g.spin = np.zeros(g.n); g.grip2 = np.zeros(g.n); g.arm = {s: (np.linalg.norm(b.p('fore.' + s) - b.p('arm.' + s)), np.linalg.norm(b.p('hand.' + s) - b.p('fore.' + s))) for s in 'LR'}; g.Lg = sum(g.arm['R']); g.feet0 = {'L': np.array([.05, 0, .19]), 'R': np.array([-.05, 0, -.19])}; g.wf = {s: np.tile(g.feet0[s], (g.n, 1)) for s in 'LR'}; g.hips[:, 1] -= .075; g.twist = 1.; g.rigid = False; g.armed = 1.; g.push = 1.; g.fastest = 5.; g.hits = []; g.swordq = {}; g.yaw['R'] -= 28; g.yaw['L'] += 4
    def blade(g, s, K): g.K[s] = K; return g
    def dash(g, K): g.way = spline(g.t, [k[0] for k in K], [k[1] for k in K]); return g
    def steps(g, *S):
        """(from, to, side, ahead of the body, out, lift)"""
        for q in S:
            t0, t1, s, z = q[:4]; x = q[4] if len(q) > 4 else 0.; up = q[5] if len(q) > 5 else .09; w = ease((g.t - t0) / (t1 - t0)); i = min(int(round(t1 / g.T * (g.n - 1))), g.n - 1); to = np.array([g.feet0[s][0] + x * (1 if s == 'L' else -1), 0, g.way[i] + z]); frm = g.wf[s][min(int(t0 / g.T * (g.n - 1)), g.n - 1)].copy(); k = g.t >= t0; g.wf[s][k] = (frm + (to - frm) * w[:, None])[k]; g.wf[s][:, 1] = np.where((g.t > t0) & (g.t < t1), up * np.sin(np.pi * np.clip((g.t - t0) / (t1 - t0), 0, 1)), g.wf[s][:, 1]); u = (g.t - t0) / (t1 - t0); b_ = lambda p, q: np.sin(np.pi * np.clip((u - p) / (q - p), 0, 1)) ** 2; g.pitch[s] = g.pitch[s] + 30 * b_(-.35, .6) - 15 * b_(.6, 1.2)
        return g
    def home(g, t0=None, d=.16):
        """both feet back to the guard"""
        t0 = g.T - .42 if t0 is None else t0; return g.steps((t0, t0 + d, 'R', g.feet0['R'][2]), (t0 + d * .9, t0 + d * 1.9, 'L', g.feet0['L'][2]))
    def two(g, *W):
        for a, b in W: g.grip2 = np.maximum(g.grip2, hump(g.t, a, b, .12, .16))
        return g
    def solve(g):
        b, B, n, t = g.b, g.B, g.n, g.t; one = lambda q: np.tile(q, (n, 1)); dt = t[1] - t[0]; H_, D_, V_ = {}, {}, {}
        for s, K in g.K.items():
            sg = 1. if s == 'L' else -1.; T = [k[0] for k in K]; f = np.array([sg, 1, 1]); H_[s] = spline(t, T, [np.array(k[1]) * f for k in K]); dk = [unit(np.array(k[2], float)) * f for k in K]; D_[s] = unit(spline(t, T, dk)); V_[s] = np.linalg.norm(np.gradient(H_[s] + 1.3 * D_[s] * g.armed, dt, axis=0), axis=1)
        # the blows: where the weapon is fastest
        g.hits = []
        if g.K and not g.loop:
            v = np.max([V_[s] for s in V_], 0); top = max(v.max(), 1e-6); pk = [i for i in range(2, n - 2) if v[i] >= v[i - 1] and v[i] > v[i + 1] and v[i] > max(.42 * top, g.fastest)]
            reach_ = np.max([(H_[s] + 1.3 * D_[s] * g.armed)[:, 2] for s in H_], 0)      # the blow lands where the weapon is furthest ahead, near its fastest moment
            for i in sorted(pk, key=lambda i: -v[i]):
                w = np.where(np.abs(t - t[i] - .025) < .085)[0]; i_ = w[reach_[w].argmax()]
                if reach_[i_] > (1.25 if g.armed else .68) and t[i_] > .07 and all(abs(t[i_] - h) > .13 for h, _ in g.hits): g.hits.append((float(t[i_]), float(min(1., v[i] / top))))
            g.hits.sort()
        # the wrist lags behind the hand and snaps through just before the blow
        lag = sum((.03 * np.exp(-((t - (h - .05)) / .03) ** 2) for h, _ in g.hits), np.zeros(n))
        for s, K in g.K.items(): f = np.array([1. if s == 'L' else -1., 1, 1]); D_[s] = unit(spline(t - lag, [k[0] for k in K], [unit(np.array(k[2], float)) * f for k in K]))
        # from the ground up: the hips turn first, the chest after them, then shoulder and arm, the hand last
        if H_:
            az = np.zeros(n); k_ = 0.
            for s, h in H_.items(): az = az + np.degrees(np.arctan2(h[:, 0], np.maximum(h[:, 2] + .55, .12))); k_ += 1
            az = az / (k_ if g.armed and k_ > 1 else 1.); az = smooth(np.clip(az, -66, 66), .018 * 60, False) * g.twist; ahead = lambda d: np.interp(t + d, t, az); main = H_.get('R', H_.get('L')); hi = np.interp(t + .045, t, main[:, 1]); out = np.interp(t + .07, t, np.max([h[:, 2] for h in H_.values()], 0))
            g.turn[:, 1] += .40 * ahead(.10) + g.spin; g.chest[:, 1] += .52 * ahead(.052); g.chest[:, 0] += np.clip(-hi, -1, 1) * 9 * g.armed; g.hips[:, 2] += .075 * smooth(np.clip(out - .55, 0, .5), 2, False) * g.push; face = g.turn[:, 1] + g.chest[:, 1] - g.spin; g.head[:, 1] -= .85 * face
            j = jolt(t, [h for h, _ in g.hits], .03, .24); g.hips[:, 1] -= .016 * j; g.chest[:, 0] += 2.5 * j
        else: g.turn[:, 1] += g.spin; g.head[:, 1] -= .8 * (g.turn[:, 1] + g.chest[:, 1] - g.spin)
        for s in 'LR':      # a rush faster than the legs: the foot behind leaves the ground and is carried along; before that it rises on its ball and pushes
            back_ = g.way - g.wf[s][:, 2]; push = 40 * np.clip((back_ - .24) / .3, 0, 1) * (g.wf[s][:, 1] < .01) * (g.L.get(s) is None); g.pitch[s] = g.pitch[s] + smooth(push, 2, False); lag = np.maximum(back_ - (.56 if s == 'R' else .5), 0); g.wf[s][:, 2] += lag; c = smooth(np.clip(lag * 2.5, 0, 1), 2, False); g.wf[s][:, 1] = np.maximum(g.wf[s][:, 1], .17 * np.minimum(c * 1.6, 1)); g.pitch[s] = np.clip(g.pitch[s] + 24 * c, -25, 44)
        sq = yawq(g.spin)
        for s in 'LR': f = g.wf[s].copy(); f[:, 2] -= g.way; f0 = B.feet[s] / b.leg - B.H / b.leg; r = rot(sq, f + np.tile([f0[0], 0, f0[2]], (n, 1))) - [f0[0], 0, f0[2]]; r[:, 1] = f[:, 1]; g.foot[s] = g.foot[s] + r; g.yaw[s] = g.yaw[s] + g.spin
        o = super().solve()
        for _ in range(3):      # a kicking or landing leg never goes through the floor: the hips give way
            at = g.joints(o); low = np.full(n, 9.)
            for s in 'LR':
                for f, C_ in b.sole[s].items(): q = o.Q[('toe.' if f.startswith('toe') else 'foot.') + s]; x = at(f); low = np.minimum(low, np.min(np.stack([(x + rot(q, one(c)))[:, 1] for c in C_]), 0))
            need = np.maximum(b.floor - low - .004 * b.leg, 0)
            if need.max() < .004 * b.leg: break
            g.hips[:, 1] += np.maximum(smooth(np.maximum.reduce([np.roll(need, k) for k in range(-3, 4)]), 2, False), need) / b.leg * 1.05; o = super().solve()
        hb = b.b['hips']; at = g.joints(o); mid = (b.p('arm.L') + b.p('arm.R')) / 2 - b.P0[hb]; C = at(hb) + rot(sq, one(mid * [1, 1, 0]))      # between the shoulders, as the body would stand straight
        L_ = g.Lg + .9 * max([abs(v[0]) for v in getattr(b, 'fist', {}).values()] or [0.])
        g.aim_ = {s: rot(sq, D_[s]) for s in D_}
        for s in H_: g.take(o, s, C + rot(sq, H_[s] * L_ * .96), g.aim_[s], np.ones(n))
        if g.grip2.max() > 0 and 'R' in H_ and not g.rigid:      # the other hand on the same hilt, right below the first
            p = g.joints(o)(b.b['hand.R']) + rot(o.Q['hand.R'], one(b.fist['R'])) if hasattr(b, 'fist') else g.joints(o)(b.b['hand.R']); d = rot(sq, D_['R']); g.take(o, 'L', p - d * (.56 * b.fistsize if hasattr(b, 'fist') else g.Lg * .17), d, g.grip2)
        g.o = o; return o
    def lands(g, h, size, kick=False):
        """where a blow at time h lands: [ahead, up] in the model's metres"""
        b, o = g.b, g.o; at = g.joints(o); i = int(np.argmin(np.abs(g.t - h))); c = []
        if kick:
            f = b.b['shin.R'] if kick == 'knee' else b.b.get('toe.R') or b.b['foot.R']; c = [at(f)[i]]
        else:
            for s, d in g.aim_.items(): p = at(b.b['hand.' + s])[i] + rot(o.Q['hand.' + s][i:i + 1], getattr(b, 'fist', {}).get(s, np.zeros(3))[None])[0]; c.append(p + d[i] * size * (.55 if g.armed else 0))
        q = max(c, key=lambda p: p[2]); return [round(float(q[2]), 2), round(float(max(q[1], 0)), 2)]
    def take(g, o, s, fist, d, w):
        """a fist at a place, its hilt along d"""
        b, n = g.b, g.n; sg = 1. if s == 'L' else -1.; O = np.array([sg, 0, 0]); hs = np.array([0, sg, 0]); k = lambda x: f'{x}.{s}'; f0 = unit(b.p(k('hand')) - b.p(k('fore'))); f = unit(fist - g.joints(o)(b.b[k('arm')])); h = None; keep = {a: o.Q[a] for a in (k('arm'), k('fore'), k('hand'), *([k('clav')] if b.has(k('clav')) else []))}
        for turn_ in range(4):
            aid = unit(np.cross(h, f)) * -1 if h is not None else np.tile([0, 0, 1.], (n, 1)); zt = d - (d * f).sum(1)[:, None] * f; q = np.linalg.norm(zt, axis=1, keepdims=True); zt = unit(zt / np.maximum(q, 1e-6) * np.clip(q / .25, 0, 1) + aid * np.clip(1 - q / .25, 0, 1)); zt = unit(smooth(zt, 1.2, g.loop)); zt = unit(zt - (zt * f).sum(1)[:, None] * f); flat = mat2q(frame(f, zt) @ frame(np.array([O]), np.array([Z]))[0].T); ang = np.degrees(np.arccos(np.clip((zt * d).sum(1), -1, 1))); ax = np.cross(zt, d); ax = ax / np.maximum(np.linalg.norm(ax, axis=1, keepdims=True), 1e-6); gv = np.radians(np.minimum(ang, 50.)) / 2; Qh = mul(np.concatenate([ax * np.sin(gv)[:, None], np.cos(gv)[:, None]], 1), flat); o.Q.update(keep); g.reach(o, s, fist, Qh, w if turn_ == 3 else np.ones(n), rigid=g.rigid)
            if turn_ < 3: f = rot(o.Q[k('fore')], np.tile(f0, (n, 1))); h = rot(o.Q[k('arm')], np.tile(hs, (n, 1)))
        if f'sword.{s}' in b.m.bones and w.min() > .99: oz = np.cross(d, f); nr = np.linalg.norm(oz, axis=1, keepdims=True); side = unit(np.where(nr > .15, oz, np.cross(d, aid))); g.swordq[s] = fixsign(nq(mat2q(frame(d, unit(smooth(side * 1., 1.2, g.loop))) @ frame(np.array([Z]), np.cross(Z, O)[None])[0].T)))
    def write(g, name, **extra):
        from wings import put; b, m = g.b, g.b.m; draw = extra.pop('draw', None); A = super().write(name, 0., **extra); v = np.gradient(g.way, g.t) * b.leg
        if np.abs(v).max() > .05: q, x = _thin(g.t, v[:, None], .04 * np.abs(v).max()); A['extras']['run'] = [[round(float(c), 3), round(float(d[0]), 2)] for c, d in zip(q, x)]
        for s, q in g.swordq.items():
            k = 'sword.' + s
            if k not in m.bones: continue
            i = m.node(k); h = b.b['hand.' + s]; wp = mul(g.o.Q['hand.' + s], np.tile(b.W0[h], (g.n, 1))); w = mul(q if not g.rigid else g.o.Q['hand.' + s], np.tile(b.W0[k], (g.n, 1))); put(b, A, k, 'rotation', g.t, fixsign(nq(mul(inv(wp), w))), 1.5e-3); c = np.ones(g.n) if draw is None else np.clip(curve(g.t, draw), .001, 1.); put(b, A, k, 'scale', g.t, np.stack([c] * 3, 1), 1e-3)
        return A
def socket(m, b, s, size, model, arm=False):
    """a place for a sword in the fist (or, arm=True, on the end of an arm that is a weapon itself)"""
    k = 'sword.' + s; j = m.bones.index(b.b['hand.' + s]); V = np.vstack([q['A']['POSITION'][u][q['A']['JOINTS_0'][u, q['A']['WEIGHTS_0'][u].argmax(1)] == j] for q in m.P if len(q['F']) for u in [np.unique(q['F'])]]); sg = 1. if s == 'L' else -1.; p = b.p('hand.' + s); x = (V[:, 0] - p[0]) * sg; c = np.median(V, 0)
    at = np.array([p[0] + sg * np.quantile(x, .97), c[1], c[2]]) if arm else np.array([p[0] + sg * np.quantile(x, .5), c[1], c[2]]); m.bone(k, b.b['hand.' + s], at); n = m.J['nodes'][m.node(k)]; n['extras'] = dict(socket=dict(kind='sword', model=model, dir=[sg, 0, 0] if arm else [0, 0, 1], up=[0, 1, 0] if arm else [-sg * -1, 0, 0], size=round(float(size), 3))); n['scale'] = [.001] * 3; return k
# ------------------------------------------------------------------ the attacks.  Names of places: hand (out, up, ahead), blade
WUR = ((.72, .5, -.12), (.45, .75, -.55)); CUT = ((.05, .02, .97), (-.05, .12, 1)); DNL = ((-.52, -.5, .5), (-.8, -.42, .35))      # wound up over the shoulder, contact, down across the body
WLL = ((-.6, -.38, .3), (-.85, -.25, -.35)); UPR = ((.68, .5, .35), (.72, .65, .15)); WOV = ((.22, .92, -.12), (.1, .45, -.9)); OVR = ((.02, .35, .92), (0, .38, .95)); LOWF = ((-.08, -.62, .62), (-.1, -.5, .85))
WRT = ((.85, .02, -.1), (.75, .2, -.7)); FLT = ((.1, .0, .98), (.05, .03, 1)); LFT = ((-.62, .04, .35), (-.95, .05, .15)); WLH = ((-.58, .12, .25), (-.8, .25, -.55)); RGT = ((.8, .05, .42), (.95, .08, .25)); PULL = ((.5, -.1, -.15), (-.08, .06, 1)); STAB = ((.0, .05, 1.), (-.02, .03, 1))
def R(t, p): return (t, p[0], p[1])
def attacks(F, go):
    """F(seconds, loop) -> Fight; go(fight, name, flare, rush, **clip): flare and rush are curves 0..1 for wings and thrusters"""
    z = lambda a: 0 * a.t
    # ---- the guard: a slow shift of weight, the point of the blade circles
    a = F(3.2, True); w = TAU * a.t / 3.2; k = np.linspace(0, 3.2, 9); a.blade('R', [(x, np.array(READY[0]) + [.015 * np.sin(TAU * x / 3.2), .02 * np.cos(TAU * x / 3.2), 0], np.array(READY[1]) + [.07 * np.sin(TAU * x / 3.2), .03 * np.cos(TAU * x / 3.2), 0]) for x in k]); a.arms('L', [(0, GUARD)]); a.hips[:, 1] += -.012 + .012 * np.cos(w); a.hips[:, 0] += .012 * np.sin(w); go(a, 'Sword Ready', z(a), z(a))
    # ---- draw: across the hip, the blade lights, one flourish, guard
    a = F(1.5); a.blade('R', [(0, (.5, -.85, .15), (.1, -.9, .4)), (.28, (-.3, -.62, .32), (-.75, -.35, -.55)), (.44, (-.25, -.55, .4), (-.85, -.1, -.4)), R(.56, CUT), R(.66, UPR), (.86, (.5, .75, .1), (.2, .6, -.8)), (1.02, (.45, .1, .55), (-.2, .9, .35)), R(1.3, READY), R(1.5, READY)]); a.arms('L', [(0, None), (.4, LOW), (1.3, GUARD)]); go(a, 'Draw Sword', hump(a.t, .3, 1.2, .2, .4), z(a), draw=[(0, .001), (.3, .001), (.46, 1), (1.5, 1)], sounds=[[.3, 'charge'], [.5, 'whoosh']], glow=[(0, 1), (.45, 2.2), (.9, 1.2), (1.5, 1)])
    # ---- three cuts in a second
    a = F(1.55); a.dash([(0, 0), (.14, .02), (.3, .42), (.44, .48), (.6, .86), (.76, .92), (.92, 1.42), (1.55, 1.5)]); a.blade('R', [R(0, READY), R(.15, WUR), R(.235, CUT), R(.32, DNL), R(.44, WLL), R(.525, CUT), R(.61, UPR), R(.76, WOV), R(.85, OVR), R(.93, LOWF), (1.1, (-.05, -.6, .6), (-.08, -.46, .88)), R(1.5, READY), R(1.55, READY)]); a.steps((.1, .25, 'R', .30), (.4, .55, 'L', .30), (.72, .87, 'R', .42)).home(1.16); a.arms('L', [(0, GUARD), (.2, BACK), (.6, GUARD), (.85, BACK), (1.4, GUARD)]); a.two((.68, 1.1)); d = hump(a.t, .74, 1.3, .14, .4); a.hips[:, 1] -= .13 * d; a.turn[:, 0] += 13 * d; go(a, 'Quick Combo', .5 * hump(a.t, .1, 1.3, .2, .4), hump(a.t, .1, 1., .1, .3), sounds=[[.19, 'whoosh'], [.48, 'whoosh'], [.8, 'whoosh'], [.9, 'clank']])
    # ---- seven, running
    a = F(2.35); H7 = [(.12, WUR, CUT, DNL), (.36, WLL, CUT, UPR), (.60, WRT, FLT, LFT), (.84, WLH, FLT, RGT), (1.08, WUR, CUT, DNL), (1.32, WLL, CUT, UPR), (1.6, WOV, OVR, LOWF)]; K = [R(0, READY)]
    for q, x, y, v in H7: K += [R(q, x), R(q + .075, y), R(q + .145, v)]
    a.blade('R', K + [(1.95, (-.05, -.6, .6), (-.08, -.46, .88)), R(2.28, READY), R(2.35, READY)]); a.dash([(0, 0), (.1, .05), (.5, .9), (1., 2.0), (1.45, 2.95), (1.72, 3.7), (2.35, 3.8)]); a.steps(*[(q - .05, q + .1, 'RL'[i % 2], .34 + .06 * (i == 6)) for i, (q, *_) in enumerate(H7)]).home(1.97); a.arms('L', [(0, GUARD), (.3, BACK), (1.4, BACK), (1.62, GUARD), (2.2, GUARD)]); a.two((1.5, 1.95)); d = hump(a.t, 1.58, 2.1, .14, .35); a.hips[:, 1] -= .15 * d; a.turn[:, 0] += 7 * hump(a.t, .1, 1.5, .2, .2) + 15 * d; go(a, 'Rush Combo', .6 * hump(a.t, .1, 1.9, .2, .4), hump(a.t, .08, 1.75, .12, .3), sounds=[[q + .04, 'whoosh'] for q, *_ in H7] + [[1.71, 'boom']])
    # ---- one pass: loads, is past you, stands
    a = F(1.5); a.dash([(0, 0), (.3, -.06), (.36, .1), (.56, 3.4), (.7, 3.9), (1.5, 4.0)]); a.blade('R', [R(0, READY), (.3, (-.5, -.3, .1), (-.75, -.1, -.66)), (.36, (-.5, -.28, .12), (-.75, -.08, -.66)), R(.45, FLT), (.54, (.88, .1, .25), (.95, .1, -.1)), (.9, (.86, .12, .1), (.9, .05, -.35)), R(1.4, READY), R(1.5, READY)]); a.steps((.3, .44, 'R', .62), (.46, .6, 'L', -.3)).home(1.05); a.arms('L', [(0, GUARD), (.3, COCK), (.5, BACK), (.95, BACK), (1.4, GUARD)]); d = hump(a.t, .08, 1.15, .22, .4); a.hips[:, 1] -= .16 * d; a.turn[:, 0] += 16 * d; a.head[:, 0] -= 14 * d; go(a, 'Dash Slash', .2 * hump(a.t, .5, 1.3, .2, .4), hump(a.t, .28, .72, .05, .2), sounds=[[.3, 'jet'], [.42, 'whoosh']], glow=[(0, 1), (.3, 1.7), (.5, 2.2), (1, 1.1), (1.5, 1)])
    # ---- two cuts, once round in the air, all of it into the last
    a = F(2.3); a.dash([(0, 0), (.14, .03), (.3, .45), (.5, .8), (.75, 1.), (1.1, 1.7), (1.3, 1.95), (2.3, 2.)]); a.blade('R', [R(0, READY), R(.13, WRT), R(.21, FLT), R(.29, LFT), R(.40, WLH), R(.48, FLT), R(.56, RGT), (.72, (.85, .05, .2), (.95, .05, 0)), (1.02, (.85, .1, .25), (.97, .05, .1)), R(1.16, WOV), R(1.25, OVR), R(1.33, LOWF), (1.6, (-.06, -.62, .6), (-.08, -.46, .88)), R(2.2, READY), R(2.3, READY)]); a.spin = 360 * ease((a.t - .62) / .52); a.steps((.08, .22, 'R', .3), (.34, .48, 'L', .32)); hop = np.where((a.t > .56) & (a.t < 1.30), 1 - ((a.t - .93) / .37) ** 2, 0); a.hips[:, 1] += .42 * hop; a.legs('L', [(0, None), (.60, None), (.74, TUCK), (1., TUCK), (1.16, None)]); a.legs('R', [(0, None), (.60, None), (.78, ((.12, -.9, .2), (.05, -.7, -.7), 40)), (1., ((.12, -.9, .2), (.05, -.7, -.7), 40)), (1.16, None)]); a.steps((1.1, 1.2, 'R', .42), (1.1, 1.2, 'L', -.12)).home(1.75); a.arms('L', [(0, GUARD), (.5, BACK), (.8, WIDE), (1.1, GUARD), (2.1, GUARD)]); a.two((1.08, 1.6)); d = hump(a.t, 1.26, 1.9, .1, .5); a.hips[:, 1] -= .17 * d; a.turn[:, 0] += 15 * d; go(a, 'Spin Combo', .8 * hump(a.t, .6, 1.9, .15, .5), hump(a.t, .1, 1.3, .1, .1), sounds=[[.17, 'whoosh'], [.44, 'whoosh'], [.72, 'whoosh'], [.95, 'whoosh'], [1.2, 'whoosh'], [1.28, 'boom']])
    # ---- up with the blade, over the top, down with the blade
    a = F(2.7); a.dash([(0, 0), (.24, 0), (.5, .35), (1.2, .7), (1.46, 1.3), (2.7, 1.35)]); a.blade('R', [R(0, READY), (.24, (.45, -.72, .05), (.35, -.75, -.5)), (.33, (.1, -.25, .9), (0, -.25, .97)), (.42, (.12, .85, .45), (.05, .95, .3)), (.8, (.25, .95, 0), (.1, .6, -.8)), (1.22, (.18, .98, -.1), (.05, .4, -.92)), R(1.34, OVR), R(1.43, LOWF), (1.85, (-.06, -.62, .6), (-.08, -.46, .88)), R(2.55, READY), R(2.7, READY)]); y = np.where((a.t > .34) & (a.t < 1.42), 1 - ((a.t - .88) / .54) ** 2, 0); a.hips[:, 1] += .78 * np.maximum(y, 0) ** .8 - .17 * hump(a.t, .06, .4, .16, .12); a.legs('L', [(0, None), (.34, None), (.55, ((.10, -1, .1), (.05, -.9, -.4), 45)), (.95, TUCK), (1.3, REACHD), (1.42, None)]); a.legs('R', [(0, None), (.34, None), (.6, ((.08, -1, -.1), (.05, -.85, -.5), 55)), (.95, ((.1, -1, .0), (.05, -.7, -.75), 50)), (1.3, REACHD), (1.44, None)]); a.steps((1.2, 1.4, 'R', .36), (1.2, 1.4, 'L', -.16)).home(2.05); a.arms('L', [(0, GUARD), (.4, HIGH), (.9, WIDE), (1.3, GUARD), (2.5, GUARD)]); a.two((.7, 1.9)); d = hump(a.t, 1.36, 2.2, .08, .55); a.hips[:, 1] -= .24 * d; a.turn[:, 0] += 17 * d - 12 * hump(a.t, .36, 1.3, .2, .12); go(a, 'Launcher Slam', hump(a.t, .35, 2.2, .2, .5), hump(a.t, .3, 1.4, .08, .06), sounds=[[.28, 'whoosh'], [.36, 'jet'], [1.28, 'whoosh'], [1.4, 'boom']], glow=[(0, 1), (.9, 1.8), (1.36, 2.4), (1.9, 1.1), (2.7, 1)])
    # ---- five points and a lunge
    a = F(1.9); K = [R(0, READY)]; T5 = [.16, .32, .48, .64, .80]; off = [(.0, .18), (-.12, -.08), (.1, .02), (-.05, .26), (.06, -.16)]
    for q, (dx, dy) in zip(T5, off): K += [(q, (.45, -.08 + dy * .4, .0), (-.05, .05 + dy * .2, 1)), (q + .075, (dx, .03 + dy, .99), (dx * .5, dy * .6, 1))]
    a.blade('R', K + [(1.06, (.62, .0, -.25), (-.06, .06, 1)), (1.16, (.0, .05, 1.), (0, .0, 1)), (1.42, (.0, .05, .99), (0, .0, 1)), R(1.8, READY), R(1.9, READY)]); a.dash([(0, 0), (.15, .1), (.9, .8), (1.05, .78), (1.17, 1.9), (1.3, 2.05), (1.9, 2.1)]); a.steps((.1, .24, 'R', .24), (.3, .42, 'L', .2), (.5, .62, 'R', .26), (.7, .82, 'L', .1), (1.03, 1.17, 'R', .58)).home(1.48); a.arms('L', [(0, GUARD), (.9, GUARD), (1.15, BACK), (1.45, BACK), (1.8, GUARD)]); d = hump(a.t, 1.02, 1.6, .12, .3); a.hips[:, 1] -= .15 * d; a.turn[:, 0] += 11 * d; go(a, 'Thrust Flurry', .4 * hump(a.t, .9, 1.7, .2, .3), hump(a.t, 1., 1.35, .06, .15), sounds=[[q + .03, 'whoosh'] for q in T5] + [[1.08, 'zap']])
    # ---- takes one on the blade, answers
    a = F(1.45); a.blade('R', [R(0, READY), (.13, (-.05, .32, .62), (-.9, .35, .25)), (.3, (-.02, .25, .55), (-.9, .4, .2)), (.42, (.55, .35, .1), (.5, .5, -.7)), R(.5, CUT), R(.58, DNL), R(.68, WLH), R(.76, FLT), R(.84, RGT), (1.0, (.78, .05, .4), (.95, .05, .25)), R(1.38, READY), R(1.45, READY)]); j = jolt(a.t, [.14], .02, .25); a.dash([(0, 0), (.13, 0), (.24, -.2), (.4, -.18), (.56, .5), (.8, .95), (1.45, 1.)]); a.hips[:, 2] -= .05 * j; a.hips[:, 1] -= .05 * j; a.chest[:, 0] -= 9 * j; a.steps((.12, .24, 'R', -.34), (.38, .52, 'R', .36), (.62, .76, 'L', .28)).home(1.02); a.arms('L', [(0, GUARD), (.13, ((.2, .1, .9), (-.5, .3, .8))), (.34, GUARD), (.55, BACK), (1.3, GUARD)]); a.two((.06, .34)); go(a, 'Parry Counter', .4 * hump(a.t, .35, 1.2, .15, .4), hump(a.t, .36, .85, .06, .2), sounds=[[.13, 'clank'], [.45, 'whoosh'], [.72, 'whoosh']])
    # ---- gathers light, one cut through everything, flicks the blade clean
    a = F(3.3); a.blade('R', [R(0, READY), (.5, (.35, .9, -.05), (.15, .97, -.15)), (1.15, (.4, .88, -.15), (.2, .93, -.3)), R(1.24, OVR), (1.33, (-.35, -.45, .55), (-.75, -.45, .4)), (1.45, (-.55, -.2, .3), (-.85, -.1, -.5)), R(1.54, FLT), (1.64, (.85, .15, .25), (.95, .15, -.05)), (2.1, (.82, .1, .2), (.92, .0, -.2)), (2.3, (.7, .2, .4), (.6, .7, .3)), (2.42, (.62, -.45, .3), (.55, -.75, .3)), (2.75, (.6, -.5, .25), (.5, -.8, .25)), R(3.2, READY), R(3.3, READY)]); a.dash([(0, 0), (1.12, 0), (1.2, .15), (1.36, 1.2), (1.5, 1.35), (1.66, 3.6), (1.8, 3.9), (3.3, 4.)]); ch = hump(a.t, .25, 1.2, .5, .1); a.steps((.2, .5, 'R', -.34), (1.12, 1.28, 'R', .46), (1.48, 1.62, 'L', .5)).home(2.5, .2); a.arms('L', [(0, GUARD), (1.2, GUARD), (1.5, BACK), (2.2, BACK), (3., GUARD)]); a.two((.3, 1.4)); a.hips[:, 1] += -.07 * ch - .15 * hump(a.t, 1.18, 2.1, .12, .4); a.turn[:, 0] += -5 * ch + 13 * hump(a.t, 1.2, 2.0, .1, .4); a.head[:, 0] -= 7 * hump(a.t, 1.2, 2., .1, .4); go(a, 'Finisher', ch * .9 + .5 * hump(a.t, 1.5, 2.6, .2, .5), .45 * ch + hump(a.t, 1.14, 1.85, .05, .2), sounds=[[.3, 'charge'], [1.2, 'whoosh'], [1.5, 'whoosh'], [1.56, 'boom'], [2.36, 'whoosh']], glow=[(0, 1), (.4, 1.3), (1.15, 2.6), (1.6, 2.4), (2.2, 1.1), (3.3, 1)])
    # ---- away with it
    a = F(1.4); a.blade('R', [R(0, READY), (.3, (.55, .2, .5), (.3, .9, .3)), (.55, (.45, -.1, .55), (-.1, .3, .95)), (.8, (-.25, -.58, .38), (-.8, -.2, -.5)), (1., (-.28, -.62, .34), (-.8, -.25, -.55)), (1.4, (.5, -.85, .15), (.1, -.9, .4))]); a.arms('L', [(0, GUARD), (.7, LOW), (1.3, None)]); a.home(.7, .22); go(a, 'Sheathe Sword', z(a), z(a), draw=[(0, 1), (.8, 1), (.98, .001), (1.4, .001)], sounds=[[.86, 'servo']])
NAMES = ['Draw Sword', 'Sword Ready', 'Quick Combo', 'Rush Combo', 'Spin Combo', 'Dash Slash', 'Launcher Slam', 'Thrust Flurry', 'Parry Counter', 'Finisher', 'Sheathe Sword']
TAU = 2 * np.pi; GUARD = ((.35, -.62, .6), (-.35, .5, .8)); BACK = ((.6, -.6, -.5), (.35, -.55, -.5)); LOW = ((.3, -.9, .25), (.05, -.75, .65)); COCK = ((.35, -.45, -.8), (.1, -.1, 1)); WIDE = ((.82, -.35, -.1), (.7, -.35, .3)); HIGH = ((.6, .72, .25), (.25, .95, .2)); TUCK = ((.18, -.55, .82), (.06, -.86, -.5), 22); REACHD = ((.13, -.86, .5), (.08, -1, .04), -8)
