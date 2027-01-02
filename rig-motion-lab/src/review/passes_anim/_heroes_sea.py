from _heroes_guns import *
def sea(t, D, heave, pitch, roll, seed=0):
    """Swell: heave, pitch and roll out of step, whole periods over D, plus a little chop."""
    w = lambda n, a, p: _c(a * np.sin(2 * np.pi * (n * P(t) / D + p))); return w(2, heave, 0) + w(3, heave * .35, .3), w(2, pitch, .22) + w(3, pitch * .4, .1) + pitch * .25 * noise(t, D, 1, seed, 9), w(1, roll * .7, .4) + w(3, roll * .5, .65) + roll * .2 * noise(t, D, 1, seed + 5, 9)
def hull(f, extra=None): return {'hull': dict(rot=lambda t: H(f(t)[1], Z1(t), f(t)[2]) + (extra(t)[:, :3] if extra else 0), move=lambda t: f(t)[0] * Y + (extra(t)[:, 3:] if extra else 0))}
turn = lambda n, D: (lambda t: 360. * n * P(t)[:, None] / D * Y)
__all__ = [n for n in dict(globals()) if not n.startswith('__')]
