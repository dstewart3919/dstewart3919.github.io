"""Swords and staffs: strokes as one smooth curve through (time, yaw, tilt, cut, dx, dy, dz).
cut turns the blade in its own plane, so the edge always leads; tilt lays that plane over (0 = upright plane facing the viewer, 90 = flat sweep); yaw turns the plane."""
from _heroes_people import *
def stroke(*K, bone='weapon'):
    K = [tuple(k) + (0,) * (7 - len(k)) for k in K]; c = lambda i: (lambda t: sm([(k[0], k[i]) for k in K], P(t)))
    return {bone: dict(rot=lambda t: H(c(2)(t), c(1)(t), c(3)(t)), move=lambda t: H(c(4)(t), c(5)(t), c(6)(t)))}
def plus(tr, bone, rot=None, move=None):
    """Lay another curve over a track."""
    for k, f in (('rot', rot), ('move', move)):
        if f: o = tr.setdefault(bone, {}).get(k); tr[bone][k] = (lambda o, f: lambda t: (ev(o, t) if o else 0) + f(t))(o, f)
    return tr
def flash_glow(*K): return [(a, b) for a, b in K]
__all__ = [n for n in dict(globals()) if not n.startswith('__')]
