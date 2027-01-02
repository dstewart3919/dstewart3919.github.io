"""Boats: a hull that rides on layered waves about its waterline, with things on deck that follow late."""
from _vehicles_air import *
class Boat(Va):
    def setup(k, wl, zc=0.): k.wl = np.array([0, wl, zc], float); k.Ln = float(np.ptp(k.pts()[:, 2]))
    def sea(k, dur, heave=.05, pitch=1., roll=1.6, n=2, seed=1, up=None):
        """Loops: heave, pitch and roll out of step, with a little chop. up: metres of lift so the keel stays above the studio floor."""
        up = heave * 1.2 + np.radians(pitch) * k.Ln * .42 if up is None else up
        k.hv = lambda t: wave(t, dur / n, heave) + noise(t, dur, heave * .3, seed); k.pt = lambda t: wave(t, dur / n, pitch, -.22) + noise(t, dur, pitch * .3, seed + 1); k.rl = lambda t: wave(t, dur / max(n - 1, 1), roll, .12) + noise(t, dur, roll * .35, seed + 2); return (lambda t: (up + k.hv(t)) * Y), (lambda t: np.hstack([k.pt(t), 0 * t[:, None], k.rl(t)]))
    def ride(k, pos, rot): return k.fly(pos, rot, about=k.wl)
    def hang(k, names, amp=1.6, lag=.35):
        """Fenders, tyres and drums swing against the roll, late."""
        return {n: dict(rot=(lambda t, i=i: -amp * k.rl(np.asarray(t) - lag - .04 * i) * Z - .6 * amp * k.pt(np.asarray(t) - lag) * X)) for i, n in enumerate(names)}
    def whips(k, names, f): return {n: dict(rot=(lambda t, i=i: np.hstack([np.asarray(f(np.asarray(t) - .05 * i), float).reshape(-1, 1), 0 * np.asarray(t)[:, None], -.9 * k.rl(np.asarray(t) - .2 - .05 * i)]))) for i, n in enumerate(names)}
    def pick(k, name, parent, pivot, fn, axis=None, mats=None):
        s = [a & b for a, b in zip(k.whole(fn, mats=mats), k.on(parent))]; k.joint(name, parent, pivot, axis, s); print(f'   {name}: {k.n(s)} tris'); return name
    def whip(k, name, x, z, r, y0, parent='body'):
        s = [a & b for a, b in zip(k.whole(lambda V: (np.hypot(V[:, 0] - x, V[:, 2] - z) < r) & (V[:, 1] > y0)), k.on(parent))]; lo, hi = k.bounds(s); k.soft(name, s, parent, [x, lo[1], z], [0, 1, 0], (hi[1] - lo[1]) * .85); k.parts_.append(name); return name
