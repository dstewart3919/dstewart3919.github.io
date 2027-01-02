"""Two-legged figures: gaits and whole-body building blocks shared by trooper, walker, test bot, Xbot and mech (every model has its own clips and numbers)."""
from _heroes_kit import *
P = lambda t: np.asarray(t, float)
Z1 = lambda t: np.zeros((len(t), 1))
bump = lambda t, a, w: _c(np.sin(np.pi * np.clip((P(t) - a) / w, 0, 1)) ** 2)
H = lambda *c: np.hstack(c)
class People:
    def __init__(g, m, hips='hips', spine=('spine1', 'spine2', 'spine3'), neck='neck', head='head', arm='upperarm.%s', fore='forearm.%s', hand='hand.%s', leg=('thigh.%s', 'shin.%s', 'foot.%s', 'toe.%s'), sides='LR', base=('Idle', 0), size=1., ball=None, heel=None):
        g.m, g.hips, g.spine, g.neck, g.head, g.arm, g.fore, g.hand, g.size = m, hips, list(spine), neck, head, arm, fore, hand, size; g.sides = sides
        n = lambda f, s: f % s if f else None; L = {}
        for s, k, x in zip(sides, 'LR', (1, -1)): L[k] = Leg(n(leg[0], s), n(leg[1], s), n(leg[2], s), n(leg[3], s) if leg[3] else None, ball=None if ball is None else np.array(ball) * [x, 1, 1], heel=None if heel is None else np.array(heel) * [x, 1, 1])
        g.b = Body(m, L, base=base, hips=hips); g.A = {}
        g.b.arms = g.A
        for s, k in zip(sides, 'LR'): g.A[k] = (n(arm, s), n(fore, s), n(hand, s))
    def up(g, lean=None, twist=None, side=None, neck=None, d=.04, share=None):
        """Tracks for spine, neck and head from whole-trunk curves (degrees); neck: what the head does against it (n x 3)."""
        n = len(g.spine); k = share or [1. / n] * n; f = lambda q: q or Z1; o = {}
        for i, b in enumerate(g.spine): o[b] = dict(rot=lambda t, i=i: k[i] * H(f(lean)(P(t) - d * i), f(twist)(P(t) - d * i), f(side)(P(t) - d * i)))
        if neck: o[g.head] = dict(rot=lambda t: .65 * neck(P(t) - d * n)); o.update({g.neck: dict(rot=lambda t: .35 * neck(P(t) - d * n))}) if g.neck else None
        return o
    def limb(g, k, arm=None, fore=None, hand=None):
        """Arm tracks: arm(t) n x 3: forward swing is -x; out to the side is +out (turned to the right sign per side here); fore: elbow flex in degrees (n x 1) or n x 3."""
        s = 1 if k == 'L' else -1; a, f, h = g.A[k]; S = np.array([1, s, s]); o = {}
        ex = lambda v: v if v.shape[1] == 3 else H(-v, 0 * v, 0 * v)
        if arm: o[a] = dict(rot=lambda t: arm(t) * S)
        if fore: o[f] = dict(rot=lambda t: ex(fore(t)) * S)
        if hand: o[h] = dict(rot=lambda t: hand(t) * S)
        return o
    def walk(g, name, T, v, duty, lift, off=35, strike=-12, bob=.02, sway=.03, yaw=6, roll=3, lean=4, drop=.03, arm=22, elbow=18, bias=0, out=0, head=0., back=.5, bent=None, more=None, width=0., clav=1., **kw):
        S = g.size; c = lambda t, a, p=0., k=1: _c(a * np.cos(2 * np.pi * k * (P(t) / T - p))); mid = duty / 2 + .02; air = duty < .5
        tr = {g.hips: dict(move=lambda t: H(c(t, sway * S, mid), c(t, bob * S, mid if not air else mid + .25, 2) - drop * S, c(t, bob * .4 * S, mid + .12, 2)), rot=lambda t: H(lean * .35 + c(t, 1.2, mid + .1, 2), c(t, -yaw), c(t, roll, mid)))}
        tr.update(g.up(lambda t: lean * .65 + c(t, 1.6, mid + .16, 2), lambda t: c(t, yaw * 1.9 * clav, .03), lambda t: c(t, -roll * 1.3, mid + .02), lambda t: H(-lean * .8 + head + c(t, -1.8, mid + .14, 2), c(t, -yaw * .85, .05), c(t, roll * .3, mid)), d=.012 * T))
        for k, q in (('L', 0.), ('R', .5)):
            tr.update(g.limb(k, lambda t, q=q: H(bias + c(t, arm, q + .03), 0 * c(t, 1), out + c(t, arm * .08, q + .1)), lambda t, q=q: elbow + c(t, -arm * .55, q + .08) , lambda t, q=q: H(c(t, arm * .2, q + .14), 0 * c(t, 1), 0 * c(t, 1))))
        if more: tr.update(more(T, c, mid))
        ft = dict(L=gait(0, duty, T, v, lift * S, off, strike, back), R=gait(.5, duty, T, v, lift * S, off, strike, back))
        if width: 
            for k, s in (('L', 1), ('R', -1)): f0 = ft[k]['pos']; ft[k]['pos'] = lambda t, f0=f0, s=s: f0(t) + X * s * width * S
        return g.b.clip(name, T, tr, ft, loop=True, speed=v, **kw)
    def jump(g, name, D, h, t0, t1, crouch, tracks, tuck=.12, lean=0., spread=0., **kw):
        """Take-off at t0, landing at t1: a true ballistic arc, feet follow the body and tuck."""
        S = g.size
        def y(t): u = np.clip((P(t) - t0) / (t1 - t0), 0, 1); return _c(4 * h * u * (1 - u))
        cr = lambda t: sm([(0, 0), (t0 * .62, -crouch), (t0 * .72, -crouch), (t0, .02), (t0 + .06, 0), (t1 - .04, 0), (t1, -.02), (t1 + .14, -crouch * 1.05), (t1 + .5, .01 * crouch), (D, 0)], t) * S
        tu = lambda t: bump(t, t0, t1 - t0) ** .6
        tr = {g.hips: dict(move=lambda t: H(Z1(t), y(t) * S + cr(t), Z1(t)), rot=lambda t: X * lean * -cr(t) / max(crouch * S, 1e-6))}; tr.update(tracks(cr, tu, y))
        ft = {k: dict(pos=lambda t, s=s: H(tu(t) * spread * s * S, y(t) * S + tu(t) * tuck * S, -.25 * tuck * S * tu(t)), pitch=lambda t: sm([(0, 0), (t0 - .12, 0), (t0, 42), (t0 + (t1 - t0) * .4, 40), (t1 - .05, 14), (t1, 6), (t1 + .06, 0), (D, 0)], t)) for k, s in (('L', 1), ('R', -1))}
        return g.b.clip(name, D, tr, ft, **kw)
__all__ = [n for n in dict(globals()) if not n.startswith('__')]
