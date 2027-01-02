"""Moving parts and clip helpers shared by the ship group (v085..v100, v048, v049, v060). Not a pass itself.

    from _ships_anim import *
    s = Ship('v085_...')
    s.turret('spine1', at, size, fwd=(0,0,1), barrels=2)     # frees house and barrels of a kit turret (same numbers as its pass); .L/.R twins when x != 0
    s.free('leg1', box, pivot)                               # whole pieces inside a box (and its mirror: .L/.R) onto a bone; box = [[lo],[hi]] or a function of points
    tr = s.gunnery(dur, {'spine1': dict(aim=[(t, az, el)], fire=[t, ...])})      # az: 0 = bow, 90 = the ship's left (+X); el above rest
    s.fly(dur, [(t, h)...])                                  # root and body tracks with lean from the climb rate
    s.done()                                                 # check, save, pack, size report"""
import sys, types; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes_glass')
from animate import *
from animate import _s
from scipy.spatial.transform import Rotation as Rot
A = np.array; O = (0, 0, 0)
def eul(R): e = R.as_euler('YXZ', degrees=True); return np.c_[e[:, 1], e[:, 0], e[:, 2]]
def aa(axis, deg):
    """Turn about any axis, as a rot track value."""
    return eul(Rot.from_rotvec(np.radians(np.asarray(deg, float).ravel())[:, None] * unit(axis)))
def tw(axis, deg): return Rot.from_rotvec(np.radians(np.asarray(deg, float).ravel())[:, None] * unit(axis))
def turn(axis, K): return lambda t: aa(axis, keys([(k[0], (k[1], 0, 0), *k[2:]) for k in K], t)[:, 0])
def val(K, t): return keys([(k[0], (k[1], 0, 0), *k[2:]) for k in K], np.asarray(t, float))[:, :1]
def along(d, K): d = A(d, float); return lambda t: val(K, t) * d
def kick(t, t0, back=.05, ret=.7):
    q = np.asarray(t) - t0; return _c(np.where(q <= 0, 0, np.where(q < back, 1 - (1 - np.clip(q / back, 0, 1)) ** 3, 1 - _s((q - back) / ret))))
from animate import _c
_c1 = lambda t: np.asarray(t, float)[:, None]
def hold(v): return lambda t: np.tile(A(v, float), (len(t), 1))
def add(*f): return lambda t: sum(g(t) if callable(g) else keys(g, t) for g in f)
class Ship(Anim):
    def __init__(g, mid, base=ANIMBASE):
        super().__init__(mid, base); g.tur = {}; g.tris0 = sum(len(p['F']) for p in g.P); lo, hi = g.bounds(); g.size = (hi - lo).max(); g.lohi = lo, hi; print(mid, 'bounds', lo.round(2), hi.round(2))
    def _new(g, v):
        """Clip values on a binary grid (1/1024 s, about 0.01 degrees, a few 1/100000 of the model): invisible, and the file packs far better."""
        v = np.asarray(v, float); q = {1: 1024, 4: 8192}.get(v.shape[1], 2. ** np.round(np.log2(40000 / g.size))); return super()._new(np.round(v * q) / q)
    # ---- whole pieces
    def comp(g, fn, lo=None, ext=None):
        """Every connected piece whose vertices all pass fn(P) (a function or a box). lo(centroid) filters more."""
        if not callable(fn): a, b = A(fn[0], float) - .04, A(fn[1], float) + .04; fn = lambda P: ((P >= a) & (P <= b)).all(1)
        out = []
        for i, p in enumerate(g.P):
            V = p['A']['POSITION']; k = fn(V) if len(V) else np.zeros(0, bool); L = g.L[i]
            if not len(V): out.append(k); continue
            u, inv = np.unique(L, return_inverse=True); n = np.bincount(inv); ok = np.bincount(inv, k) == n
            if lo is not None: c = np.stack([np.bincount(inv, V[:, j]) / n for j in range(3)], 1); ok &= lo(c)
            if ext is not None: a_, b_ = np.full((len(u), 3), 1e9), np.full((len(u), 3), -1e9); np.minimum.at(a_, inv, V); np.maximum.at(b_, inv, V); ok &= ext(b_ - a_)
            out.append(ok[inv] & (L >= 0))
        return out
    def nt(g, s): return sum(int(k[p['F']].all(1).sum()) for p, k in zip(g.P, s) if len(p['F']))
    def free(g, name, box, pivot, parent='body', lo=None, both=None, quiet=False, ext=None):
        """Pieces inside a box onto a new bone. both (default: pivot x != 0): the mirrored box too, bones name.L and name.R."""
        pv = A(pivot, float); both = abs(pv[0]) > 1e-3 if both is None else both; out = []
        fn = box if callable(box) else (lambda P, a=A(box[0], float) - .04, b=A(box[1], float) + .04: ((P >= a) & (P <= b)).all(1))
        for sd, sf in ((1, '.L'), (-1, '.R')) if both else ((1, ''),):
            m_ = A([sd, 1, 1]); s = g.comp(lambda P: fn(P * m_), None if lo is None else lambda c: lo(c * m_), ext); n = g.nt(s); assert n, name + sf + ': nothing there'
            par = parent + sf if parent + sf in g.bones else parent; nm = name + sf
            if nm not in g.bones: g.bone(nm, par, pv * m_)
            g.rig(s, nm); out.append(nm); None if quiet else print('  ', nm, n, 'tris')
        return out
    def split(g, bone, vfn, cfn=None, src='body'):
        """Triangles still on src whose corners all pass vfn (and whose centre passes cfn) go to a bone: for skins welded across a joint. Edges are left open."""
        b, a, n_ = g.bones.index(bone), g.bones.index(src), 0
        for i, p in enumerate(g.P):
            V, F = p['A']['POSITION'], p['F']
            if not len(F): continue
            f = (g.bone_of(i)[F] == a).all(1) & (np.r_[vfn[i], np.zeros(len(V) - len(vfn[i]), bool)] if isinstance(vfn, list) else vfn(V))[F].all(1)
            if cfn is not None: f &= cfn(V[F].mean(1))
            if not f.any(): continue
            u, F2 = np.unique(F[f], return_inverse=True); n = len(V); n_ += int(f.sum()); p['A'] = {k: np.vstack([x, x[u]]) for k, x in p['A'].items()}; F = F.copy(); F[f] = F2.reshape(-1, 3) + n; p['F'] = F; p['A']['JOINTS_0'][n:] = 0; p['A']['JOINTS_0'][n:, 0] = b; p['A']['WEIGHTS_0'][n:] = [1, 0, 0, 0]
        g._lab(); print('  ', bone, 'takes', n_, 'welded tris')
    def chain(g, names, P, s, parent='body', w=None, base=0., pull=None):
        """Smooth limb: a bone at every point of P but the last (existing names are used as they are); the vertices of s bend from bone to bone along the
        curve. w: half width of the blend at a joint (metres), base: length over which the first bone takes over from the vertices' own weights."""
        P = A(P, float); C = np.vstack([a + (b - a) * np.linspace(0, 1, 40, endpoint=False)[:, None] for a, b in zip(P, P[1:])] + [P[-1:]]); D = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; J = D[::40][:len(names)]; w = w or D[-1] * .07; par = parent
        for n, p in zip(names, P): par = (g.bone(n, par, p) if n not in g.bones else n)
        T = cKDTree(C); ids = [g.bones.index(n) for n in names]
        for p, k in zip(g.P, s):
            if not k.any(): continue
            V = p['A']['POSITION'][k]; _, i = T.query(V); d = D[i] + np.where(i == 0, ((V - C[0]) * unit(C[1] - C[0])).sum(1), 0); f = [np.ones(len(V)) if not base else _s(d / base)] + [_s((d - (j - w)) / (2 * w)) for j in J[1:]]; f.append(np.zeros(len(V))); W = np.stack([a - b for a, b in zip(f, f[1:])], 1)
            for j in range(1, len(names)): W[:, j - 1] = np.maximum(W[:, j - 1], 0)
            o0, w0 = p['A']['JOINTS_0'][k].astype(int), p['A']['WEIGHTS_0'][k].astype(float); w0 = w0 / np.maximum(w0.sum(1, keepdims=True), 1e-9); top = w0.argmax(1); rest = np.maximum(1 - W.sum(1), 0); al = np.c_[W, rest]; idx = np.c_[np.tile(ids, (len(V), 1)), o0[np.arange(len(V)), top]]; o = np.argsort(-al, 1)[:, :4]; al = np.take_along_axis(al, o, 1); idx = np.take_along_axis(idx, o, 1)
            if al.shape[1] < 4: q = 4 - al.shape[1]; al = np.c_[al, np.zeros((len(V), q))]; idx = np.c_[idx, np.zeros((len(V), q), int)]
            r = np.where(k)[0]; J_, W_ = p['A']['JOINTS_0'].copy(), p['A']['WEIGHTS_0'].copy().astype(float); J_[r] = np.where(al > 1e-4, idx, 0); W_[r] = np.where(al > 1e-4, al, 0) / np.maximum(np.where(al > 1e-4, al, 0).sum(1, keepdims=True), 1e-9); p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J_, W_
        print('  ', names[0], '..', names[-1], sum(int(k.sum()) for k in s), 'vertices'); return names
    def near(g, P, r, s=None, lo=None):
        """Vertices within r of a curve (r a number or one per point), pieces whole when lo is given (centroid test)."""
        P = A(P, float); r = np.broadcast_to(np.asarray(r, float), len(P)); u = np.linspace(0, 1, 40, endpoint=False); C = np.vstack([a + (b - a) * u[:, None] for a, b in zip(P, P[1:])] + [P[-1:]]); R = np.r_[np.concatenate([a + (b - a) * u for a, b in zip(r, r[1:])]), r[-1]]; T = cKDTree(C)
        def fn(V): d, i = T.query(V); return d < R[i]
        return g.comp(fn, lo) if lo is not None else g.sel(fn=fn)
    def reparent(g, bone, parent):
        N = g.J['nodes']; i, q = g.node(bone), g.node(parent); N[g.par[i]]['children'].remove(i); L = np.linalg.inv(g.W[q]) @ g.W[i]; sc = np.linalg.norm(L[:3, :3], axis=0); N[i]['translation'] = L[:3, 3].tolist(); N[i]['rotation'] = qmat(L[:3, :3] / sc).tolist(); N[q].setdefault('children', []).append(i); g.world()
    def turret(g, name, at, s=1., fwd=(0, 0, 1), barrels=2, el=8, parent='body', both=None):
        at = A(at, float); both = abs(at[0]) > 1e-3 if both is None else both
        for sd, sf in ((1, '.L'), (-1, '.R')) if both else ((1, ''),):
            c = at * [sd, 1, 1]; z = unit(A([fwd[0] * sd, 0, fwd[2]], float)); y = Y; x = np.cross(y, z); R = np.stack([x, y, z], 1); L = lambda P: (P - c) @ R / s
            house = g.comp(lambda P: (lambda q: (np.abs(q[:, 0]) < 1.15) & (q[:, 1] > .38) & (q[:, 1] < 2.1) & (q[:, 2] > -1.35) & (q[:, 2] < 1.45))(L(P))); gun = g.comp(lambda P: (lambda q: (np.abs(q[:, 0]) < 1.1) & (q[:, 1] > .55) & (q[:, 1] < 2.1) & (q[:, 2] > 1.) & (q[:, 2] < 4.3))(L(P)))
            nh, ng = g.nt(house), g.nt(gun); assert nh > 60 and ng > 60 * barrels, (name + sf, nh, ng)
            n = name + sf; g.bone(n, parent, c); pg = c + R @ A([0, 1., .9]) * s; g.bone(n + '.gun', n, pg); g.rig(house, n); g.rig(gun, n + '.gun')
            q = rotm(x, -el) @ z; g.tur[n] = dict(c=c, x=x, z=z, q=q, s=s, pg=pg, mz=c + (y * 1. + z * 1.2) * s + q * 2.75 * s, az=np.degrees(np.arctan2(z[0], z[2])))
        return g
    def flash(g, at=None, parent='body'): g.bone('flash', parent, at if at is not None else A([0, g.lohi[0][1] + .5, g.lohi[1][2]])); g.fl = A(g.pivot('flash')); return g
    def bolts(g, n=3, color=(1., .16, .02), at=None, L=3.6, r=.24, k=2.2):
        """Pool of glowing bolts, hidden inside the hull at rest; gunnery() and shots() send them out of the muzzles."""
        c = A(at if at is not None else (g.lohi[0] + g.lohi[1]) / 2, float); g.bl = []; g.bc = c
        mt = g.newmat('Bolt', .5, 0, [float(v) for v in color]); g.J['materials'][mt].setdefault('extensions', {})['KHR_materials_emissive_strength'] = dict(emissiveStrength=float(k)); g._ext('KHR_materials_emissive_strength')
        for i in range(n): b = g.bone(f'bolt{i}', 'body', c); g.lathe(c - Z * L / 2, c + Z * L / 2, [(0, r * .3), (.25, r), (.8, r * .8), (1, r * .15)], segs=8, bone=b, mat=mt, color=A(color) * .5, wear=0); g.bl.append(b)
        return g
    def beam(g, c, L, r=.6, color=(1., .16, .02), k=2.6, name='beam'):
        """A long beam lying hidden in the hull along Z (centre c, length L): beamed() sends it out of the bow."""
        c = A(c, float); mt = g.newmat('Beam', .5, 0, [float(v) for v in color]); g.J['materials'][mt].setdefault('extensions', {})['KHR_materials_emissive_strength'] = dict(emissiveStrength=float(k)); g.bone(name, 'body', c); g.bmc = c, L
        g.lathe(c - Z * L / 2, c + Z * L / 2, [(0, r * .2), (.06, r * .8), (.5, r), (.93, r), (.98, r * .6), (1, .02)], segs=12, bone=name, mat=mt, color=A(color) * .5, wear=0); return g
    def beamed(g, t, z, hold=.5, name='beam'):
        """The beam shoots until its tail is at z (the muzzle), stands for `hold`, and runs on out of sight."""
        c, L = g.bmc; d = z + L * .5 - c[2]; return {name: dict(move=[(t, O), (t + .09, (0, 0, d), 'out'), (t + .09 + hold, (0, 0, d + .02 * L)), (t + .2 + hold, (0, 0, d + .35 * L), 'in'), (t + .205 + hold, O, 'hold')], scale=[(t, (1, 1, 1)), (t + .06, (1.5, 1.5, 1)), (t + .1 + hold * .5, (.9, .9, 1)), (t + .19 + hold, (.15, .15, 1)), (t + .22 + hold, (1, 1, 1), 'hold')])}
    # ---- clips
    def shots(g, ev, dist=None, fl=.34):
        """ev: [(t, muzzle point, direction)] in the body's rest frame: tracks for the flash bone and the bolts."""
        ev = sorted(ev, key=lambda e: e[0]); K, R, S_, last, tr = [(0, O)], [(0, O)], [(0, (1, 1, 1))], -9, {}; dist = dist or g.size * .42; ang = lambda d: (-np.degrees(np.arcsin(np.clip(d[1], -1, 1))), np.degrees(np.arctan2(d[0], d[2])), 0)
        if 'flash' in g.bones:
            for t, p, d, *z in ev:
                if t - last < .135: continue
                last = t; q = tuple(A(p) - g.fl); K += [(t - .004, O), (t, q, 'hold'), (t + .07, q), (t + .074, O, 'hold')]; R += [(t - .004, ang(unit(d)), 'hold')]; S_ += [(t - .004, A([1, 1, 1]) * (z[0] if z else 1.), 'hold')]
            if ev: S_ += [(last + .08, S_[-1][1]), (last + .09, (1, 1, 1))]; R += [(last + .08, R[-1][1]), (last + .09, O)]; tr['flash'] = dict(move=K, rot=R, scale=S_)
        free = [-9.] * len(getattr(g, 'bl', [])); T = [([(0, O)], [(0, O)]) for _ in free]
        for t, p, d, *z in ev:
            j = next((j for j in np.argsort(free) if free[j] < t - .01), None)
            if j is None: continue
            d = unit(d); q0, q1 = tuple(A(p) - g.bc), tuple(A(p) + d * dist - g.bc); T[j][0].extend([(t - .004, O), (t, q0, 'hold'), (t + fl, q1, 'lin'), (t + fl + .004, O, 'hold')]); T[j][1].extend([(t - .003, ang(d), 'hold')]); free[j] = t + fl + .01
        for b, (m_, r_) in zip(getattr(g, 'bl', []), T):
            if len(m_) > 1: tr[b] = dict(move=m_, rot=r_)
        return tr
    def gunnery(g, dur, plan, rec=.42, extra=(), ret=.55, jit=.3, dist=None):
        """Tracks for turrets: aim keys (t, azimuth, elevation above rest) held with a small tracking drift, recoil per shot, muzzle flashes."""
        tr, ev = {}, list(extra); near = lambda a: (a + 180) % 360 - 180
        for i, (n, d) in enumerate(plan.items()):
            T = g.tur[n]; K = d.get('aim', []); K = [(0, T['az'], 0)] + K if not K or K[0][0] > 0 else K
            if K[-1][0] < dur: K = K + [(dur, T['az'], 0)]
            yk = [(k[0], (near(k[1] - T['az']), k[2], 0), *k[3:]) for k in K]; gate = lambda t: np.clip(np.abs(keys(yk, t)[:, :1]) / 12 + np.abs(keys(yk, t)[:, 1:2]) / 6, 0, 1)
            yaw = lambda t, yk=yk, i=i, gate=gate: keys(yk, t)[:, :1] + noise(t, dur, jit, 40 + i, 3) * gate(t); elv = lambda t, yk=yk: keys(yk, t)[:, 1:2]; F = d.get('fire', []); r = d.get('rec', rec) * T['s']
            tr[n] = dict(rot=lambda t, yaw=yaw: yaw(t) * Y); gn = dict(rot=lambda t, T=T, elv=elv: aa(T['x'], -elv(t)[:, 0]))
            if F: gn['move'] = lambda t, F=F, T=T, r=r: -T['q'] * r * np.clip(sum(kick(t, f, .05, ret) for f in F), 0, 1)
            tr[n + '.gun'] = gn
            if d.get('light', True):
                for f in F:
                    y_, e_ = yaw(A([f]))[0, 0], elv(A([f]))[0, 0]; q = rotm(T['x'], -e_); ev.append((f, T['c'] + rotm('y', y_) @ (T['pg'] + q @ (T['mz'] - T['pg']) - T['c']), rotm('y', y_) @ q @ T['q'], .28 * T['s'] * 80 / g.size))
        tr.update(g.shots(ev, dist))
        return tr
    def fly(g, dur, H, lean=.55, roll=.6, seed=1, fwd=0., extra=None):
        """root and body tracks for a height curve: the nose follows the climb rate late, small roll and yaw only in the air."""
        q = np.linspace(0, dur, 400); h = val(H, q)[:, 0]; v = np.gradient(h, q); w = np.zeros_like(v); dt = q[1]
        for i in range(1, len(v)): w[i] = w[i - 1] + (v[i] - w[i - 1]) * dt / .7
        air = np.clip(h / max(h.max() * .35, 1e-6), 0, 1); w *= air; top = max(h.max(), 1e-6); vm = max(np.abs(v).max(), 1e-6)
        rot = lambda t: np.c_[-lean * 4 * np.interp(t, q, w) / vm + np.interp(t, q, air) * noise(t, dur, .25, seed)[:, 0], np.interp(t, q, air) * noise(t, dur, .5, seed + 1)[:, 0], np.interp(t, q, air) * noise(t, dur, roll, seed + 2)[:, 0]]
        return {'root': dict(move=lambda t: np.c_[0 * t, np.interp(t, q, h), 0 * t]), 'body': dict(rot=rot)}
    def legs(g, names, dur, H, K, unload=.5, t0=1.5, t1=None):
        """Landing gear for a flight: legs stay down while the hull lifts off them (unload metres), fold with keys K (t, metres up), and take the weight at the end."""
        h = lambda t: val(H, t); return {n: dict(move=lambda t: (val(K, t) - np.minimum(h(t), unload) * (1 - np.clip(val(K, t) / .4, 0, 1))) * Y) for n in names}
    def done(g, runs=False):
        from _ships_lib import Ship as GS
        n = sum(len(p['F']) for p in g.P)
        if runs: GS.runs(types.SimpleNamespace(m=g, snap=256 if g.size > 30 else 2048))
        g.check(); g.save()
        GS.pack(types.SimpleNamespace(m=g)); a = int(subprocess.run(['git', '-C', REPO, 'cat-file', '-s', f'{g.base}:{g.src}'], capture_output=True).stdout); b = os.path.getsize(os.path.join(REPO, g.src)); print(g.id, 'triangles %+d' % (n - g.tris0), 'OVER' if n - g.tris0 > 4000 else '', 'file %.2f -> %.2f MB (%+.0f %%)' % (a / 1e6, b / 1e6, 100 * b / a - 100), 'OVER' if b > a * 1.15 else '')
# ---- legs of creatures: two bones, hip and knee, feet kept where they should be
def ik(H, K, F, hip, foot, pole=None):
    """hip, foot: n x 3 wanted places (model axes). Returns world rotations (Rotation) of the upper and lower bone."""
    H, K, F = (A(v, float) for v in (H, K, F)); a, b = np.linalg.norm(K - H), np.linalg.norm(F - K); up = A(pole if pole is not None else K - (H + F) / 2, float)
    def fr(e1, n): e1 = unit(e1); n = unit(n - e1 * (n * e1).sum(-1, keepdims=True)); return np.stack([e1, n, np.cross(e1, n)], -1)
    d = foot - hip; L = np.clip(np.linalg.norm(d, axis=1), abs(a - b) + 1e-3, (a + b) * .9995); e = unit(d); n = np.cross(e, np.broadcast_to(up, e.shape)); n = unit(n); u = np.cross(n, e); ca = (a * a + L * L - b * b) / (2 * a * L); kn = hip + e * (a * ca)[:, None] + u * (a * np.sqrt(np.maximum(1 - ca ** 2, 0)))[:, None]; ft = hip + e * L[:, None]
    n0 = np.cross(unit(F - H), up)[None]; R1 = fr(kn - hip, n) @ np.swapaxes(fr((K - H)[None], n0), 1, 2); R2 = fr(ft - kn, n) @ np.swapaxes(fr((F - K)[None], n0), 1, 2); return Rot.from_matrix(R1), Rot.from_matrix(R2)
def leg_tracks(hipb, kneeb, H, K, F, foot, Bp, brot, bmove, pole=None):
    """Tracks of a hip and a knee bone. foot(t): world place of the foot tip; Bp, brot(t), bmove(t): the body bone's pivot, rot and move tracks (root still)."""
    c = {}
    def f(t):
        k = (len(t), float(t[0]), float(t[-1]))
        if k not in c: Rb = Rot.from_quat(rotq(np.broadcast_to(brot(t), (len(t), 3)))); hp = Bp + bmove(t) + Rb.apply(A(H) - Bp); R1, R2 = ik(H, K, F, hp, foot(t), pole if pole is None or not callable(pole) else pole(t)); c[k] = eul(Rb.inv() * R1), eul(R1.inv() * R2)
        return c[k]
    return {hipb: dict(rot=lambda t: f(t)[0]), kneeb: dict(rot=lambda t: f(t)[1])}

def about(C, rot, move=None):
    """move track so that a bone with its pivot at the origin turns about C instead (plus move)."""
    C = A(C, float); return lambda t: C - Rot.from_quat(rotq(np.broadcast_to(rot(t), (len(t), 3)))).apply(np.tile(C, (len(t), 1))) + (move(t) if move else 0)
def step(t, T, S, ph, duty, lift):
    """Foot offset of a walk in place: on the ground it runs back with the ground, then swings forward. Ground speed = S / (duty * T)."""
    p = (np.asarray(t) / T + ph) % 1; q = np.clip((p - duty) / (1 - duty), 0, 1); z = np.where(p < duty, S * (.5 - p / duty), S * (-.5 + _s(q))); return np.c_[0 * p, lift * np.sin(np.pi * np.clip(q * 1.02, 0, 1)) ** 1.3, z]
def stand(legs, brot, bmove, foot, Bp=(0, 0, 0)):
    """Tracks for all legs. legs: {name: (hip bone, knee bone, H, K, F)}; foot(name, F, body) -> fn(t); body(p)(t) = where a body point is."""
    Bp = A(Bp, float); body = lambda p: (lambda t: Bp + bmove(t) + Rot.from_quat(rotq(np.broadcast_to(brot(t), (len(t), 3)))).apply(A(p) - Bp)); tr = {}
    for n, (hb, kb, H, K, F) in legs.items(): tr.update(leg_tracks(hb, kb, H, K, F, foot(n, A(F, float), body), Bp, brot, bmove))
    return tr
