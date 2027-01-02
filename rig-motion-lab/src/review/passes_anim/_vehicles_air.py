"""Clips for aircraft, put together from the parts of _vehicles_kit (each model passes its own numbers and its own surfaces)."""
from _vehicles_kit import *
Q = 2 * np.pi
def g_near(a, W): return W
def h_B(a): return '_vehB' in open(os.path.join(REPO, 'src/review/passes', a.id + '.py')).read()[:400]
class Sheet:
    """The sheet scale a model was built with: z(px, view), y(row), x(row, view) in metres."""
    def __init__(h, mid):
        src = open(os.path.join(REPO, 'src/review/passes', mid + '.py')).read(); q = re.search(r"Kit\('", src).start(); e = q + 4; d = 0
        for e in range(q + 3, len(src)):
            d += (src[e] == '(') - (src[e] == ')')
            if d == 0: break
        h.B = '_vehB' in src[:400]; got = {}
        def K(m, L, *a, **k): got.update(k, L=L); got.update(zip(('top', 'bot', 'side'), a))
        eval(src[q:e + 1], dict(Kit=K, dict=dict)); h.L = L = got['L']; h.zn = got.get('zn') or L / 2; g = {}
        if h.B: h.v = {n: (v[0], v[1], v[2]) for n, v in got.items() if n in ('top', 'bot', 'side')}; h.g = Model(mid).bounds()[0][1] if got.get('ground') is None else got['ground']
        else: h.v = {('bot' if n == 'bottom' else n): (v['n'], v['t'], v.get('c', v.get('g'))) for n, v in got.items() if isinstance(v, dict) and 't' in v}; h.g = 0.
        h.s = {n: L / abs(v[1] - v[0]) for n, v in h.v.items()}
    def z(h, p, v='side'): a = h.v[v]; return h.zn - (p - a[0]) * h.s[v] * np.sign(a[1] - a[0])
    def Z(h, p): return h.z(p, 'top')
    def y(h, p): return h.g + (h.v['side'][2] - p) * h.s['side']
    def x(h, r, v='top'): return abs(r - h.v[v][2]) * h.s[v]
class Air(Va):
    """a.main: point on the ground under the main wheels; a.nose: under the nose wheel; a.H: flight height used by the clips."""
    H = None
    def setup(a, main, nose, h=.17): a.main = np.asarray(main, float); a.nose = np.asarray(nose, float); a.H = h * a.size; a.fold_nose = [k for k in a.gears if k.startswith('gear.N')]
    def foils(a):
        o = []
        for l in json.load(open(TRACE + a.id + '.trace.json')):
            if l[0] in ('foil', 'wingB'): o.append(Foil([(s[0], [s[0][0], s[0][1], s[1][2]] if l[0] == 'wingB' else s[1], s[2]) for s in l[1][0]]))
            if l[0] == 'finB': o.append(Foil(l[1][2], fin=True))
        return o
    def skiny(a, x, z):
        """Heights where a vertical line meets the painted skin, lowest first."""
        if not hasattr(a, '_T'): a._T = np.vstack([p['A']['POSITION'][p['F'][k[p['F']].all(1)]] for p, k in zip(a.P, [u & v for u, v in zip(a.tex(), a.on('body'))])])
        T = a._T; A, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; det = e1[:, 0] * e2[:, 2] - e1[:, 2] * e2[:, 0]; ok = np.abs(det) > 1e-9; d = np.where(ok, det, 1); px, pz = x + 1.3e-4 - A[:, 0], z + 1.7e-4 - A[:, 2]; u = (px * e2[:, 2] - pz * e2[:, 0]) / d; v = (e1[:, 0] * pz - e1[:, 2] * px) / d; h = ok & (u >= 0) & (v >= 0) & (u + v <= 1); return np.sort((A[:, 1] + u * e1[:, 1] + v * e2[:, 1])[h])
    def trgears(a):
        """The legs as they were built: [dict(x, z, ytop, wheels=[(c, r, w)])] for the left side."""
        T = json.load(open(TRACE + a.id + '.trace.json')); B = '_vehB' in open(os.path.join(REPO, 'src/review/passes', a.id + '.py')).read()[:400]; G = []
        for l in T:
            q = l[1]
            if l[0] == 'gear': G.append(dict(x=q[0], z=q[1] if B else q[2], ytop=q[2] if B else q[1], wheels=[], lean=l[2].get('lean', 0)))
            if l[0] == 'wheel' and G: c, r, w = (q[0], q[1], q[2]) if isinstance(q[0], list) else (q[:3], q[3], q[4]); G[-1]['wheels'].append((np.array(c, float), r, w)) if c[0] >= 0 or G[-1]['x'] == 0 else None
        return G
    def leg(a, name, g, aft=1, flat=False, shrink=.85, tuck=0., pad=.06, steer=None, split=True, bay=True, belly=None, py=None, depth=None, ylim=None, box=None, x01=None, fold=None, zr=None, minus=None, rise=0., ribs=2, inx=None, **kw):
        """One leg (both sides when it is not on the centre line) from its measurements: it folds aft (1) or forward (-1) into a bay cut in the skin under it.
        flat: the wheel turns to lie flat (thin wings). tuck: metres the leg slides inwards while it folds. Bogies stay level."""
        a.cnt = getattr(a, 'cnt', 0) + 1; W = g['wheels']; C = np.array([c for c, _, _ in W]); r, w = W[0][1], W[0][2]; hub = C.mean(0); x = g['x']; mir = x > 1e-6; bog = float(np.ptp(C[:, 2])); hw = float(np.ptp(C[:, 0])) / 2 + w / 2; lean = hub[0] - x if mir else 0.; inx = (0. if abs(lean) > .3 else lean) if inx is None else inx; cx = x + inx - tuck
        hh = (w / 2 if flat else r) * shrink                                          # half height of the packed wheel
        L0 = g['ytop'] - hub[1]; z0 = g['z']; ys = [q[0] for q in (a.skiny(cx, z0 - aft * d) for d in np.linspace(0, L0, 5)) if len(q)]; by = belly if belly is not None else float(np.median(ys)); py = py or max(by + hh + .05, g['ytop'] - .1); L = py - hub[1]; reach = (L + (r if not bog else bog / 2 + r)) * shrink + .08; near = -.12 if bog else -(.3 * r)
        za, zb = sorted((z0 - aft * reach, z0 - aft * near)) if zr is None else zr; hx = (r if flat else hw) * shrink + pad; x0, x1 = (min(cx - hx, g['x'] - tuck - .08), max(cx + hx, g['x'] - tuck + .08)) if x01 is None else x01; dp = depth or (py - by) + hh + .06
        top = [a.skiny(cx, q) for q in np.linspace(za + .1, zb - .1, 5)]; print(f'   {name}: leg {L:.2f} m folds to z {za:.2f}..{zb:.2f}, bay x {x0:.2f}..{x1:.2f}, belly {by:.2f}, pivot {py:.2f}, bay top {by + dp:.2f}, skin above', [round(float(q[-1]), 2) if len(q) else None for q in top])
        yl = ylim or (by - .45, by + .45); f = np.array([-1, 1, 1]); D = [[], []]
        if bay: D[0] = a.bay('door.' + name + ('.L' if mir else ''), x0, x1, za, zb, dp, ylim=yl, split=split, ribs=ribs, **kw)
        if bay and mir: D[1] = a.bay('door.' + name + '.R', -x1, -x0, za, zb, dp, ylim=yl, split=split, side=-1, ribs=ribs, **kw)
        ex = max(.75 * abs(L0) + .3, r * 1.9) + bog / 2; bx = box or ([min(C[:, 0].min() - w * 1.3, g['x'] - max(.3, w * 1.5) - max(g['lean'] if h_B(a) else 0, 0), -(w * 1.6 + r * .3) if not mir else 9), hub[1] - r * 1.1, z0 - ex], [max(C[:, 0].max() + w * 1.3 + .12, g['x'] + .3, g['x'] + w * (1.1 if mir else 1.6) + r * .3), g['ytop'] + .3, z0 + ex]); st = hub[1] + r * 1.55 if steer is None else steer; pv = [g['x'], py, z0]
        d0, d1 = unit([lean, -L, 0]), unit([inx, .02, -aft * L]); ax = unit(np.cross(d0, d1)); fold = float(np.degrees(np.arccos(d0 @ d1))) if fold is None else fold; k = dict(fold=fold, shrink=shrink, minus=minus)
        def one(nm, bx, pv, W, D, s):
            b = 'gear.' + nm; a.gear(b, bx, pv, W, steer=st if (flat or not mir) and not bog else None, doors=D or [], tuck=(-s * tuck, rise, 0), axis=ax if s > 0 else ax * [1, -1, -1], **k); q = a.gears[b]
            if not len(D or []) and bay: print('   !! no doors for', b)
            if flat and q['steer']: q['twist'] = 90 * s
            if bog:                                       # the beam with its wheels turns against the leg and stays level
                hb = np.mean([c for c, _, _ in W], 0); bn = 'bogie.' + nm; lo = [c for c in g_near(a, W)]; a.joint(bn, b, hb, X * aft, None); s_ = [p & o for p, o in zip(a.whole(lambda V: (V[:, 1] < hb[1] + r * .45)), a.on(b, *q['wheels']))]; 
                keepw = {wn: a.on(wn) for wn in q['wheels']}; a.rig([p & o for p, o in zip(s_, a.on(b))], bn)
                for wn in q['wheels']: a.reparent(wn, bn)
                q['bogie'] = bn
        if mir: one(name + '.L', bx, pv, W, D[0], 1); one(name + '.R', (np.array(bx[0]) * f, np.array(bx[1]) * f), np.array(pv) * f, [(c * f, r_, w_) for c, r_, w_ in W], D[1], -1)
        else: one(name, bx, pv, W, D[0], 1)
        for sg in ((1, -1) if mir else (1,)):              # anything still hanging where the leg was?
            q = np.array([sg, 1, 1]); lo_, hi_ = np.sort([np.array([min(bx[0][0], x - .5) - .2, hub[1] - 2, z0 - 1.6]) * q, np.array([max(bx[1][0], x + .5) + .2, by - .22, z0 + 1.6]) * q], 0); T_ = a.on('body')
            for i, p in enumerate(a.P):
                for l in np.unique(a.L[i][p['F'][:, 0]]) if len(p['F']) else []:
                    k_ = a.L[i] == l; V = p['A']['POSITION'][k_]; c_ = (V.min(0) + V.max(0)) / 2
                    if T_[i][k_].all() and V[:, 1].min() < by - .3 and np.ptp(V, 0).max() < 2.5 and (np.abs(c_[[0, 2]] - (lo_ + hi_)[[0, 2]] / 2) < (hi_ - lo_)[[0, 2]] / 2).all(): print('     left hanging:', l, a.J['materials'][p['mat']]['name'][:24], np.round(V.min(0), 2).tolist(), np.round(V.max(0), 2).tolist())
    def planfoil(a, rows, sh):
        """A blended wing from its plan rows (row, LE px, TE px): heights are read off the skin."""
        S = []
        for r, l, t in rows:
            x, zl, zt = sh.x(r), sh.Z(l), sh.Z(t); y = [np.mean(q[[0, -1]]) if len(q) else np.nan for q in (a.skiny(x, zl + (zt - zl) * u) for u in (.5, .7, .92))]
            if x > .01: S.append(([x, 0, zl], [x, 0, zt], .3, y))
        Y = np.array([q[3] for q in S]); ok = ~np.isnan(Y[:, 2]); X_ = np.array([q[0][0] for q in S]); y = np.interp(X_, X_[ok], Y[ok, 2]); return Foil([([q[0][0], v, q[0][2]], [q[1][0], v, q[1][2]], .3) for q, v in zip(S, y)], fin=False)
    def bays(a, name, x0, x1, z0, z1, depth, n=0, kind=(2.6, .22), ylim=None, rows=1, col=(.09, .10, .07), **k):
        """Weapon bay with doors and n display stores a row inside, each on a bone of its own (name1..)."""
        ys = [q[0] for q in (a.skiny(x, z) for x in (x0 * .5, x1 * .5) for z in np.linspace(z0 + .2, z1 - .2, 4)) if len(q)]; by = float(np.median(ys)); D = a.bay('door.' + name, x0, x1, z0, z1, depth, ylim=ylim or (by - .5, by + .5), **k); L, r = kind; out = []
        for i in range(n * rows): x = x0 + (x1 - x0) * (i % n + .5) / n; zc = z0 + (z1 - z0) * (i // n + .5) / rows; y = max(ys) + depth - .06 - r * 1.5; b = a.joint(name.lower() + str(i + 1), 'body', [x, y, zc]); a.lathe([x, y, zc - L / 2], [x, y, zc + L / 2], [(0, r * .5), (.2, r * .75), (.45, r), (.7, r), (.9, r * .55), (1, r * .06)], 9, bone=b, color=col, rough=.55, metal=.25); [a.cube([x, y, zc - L * .42], [r * 2.7, r * .12, L * .14], rot=rotm('z', q), bone=b, color=np.array(col) * .8, rough=.5, metal=.4) for q in (45, 135)]; out.append(b)
        a.doors_ = D; a.belly_ = by; return D, out
    def drop(a, bones, t0, gap=.35, fall=4.2, acc=7., back=None):
        """Stores fall one after the other and are gone before the ground."""
        out = {}
        for i, b in enumerate(bones):
            s = t0 + i * gap; T = np.sqrt(2 * fall / acc); R = (lambda t: 1. - (t > back)[:, None]) if back else (lambda t: 1.); out[b] = dict(move=lambda t, s=s, T=T: np.where((t > s)[:, None], -.5 * acc * np.minimum(np.maximum(t - s, 0), T)[:, None] ** 2, 0) * R(t) * Y - at(t, [(s, 0), (s + T, 1.2)]) * R(t) * Z, rot=lambda t, s=s, T=T: at(t, [(s, 0), (s + T, 14)]) * R(t) * X, scale=lambda t, s=s, T=T: np.repeat(np.maximum(at(t, [(0, 1), (s + T - .03, 1, 'lin'), (s + T, .001, 'lin')]), 1 - R(t)), 3, 1))
        return out
    def gears_(a, nose=1, main=1, **k):
        """Nose leg and main legs straight from the build; nose/main: 1 folds aft, -1 forward. k: n_... for the nose leg, m_... for the main legs."""
        G = a.trgears(); a.leg('N', G[0], aft=nose, **{q[2:]: v for q, v in k.items() if q[:2] == 'n_'}); a.leg('M', G[1], aft=main, **{q[2:]: v for q, v in k.items() if q[:2] == 'm_'}); gy = float(a.pts()[:, 1].min()); mz = np.mean([c[2] for c, _, _ in G[1]['wheels']]); gm = min(c[1] - r for c, r, _ in G[1]['wheels']); a.setup([0, gm, mz], [0, gm, G[0]['z']]); a.G = G
    def cockpit(a, cut=None, deg=None, hinge=None, axis=-X, tol=.09, lo=None, **k):
        """The canopy found by its glass: the biggest clear pane on the centre line."""
        best = None
        for i, p in enumerate(a.P):
            n = a.J['materials'][p['mat']].get('name', '')
            if 'Pane' not in n or 'HUD' in n or not len(p['F']): continue
            for l in np.unique(a.L[i][p['F'][:, 0]]):
                V = p['A']['POSITION'][a.L[i] == l]; q = np.ptp(V, 0)
                if abs(V[:, 0].mean()) < .15 and q[0] > .3 and q[2] > 1 and (best is None or q[2] > np.ptp(best, 0)[2]): best = V
        a_, b_ = best.min(0), best.max(0); a.canopy((a_ - [.12, .1, .12], b_ + [.12, .15, .12]), hinge or [0, a_[1] + .05, a_[2]], axis, cut=cut, tol=tol, **k); a.can = (a_, b_)
    def dip(a, f):
        """Nose sinks f(t) metres on its leg (main wheels stay): body pitch and the nose leg sliding up into it."""
        L = max(a.nose[2] - a.main[2], .1); d = a.fly(rot=lambda t: np.asarray(f(t)) * X * np.degrees(1 / L), about=a.main)
        for g in a.fold_nose: d[g] = dict(move=lambda t: np.asarray(f(t)) * Y)
        return d
    def clear(a, roll):
        """How far the craft has to rise so that nothing touches the ground at any bank up to `roll` degrees (gear left out)."""
        y0 = a.pts()[:, 1].min(); g = [b for b in a.bones if b.split('.')[0].rstrip('0123456789') in ('gear', 'wheel', 'steer', 'bogie')]; P = a.pts(a.less(a.sel(), a.on(*g)) if g else None); py = a.pivot('body')[1]; r = np.radians(np.linspace(0, roll, 9))[:, None]; q = ((P[:, 1] - py) * np.cos(r) - np.abs(P[:, 0]) * np.sin(r)).min(); return y0 - py - q
    # ---- clips
    def idle(a, name='Idle', dur=6., shake=.004, extra=None, glow=None, power=.35, **k):
        """Engines running on the ground: a fine tremble on the legs, surfaces hanging and trembling, a slow control nudge."""
        f = lambda t: noise(t, dur, shake * a.size / 15, 3, 9) + wave(t, dur / 2, shake * a.size / 12)
        d = a.merge(a.dip(f), a.hinge(**{'ail': (lambda t: noise(t, dur, .8, 1) , lambda t: noise(t, dur, .8, 2)), 'elev': lambda t: 1.5 + noise(t, dur, 1., 4), 'rud': lambda t: noise(t, dur, 1.2, 5)}), extra or {})
        a.play(name, dur, d, glow=glow, power=power, **k)
    def taxi(a, name='Taxi', v=5., steer=16., flap=12., lo=5.5, hi=8., extra=None, power=.5, bob=1., **k):
        """Rolling, weaving a little: the nose wheel leads, the body leans and yaws after it."""
        dur, v, D = a.pace(v, lo, hi); f = lambda t: (wave(t, dur / 3, .010, .1) + wave(t, dur / 5, .006, .4) + noise(t, dur, .006, 8, 8)) * bob * a.size / 15
        st = lambda t, p=0.: wave(t, dur, 1., p)
        d = a.merge(a.dip(f), a.roll(D), a.hinge(flap=flap, elev=lambda t: -2 + noise(t, dur, 1.2, 4), ail=(lambda t: st(t, -.1) * 4, lambda t: -st(t, -.1) * 4), rud=lambda t: st(t, .02) * 12), extra or {})
        b = d['body']; r0, m0 = b['rot'], b['move']; yaw = lambda t: st(t, -.06) * 2.2; about = np.array([a.main[0], 0, a.main[2]]); y = a.fly(rot=lambda t: r0(t) + yaw(t) * Y - st(t, -.1) * .35 * Z, about=a.main); b.update(y['body'])
        for g in a.gears:
            s = a.gears[g]['steer']
            if s: d[s] = dict(rot=lambda t: st(t) * steer * Y)
        a.play(name, dur, d, speed=v, power=power, **k)
    def path(a, K): return lambda t: at(t, K)
    def circuit(a, name='Take Off And Land', T=11., v=16., pitch=10., flap=22., up=None, extra=None, rollk=5., lift=(2.2, 5.), land=(7.4, 10.), gear=((3.4, 5.4), (6.0, 8.2)), sound='jet', canardk=1., power=(1., 1.8), about=None):
        """Rolls, lifts its nose, climbs, folds the gear, settles again, flares and puts the nose down."""
        H = up or a.H; a0, a1 = lift; b0, b1 = land; m = a.main if about is None else about
        P = [(0, 0), (a0 - .5, 0), (a0 + .4, -pitch), (a1 - .7, -pitch * .7), (a1 + .2, -1.5), (b0, -1), (b0 + .5, -.5), (b1 - .5, -pitch * .75), (b1 + .1, -pitch * .6), (b1 + .8, .35), (b1 + 1.0, 0)]
        h = [(0, 0), (a0, 0), (a1, H), (b0, H), (b1 - .55, H * .07), (b1, 0)]; R = lambda t: at(t, [(a1 - .8, 0), (a1, rollk), (a1 + .9, -rollk * .6), (b0 + .6, rollk * .3), (b1 - .7, 0)])
        d = a.fly(lambda t: at(t, h) * Y + at(t, [(0, 0), (a0, 0), (a1, H * .35), (b0, H * .2), (b1, 0)]) * Z, lambda t: at(t, P) * X + R(t) * Z, about=m)
        f = lambda t: at(t, [(0, flap * .6), (a0, flap * .6), (a1 - .4, flap * .6), (a1 + .3, 0), (b0 - .4, 0), (b0 + .5, flap), (b1 + .4, flap), (T, 0)]); e = lambda t: at(t, [(0, 0), (a0 - .9, 0), (a0 - .3, -16), (a0 + .5, -4), (a1, 2), (b0, 0), (b1 - .8, -6), (b1 - .2, -15), (b1 + .7, -3), (T, 0)])
        al = lambda t: at(t, [(a1 - 1.1, 0), (a1 - .6, 12), (a1 - .1, -3), (a1 + .5, -12), (a1 + 1, 2), (b0 + .2, 6), (b0 + .7, 0)])
        d = a.merge(d, a.hinge(flap=f, elev=e, ail=(lambda t: al(t), lambda t: -al(t)), canard=lambda t: -e(t) * canardk, rud=lambda t: at(t, [(a1 - 1, 0), (a1 - .3, 6), (a1 + .6, -5), (b0, 0)])), a.legs([(*gear[0], 'up'), (*gear[1], 'down')]), a.roll(lambda t: v * (np.minimum(t, a0 + 1.2) + np.maximum(t - b1 + .02, 0))), a.hinge(brake=[(0, 0), (b1 + .05, 0), (b1 + .4, 45), (T - .6, 45), (T, 0)]), extra or {})
        # the legs stretch as the weight comes off and squash at touch-down
        a.play(name, T, d, loop=False, speed=v, sound=sound, power=[(0, .6), (.6, power[1]), (a1, power[1]), (a1 + .6, power[0]), (b0, .7), (b1, .4), (T, .35)], glow=[(0, 1), (.6, 1.5), (a1, 1.5), (b0, 1), (T, 1)])
    def air(a, extra=None): return a.merge(a.legs([], up0=True) if a.gears else {}, extra or {})
    def bank(a, name='Bank Turn', dur=8., roll=38., v=30., extra=None, side=.05, power=None, ail=12., pull=4., rud=7., H=None, **k):
        """S-turn in the air: ailerons first, the wings follow, then the nose is pulled round; rudder in step."""
        H = max(H or a.H, a.clear(roll) + .075 * a.size); w = lambda t, p=0.: wave(t, dur, 1., p); sq = lambda t, p=0.: np.tanh(1.8 * w(t, p)) / np.tanh(1.8)
        d = a.fly(lambda t: H * Y + (sq(t, -.10) * side * a.size) * -X + (np.abs(sq(t, 0)) * -.02 * a.size) * Y, lambda t: sq(t) * roll * Z - (1.5 + pull * np.abs(sq(t, -.05))) * X - sq(t, -.08) * 9 * Y)
        d = a.merge(d, a.hinge(ail=(lambda t: w(t, .22) * ail, lambda t: -w(t, .22) * ail), elev=lambda t: -1.5 - 7 * np.abs(sq(t, .02)), rud=lambda t: -sq(t, .1) * rud, canard=lambda t: 2 + 7 * np.abs(sq(t, .02)), stab=(lambda t: w(t, .22) * ail * .5 - 5 * np.abs(sq(t, .02)), lambda t: -w(t, .22) * ail * .5 - 5 * np.abs(sq(t, .02)))), a.air(extra)); a.play(name, dur, d, speed=v, power=power if power is not None else 1.2, sound=k.pop('sound', 'whoosh'), soundAt=dur * .1, **k)
    def barrel(a, name='Barrel Roll', dur=6., t0=1., t1=4.2, v=36., rad=.06, extra=None, ail=16., H=None, dirn=1, power=1.5, **k):
        """One roll round a corkscrew: ailerons snap over, the nose lifts, the wings go round, a small overshoot, level again."""
        H = max(H or a.H, a.clear(110) + (.035 - rad * .3) * a.size); an = lambda t: at(t, [(0, 0), (t0, 0), (t1, 366 * dirn), (t1 + .5, 359 * dirn), (t1 + .9, 360 * dirn)]); r = rad * a.size
        d = a.fly(lambda t: H * Y + np.sin(np.radians(an(t))) * r * dirn * -X + (1 - np.cos(np.radians(an(t)))) * r * Y, lambda t: an(t) * Z - at(t, [(0, 1), (t0 - .5, 1), (t0 + .2, 7), (t1, 3), (t1 + 1, 1)]) * X)
        s = lambda t: at(t, [(0, 0), (t0 - .25, 0), (t0 + .1, ail), (t1 - .8, ail * .8), (t1 - .1, -ail * .5), (t1 + .5, 0)]) * dirn
        d = a.merge(d, a.hinge(ail=(lambda t: s(t), lambda t: -s(t)), stab=(lambda t: s(t) * .6, lambda t: -s(t) * .6), elev=lambda t: at(t, [(0, -1), (t0 - .4, -1), (t0, -9), (t1, -4), (t1 + .8, -1)]), rud=lambda t: at(t, [(0, 0), (t0, 0), (t0 + .5, -8 * dirn), (t1, 5 * dirn), (t1 + .8, 0)]), canard=lambda t: at(t, [(0, 1), (t0 - .4, 1), (t0, 10), (t1, 4), (t1 + .8, 1)])), a.air(extra)); a.play(name, dur, d, speed=v, power=power, sound=k.pop('sound', 'whoosh'), soundAt=t0, **k)
    def preflight(a, name='Preflight Check', T=9., canopy=34., extra=None, flap=30., rud=20., order=('ail', 'elev', 'rud', 'flap'), brake=45., **k):
        """The pilot works every control in turn; the canopy comes down first and opens again at the end."""
        d = a.hinge(ail=(lambda t: at(t, [(1.4, 0), (1.8, 18), (2.2, 18), (2.7, -18), (3.1, -18), (3.5, 0)]), lambda t: -at(t, [(1.4, 0), (1.8, 18), (2.2, 18), (2.7, -18), (3.1, -18), (3.5, 0)])), elev=[(3.2, 0), (3.6, -20), (4.0, -20), (4.5, 16), (4.8, 16), (5.2, 0)], stab=[(3.2, 0), (3.6, -14), (4.0, -14), (4.5, 10), (4.8, 10), (5.2, 0)], canard=[(3.3, 0), (3.7, 16), (4.1, 16), (4.6, -14), (4.9, -14), (5.3, 0)], rud=[(4.9, 0), (5.3, rud), (5.6, rud), (6.1, -rud), (6.4, -rud), (6.8, 0)], flap=[(5.8, 0), (7.0, flap), (7.7, flap), (8.8, 0)], brake=[(6.6, 0), (7.1, brake, 'back'), (7.7, brake), (8.3, 0)])
        if canopy: d = a.merge(d, a.hinge(canopy=[(0, 0), (.15, 0), (1.3, canopy, 'back'), (T - 1.6, canopy), (T - .25, 0), (T, 0)]))
        d = a.merge(d, a.dip(lambda t: noise(t, T, .003, 2, 7) * ramp(t, 0, .6) * (1 - ramp(t, T - .6, T))), extra or {}); a.play(name, T, d, loop=False, sound=k.pop('sound', 'servo'), soundAt=.15, **k)
    def geartest(a, name='Gear Cycle', T=8., H=.05, extra=None, **k):
        """Lifted a little: legs fold away one after the other, the doors shut, then all comes down again."""
        h = H * a.size; d = a.merge(a.fly(lambda t: at(t, [(0, 0), (.9, h), (T - .9, h), (T, 0)]) * Y), a.legs([(.8, 3.4, 'up'), (4.2, T - 1., 'down')]), extra or {}); a.play(name, T, d, loop=False, sound='servo', soundAt=.8, **k)
