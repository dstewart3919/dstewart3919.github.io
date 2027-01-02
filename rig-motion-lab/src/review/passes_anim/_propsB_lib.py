"""Helpers of the propsB animation pass: hand-held props (pistols, revolvers, shotguns) and living ones. Builds on animate.py.
    m = Prop('w51_constableauto')
    m.cut('slide', box, planes={'y0': .3675}, pivot, parent)   # box of a fused mesh cut free, every cut plane closed flat on both sides
    m.cylinder(...)                                            # window in the frame plus a new turning cylinder that wears the skin of the old one
    m.bend('jaw', pivot, fn)                                   # soft bone with any weight function of the position; small separate pieces stay rigid
    m.aim(rot, move, at=point)                                 # track for 'weapon' that turns about a point instead of the bone
    m.flash(times), m.fly(t0, v), kick(t0, ...)"""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from animate import *
from animate import _s, _c
O = (0, 0, 0)
DARK = (.02, .02, .022); STEEL = (.16, .16, .17); BRASS = (.62, .42, .13)
def val(v, t):
    if v is None: return np.zeros((len(t), 3))
    if isinstance(v, (list, tuple)): return keys(v, t)
    x = np.asarray(v(t), float); return np.broadcast_to(x, (len(t), 3)) if x.ndim < 2 or x.shape[1] == 1 else x
def add(*f): return lambda t: sum(val(x, np.asarray(t)) for x in f)
def kick(t0, deg, f=3., d=7.5, roll=0., yaw=0.):
    """Recoil: nose up fast, drops a little under, settles. t0 a time or a list."""
    T = np.atleast_1d(t0); return lambda t: sum(spring(t, a, 1, f, d) * (-X * deg + Z * roll * (-1) ** i + Y * yaw * (-1) ** i) for i, a in enumerate(T))
def shove(t0, back, up=0., f=3., d=7.5):
    T = np.atleast_1d(t0); return lambda t: sum(spring(t, a, 1, f, d) * (-Z * back + Y * up) for a in T)
def pulls(times, deg=14, pre=.05, rel=.09):
    """Trigger: squeezed just before each time, let go after."""
    K = [(0, O)]
    for a in np.atleast_1d(times): K += [(max(a - pre, K[-1][0] + .002), O), (a, (deg, 0, 0), 'in'), (a + .03, (deg, 0, 0)), (a + .03 + rel, O)]
    return K
def cycle(times, back, out=.035, hold=.02, home=.06):
    """Slide or bolt travel for each shot: snaps back, dwells, runs home."""
    K = [(0, O)]
    for a in np.atleast_1d(times): K += [(a, O), (a + out, (0, 0, -back), 'out'), (a + out + hold, (0, 0, -back)), (a + out + hold + home, O, 'in')]
    return K
class Prop(Anim):
    def __init__(g, mid, muzzle=None):
        """muzzle: (y, z) where the flash stands when it shows; default the middle of the front end."""
        super().__init__(mid); s = g.sel(bone='flash'); a = next(a for a in g.J['animations'] if a['name'] == 'Fire'); g.fm = np.zeros(3); g.lids = {}
        for c in a['channels']:
            if c['target']['node'] == g.node('flash') and c['target']['path'] == 'translation': v = g._val(a['samplers'][c['sampler']]['output']); g.fm = v[np.abs(v - v[0]).sum(1).argmax()] - v[0]
        lo, hi = g.bounds(); g.size = np.ptp(np.array([lo, hi]), 0).max(); g.mid = (lo + hi) / 2; F = g._flashbase(s); B = g.pts([~k for k in s]); mz = B[B[:, 2] > B[:, 2].max() - .012 * g.size]; y, z = muzzle or ((mz[:, 1].min() + mz[:, 1].max()) / 2, mz[:, 2].max()); g.fm = np.array([0, y - (F[:, 1].min() + F[:, 1].max()) / 2, z - F[:, 2].min() - .004 * g.size]); g.muzzle = np.array([0, y, z]); g.keep('Display'); g.fl = sorted({int(x) for k, l in zip(s, g.L) for x in np.unique(l[k])})
    def _flashbase(g, s):
        """The viewer starts its burst at the origin of the flash bone: put that origin at the back of the flash's own shape (the shape itself stays where it was)."""
        a = g.J['accessors'][g.J['skins'][0]['inverseBindMatrices']]; I = np.asarray(a['_new'] if '_new' in a else g.acc(g.J['skins'][0]['inverseBindMatrices'], raw=True), float); M = g.W[g.node('flash')] @ I[g.joints.index(g.node('flash'))].reshape(4, 4).T; F = g.pts(s) @ M[:3, :3].T + M[:3, 3]     # where it really stands: some files bind it elsewhere
        o = np.array([0, (F[:, 1].min() + F[:, 1].max()) / 2, F[:, 2].min()]); ni = g.node('flash'); old = g.W[ni].copy(); new = old.copy(); new[:3, 3] = o; n = g.J['nodes'][ni]
        n['translation'] = (np.linalg.inv(g.W[g.par[ni]]) @ np.r_[o, 1])[:3].tolist(); k = g.joints.index(ni)
        for sk in g.J['skins'][:1]:
            a = g.J['accessors'][sk['inverseBindMatrices']]; I = np.asarray(a['_new'] if '_new' in a else g.acc(sk['inverseBindMatrices'], raw=True), float).copy(); I[k] = (np.linalg.inv(new) @ old @ I[k].reshape(4, 4).T).T.ravel(); g.J['accessors'].append(dict(_new=I.astype(np.float32), componentType=5126, count=len(I), type='MAT4')); sk['inverseBindMatrices'] = len(g.J['accessors']) - 1
        g.world(); return F
    # ---- cutting
    def near(g, box, pad, skip=()):
        b = np.array(box, float); s = g.sel(box=[b[0] - pad, b[1] + pad])
        return [k & ~np.isin(l, list(skip)) for k, l in zip(s, g.L)] if len(skip) else s
    def cut(g, name, box, planes, pivot, parent=None, skip=(), pad=.03, cap=(.03, .03, .035), only=None, body=True, **kw):
        """Everything inside box becomes part `name`. planes: which sides of the box really cut ('x0','x1','y0','y1','z0','z1'); the others must lie outside the surface.
        skip: numbered pieces (from info()) that stay. Each cut plane is closed flat, on the part and on what stays."""
        box = np.array(box, float); parent = parent or 'weapon'; ref = [g.pts(g.sel(parts=[k])).mean(0) for k in skip]; mark = g._mark(skip); e = 1e-5 * g.size
        for q in planes: a, h = 'xyz'.index(q[0]), int(q[1]); n = np.eye(3)[a]; g.slice(n * box[h, a], n, [k & (~p['sk'] if 'sk' in p else True) for p, k in zip(g.P, g.sel(box=[box[0] - pad, box[1] + pad]))]); g._remark(ref)
        s = [k & ~p['sk'] for p, k in zip(g.P, g.sel(box=[box[0] - e, box[1] + e]))]
        if only: s = [a & b for a, b in zip(s, g.sel(fn=only))]
        g.part(name, s, pivot, parent, cap=None); cap is not None and g._capit(name, box, planes, parent if body else None, cap, **kw); [p.pop('sk', None) for p in g.P]; return name
    def _mark(g, skip): [p.update(sk=np.isin(l, list(skip))) for p, l in zip(g.P, g.L)]; g._sk = [(p, p['A']['POSITION'][p['sk']]) for p in g.P]
    def _remark(g, ref):
        for p in g.P:                                                # slice adds vertices at the end: those belong to cut (not skipped) pieces
            n = len(p['A']['POSITION']); k = p.get('sk'); p['sk'] = np.zeros(n, bool) if k is None else np.r_[k, np.zeros(n - len(k), bool)]
    def rim(g, bone):
        """Open edges of a bone's triangles: (a, b) positions, in the direction of its own faces."""
        E = {}
        b = g.bones.index(bone); w = {}
        for p in g.P:
            if not len(p['F']): continue
            V = p['A']['POSITION']; k = g.bone_of(next(i for i, x in enumerate(g.P) if x is p)) == b; F = p['F'][k[p['F']].all(1)]; r = np.round(V * 2e5).astype(np.int64)
            for t in F:
                q = [tuple(r[i]) for i in t]; [w.setdefault(a, V[i]) for a, i in zip(q, t)]
                for a, c in ((q[0], q[1]), (q[1], q[2]), (q[2], q[0])):
                    if a != c: E[(a, c)] = E.get((a, c), 0) + 1
        return [(w[a], w[c]) for (a, c) in E if (c, a) not in E]
    def _capit(g, name, box, planes, parent, cap, rough=.6, metal=.5):
        R = g.rim(name); eps = 3e-5 * g.size
        for q in planes:
            a, h = 'xyz'.index(q[0]), int(q[1]); n = np.eye(3)[a] * (1 if h else -1); on = [e for e in R if abs(e[0][a] - box[h, a]) < eps and abs(e[1][a] - box[h, a]) < eps]
            K = lambda v: tuple(np.round(v * 2e5).astype(np.int64)); nx = {}; pos = {}; inc = set()
            for u, v in on: nx.setdefault(K(u), []).append(K(v)); pos[K(u)] = u; pos[K(v)] = v; inc.add(K(v))
            while nx:
                st = next((k for k in nx if k not in inc), next(iter(nx))); L = [st]
                while nx.get(L[-1]):
                    c = nx[L[-1]].pop(); nx.pop(L[-1]) if not nx[L[-1]] else None; L.append(c); inc.discard(c)
                    if c == L[0]: L.pop(); break
                if L[-1] in nx: nx.pop(L[-1])
                if len(L) < 3: continue
                P = np.array([pos[k] for k in L]); c = P.mean(0); m_ = len(P); nr = sum(np.cross(P[i] - c, P[(i + 1) % m_] - c) for i in range(m_)); f = [[m_, i, (i + 1) % m_] for i in range(m_)]
                if np.linalg.norm(nr) < 2e-6 * g.size ** 2: continue
                if nr @ n < 0: f = [t[::-1] for t in f]
                kw = dict(color=cap, rough=rough, metal=metal, wear=0); g.add(np.vstack([P, c]), f, bone=name, **kw)
                if parent: g.add(np.vstack([P, c]), [t[::-1] for t in f], bone=parent, **kw)
    # ---- revolver
    def _hit(g, y, z, side=1):
        """Outermost triangle of the skinned mesh at (y, z) seen from +X: x and every attribute there."""
        if not hasattr(g, '_hp'): p = max(g.P, key=lambda p: len(p['F'])); V = p['A']['POSITION']; c = V[p['F']]; k = (c[:, :, 0].mean(1) * side > 0); g._hp = (p, p['F'][k], c[k])
        p, F, T = g._hp; q = T[:, :, [2, 1]]; k = np.where((q.min(1) <= [z, y]).all(1) & (q.max(1) >= [z, y]).all(1))[0]; q = q[k]; a, b, c = q[:, 0], q[:, 1], q[:, 2]; v0, v1, v2 = b - a, c - a, np.array([z, y]) - a; d = v0[:, 0] * v1[:, 1] - v1[:, 0] * v0[:, 1]; d = np.where(np.abs(d) < 1e-16, 1e-16, d); u = (v2[:, 0] * v1[:, 1] - v1[:, 0] * v2[:, 1]) / d; v = (v0[:, 0] * v2[:, 1] - v2[:, 0] * v0[:, 1]) / d; ok = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6)
        if not ok.any(): return None
        W = np.stack([1 - u - v, u, v], 1)[ok]; k = k[ok]; x = (T[k][:, :, 0] * W).sum(1) * side; i = x.argmax(); f = F[k[i]]; return x[i], {a: (W[i][:, None] * p['A'][a][f]).sum(0) for a in p['A'] if a not in ('POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0')}
    def shells(g, name, parent, at, ring, q, L, n=6, z=None, color=BRASS, dark=True, start=.5):
        """A ring of cases standing in their holes, heads toward -Z, on a bone of their own."""
        at = np.asarray(at, float); g.bone(name, parent, at)
        for k in range(n):
            a = 2 * np.pi * (k + start) / n; c = at + np.array([np.cos(a), np.sin(a), 0]) * ring
            if dark: g.cyl(c - Z * 1e-4, c + Z * 1e-3, q * 1.02, bone=parent, color=(.006, .006, .007), rough=.9, metal=.1, segs=12, bev=0)
            g.lathe(c - Z * 7e-4 * g.size / .27, c + Z * L, [(0, q * .85), (0, q * 1.12), (.04, q * 1.12), (.05, q * .93), (1, q * .9)], segs=12, bone=name, color=color, rough=.35, metal=.8, wear=.05)
    def window(g, box, skip=(), color=(.018, .018, .02), bone='weapon'):
        """Removes the skin inside a box right through the model and lines the opening with dark walls."""
        box = np.array(box, float); lo, hi = g.bounds()
        g.cut('_w', box, ('y0', 'y1', 'z0', 'z1'), box.mean(0), skip=skip, cap=None)
        R = g.rim('_w'); g.delete(g.sel(bone='_w')); V, F = [], []; c = box.mean(0)
        for a, b in R:
            i = len(V); a0, b0 = a * [0, 1, 1], b * [0, 1, 1]; V += [a, b, b0, a0]; n = np.cross(b - a, b0 - a); f = [[i, i + 1, i + 2], [i, i + 2, i + 3]]; F += f if n @ (c * [0, 1, 1] - (a0 + b0) / 2) > 0 else [t[::-1] for t in f]
        g.add(np.array(V), F, bone=bone, color=color, rough=.8, metal=.3, wear=0)
    def cylinder(g, z0, z1, yc, r, win, phase=0., half=1, skip=(), n=6, crane=True, xp=.010, segs=6, mz=13, bore=None, clip=(.8, 1.02), spinner='weapon', rounds=True, parent='weapon', top=None):
        """win: (y0, y1, z0, z1) of the frame window. The new cylinder repeats one n-th of the old side (mirrored, so it closes): phase is the angle of the repeated middle, half which half.
        Bones: crane (swings out to +X round a hinge under the cylinder), cyl (turns), rounds (cases, slide back)."""
        A = 180. / n; th = np.radians(np.linspace(0, A, segs + 1)); zs = np.linspace(z0 + 2e-4, z1 - 2e-4, mz); S = {}
        for i, a in enumerate(th):
            for j, z in enumerate(zs): h = g._hit(yc + r * np.sin(half * a + np.radians(phase)), z); S[i, j] = h if h else S[i, max(j - 1, 0)]
        src = g._hp[0]; g.R_ = {}
        keep = [q for q in range(len(g.P))]; g.window([[-1, win[0], win[2]], [1, win[1], win[3]]], skip, bone=parent)
        par = parent; g.cyc = np.array([0, yc, (z0 + z1) / 2]); g.crane_at = np.array([xp, yc - r * .96, z1])
        if crane: g.bone('crane', parent, g.crane_at); par = 'crane'
        g.bone('cyl', par, g.cyc); b = g.bones.index('cyl'); V, At = [], {k: [] for k in S[0, 0][1]}; N = 2 * segs * n
        for k in range(N + 1):
            q = k % (2 * segs); i = q if q <= segs else 2 * segs - q; an = np.radians(phase) + half * k * A / segs * np.pi / 180
            for j, z in enumerate(zs):
                x, at = S[i, j]; rr = np.clip(np.hypot(x, r * np.sin(half * th[i] + np.radians(phase))), clip[0] * r, clip[1] * r)
                if j in (0, mz - 1): rr *= .965
                V.append([rr * np.cos(an), yc + rr * np.sin(an), z]); [At[a].append(at[a]) for a in At]
        F = []
        for k in range(N):
            for j in range(mz - 1): a, c = k * mz + j, (k + 1) * mz + j; F += [[a, c, c + 1], [a, c + 1, a + 1]] if half < 0 else [[a, c + 1, c], [a, a + 1, c + 1]]
        V, F = np.array(V), np.array(F); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); fc = V[F].mean(1) - g.cyc; fc[:, 2] = 0
        if (fn * fc).sum() < 0: F = F[:, ::-1]; fn = -fn
        NN = np.zeros_like(V); [np.add.at(NN, F[:, i], fn) for i in range(3)]; NN[:mz] += NN[N * mz:]; NN[N * mz:] = NN[:mz]; n0 = len(src['A']['POSITION']); J_ = np.zeros((len(V), 4)); J_[:, 0] = b; W_ = np.zeros((len(V), 4)); W_[:, 0] = 1
        new = dict(POSITION=V, NORMAL=unit(NN), JOINTS_0=J_, WEIGHTS_0=W_, **{a: np.array(x) for a, x in At.items()}); src['A'] = {a: np.vstack([x, new[a]]).astype(x.dtype if a == 'JOINTS_0' else float) for a, x in src['A'].items()}; src['F'] = np.vstack([src['F'], F + n0]); g._lab()
        jump = max(np.abs(S[i, j][1]['TEXCOORD_0'] - S[i + 1, j][1]['TEXCOORD_0']).max() for i in range(segs) for j in range(mz)); print('cylinder: skin jump', round(float(jump), 3), 'radius', np.round(np.linalg.norm(V[:, :2] - [0, yc], axis=1).min(), 4))
        e = r * .9; g.lathe([0, yc, z0 + 4e-4], [0, yc, z1 - 4e-4], [(0, e), (1, e)], segs=36, bone='cyl', color=(.2, .2, .21), rough=.4, metal=.9, wear=.1)     # end faces
        if rounds: g.bone('rounds', 'cyl', [0, yc, z0])
        for k in range(n):
            a = 2 * np.pi * (k + .5) / n + np.radians(phase); c = np.array([np.cos(a), np.sin(a), 0]) * r * .6 + [0, yc, 0]; q = r * .235
            for z, d in ((z0, 1), (z1, -1)): g.cyl(c + [0, 0, z - d * 1e-4], c + [0, 0, z + d * 1.2e-3], q, bone='cyl', color=(.006, .006, .007), rough=.9, metal=.1, segs=12, bev=0)
            if rounds: L = (z1 - z0) * .55; g.lathe(c + [0, 0, z0 - 7e-4], c + [0, 0, z0 + L], [(0, q * .85), (.0, q * 1.12), (.03, q * 1.12), (.04, q * .93), (1, q * .9)], segs=10, bone='rounds', color=BRASS, rough=.3, metal=.95, wear=.05); g.cyl(c + [0, 0, z0 - 8.5e-4], c + [0, 0, z0 - 3e-4], q * .38, bone='rounds', color=(.35, .3, .25), rough=.4, metal=.9, segs=8, bev=0)
        g.cyl([0, yc, z0 - 9e-4], [0, yc, z1 + 9e-4], r * .2, bone='cyl', color=(.3, .3, .31), rough=.35, metal=.9, segs=16)
        if crane: p = g.crane_at; g.tube([p + [0, 0, .0006], [p[0] * .6, yc - r * .5, z1 + .0006], [0, yc, z1 + .0006]], [r * .13, r * .14, r * .16], segs=10, bone='crane', color=(.2, .2, .21), rough=.4, metal=.85); g.cyl([0, yc, z0 + .004], [0, yc, z1 + .001], r * .12, bone='crane', color=(.4, .4, .42), rough=.25, metal=.95)
        g.cr, g.cn = r, n
    # ---- soft parts
    def bend(g, name, pivot, fn, parent='weapon', rigid=.09, s=None):
        """Soft bone: weight fn(P) 0..1. Small separate pieces (teeth, eyes, rings: under `rigid` x the model's size) take one weight, that of their middle."""
        if name not in g.bones: g.bone(name, parent, pivot)
        b = g.bones.index(name); fl = g.bones.index('flash')
        for i, p in enumerate(g.P):
            V = p['A']['POSITION']
            if not len(V): continue
            w = np.clip(np.asarray(fn(V), float), 0, 1); L = g.L[i]; n = L.max() + 1; o = np.argsort(L, kind='stable'); k0 = np.searchsorted(L[o], np.arange(n)); k1 = np.searchsorted(L[o], np.arange(n), 'right')
            for a, c in zip(k0, k1):
                if c > a: q = o[a:c]; lo, hi = V[q].min(0), V[q].max(0); 
                if c > a and (hi - lo).max() < rigid * g.size: w[q] = np.clip(np.asarray(fn((lo + hi)[None] / 2), float), 0, 1)[0]
            k = (w > 1e-3) & (g.bone_of(i) != fl)
            if s is not None: k &= s[i]
            if not k.any(): continue
            r = np.where(k)[0]; w = w[r]; J_, W_ = p['A']['JOINTS_0'].copy(), p['A']['WEIGHTS_0'].copy().astype(float); W_ /= np.maximum(W_.sum(1, keepdims=True), 1e-9); same = J_[r] == b; W_[r] = np.where(same, 0, W_[r]); q = W_[r].argmin(1); W_[r, q] = 0; t = np.maximum(W_[r].sum(1), 1e-9); W_[r] *= ((1 - w) / t)[:, None]; J_[r, q] = b; W_[r, q] = w; p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J_, W_
        return name
    def jaw(g, name, pivot, corner, parent='weapon', lower=True, wide=22, thin=2.5, back=(75, 125), front=None):
        """Weight function of a jaw seen from the side: hinge at pivot (y, z), the slit of the mouth starts at corner (y, z). Past the corner the split is sharp."""
        py, pz = pivot; cy, cz = corner; A0 = np.degrees(np.arctan2(cy - py, cz - pz)); R0 = np.hypot(cy - py, cz - pz); sg = -1 if lower else 1
        def fn(P):
            d = np.stack([P[:, 2] - pz, P[:, 1] - py], 1); r = np.hypot(*d.T); a = ((np.degrees(np.arctan2(d[:, 1], d[:, 0])) - A0 + 180) % 360 - 180) * sg; h = np.where(r < R0, wide + (thin - wide) * _s(r / R0) * .9, thin); return _s((a + h) / (2 * h)) * (1 - _s((a - back[0]) / (back[1] - back[0]))) * _s(r / (R0 * .5))
        return g.bend(name, [0, py, pz], fn, parent)
    def chain(g, names, z, y, parent='weapon', soft=.05):
        """Chain along -Z (or +Z when z rises): bones at (y, z) points, each bends from its point on over `soft` metres."""
        d = np.sign(z[-1] - z[0]) if len(z) > 1 else -1
        for n, zz, yy in zip(names, z, y): g.bend(n, [0, yy, zz], lambda P, zz=zz: _s(((P[:, 2] - zz) * d + soft / 2) / soft), parent); parent = n
    def swell(g, name, c, r, parent='weapon', power=1.):
        """A lung, sac or muscle: a soft ball of influence for scale tracks."""
        return g.bend(name, c, lambda P: np.clip(1 - (((P - c) / r) ** 2).sum(1), 0, 1) ** power, parent)
    def lid(g, name, part, parent='weapon', color=(.12, .06, .05), up=(0, 1, 0), grow=1.10, rough=.55, wrap=1.):
        """Eyelid over a separate eyeball: a shell shut in the file, drawn up to a line at rest. Animate with shut(...). part: piece number of the eyeball."""
        s = g.sel(parts=[part]); V = g.pts(s); c = (V.min(0) + V.max(0)) / 2; F0, N0, k0 = [], [], 0; up = unit(up); P, F = [], []
        for p, k in zip(g.P, s):
            f = p['F'][k[p['F']].all(1)]
            if len(f): u, q = np.unique(f, return_inverse=True); P.append(c + (p['A']['POSITION'][u] - c) * grow); F.append(q.reshape(-1, 3) + k0); k0 += len(u)
        P = np.vstack(P); h = ((P - c) @ up).max(); top = c + up * h * .98; g.bone(name, parent, top); i = g.node(name); g.add(P, np.vstack(F), bone=name, color=color, rough=rough, metal=0, wear=.5, angle=80); g.lids[name] = up; return name
    # ---- clips
    def aim(g, rot=None, move=None, at=None, bone='weapon'):
        c = np.asarray(g.grip if at is None else at, float); p = g.pivot(bone)
        def R(t): return val(rot, np.asarray(t))
        def M(t): D = rmat(rotq(R(t))); return c - p - np.einsum('nij,j->ni', D, c - p) + val(move, np.asarray(t))
        return dict(rot=R, move=M)
    def flash(g, times, last=.05, k=1.):
        K = [(0, O)]
        for a in np.atleast_1d(times): K += [(a, O), (a + .001, tuple(g.fm * k), 'hold'), (a + last, tuple(g.fm * k)), (a + last + .001, O, 'hold')]
        return dict(move=K)
    def casing(g, at, r, L, name='case', color=BRASS):
        g.bone(name, 'weapon', at); at = np.asarray(at, float); g.lathe(at - Z * L / 2, at + Z * L / 2, [(0, r), (.08, r), (.09, r * .85), (.14, r * .85), (.15, r), (1, r)], segs=12, bone=name, color=color, rough=.3, metal=.95, wear=.05)
    def fly(g, times, v=(-.3, 1.25, -.2), last=.3, turns=2.2, delay=.035):
        """Empty case thrown out per shot; it shrinks away in the air and waits inside for the next one."""
        T = np.atleast_1d(times) + delay; v = np.array(v, float) * (g.size / .27) ** .5
        def f(t):
            t = np.asarray(t); m_, s_, r_ = np.zeros((len(t), 3)), np.full((len(t), 3), .01), np.zeros((len(t), 3))
            for a in T: q = t - a; k = (q >= 0) & (q < last); m_[k] = np.outer(q[k], v) - np.outer(4.9 * q[k] ** 2, Y); s_[k] = (np.clip(q[k] / .02, .01, 1) * np.clip((last - q[k]) / .06, .01, 1))[:, None]; r_[k] = np.outer(q[k] * turns * 360 / last / 2, X + .4 * Y)
            return m_, r_, s_
        return dict(move=lambda t: f(t)[0], rot=lambda t: f(t)[1], scale=lambda t: f(t)[2])
    def shut(g, times, dur=.16, hold=0., amount=1.):
        """Scale track of a lid: blinks at the times (open is a thin line)."""
        up = None
        def f(t):
            t = np.asarray(t); k = np.zeros(len(t))
            for a in np.atleast_1d(times): k = np.maximum(k, pulse(t, a, a + dur + hold, dur * .4, dur * .6).ravel() * amount)
            return k
        return f
    def blink(g, times, dur=.17, hold=0., amount=1.):
        f = g.shut(times, dur, hold, amount); return {n: dict(scale=lambda t, u=u: 1 - np.outer(1 - np.maximum(f(t), .015), np.abs(u))) for n, u in g.lids.items()}
    def lidtrack(g, fn): return {n: dict(scale=lambda t, u=u: 1 - np.outer(1 - np.clip(np.asarray(fn(np.asarray(t)), float).ravel(), .015, 1), np.abs(u))) for n, u in g.lids.items()}
    def settle(g, bone='weapon', loose=('case*', 'rounds', 'shell*', 'flash')):
        """Where a clip would press the prop into the floor, the whole prop is raised just enough (smoothly)."""
        st = max(1, sum(len(p['A']['POSITION']) for p in g.P) // 9000); y0 = g.bounds()[0][1]; keep = [~k[::st] for k in g.sel(bone=list(loose))]; ni = g.node(bone); rest = np.array(g.J['nodes'][ni].get('translation', O), float)
        for a in g.J['animations']:
            if a['name'] == 'Display': continue
            dur = max(g._val(s['input']).max() for s in a['samplers']); T = np.linspace(0, dur, int(dur * 24) + 2); low = np.array([min(p[k][:, 1].min() for p, k in zip(g.points(a, t, st), keep) if k.any()) for t in T]) - y0; need = np.clip(-low - .0015 * g.size, 0, .29 * g.size)
            if need.max() <= 0: continue
            w = 10; q = np.pad(need, w, 'edge'); m_ = np.array([q[i:i + 2 * w + 1].max() for i in range(len(need))]); k = np.hanning(2 * w + 3)[1:-1]; k /= k.sum(); m_ = np.convolve(np.pad(m_, w, 'edge'), k, 'valid'); loop = a['extras'].get('loop', True)
            m_ = np.full(len(m_), need.max()) if loop else m_ * np.clip(np.minimum(T / .12, (dur - T) / .12), 0, 1)
            c = next((c for c in a['channels'] if c['target']['node'] == ni and c['target']['path'] == 'translation'), None); t = np.linspace(0, dur, int(dur * 30) + 2)
            if c: s = a['samplers'][c['sampler']]; q, v = g._val(s['input']).ravel(), g._val(s['output']); t = np.unique(np.r_[t, q]); v = np.stack([np.interp(t, q, v[:, i]) for i in range(3)], 1)
            else: v = np.tile(rest, (len(t), 1)); a['channels'].append(dict(sampler=0, target=dict(node=ni, path='translation'))); c = a['channels'][-1]
            v = v + np.outer(np.interp(t, T, m_), Y); a['samplers'].append(dict(input=g._new(t[:, None]), output=g._new(v), interpolation='LINEAR')); c['sampler'] = len(a['samplers']) - 1; print(f"  raised {a['name']} by up to {m_.max():.3f} m")
    def done(g, *order):
        g.settle(); g.order('Display', *order); g.check(); W = {i: w.copy() for i, w in g.W.items()}
        for n, u in g.lids.items(): g.J['nodes'][g.node(n)]['scale'] = (1 - (1 - .015) * np.abs(u)).tolist()
        n = sum(len(p['F']) for p in g.P); g.save(); f = os.path.join(REPO, g.src); a = os.path.getsize(f); b = len(subprocess.run(['git', '-C', REPO, 'show', f'{ANIMBASE}:{g.src}'], capture_output=True).stdout); print(f'  {g.id}: triangles {n}, file {a / b * 100 - 100:+.1f} %')
# ---- revolver clips
def hide(m, dur): return {'flash': dict(scale=[(0, (1, 1, 1)), (.001, (.01, .01, .01), 'hold'), (dur - .002, (.01, .01, .01)), (dur, (1, 1, 1), 'hold')])}
def step(times, deg=60, took=.14, sign=1, reset=None, lead=0.):
    """Cylinder: one chamber per time, finished just before it. It clicks past a little and settles. With reset it jumps back by whole chambers at the end (same look)."""
    T = list(np.atleast_1d(times))
    def f(t):
        a = np.zeros(len(t))
        for x in T: q = np.clip((np.asarray(t) - (x - lead - took)) / took, 0, 1); a += deg * (1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2)
        if reset is not None: a = np.where(np.asarray(t) >= reset - 1e-6, 0, a)
        return np.outer(a * sign, Z)
    return dict(rot=f)
def hammer(times, back=32, fall=8, cock=.22, sit=.0, rest=.12):
    """Drawn back before each time, drops on it, and comes back to where it stood."""
    K = [(0, O)]
    for a in np.atleast_1d(times): K += [(max(a - cock - sit, K[-1][0] + .002), O), (a - sit - .02, (-back, 0, 0), 'io'), (a - .018, (-back, 0, 0)), (a, (fall, 0, 0), 'in'), (a + rest * .4, (fall, 0, 0)), (a + rest, O)]
    return dict(rot=K)
def swing(m, name, dur=3.4, pose=(-7, -30, 6), lift=.03, open_=92, out=(.45, .7), shutat=2.75, eject=1.05, load=1.75, spin_=0., back=.045, sound='clack', gun=None, flick=10):
    """Swing-out reload: cylinder out, muzzle up, cases drop out behind, new ones in, a flick of the wrist shuts it."""
    a, b = out; up = (pose[0] - (30 if back else 0), pose[1], pose[2]); r = m.cr
    rot = [(0, O), (a, pose), (b + .1, pose), (eject, up), (eject + .35, up), (load, (pose[0] + 14, pose[1], pose[2] + 6)), (load + .35, (pose[0] + 14, pose[1], pose[2] + 6)), (shutat - .12, (pose[0] + 6, pose[1], pose[2] - flick)), (shutat + .02, (pose[0] + 6, pose[1], pose[2] + flick), 'out'), (dur, O)]
    tr = {'weapon': m.aim(rot, [(0, O), (a, (0, lift, 0)), (shutat, (0, lift, 0)), (dur, O)], at=m.mid),
        'crane': dict(rot=[(0, O), (a, O), (b, (0, 0, -open_), 'back'), (shutat - .1, (0, 0, -open_)), (shutat, O, 'in')]),
        'cyl': dict(rot=(lambda t: np.outer(spin_ * 360 * (1 - (1 - np.clip((np.asarray(t) - load - .35) / .7, 0, 1)) ** 3), Z)) if spin_ else [(b, O), (load + .2, (0, 0, 60 if m.cn == 6 else 360 / m.cn)), (shutat + .2, (0, 0, 360 / m.cn)), (shutat + .21, O, 'hold')]),
        'rounds': dict(move=[(eject, O), (eject + .07, (0, 0, -back * .55), 'out'), (eject + .32, (0, 0, -back * 1.9), 'in'), (eject + .33, (0, 0, -back * 1.7), 'hold'), (load - .15, (0, 0, -back * 1.7)), (load + .12, (0, 0, -back * .5)), (load + .24, O, 'in')],
            scale=[(eject + .24, (1, 1, 1)), (eject + .32, (.01, .01, .01)), (load - .15, (.01, .01, .01)), (load - .02, (1, 1, 1))]), **hide(m, dur), **(gun or {})}
    m.play(name, dur, tr, loop=False, sound=sound, soundAt=shutat)
# ---- pistol parts and clips
def magazine(m, at, tilt, size, pads=(), s=None, name='mag', color=(.05, .05, .055), lips=True):
    """New magazine body inside the grip: `at` the middle of its lower end, tilt degrees (top leans forward), size (width, length, depth). pads: pieces of the model that are its floor plate."""
    at = np.asarray(at, float); T = rotm('x', tilt); up = T @ Y; w, L, d = size; m.bone(name, 'weapon', at + up * L)
    if len(pads): m.rig(m.sel(parts=list(pads)), name)
    m.box(at + up * L / 2, [w, L, d], bev=.0015 * m.size / .27, rot=T, bone=name, color=color, rough=.45, metal=.6)
    if lips: m.lathe(at + up * L * 1.005 - T @ Z * d * .36, at + up * L * 1.005 + T @ Z * d * .4, [(0, w * .32), (.55, w * .32), (.7, w * .27), (1, w * .1)], segs=12, bone=name, color=BRASS, rough=.3, metal=.95)
    m.mup = up; m.mL = L; return name
def magswap(m, name, dur, pose=(-6, -28, -16), lift=.02, out=.55, back=1.35, home=1.75, slide=.034, release=2.05, open_=.3, tr=None, drop=.95, sound='clack', slam=5, at=None):
    """Magazine falls out and fades, a new one comes up from below and is slapped home, then the slide (locked back since open_) runs forward."""
    d = tuple(-m.mup * m.mL * drop); far = tuple(-m.mup * m.mL * (drop + .12)); s = m.size / .27
    T = {'weapon': m.aim([(0, O), (.35, pose), (home - .1, (pose[0] - 1, pose[1], pose[2] - 3)), (home, (pose[0] - 1 - slam, pose[1], pose[2]), 'out'), (home + .25, (pose[0], pose[1], pose[2] * .8), 'back'), (dur, O)], [(0, O), (.35, (0, lift * s, 0)), (home - .06, (0, lift * s, 0)), (home, (0, lift * s + .006 * s, 0), 'out'), (home + .25, (0, lift * s, 0)), (dur, O)], at=m.mid if at is None else at),
        'mag': dict(move=[(out, O), (out + .3, d, 'in'), (out + .36, far), (back - .02, far), (back + .15, d), (home - .1, tuple(-m.mup * m.mL * .25), 'io'), (home, O, 'in')], scale=[(out + .24, (1, 1, 1)), (out + .32, (.01, .01, .01)), (back, (.01, .01, .01)), (back + .12, (1, 1, 1))])}
    if slide and 'slide' in m.bones: b = (0, 0, -slide); T['slide'] = dict(move=[(0, O), (open_, O), (open_ + .06, b, 'out'), (release, b), (release + .06, O, 'in')])
    T.update(tr or {}); m.play(name, dur, T, loop=False, sound=sound, soundAt=home)
def shoot(m, name, T, dur, deg, back=.02, slide=.034, f=3.2, d=8, roll=1.5, yaw=0, trig=14, sound='shot', extra=None, wob=None, v=(-.3, 1.25, -.2), last=.05, glow=None, power=None, pre=None):
    T = list(np.atleast_1d(T)); k = m.size / .27
    tr = {'weapon': m.aim(add(kick(T, deg, f, d, roll, yaw), pre), shove(T, back * k, back * k * .25, f, d)), 'trigger': dict(rot=pulls(T, trig, min(.1, T[0] * .9), .09)), 'flash': m.flash(T, last)}
    if 'slide' in m.bones and slide: tr['slide'] = dict(move=cycle(T, slide))
    if 'case' in m.bones: tr['case'] = m.fly(T, v)
    tr.update(extra or {}); m.play(name, dur, tr, loop=False, sound=sound, soundAt=T[0], glow=glow, power=power)
def flagged(m): return [int(l[k][0]) for l, k in zip(m.L, m.sel(bone='flash')) if k.any()]
def shell(m, name, at, r, L, color=(.35, .03, .03), axis=Z, parent='weapon'):
    """A shotgun shell: brass foot toward -axis, coloured body."""
    at = np.asarray(at, float); m.bone(name, parent, at); a = at - axis * L / 2
    m.lathe(a, a + axis * L * .26, [(0, r * .9), (.0, r * 1.1), (.12, r * 1.1), (.14, r), (1, r)], segs=14, bone=name, color=BRASS, rough=.3, metal=.95, wear=.05); m.lathe(a + axis * L * .26, a + axis * L, [(0, r * .96), (.93, r * .96), (1, r * .7)], segs=14, bone=name, color=color, rough=.5, metal=0, wear=.1)
def pump(T, back, out=.12, hold=.05, home=.14, lead=.18):
    """Fore-end pulled back and pushed home after each time."""
    K = [(0, O)]
    for a in np.atleast_1d(T): b = a + lead; K += [(b, O), (b + out, (0, 0, -back), 'out'), (b + out + hold, (0, 0, -back)), (b + out + hold + home, O, 'io')]
    return K
def jerk(T, deg, slide=.0, lead=.18, out=.12, hold=.05, home=.14):
    """What pumping does to the whole gun: dips back with the pull, forward with the push."""
    T = np.atleast_1d(T); return (lambda t: sum(X * deg * (pulse(t, a + lead, a + lead + out + hold + .06, .1, .08) - .8 * pulse(t, a + lead + out + hold, a + lead + out + hold + home + .22, home, .2)) for a in T)), (lambda t: sum(Z * slide * (-pulse(t, a + lead, a + lead + out + hold + .06, .1, .08) + pulse(t, a + lead + out + hold, a + lead + out + hold + home + .22, home, .2)) for a in T))
# ---- living ones
def band(v, a, b, s): return _s((v - a) / s) * (1 - _s((v - b) / s))
def edge(v, a, s): return _s((v - a) / s)
def rot(ax, fn): return dict(rot=lambda t: np.asarray(ax, float) * fn(np.asarray(t)))
def grow(v, fn): return dict(scale=lambda t: 1 + np.asarray(v, float) * fn(np.asarray(t)))
def breath(t, period, k=.38):
    """0..1: in quicker than out, a short rest when empty. Loops on whole periods."""
    q = np.mod(np.asarray(t) / period, 1.); return _c(np.where(q < k, _s(q / k), 1 - _s((q - k) / (.92 - k)))) if True else None
def bump(t, a, w): q = (np.asarray(t) - a) / w; return _c(np.where((q > 0) & (q < 1), np.sin(np.pi * np.clip(q, 0, 1)) ** 2, 0))
def bumps(t, T, w): return sum(bump(t, a, w) for a in T)
def heart(t, period): q = np.mod(np.asarray(t), period); return bump(q, .02, .16) + .6 * bump(q, .2, .2)
def snaps(t, T, open_=.16, shut=.05, k=1.): return sum(k * ramp(t, a - open_, a - .01) * (1 - _c(np.clip((np.asarray(t) - a + .01) / shut, 0, 1) ** 2)) for a in T)
def whip(t, t0, amp, f=2.4, d=4.5, lag=.05): return spring(t, t0 + lag, amp, f, d)
def eyes(m, centres, parent='weapon', lid=(.1, .05, .045), r=.6, sides=(1, -1), grow_=1.12, lids=True, tag='eye'):
    """Bones for separate eyeballs (ball, iris, pupil, glass turn together, the rim stays) with an eyelid each. centres: list of (x, y, z) on +X."""
    out = []
    for n, c in enumerate(centres):
        for sg in sides:
            c_ = np.array(c, float) * [sg, 1, 1]; P = []
            for p, L in zip(m.P, m.L):
                for l in np.unique(L[L >= 0]):
                    V = p['A']['POSITION'][L == l]; lo, hi = V.min(0), V.max(0)
                    if np.linalg.norm((lo + hi) / 2 - c_) < .012 * m.size + .3 * np.ptp(V, 0).max() and np.ptp(V, 0).max() < .1 * m.size and l not in m.fl0(): P.append((np.ptp(V, 0).max(), int(l), 'Pane' in m.J['materials'][p['mat']]['name'], (lo + hi) / 2))
            P.sort(reverse=True); rim = P[0]; ball = P[1:]; pane = next((q for q in ball if q[2]), ball[0]); nm = f"{tag}{n + 1}.{'L' if sg > 0 else 'R'}"; bc = next((q for q in ball if not q[2]), ball[0])[3]; m.bone(nm, parent, bc); m.rig(m.sel(parts=[q[1] for q in ball]), nm); out.append(nm)
            if lids: ref = pane[3]; m.lid('lid' + nm[len(tag):] if tag == 'eye' else 'lid.' + nm, next(int(l) for p, L in zip(m.P, m.L) if 'Pane' in m.J['materials'][p['mat']]['name'] for l in np.unique(L[L >= 0]) if np.linalg.norm((p['A']['POSITION'][L == l].min(0) + p['A']['POSITION'][L == l].max(0)) / 2 - ref) < 1e-6) if pane[2] else ball[0][1], parent, lid, grow=grow_)
    m.eye = out; print('  eyes', out); return out
Prop.fl0 = lambda m: flagged(m)
def gaze(m, K, only=None):
    """All eyes look the same way: K = [(time, yaw, pitch), ...], quick jumps between."""
    k = [(K[0][0], (K[0][2], K[0][1], 0))]
    for a, b in zip(K, K[1:]): k += [(b[0], (a[2], a[1], 0)), (b[0] + .07, (b[2], b[1], 0), 'out')]
    return {e: dict(rot=k) for e in m.eye}
def lower(m, fn):
    """Lids at a fraction shut: fn(t) 0 open .. 1 closed."""
    return m.lidtrack(fn)
def merge(*D):
    out = {}
    for d in D:
        for b, tr in d.items(): out.setdefault(b, {}).update(tr)
    return out
def shotkick(T, deg, back, k, f=2.6, d=6., up=.2, rolls=1.): return kick(T, deg, f, d, rolls), shove(T, back * k, back * k * up, f, d)
