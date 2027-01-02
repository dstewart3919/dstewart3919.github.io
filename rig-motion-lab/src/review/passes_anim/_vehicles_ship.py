"""Clips for the small spacecraft: skids that draw into the hull, lift-off, hover, dash and salvo, built on _vehicles_air."""
from _vehicles_air import *
class Ship(Air):
    def skid(a, name, box, belly, top=None, shrink=.8, gap=.03, both=False, fold=0, axis=X, s=None):
        """A leg with its pad: it draws straight up until the pad sits under the hull as its own cover. belly: height of the hull's underside there."""
        out = []
        for sg, nm in (((1, name + '.L'), (-1, name + '.R')) if both else ((1, name),)):
            f = np.array([sg, 1, 1]); lo, hi = np.sort([np.array(box[0]) * f, np.array(box[1]) * f], 0); q = [u & v for u, v in zip([k & ((p['A']['POSITION'][:, 0] * sg > 0) | (not both)) for k, p in zip(s, a.P)] if s else g_less_tex(a, a.inbox(lo, hi)), a.on('body'))]; b = a.bounds(q); piv = [(b[0][0] + b[1][0]) / 2, belly, (b[0][2] + b[1][2]) / 2]; bn = 'gear.' + nm; a.joint(bn, 'body', piv, axis, q); L = belly - b[0][1]; a.gears[bn] = dict(fold=fold, doors=[], wheels=[], tuck=np.array([0, L * shrink - gap - .1 * (1 - shrink), 0]), shrink=shrink, steer=None, open=88, keep=True); out.append(bn); print(f'   {bn}: {a.n(q)} tris, leg {L:.2f} m')
        return out
    def sway(a, dur, amt=1., seed=1):
        """Small living drift of a craft held up by its own lift: pos and rot functions that loop."""
        k = a.size * .004 * amt; p = lambda t: np.hstack([wave(t, dur, k * 1.4, .13) + noise(t, dur, k * .3, seed), wave(t, dur / 2, k * 1.6) + noise(t, dur, k * .4, seed + 1), wave(t, dur, k * .9, .4)]); r = lambda t: np.hstack([wave(t, dur / 2, .55 * amt, .2) + noise(t, dur, .25 * amt, seed + 2), wave(t, dur, .7 * amt, .6), wave(t, dur, 1.3 * amt, .3) + noise(t, dur, .3 * amt, seed + 3)]); return p, r
    def hover(a, name='Hover', dur=8., H=None, amt=1., extra=None, up=False, **k):
        H = a.H * .55 if H is None else H; p, r = a.sway(dur, amt); a.play(name, dur, a.merge(a.fly(lambda t: p(t) + H * Y, r), a.air(extra) if up else (extra or {})), **{**dict(power=.7), **k})
    def liftoff(a, name='Lift Off And Land', T=11., H=None, t=(1.4, 4.2, 7., 9.7), gear=((2.4, 3.8), (6.6, 8.2)), nod=3., heavy=1., extra=None, speed=0., sound='jet', glow=None, power=None):
        """Lift builds, the legs stretch, it comes free, tips its nose, hangs, sinks, squashes the legs and settles."""
        H = H or a.H; t0, t1, t2, t3 = t; h = lambda x: at(x, [(0, 0), (t0, 0), (t0 + .5 * heavy, H * .03), (t1, H * 1.03), (t1 + .7, H), (t2, H), (t3 - .5, H * .08), (t3, 0), (T, 0)]) - spring(x, t3, (.003 * a.size), 1.6, 4) * (x[:, None] < T - .02)
        rm = lambda x: pulse(x, t0, t3, .8, .8) ; p, r = a.sway(T, .9, 4)
        rot = lambda x: at(x, [(t0, 0), (t0 + .6, nod * .4), (t1 - .8, -nod), (t1 + .4, nod * .15), (t2, 0), (t2 + .8, nod * .5), (t3 - .7, -nod * .5), (t3 + .15, .3), (t3 + .7, 0)]) * X + rm(x) * r(x)
        shake = lambda x: pulse(x, .3, t0 + .8, .8, .6) * noise(x, 2., .0022 * a.size * heavy, 7, 12) * Y
        a.play(name, T, a.merge(a.fly(lambda x: h(x) * Y + rm(x) * p(x) + shake(x), rot), a.legs([(*gear[0], 'up'), (*gear[1], 'down')]), extra or {}), loop=False, speed=speed, sound=sound, soundAt=.2, power=power or [(0, .3), (t0, 1.5), (t1, 1.3), (t2, .8), (t3 - .4, 1.3), (t3 + .3, .3), (T, .3)], glow=glow or [(0, 1), (t0, 1.7), (t1, 1.4), (t2, 1.1), (t3 - .4, 1.5), (T, 1)])
    def dash(a, name='Boost', T=7., H=None, kick=.10, v=60., extra=None, pitch=4., t=(1.2, 2.0, 4.6, 6.2), shake=.003, **k):
        """Draws back, throws itself forward, runs hard with a shudder, then lets go."""
        H = H or a.H; t0, t1, t2, t3 = t; p, r = a.sway(T, .6, 9); ru = lambda x: pulse(x, t0, t3, .5, 1.2)
        a.play(name, T, a.merge(a.fly(lambda x: H * Y + p(x) + at(x, [(0, 0), (t0 - .5, 0), (t0, -kick * .35), (t1, kick, 'out'), (t2, kick * .92), (t3, -.01), (T, 0)]) * a.size * Z + ru(x) * noise(x, 1.4, shake * a.size, 3, 12) * Y, lambda x: r(x) + at(x, [(0, 0), (t0 - .5, 0), (t0, pitch * .5), (t0 + .4, -pitch), (t1 + .5, .5), (t2, .4), (t2 + .7, pitch), (t3, -pitch * .3), (T - .2, 0)]) * X), a.air(extra)), speed=v, **{**dict(sound='jet', soundAt=t0, power=[(0, .8), (t0 - .3, .5), (t0 + .2, 2), (t2, 2), (t2 + .7, .5), (T, .8)], glow=[(0, 1), (t0 - .3, .7), (t0 + .3, 2.2), (t2, 2.), (t2 + .8, .8), (T, 1)]), **k})
def g_less_tex(a, s): return [u & ~v for u, v in zip(s, a.tex())]
