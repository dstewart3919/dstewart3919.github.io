"""Hand-held props of the hero set: recoil and shots; every gun has its own parts, clips and numbers."""
from _heroes_people import *
class Gun:
    """body: the bone everything hangs on; reach: how far the hidden burst piece travels to the muzzle."""
    def __init__(g, m, body, reach): g.m, g.body, g.reach = m, body, reach
    def flash(g, times, hold=.05):
        K = [(0, O3)]
        for t in times: K += [(t - .001, O3), (t, (0, 0, g.reach), 'hold'), (t + hold, (0, 0, g.reach)), (t + hold + .001, O3, 'hold')]
        return dict(flash=dict(move=K))
    def kick(g, times, back, lift, pitch, f=2.6, d=7, side=0.):
        """The hit is instant, the return slower, with a small overshoot past rest."""
        def u(t): return sum(_c(np.where(P(t) > a, np.minimum((P(t) - a) / .03, 1) * np.exp(-np.maximum(P(t) - a, 0) * d) * np.cos(2 * np.pi * f * np.maximum(P(t) - a, 0) * .55), 0)) for a in times)
        return {g.body: dict(rot=lambda t: H(-pitch * u(P(t) - .012), side * u(t), side * .8 * u(P(t) - .03)), move=lambda t: H(Z1(t), lift * u(P(t) - .012), -back * u(t)))}
    def pull(g, times, deg=14): return dict(trigger=dict(rot=lambda t: X * deg * sum(pulse(t, a - .08, a + .16, .07, .12) for a in times)))
def slide(times, d, back=.03, stay=.03, ret=.16):
    K = [(0, O3)]
    for a in times: K += [(a, O3), (a + back, (0, 0, -d), 'out'), (a + back + stay, (0, 0, -d)), (a + back + stay + ret, O3, 'io')]
    return dict(move=K)
def mix(*ds):
    o = {}
    for d in ds:
        for b, tr in d.items():
            for k, f in tr.items(): q = o.setdefault(b, {}).get(k); o[b][k] = f if q is None else (lambda q, f: lambda t: ev(q, t) + ev(f, t))(q, f)
    return o
def pose(body, *K):
    """Handling pose of the whole prop: (time, rx, ry, rz, dx, dy, dz)."""
    K = [tuple(k) + (0,) * (7 - len(k)) for k in K]; c = lambda i: (lambda t: sm([(k[0], k[i]) for k in K], P(t))); return {body: dict(rot=lambda t: H(c(1)(t), c(2)(t), c(3)(t)), move=lambda t: H(c(4)(t), c(5)(t), c(6)(t)))}
__all__ = [n for n in dict(globals()) if not n.startswith('__')]
