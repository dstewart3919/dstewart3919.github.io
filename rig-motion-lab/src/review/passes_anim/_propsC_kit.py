"""Shared helpers for the propsC group: display props with a magazine, bolt, pump, lever, barrel cluster, drum, hinge or launch tube.
Each helper measures the part it is given; numbers that differ per model are arguments. Part ids are those of the untouched model,
so rig separate pieces first and cut (port, cutpart) last."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from animate import *
O = (0, 0, 0)
DARK = dict(color=(.012, .012, .014), rough=.8, metal=.2, wear=0)
STEEL = dict(color=(.2, .2, .21), rough=.35, metal=.9, wear=.1)
BLACK = dict(color=(.03, .03, .033), rough=.5, metal=.5, wear=.1)
BRASS = dict(color=(.62, .38, .1), rough=.35, metal=.9, wear=.1)
RED = dict(color=(.36, .025, .02), rough=.5, metal=.1, wear=.1)
v = lambda *a: np.array(a, float)
def S(*K): return list(K)
class Gun(Anim):
    def __init__(g, mid):
        super().__init__(mid); a = next(a for a in g.J['animations'] if a['name'] == 'Fire'); fl = g.node('flash')
        c = next(c for c in a['channels'] if c['target']['node'] == fl and c['target']['path'] == 'translation'); x = g._val(a['samplers'][c['sampler']]['output']); d = x - g.J['nodes'][fl]['translation']
        g.fl = d[np.abs(d).sum(1).argmax()]; g.keep('Display'); g.R = g.bounds(g.sel(bone='weapon')); g.size = np.ptp(np.array(g.R), 0).max(); g.cup = .05; g.post = None
    def play(g, name, dur, tracks, **kw):
        """As the kit's play, but the prop is raised where a tilt would push any of it (cases and flash aside) below its resting height."""
        if 'flash' not in tracks: tracks = {**tracks, 'flash': g.flashkeys([])}
        if g.post is not None:                                      # stands on a fixed post: every turn is about the post, no lifting
            w = dict(tracks.get('weapon', {})); r, m = w.get('rot'), w.get('move'); D = g.post - g.pivot('weapon'); val = lambda q, t: np.zeros((len(t), 3)) if q is None else keys(q, t) if isinstance(q, (list, tuple)) else np.broadcast_to(np.asarray(q(t), float), (len(t), 3))
            w['move'] = lambda t: val(m, t) + D - np.einsum('nij,j->ni', rmat(rotq(val(r, t))), D); return super().play(name, dur, {**tracks, 'weapon': w}, **kw)
        A = super().play(name, dur, tracks, **kw); y0 = g.R[0][1]; st = 3; skip = [g.bones.index(b) for b in ('case', 'shell', 'flash', 'rocket') if b in g.bones]; keep = [~np.isin(g.bone_of(i), skip)[::st] for i in range(len(g.P))]; T = np.arange(0, dur + 1e-6, 1 / 30); low = np.zeros(len(T))
        for i, t in enumerate(T): low[i] = y0 - min(p[k][:, 1].min() for p, k in zip(g.points(A, t, st), keep) if k.any())
        if low.max() < .0015: return A
        from scipy.ndimage import maximum_filter1d, gaussian_filter1d
        L = gaussian_filter1d(maximum_filter1d(np.maximum(low, 0), 5), 1.6); L *= np.minimum(1, np.minimum(T, dur - T) / .1) ; w = dict(tracks.get('weapon', {})); m = w.get('move')
        w['move'] = lambda t: (keys(m, t) if isinstance(m, (list, tuple)) else m(t) if m else 0) + Y * np.interp(t, T, L)[:, None]
        return super().play(name, dur, {**tracks, 'weapon': w}, **kw)
    # ---- picking pieces
    def ids(g, *parts, x=None, y=None, z=None):
        """Listed parts plus every part whose bounds lie inside the given ranges (never the flash)."""
        out = set(parts)
        if x or y or z:
            lo = [r[0] if r else -9 for r in (x, y, z)]; hi = [r[1] if r else 9 for r in (x, y, z)]
            for i, p in enumerate(g.P):
                b = g.bone_of(i)
                for l in np.unique(g.L[i][p['F'][:, 0]]):
                    k = g.L[i] == l; V = p['A']['POSITION'][k]
                    if g.bones[b[k][0]] != 'flash' and (V.min(0) >= lo).all() and (V.max(0) <= hi).all(): out.add(int(l))
        return sorted(out)
    def bb(g, ids): return g.bounds(g.sel(parts=list(ids)))
    def mv(g, name, ids, pivot=None, parent='weapon'):
        """A separate piece gets its own bone (pivot: its centre by default)."""
        s = g.sel(parts=list(ids)); assert any(k.any() for k in s), name; lo, hi = g.bounds(s)
        if name not in g.bones: g.bone(name, parent, (lo + hi) / 2 if pivot is None else pivot)
        g.rig(s, name); print(f'{name}: x{lo[0]:.3f}..{hi[0]:.3f} y{lo[1]:.3f}..{hi[1]:.3f} z{lo[2]:.3f}..{hi[2]:.3f}'); return lo, hi
    def trigger(g, p, name='trigger'): lo, hi = g.bb([p]); g.mv(name, [p], [0, hi[1] - .002, (lo[2] + hi[2]) / 2])
    def stand(g, ids, post):
        """The base stays on the ground: its own bone beside 'weapon', which turns with it on the turntable only."""
        g.bone('base', 'root', g.pivot('weapon')); g.rig(g.sel(parts=list(ids)), 'base'); w, b = g.node('weapon'), g.node('base'); a = g.J['animations'][0]; N = g.J['nodes']; N[b]['rotation'] = N[w].get('rotation', [0, 0, 0, 1])
        for c in [c for c in a['channels'] if c['target']['node'] == w]: a['channels'].append(dict(sampler=c['sampler'], target=dict(node=b, path=c['target']['path'])))
        g.world(); g.post = v(*post)
    # ---- mechanisms
    def mag(g, ids, neck=.022, rounds=True, up=None, wide=.8, name='mag', tip=True):
        """Magazine: its axis from its own shape, a neck with a round on top that goes up into the well, and a dark floor in the well."""
        V = g.pts(g.sel(parts=list(ids))); lo, hi = V.min(0), V.max(0); h = hi[1] - lo[1]
        def mid(a, b): q = V[(V[:, 1] >= lo[1] + h * a) & (V[:, 1] <= lo[1] + h * b)]; return v(0, (q[:, 1].min() + q[:, 1].max()) / 2, (q[:, 2].min() + q[:, 2].max()) / 2)
        U = unit(mid(.6, .95) - mid(.25, .6)) if up is None else unit(up); T = v(0, hi[1], 0); q = V[V[:, 1] > hi[1] - h * .16]; T[2] = (q[:, 2].min() + q[:, 2].max()) / 2; D = (q[:, 2].max() - q[:, 2].min()) * .78; w = hi[0] * 2 * wide; r = rotm('x', np.degrees(np.arctan2(U[2], U[1])))
        g.mv(name, ids, T); g.U = U; g.T = T
        if neck:
            g.box(T + U * (neck / 2 - .006), [w * .82, neck + .008, D], bev=.0015, rot=r, bone=name, **BLACK)
            if rounds: c = T + U * (neck + .001); k = min(.0055, w * .3); g.lathe(c - v(0, 0, D * .42), c + v(0, 0, D * .46), [(0, k), (.62, k), (.7, k * .72), (.88, k * .6), (1, k * .1)] if tip else [(0, k), (1, k)], segs=14, bone=name, **BRASS)
        g.box(T - U * .0012, [w * .9, .0012, D * 1.12], bev=.0002, rot=r, bone='weapon', **DARK); return lo, hi
    def drum(g, ids, name='drum', neck=(.02, .03), up=.03):
        """Drum on an axis along the bore: turns on its own bone inside a carrier that drops with it."""
        lo, hi = g.bb(ids); c = (lo + hi) / 2; g.bone('mag', 'weapon', [0, hi[1], c[2]]); g.mv(name, ids, c, 'mag'); g.U = v(0, 1, 0); g.T = v(0, hi[1], c[2])
        g.box([0, hi[1] + up / 2 - .008, c[2]], [neck[0], up + .016, neck[1]], bev=.002, bone='mag', **BLACK); g.box([0, hi[1] + .0, c[2]], [neck[0] * 1.15, .001, neck[1] * 1.15], bev=.0002, bone='weapon', **DARK); return lo, hi
    def cutpart(g, name, box, pivot=None, mat=0, parts=None, cap=None, x=None, **kw):
        """Cut a rectangle (z0, z1, y0, y1) out of the skin with clean edges and put it on its own bone."""
        z0, z1, y0, y1 = box; f = lambda: g.sel(mat=mat, bone='weapon', fn=(lambda P: P[:, 0] > x[0]) if x else None, parts=parts() if callable(parts) else parts)
        def near():                                                 # only corners of triangles that touch the rectangle: the rest of the skin keeps its triangles
            out = []
            for p, k in zip(g.P, f()):
                V, F = p['A']['POSITION'], p['F']; q = np.zeros(len(V), bool)
                if len(F): T = V[F]; h = (T[:, :, 2].max(1) > z0) & (T[:, :, 2].min(1) < z1) & (T[:, :, 1].max(1) > y0) & (T[:, :, 1].min(1) < y1) & k[F].all(1); q[F[h].ravel()] = True
                out.append(q)
            return out
        for p, n in (([0, 0, z0], Z), ([0, 0, z1], Z), ([0, y0, 0], Y), ([0, y1, 0], Y)): g.slice(p, n, near())
        e = 1e-5; s = g.sel(mat=mat, bone='weapon', box=[[x[0] if x else -1, y0 - e, z0 - e], [x[1] if x else 1, y1 + e, z1 + e]]); g.part(name, s, pivot if pivot is not None else [0, (y0 + y1) / 2, (z0 + z1) / 2], cap=cap, **kw)
    def surf(g, box, n=7):
        """Smallest and largest half width of the left side over a rectangle."""
        z0, z1, y0, y1 = box; s = g.sel(bone='weapon'); q = [g.ray([1, y, z], [-1, 0, 0], s) for y in np.linspace(y0, y1, n) for z in np.linspace(z0, z1, n)]; q = [p[0] for p in q if p is not None]; return min(q), max(q)
    def port(g, box, depth=.003, brass=None, name='bolt', shell=False):
        """The bolt seen in the ejection port: the picture of it moves, a dark bay with a chamber lies behind; a case waits inside to fly out."""
        z0, z1, y0, y1 = box; e = .004; lo, hi = g.surf((z0 + .002, z1 - .002, y0 + .002, y1 - .002)); w = lo - depth; g.pw = lo; g.pc = v(0, (y0 + y1) / 2, (z0 + z1) / 2); g.pl = z1 - z0
        g.box([0, (y0 + y1) / 2, (z0 + z1) / 2], [2 * w, y1 - y0 + e, z1 - z0 + 2 * e], bev=.0004, bone='weapon', **DARK)
        g.case(g.pc, shell=shell); g.cutpart(name, box); g.inw = (lo - depth * .55) / lo
    def case(g, at, shell=False, name='case', r=None, L=None):
        g.bone(name, 'weapon', at); r = r or (.0085 if shell else .0042); L = L or (.05 if shell else .026); at = np.asarray(at, float); r = min(r, .0085)
        if shell: g.cyl(at - v(0, 0, L * .5), at - v(0, 0, L * .22), r, bone=name, segs=14, **BRASS); g.cyl(at - v(0, 0, L * .23), at + v(0, 0, L * .5), r * .93, bone=name, segs=14, **RED)
        else: g.cyl(at - v(0, 0, L * .5), at + v(0, 0, L * .5), r, bone=name, segs=12, **BRASS)
    def boltkeys(g, shots, back=None, cyc=.1, hold=None):
        """Bolt tracks: at each shot in and back, a beat, then forward."""
        b = back or g.pl * .8; q = g.inw; M, K = [(0, O)], [(0, (1, 1, 1))]
        for s in shots:
            c = cyc if not isinstance(s, tuple) else s[1]; s = s if not isinstance(s, tuple) else s[0]
            M += [(s, O), (s + c * .35, (0, 0, -b), 'out'), (s + c * .5, (0, 0, -b)), (s + c, O, 'in')]; K += [(s, (1, 1, 1)), (s + min(.012, c * .12), (q, 1, 1)), (s + c * .92, (q, 1, 1)), (s + c, (1, 1, 1))]
        if hold: M += [(hold[0], O), (hold[0] + .1, (0, 0, -b), 'out'), (hold[1], (0, 0, -b)), (hold[1] + .07, O, 'in')]; K += [(hold[0], (1, 1, 1)), (hold[0] + .015, (q, 1, 1)), (hold[1] + .06, (q, 1, 1)), (hold[1] + .07, (1, 1, 1))]
        return dict(move=sorted(M, key=lambda k: k[0]), scale=sorted(K, key=lambda k: k[0]))
    def casekeys(g, shots, out=.13, up=None, back=-.03, fl=.34, turns=1.2):
        """The spent case flies out to the left, tumbling, and is gone (tiny) before it is put back inside."""
        up = g.cup if up is None else up; M, K, Q = [(0, O)], [(0, (1, 1, 1))], [(0, O)]; ss = list(shots) + [1e9]
        for i, s in enumerate(shots):
            L = min(fl, (ss[i + 1] - s) * .85); a = s + .02; j = 1 + .25 * np.sin(i * 2.3); M += [(a, O)]; K += [(a, (1, 1, 1))]; Q += [(a, O)]
            for u in (.2, .4, .6, .8, 1.): M.append((a + L * u, (out * u * j, up * 4 * u * (1 - u) * j - .07 * u * u, back * u * (2 - j)), 'lin'))
            K += [(a + L * .8, (1, 1, 1)), (a + L, (.01, .01, .01)), (a + L + .004, (.01, .01, .01)), (a + L + .012, (.01, .01, .01))]; Q += [(a + L * .5, (40 * j, 170 * turns, 20), 'lin'), (a + L, (80 * j, 340 * turns, 40), 'lin'), (a + L + .004, O, 'hold')]; M += [(a + L + .004, O, 'hold')]
            K += [(a + L + .03, (1, 1, 1))]
        return dict(move=M, scale=K, rot=Q)
    def flashkeys(g, shots, on=.04):
        F = [(0, O)]; z = (.01, .01, .01); K = [(0, z)]                 # tiny while it waits inside, so an open bay never shows it
        for s in shots: F += [(s - .001, O), (s, tuple(g.fl), 'hold'), (s + on, tuple(g.fl)), (s + on + .004, O, 'hold')]; K += [(s - .001, z), (s, (1, 1, 1), 'hold'), (s + on, (1, 1, 1)), (s + on + .004, z, 'hold')]
        return dict(move=F, scale=K)
    def fire(g, name, shots, dur, kick=8, back=.02, f=3.2, d=8, climb=0., yaw=0., roll=0., bolt=None, cyc=.1, trig=14, auto=False, ex=None, sound='shot', add=None, loop=False, glow=None, lag=0., case=True, press=.05, out=.13, sp=0.):
        """Shots at the given times: recoil that rings out (and climbs when held), trigger, bolt, case, flash. ex: more tracks; add: extra weapon motion {'rot': fn, 'move': fn}."""
        Sh = np.array(shots, float); imp = lambda t, F=f, D=d: sum(spring(t, s, 1, F, D) for s in Sh); sg = [1 if (i * 7) % 3 else -1 for i in range(len(Sh))]; side = lambda t: sum(k * spring(t, s + .01, 1, f * .7, d * .9) for s, k in zip(Sh, sg))
        end = Sh[-1]; hold = (lambda t: ramp(t, Sh[0], max(end, Sh[0] + .15)) * (1 - ramp(t, end + .05, min(dur, end + .75)))) if climb else (lambda t: 0 * _c(t)); A = add or {}
        T = {'weapon': dict(rot=lambda t: -X * (kick * imp(t) + climb * hold(t)) + Y * yaw * side(t) + Z * roll * side(t) + (A['rot'](t) if 'rot' in A else 0), move=lambda t: -Z * back * (imp(t) + .25 * (climb > 0) * hold(t)) + Y * back * .3 * imp(t) + (A['move'](t) if 'move' in A else 0)), 'flash': g.flashkeys(Sh)}
        if 'trigger' in g.bones:
            K = [(0, O)]
            if auto: K += [(Sh[0] - press, O), (Sh[0], (trig, 0, 0)), (end + .03, (trig, 0, 0)), (end + .12, O)]
            else:
                for i, s in enumerate(Sh): r = min(.1, (Sh[i + 1] - s) * .45 if i + 1 < len(Sh) else .1); K += [(s - min(press, r), O), (s, (trig, 0, 0)), (s + r * .5, (trig, 0, 0)), (s + r, O)]
            T['trigger'] = dict(rot=K)
        if 'bolt' in g.bones and bolt is not False: T['bolt'] = g.boltkeys(Sh + .004, bolt, cyc)
        if 'case' in g.bones and case: T['case'] = g.casekeys(Sh + lag, out)
        T.update(ex or {}); return g.play(name, dur, T, loop=loop, sound=sound, soundAt=float(Sh[0]), glow=glow)
    def carry(g, dur, rot, move, up=.4, down=.5, bumps=(), alive=1.):
        """The prop is lifted into a pose, held with a little life, and put back. bumps: (time, (rx, ry, rz), f, d) knocks from what happens to it."""
        P = lambda t: pulse(t, 0, dur, up, down); rn = [noise(np.linspace(0, dur, 2), dur, 1, k) for k in range(3)]
        def R(t): p = P(t); return p * v(*rot) + p * alive * np.hstack([noise(t, dur, 1.1, 3 + int(dur * 10)), noise(t, dur, 1.4, 5), noise(t, dur, .9, 9)]) + sum(spring(t, b[0], 1, *(b[2:] or (5, 9))) * v(*b[1]) for b in bumps)
        def M(t): p = P(t); return p * v(*move) + sum(spring(t, b[0], 1, *(b[2:] or (5, 9))) * Y * -.0006 * abs(b[1][0]) for b in bumps)
        return dict(rot=R, move=M)
    def swap(g, name, style='pull', dur=2.6, D=.12, rot=(-12, 12, -18), lift=None, rack=True, ex=None, sound='clack', twist=0, bone='mag', side=0.):
        """Magazine out and in. pull: straight and back; drop: falls away and a fresh one comes up; rock: tips out over its front edge; slap: like drop, seated with a hit."""
        U = g.U; lift = D * .75 if lift is None else lift; dn = -U; a, b = dur * .17, dur * .55; sx = v(side, 0, 0); r = rack and 'bolt' in g.bones; c = dur * .74
        if style == 'pull': M = [(a, O), (a + .1, dn * .012), (a + .42, dn * D + sx, 'in'), (b - .42, dn * D + sx), (b - .1, dn * .012), (b, O, 'out')]; Q = [(a + .1, O), (a + .42, (twist, 0, side * 90)), (b - .42, (twist, 0, side * 90)), (b - .14, O)]; K = None
        elif style in ('drop', 'slap'): M = [(a, O), (a + .3, dn * D * 1.1 + v(0, 0, .01), 'in'), (a + .304, dn * D + v(side or .05, 0, 0), 'hold'), (a + .55, dn * D + v(side or .05, 0, 0)), (b - .12, dn * .02), (b - .02 if style == 'slap' else b - .06, dn * .02), (b, O, 'in')]; Q = [(a, O), (a + .3, (twist - 9, 0, 5), 'in'), (a + .304, (twist, 0, 14), 'hold'), (a + .55, (twist, 0, 14)), (b - .14, O)]; K = [(a + .22, (1, 1, 1)), (a + .3, (.01, .01, .01)), (a + .36, (.01, .01, .01)), (a + .5, (1, 1, 1), 'out')]
        else: k = twist or 32; M = [(a, O), (a + .22, dn * .012 + v(0, 0, .014)), (a + .5, dn * D + v(0, 0, .03), 'in'), (b - .5, dn * D + v(0, 0, .03)), (b - .22, dn * .012 + v(0, 0, .014)), (b, O, 'in')]; Q = [(a, O), (a + .22, (-k * .8, 0, 0)), (a + .5, (-k, 0, 0)), (b - .5, (-k, 0, 0)), (b - .22, (-k * .8, 0, 0)), (b, O, 'in')]; K = None
        T = {bone: dict(move=[(0, O)] + M, rot=[(0, O)] + Q)}; hit = 9 if style == 'slap' else 5
        if K: T[bone]['scale'] = [(0, (1, 1, 1))] + K
        bm = [(a + .02, (3, 0, 2)), (b, (-hit, 1, 2), 5, 8)]
        if r: T['bolt'] = g.boltkeys([(c, .22)]); bm += [(c + .16, (4, 0, 0), 6, 10)]
        T['weapon'] = g.carry(dur, rot, (0, lift, 0), dur * .14, dur * .2, bm); T.update(ex or {}); return g.play(name, dur, T, loop=False, sound=sound, soundAt=float(b))
    def rack(g, name, dur=1.8, rot=(-8, 24, -16), lift=.03, n=1, hold=.35, case=True, back=None, ex=None):
        """The bolt is drawn, held open to look inside, and let go. n quick pulls."""
        t0 = dur * .28; T = {}
        if n == 1: T['bolt'] = g.boltkeys([], back, hold=(t0, t0 + .1 + hold)); bm = [(t0 + .08, (-3, 0, 1)), (t0 + .16 + hold, (5, 0, 0), 6, 9)]; ss = [t0 + .06]
        else: ss = [t0 + i * .32 for i in range(n)]; T['bolt'] = g.boltkeys([(s, .24) for s in ss], back); bm = [(s + .2, (3.5, 0, 0), 6, 9) for s in ss]
        if case and 'case' in g.bones: T['case'] = g.casekeys(ss)
        T['weapon'] = g.carry(dur, rot, (0, lift, 0), dur * .25, dur * .3, bm); T.update(ex or {}); return g.play(name, dur, T, loop=False, sound='clack', soundAt=t0 + (.16 + hold if n == 1 else .2))
    def look(g, name, stops, ex=None, sound=None, soundAt=0., glow=None, alive=1.):
        """Turned over in the hand: stops (time, (rx, ry, rz), (x, y, z)) with a little life while held."""
        dur = stops[-1][0] + .7; t0 = stops[0][0]; R = [(0, O)] + [(t, r) for t, r, m in stops] + [(dur, O)]; M = [(0, O)] + [(t, m) for t, r, m in stops] + [(dur, O)]; n = lambda t: pulse(t, 0, dur, t0, .6) * alive * np.hstack([noise(t, dur, .9, 2), noise(t, dur, 1.2, 4), noise(t, dur, .8, 6)])
        T = {'weapon': dict(rot=lambda t: keys(R, t) + n(t), move=M)}; T.update(ex or {}); return g.play(name, dur, T, loop=False, sound=sound, soundAt=soundAt, glow=glow)
    def hinge(g, ids, name='stock', hx=None, side=1):
        """Folding stock: a pin at the side of the joint; the stock swings round to the left side."""
        lo, hi = g.bb(ids); s = g.sel(parts=ids); V = g.pts(s); q = V[V[:, 2] > hi[2] - .012]; hw = np.abs(q[:, 0]).max(); x = side * (hx if hx is not None else hw - .0045); y0, y1 = q[:, 1].min(), q[:, 1].max(); zc = hi[2]
        g.mv(name, ids, [x, (y0 + y1) / 2, zc]); g.cyl([x, y0 + .004, zc], [x, y1 - .004, zc], .0042, bone='weapon', segs=14, **STEEL); g.box([x * .5, (y0 + y1) / 2, zc - .004], [abs(x) * 1.1, (y1 - y0) * .6, .008], bev=.001, bone=name, **BLACK); g.hs = side; g.tl = (name, zc, y0)
    def cuttail(g):
        """What the receiver's own pieces still have behind the hinge goes with the stock. Last, after every other pick by id."""
        name, zc, y0 = g.tl
        def body(m):                                                # the grip may reach behind the hinge too: pieces that end below the joint stay
            out = []
            for i, (p, k) in enumerate(zip(g.P, g.sel(bone='weapon', mat=m))):
                k = k.copy(); Y_ = p['A']['POSITION'][:, 1]
                for l in np.unique(g.L[i][k]): q = g.L[i] == l; k[q] &= Y_[q].max() > y0 + .03
                out.append(k)
            return out
        for m in (0, 1, 2): g.slice([0, 0, zc], Z, body(m))
        s = [(k | q | r) & (p['A']['POSITION'][:, 2] < zc + 1e-6) for p, k, q, r in zip(g.P, body(0), body(1), body(2))]
        if any(k[p['F']].all(1).any() for p, k in zip(g.P, s)): g.part(name, s, None)
    def index(g, bone, shots, turns=1., T=.09, axis='z', dt=.02): n = len(shots); return {bone: dict(rot=spin(lambda t: turns / n * sum(ramp(t, s + dt, s + dt + T)[:, 0] for s in shots), axis))}
    def tick(g, bone, shots, deg=5, f=6, d=10): return {bone: dict(rot=lambda t: Z * deg * sum(spring(t, s + .02, 1, f, d) for s in shots))}
    def boltact(g, t0, T=.75, lift=58, back=.085, port=True):
        """Turn-bolt: handle up, back, forward, down; the bolt picture in the port runs with it."""
        a, b, c, d, e = t0, t0 + T * .2, t0 + T * .45, t0 + T * .56, t0 + T * .82; f = t0 + T; X_ = {'handle': dict(rot=[(0, O), (a, O), (b, (0, 0, lift)), (e, (0, 0, lift)), (f, O, 'in')], move=[(0, O), (b, O), (c, (0, 0, -back), 'out'), (d, (0, 0, -back)), (e, O, 'in')])}
        if port and 'bolt' in g.bones: q = g.inw; k = min(back, g.pl * .9); X_['bolt'] = dict(move=[(0, O), (b, O), (c, (0, 0, -k), 'out'), (d, (0, 0, -k)), (e, O, 'in')], scale=[(0, (1, 1, 1)), (b, (1, 1, 1)), (b + .02, (q, 1, 1)), (e - .02, (q, 1, 1)), (e, (1, 1, 1))])
        return X_
    def boltbump(g, t0, T=.75, k=1.): return [(t0 + T * .05, (0, 0, -3 * k), 3, 8), (t0 + T * .4, (-3 * k, 0, 0), 4, 8), (t0 + T * .8, (3 * k, 0, 0), 4, 8), (t0 + T * .97, (0, 0, 3 * k), 4, 9)]
    def boltadd(g, t0, T=.75, k=1.): B = g.boltbump(t0, T, k); return {'rot': lambda t: sum(spring(t, b[0], 1, *b[2:]) * v(*b[1]) for b in B) + pulse(t, t0 - .1, t0 + T + .15, .2, .2) * v(-3, 3, -4) * k}
    def dialkeys(g, bone, stops, axis='y'):
        """A knob turned in clicks: stops (time, degrees), each reached in one quick click."""
        u = {'x': X, 'y': Y, 'z': Z}[axis]; K = [(0, O)]; p = 0
        for t, a in stops: K += [(t, tuple(u * p)), (t + .07, tuple(u * a), 'snap')]; p = a
        return {bone: dict(rot=K)}
    def fold(g, name, dur=2.6, ang=168, rot=(-6, 20, 0), lift=.03, off=.007, extra=None, half=False):
        """Stock folded to the side, held, swung back and locked; the prop rocks the other way as the weight moves."""
        a, b, c, e = dur * .16, dur * .42, dur * .62, dur * .86; s = -g.hs; K = [(0, O), (a, O), (b - .04, (0, s * (ang + 2), 0), 'io'), (b, (0, s * ang, 0)), (c, (0, s * ang, 0)), (e, (0, 0, 0), 'in')]
        T = {'stock': dict(rot=K, move=[(0, O), (a, O), (a + .15, (g.hs * off, 0, 0)), (e - .1, (g.hs * off, 0, 0)), (e, O)]), 'weapon': g.carry(dur, rot, (0, lift, 0), dur * .15, dur * .14, [(a + .1, (0, -5 * g.hs, 3), 1.6, 4), (b, (1, 4 * g.hs, -2), 5, 9), (e, (2, 5 * g.hs, 1), 5, 9)])}; T.update(extra or {}); return g.play(name, dur, T, loop=False, sound='clack', soundAt=b)
    def slide(g, bone, keysz): return {bone: dict(move=[(t, (0, 0, z)) + tuple(e) for t, z, *e in keysz])}
    def pumpkeys(g, starts, dist, T=.42, bone='pump'):
        K = [(0, O)]
        for s in starts: K += [(s, O), (s + T * .4, (0, 0, -dist), 'io'), (s + T * .5, (0, 0, -dist)), (s + T, O, 'io')]
        return {bone: dict(move=K)}
    def pumpadd(g, starts, T=.42, k=2.5): return {'rot': lambda t: sum((spring(t, s + T * .38, 1, 3.5, 7) * -k + spring(t, s + T * .97, 1, 4, 8) * k) * X for s in starts) + sum(pulse(t, s, s + T, T * .3, T * .4) for s in starts) * v(-1.5, 2, -2), 'move': lambda t: sum(spring(t, s + T * .38, 1, 3.5, 8) * -Z * .006 + spring(t, s + T * .97, 1, 3.5, 8) * Z * .006 for s in starts)}
    def shellkeys(g, starts, at, gate, dt=.4, turn=(0, 40, 0), bone='shell'):
        """Rounds pushed in one by one: each appears at `at`, comes to `gate` and is gone inside. Both relative to the bone's rest place."""
        M, K, Q = [(0, O)], [(0, (1, 1, 1))], [(0, O)]; at, gate = v(*at), v(*gate)
        for s in starts: M += [(s, O), (s + .004, at, 'hold'), (s + dt * .25, at), (s + dt * .72, gate, 'io'), (s + dt * .92, O, 'in')]; K += [(s, (1, 1, 1)), (s + .004, (.01, .01, .01), 'hold'), (s + dt * .22, (1, 1, 1), 'out')]; Q += [(s, O), (s + .004, turn, 'hold'), (s + dt * .3, turn), (s + dt * .7, O)]
        return {bone: dict(move=M, scale=K, rot=Q)}
    def cluster(g, ids, name='spin', axis=None):
        """Barrel cluster on an axis along the bore. Returns the axis."""
        lo, hi = g.bb(ids); c = (lo + hi) / 2 if axis is None else v(axis[0], axis[1], (lo[2] + hi[2]) / 2); c[0] = 0 if abs(c[0]) < .004 else c[0]; g.mv(name, ids, c); return c
    def turns(g, t0, t1, t2, t3, n):
        """Turn count over time: spins up from t0 to t1, runs to t2, coasts down to t3; n whole turns in all."""
        q = np.linspace(0, t3 + 1, 4000); w = np.clip((q - t0) / (t1 - t0), 0, 1) ** 1.6 * np.where(q > t2, np.clip((t3 - q) / (t3 - t2), 0, 1) ** 1.7, 1); C = np.cumsum(w); C = C / C[-1] * n; return lambda t: np.interp(t, q, C)
    def gat(g, name, shots, dur, n, up=(.1, .9), coast=None, shake=.5, spinbone='spin', kick=1.2, back=.008, climb=2., ex=None, ratio=None, **kw):
        """Rotary: spin-up, a run of shots, coasting down; the body shakes with the shots and twists against the spin-up."""
        e = shots[-1] + .05; fn = g.turns(up[0], up[1], e, coast or dur - .15, n); T = {spinbone: dict(rot=spin(fn, 'z'))}; T.update(ex or {}); ds = shots[0]
        add = {'rot': lambda t: Z * (-3 * pulse(t, up[0], up[1] + .3, .25, .4) + 2 * pulse(t, e, dur, .2, .5)) + pulse(t, up[1] - .2, e + .2, .25, .3) * shake * np.hstack([np.sin(np.asarray(t) * 61)[:, None], np.sin(np.asarray(t) * 47 + 1)[:, None], np.sin(np.asarray(t) * 53 + 2)[:, None]]), 'move': lambda t: 0 * _c(t) * X}
        if 'add' in kw: o = kw.pop('add'); a0 = add; add = {'rot': lambda t: a0['rot'](t) + (o['rot'](t) if 'rot' in o else 0), 'move': lambda t: (o['move'](t) if 'move' in o else 0 * _c(t) * X)}
        return g.fire(name, shots, dur, kick, back, f=6, d=11, climb=climb, auto=True, ex=T, add=add, press=max(.05, ds - up[0]), **kw)
    def spinup(g, name, dur, n, up, hold, spinbone='spin', ex=None, sound='servo', glow=None, k=1.):
        fn = g.turns(.15, up, hold, dur - .15, n); T = {spinbone: dict(rot=spin(fn, 'z')), 'weapon': dict(rot=lambda t: Z * k * (-4 * pulse(t, .15, up + .2, .3, .5) + 3 * pulse(t, hold, dur, .3, .8)) + pulse(t, .5, hold + .3, .5, .5) * k * np.hstack([noise(t, dur, .8, 1, 24), noise(t, dur, .8, 2, 24), noise(t, dur, .6, 3, 24)]), move=lambda t: Y * .012 * pulse(t, .1, dur, .4, .6))}; T.update(ex or {}); return g.play(name, dur, T, loop=False, sound=sound, soundAt=.15, glow=glow)
    def child(g, bone, parent):
        """Hang an existing bone (the flash) under another one, same place."""
        N = g.J['nodes']; i, j = g.node(bone), g.node(parent); N[g.par[i]]['children'].remove(i); N[j].setdefault('children', []).append(i); N[i]['translation'] = (np.linalg.inv(g.W[j]) @ g.W[i])[:3, 3].tolist(); g.world()
    def done(g, *order): g.order('Display', *order); g.check(); g.save()
def join(*D):
    """Merge track dicts; two rot or move functions for one bone are added."""
    out = {}
    for d in D:
        for b, t in d.items():
            for p, f in t.items():
                q = out.setdefault(b, {})
                if p in q: a, c = q[p], f; q[p] = (lambda a, c: lambda t: (keys(a, t) if isinstance(a, list) else a(t)) + (keys(c, t) if isinstance(c, list) else c(t)))(a, c)
                else: q[p] = f
    return out
from animate import _c

__all__ = [n for n in dir() if not n.startswith('__')]
