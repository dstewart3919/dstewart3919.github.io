"""Crew compartments from the VIG system (src/vig/gen.cjs) inside the Lab's tanks, and a clip that opens the tank up to show them.
     NODE_PATH=... node src/vig/gen.cjs /tmp/vig tank ... && python3 src/vig/crew.py /tmp/vig <id> ... [--out dir]      then node src/reduce/finish.mjs <id>.js
What moves: the turret's own skin, gun and roof parts go on a new bone `turret.shell` (inside `turret`), so every old clip plays as before; the generator's basket, crew seats,
breech and racks sit on `turret` and turn with it. The hull roof over the crew is cut out along clean lines and becomes the bone `deck`. In "Crew Compartment" both are lifted off."""
import sys, os, json; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H_, os.path.join(H_, '..', 'vehicle')]
from place import *
from animate import pulse, ramp, wave, spin
BASE_M = '260f006'                       # the models before this pass, so that it can be run again
hex_ = lambda c: np.asarray(c, float)

class Fit:
    """one generated cabin being placed in one model"""
    def __init__(f, m, G, at, tag='Crew', dark=.5, tint=1., own=()):
        f.m, f.G, f.at, f.tag, f.dark, f.tint, f.own, f.lit, f.n = m, G, np.asarray(at, float), tag, dark, tint, dict(own), None, 0
    def look(f, slot):
        """material and colour for a slot of the generator: its own pictures when they carry something to see, else a plain colour"""
        m, G, t = f.m, f.G, f.tag
        if slot in f.own: r = f.own[slot]; return r(m) if callable(r) else r
        q = next(x for x in G.J['materials'] if x['name'] == slot); pbr = q['pbrMetallicRoughness']; b, n = G.pic(slot), G.pic(slot, 'normal')
        if slot in ('glow', 'lampc', 'lampw'): e = np.array(q.get('emissiveFactor', [1, 1, 1])); return m.lightmat(tuple(np.clip(e / max(e.max(), 1e-3), .02, 1)), 1.0), (1, 1, 1), False
        if slot == 'mirror': return m.newmat(t + ' mirror', .06, .8), (.5, .5, .5), False
        if slot in ('switches', 'tint'): return m.newmat(t + ' small parts', .55, 0.), 'own', False
        if slot == 'thread': return cloth(m, G, 'thread', t + ' thread', .7, mask=True, size=64), tuple(np.array(pbr['baseColorFactor'][:3])), True
        if slot == 'brass': return m.newmat(t + ' brass', .32, .8), (.42, .27, .09), False
        if slot in ('rubber', 'gloss'): return m.newmat(t + ' rubber' if slot == 'rubber' else t + ' gloss', .8 if slot == 'rubber' else .15, 0.), (.008, .008, .009), False
        rgb = lin(*(b[:, :, :3].reshape(-1, 3).mean(0)[::-1] / 255)); hi = float(np.mean(rgb)); metal = slot == 'metal'; rough = {'seat': .8, 'insert': .85, 'floor': .6, 'wall': .55, 'structure': .5, 'wheel': .8}.get(slot, .6)
        busy = b[:, :, :3].std((0, 1)).max() > 9 or n is not None and n[:, :, :3].std((0, 1)).max() > 9
        if metal: return m.newmat(t + ' steel', .34, .8), tuple(np.minimum(rgb, .42)), False
        k = f.tint * (.5 if hi > .4 else .75 if hi > .15 else 1.); k = min(k, .17) if slot.startswith('floor') and hi > .15 else k; key = next((s for s in f.seen if f.same(s, slot)), slot); f.seen.add(key)
        if busy: return cloth(m, G, key, t + ' ' + key, rough, tint=k, size=256), (1, 1, 1), True
        return m.newmat(t + ' paint %.2f' % rough, rough, 0.), tuple(rgb * k * (f.dark if hi < .12 else 1)), False
    seen = set()
    def same(f, a, b):
        """two slots with the same picture share one material"""
        A, B = f.G.pic(a), f.G.pic(b); return A is not None and B is not None and A.shape == B.shape and np.abs(A.astype(int) - B).mean() < 1
    def put(f, q, F, bone, P=None):
        if not len(F): return
        P = q['P'] if P is None else P; u = np.unique(F); r = np.zeros(len(P), int); r[u] = np.arange(len(u))
        if q['slot'] in ('screen', 'holo'): f.lit = True; mat, col, tex = f.screenmat(), (1, 1, 1), True
        else: mat, col, tex = f.look(q['slot'])
        col = q['C'][u] * f.dark if isinstance(col, str) else col; put_(f.m, bone, P[u] + f.at, q['N'][u], r[F], mat, col, q['uv'][u] if tex else None); f.n += len(F)
    def screens(f, path):
        """the lit displays: only the used corner of the generator's picture"""
        L = [q for q in f.G.parts if q['slot'] in ('screen', 'holo')]
        if not L: return
        im = cv2.flip(cv2.imread(path), 0); U = np.vstack([q['uv'] for q in L]); wh = np.array(im.shape[1::-1]); a, b = np.floor(U.min(0) * wh).astype(int), np.ceil(U.max(0) * wh).astype(int); a = np.maximum(a, 0); f.im = im[a[1]:b[1], a[0]:b[0]]
        if max(f.im.shape) > 1024: k = 1024 / max(f.im.shape); f.im = cv2.resize(f.im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
        for q in L: q['uv'] = (q['uv'] * wh - a) / (b - a)
    def screenmat(f): return screen(f.m, f.im)

def clip(q, F, field, keep=1):
    """cut triangles where field(points) = 0 and keep the side where it is > 0 (keep=1); new points go into q"""
    d = field(q['P']) * keep; s = d[F]; out = [F[(s >= 0).all(1)]]; H = F[(s.max(1) > 0) & (s.min(1) < 0)]
    if len(H):
        idx = {}; new = []; n = len(q['P'])
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in idx: idx[k] = n + len(new); u = d[k[0]] / (d[k[0]] - d[k[1]]); new.append((k[0], k[1], u))
            return idx[k]
        T = []
        for t in H:
            poly = []
            for i in range(3):
                a, b = t[i], t[(i + 1) % 3]
                if d[a] >= 0: poly.append(a)
                if d[a] * d[b] < 0: poly.append(mid(a, b))
            T += [[poly[0], poly[i], poly[i + 1]] for i in range(1, len(poly) - 1)]
        A = np.array(new); i, j, u = A[:, 0].astype(int), A[:, 1].astype(int), A[:, 2:]
        for k in ('P', 'N', 'uv', 'C'): q[k] = np.vstack([q[k], q[k][i] + (q[k][j] - q[k][i]) * u])
        q['N'] = unit(q['N']); out.append(np.array(T, int).reshape(-1, 3))
    return np.vstack(out)
def pieces(q):
    V, F = q['P'], q['F']; inv = np.unique(np.round(V, 4), axis=0, return_inverse=True)[1].ravel(); H = inv[F]; N = inv.max() + 1; return np.unique(connected_components(coo_matrix((np.ones(len(H) * 2), (np.r_[H[:, 0], H[:, 1]], np.r_[H[:, 1], H[:, 2]])), (N, N)))[1][H[:, 0]], return_inverse=True)[1].ravel()

def boxy(q, small=.004, most=1100):
    """switches: hundreds of tiny turned pieces on a console become little blocks of the same size, place and colour (a tenth of the triangles)"""
    L = pieces(q); V, N, C, F = [], [], [], []; T = q['P'][q['F']]; o = np.argsort(L); cut = np.r_[0, np.cumsum(np.bincount(L))]
    B = [((1, 0, 0), 1), ((1, 0, 0), -1), ((0, 1, 0), 1), ((0, 1, 0), -1), ((0, 0, 1), 1), ((0, 0, 1), -1)]
    K = [k for k in range(len(cut) - 1) if np.sort(np.ptp(T[o[cut[k]:cut[k + 1]]].reshape(-1, 3), 0))[1] >= small]; step = max(1, len(K) / most); K = [K[int(a * step)] for a in range(int(len(K) / step))]
    for k in K:
        t = o[cut[k]:cut[k + 1]]; P = T[t].reshape(-1, 3); lo, hi = P.min(0), P.max(0)
        c = q['C'][q['F'][t]].reshape(-1, 3).mean(0); m, h = (lo + hi) / 2, (hi - lo) / 2 * .92
        for (a, s) in B:
            n = np.array(a, float) * s; u = np.roll(n, 1); w = np.cross(n, u); j = len(V); V += [m + h * (n + i * u + e * w) for i, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; N += [n] * 4; C += [c] * 4; F += [[j, j + 1, j + 2], [j, j + 2, j + 3]]
    return dict(q, P=np.array(V), N=np.array(N), C=np.array(C), uv=np.zeros((len(V), 2)), F=np.array(F))

def reparent(m, kids, old, new):
    """hang bones under another parent; they stay where they are, in the rest pose and in every clip"""
    N = m.J['nodes']; a, b = m.node(old), m.node(new); Q = np.linalg.inv(m.W[b]) @ m.W[a]; assert np.abs(Q[:3, :3] - np.eye(3)).max() < 1e-4, 'parents are turned to each other'
    for k in kids:
        i = m.node(k); N[a]['children'].remove(i); N[b].setdefault('children', []).append(i); N[i]['translation'] = (np.array(N[i].get('translation', [0, 0, 0]), float) + Q[:3, 3]).tolist()
        for A in m.J['animations']:
            for c in A['channels']:
                if c['target'].get('node') == i and c['target']['path'] == 'translation': S_ = A['samplers'][c['sampler']]; S_['output'] = m._new(m._val(S_['output']) + Q[:3, 3])
    m.world()
def children(m, bone): return [m.J['nodes'][c]['name'] for c in m.J['nodes'][m.node(bone)].get('children', []) if m.J['nodes'][c].get('name') in m.bones]
def parent(m, bone): return m.J['nodes'][m.par[m.node(bone)]]['name']
def sel_tri(m, bones, test):
    """per piece of the model: which triangles belong to these bones and pass test(corner points n x 3 x 3, normals)"""
    ids = [m.bones.index(b) for b in bones if b in m.bones]; out = []
    for p in m.P:
        F = p['F']
        if not len(F): out.append(np.zeros(0, bool)); continue
        j = p['A']['JOINTS_0'][np.arange(len(p['A']['JOINTS_0'])), p['A']['WEIGHTS_0'].argmax(1)]; T = p['A']['POSITION'][F]; k = np.isin(j[F[:, 0]], ids); r = np.zeros(len(F), bool)
        if k.any(): g = np.cross(T[k][:, 1] - T[k][:, 0], T[k][:, 2] - T[k][:, 0]); r[k] = test(T[k], unit(g))
        out.append(r)
    return out
def drop(m, bones, test): S_ = sel_tri(m, bones, test); n = sum(int(k.sum()) for k in S_); [p.update(F=p['F'][~k]) for p, k in zip(m.P, S_) if len(k)]; m._lab(); return n
def to_bone(m, S_, bone):
    """these triangles (per piece) get points of their own on a bone"""
    b = m.bones.index(bone); n_ = 0
    for p, f in zip(m.P, S_):
        if not len(f) or not f.any(): continue
        u, F2 = np.unique(p['F'][f], return_inverse=True); n = len(p['A']['POSITION']); p['A'] = {a: np.vstack([x, x[u]]) for a, x in p['A'].items()}; F = p['F'].copy(); F[f] = F2.reshape(-1, 3) + n; p['F'] = F; J_, W_ = p['A']['JOINTS_0'].copy(), p['A']['WEIGHTS_0'].copy(); J_[n:] = 0; J_[n:, 0] = b; W_[n:] = 0; W_[n:, 0] = 1; p['A']['JOINTS_0'], p['A']['WEIGHTS_0'] = J_, W_; n_ += int(f.sum())
    m._lab(); return n_
def region(m, bones, lo, hi):
    """vertex selection for a cut: every triangle that touches the box"""
    out = []; ids = [m.bones.index(b) for b in bones if b in m.bones]
    for p in m.P:
        V, F = p['A']['POSITION'], p['F']; k = np.zeros(len(V), bool)
        if len(F): T = V[F]; j = p['A']['JOINTS_0'][np.arange(len(V)), p['A']['WEIGHTS_0'].argmax(1)]; h = ((T.max(1) > lo) & (T.min(1) < hi)).all(1) & np.isin(j[F[:, 0]], ids); k[np.unique(F[h])] = True
        out.append(k)
    return out
def cut_rect(m, bones, x, z0, z1, y0, y1=99):
    for pt, n in (([x, 0, 0], [1, 0, 0]), ([-x, 0, 0], [1, 0, 0]), ([0, 0, z0], [0, 0, 1]), ([0, 0, z1], [0, 0, 1])): m.slice(pt, n, region(m, bones, np.array([-x - .001, y0, z1 - .001]), np.array([x + .001, y1, z0 + .001])))
def cut_round(m, bones, c, r, y0, y1, k=12):
    """open a round (k-sided) hole through skins between y0 and y1; gives back the corner points"""
    a = (np.arange(k) + .5) * 2 * np.pi / k
    for q in a[:]: d = np.array([np.cos(q), 0, np.sin(q)]); m.slice(np.array(c) + d * r, d, region(m, bones, np.array([c[0] - r * 1.05, y0, c[2] - r * 1.05]), np.array([c[0] + r * 1.05, y1, c[2] + r * 1.05])))
    D = np.stack([np.cos(a), np.sin(a)], 1)
    return drop(m, bones, lambda T, g: ((((T[:, :, [0, 2]].mean(1) - np.array([c[0], c[2]])) @ D.T) < r).all(1)) & (T[:, :, 1].mean(1) > y0) & (T[:, :, 1].mean(1) < y1) & (np.abs(g[:, 1]) > .3))

def tank(i, d, C):
    import armour; G = Glb(os.path.join(d, i + '.glb')); m = armour.dress(i, G) if i in armour.LOOK else Anim(i, base=BASE_M); p = C['place']; Z = p['pivot']; R = p['ring']; w = C['design']['vol']['st'][2][3]; at = np.array([0, p['floor'], Z - G.piv['Turret'][2]]); dk = np.array(p['deck'])[::-1]
    deck = lambda z: np.interp(z, dk[:, 0], dk[:, 1]); hb = [b for b in ('body', 'hull', 'root') if b in m.bones]; par = parent(m, 'turret'); st = [b for b in m.bones if b not in hb]
    # ---- turret: skin and everything on it on a bone of its own
    pv = m.pivot('turret'); kids = children(m, 'turret'); m.bone('turret.shell', 'turret', pv); reparent(m, kids, 'turret', 'turret.shell'); m.rig(m.sel(bone='turret'), 'turret.shell')
    n = drop(m, ['turret.shell'], lambda T, g: (np.hypot(T[:, :, 0], T[:, :, 2] - Z).max(1) < R + .12) & (T[:, :, 1].max(1) < p.get('under', pv[1] + .1)) & (np.abs(g[:, 1]) > .6)); print(i, 'turret floor off:', n)
    # ---- the hull roof over the crew
    z0, z1, x = p.get('cut0', p['front'] - .12), Z - R - .06, min(R + .02, w); f = lambda q: deck(q)
    cut_rect(m, hb, x, z0, z1, p['floor'] + .06); S_ = sel_tri(m, hb, lambda T, g: (np.abs(T[:, :, 0]).max(1) < x + .002) & (T[:, :, 2].max(1) < z0 + .002) & (T[:, :, 2].min(1) > z1 - .002) & (T[:, :, 1].mean(1) > deck(T[:, :, 2].mean(1)) - .10))
    zc = (z0 + z1) / 2; m.bone('deck', par, [-x - .01, float(deck(z1)), zc]); [reparent(m, [b], par, 'deck') for b in p.get('ondeck', [])]; print('  deck plate:', to_bone(m, S_, 'deck'), 'triangles')
    print('  old skins inside:', drop(m, hb, lambda T, g: (np.abs(T[:, :, 0]).max(1) < x + .002) & (T[:, :, 2].max(1) < z0 + .002) & (T[:, :, 2].min(1) > z1 - .002) & (T[:, :, 1].mean(1) > p['floor'] + .06) & (T[:, :, 1].mean(1) <= deck(T[:, :, 2].mean(1)) + .02)))
    # skin height along the cut, seen from above, for the rim and the plate's underside
    top = m.sel(bone=hb + ['deck']); zs = np.linspace(z0, z1, 15); hy = []
    for zz in zs: h = [m.ray([s * (x + .015), 9, zz], [0, -1, 0], m.sel(bone=hb)) for s in (1, -1)]; hy.append(min([float(q[1]) for q in h if q is not None and abs(q[1] - deck(zz)) < .35] or [float(deck(zz))]))
    hy = np.minimum(np.array(hy), np.interp(zs, dk[:, 0], dk[:, 1]) + .12); EDGE = dict(color=p.get('edge', (.10, .10, .095)), rough=.5, metal=.6, wear=0)
    def ring(off, down, wide, bone, y=hy):
        V, F = [], []; P = [(1, k) for k in range(len(zs))] + [(-1, k) for k in reversed(range(len(zs)))]
        for s, k in P:
            zz = zs[k]; ez = 0 if 0 < k < len(zs) - 1 else (1 if k == 0 else -1); o, q = np.array([s * (x + off), 0, zz + ez * off]), np.array([s * (x + off - wide), 0, zz + ez * (off - wide)])
            V += [o + [0, y[k], 0], q + [0, y[k], 0], q + [0, y[k] - down, 0], o + [0, y[k] - down, 0]]
        n = len(P)
        for a in range(n):
            b = (a + 1) % n
            for e in range(4): u, v = a * 4 + e, a * 4 + (e + 1) % 4; s, t = b * 4 + e, b * 4 + (e + 1) % 4; F += [[u, v, t], [u, t, s]]
        V = np.array(V); F = np.array(F); T = V[F[2::8]]; g = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); c = T.mean(1); F = F[:, ::-1] if (g * (np.array([0, c[:, 1].mean(), zc]) - c) * [1, 0, 1]).sum() < 0 else F; m.add(V, F, bone=bone, **EDGE)
    ring(.004, .10, .05, par, hy - .006); ring(-.052, .06, .05, 'deck', hy - .012)
    xs = np.linspace(-x + .05, x - .05, 5); V = np.array([[a, y - p.get('sink', .06), b] for b, y in zip(np.clip(zs, z1 + .05, z0 - .05), hy) for a in xs]); F = np.array([[r * 5 + c, r * 5 + c + 1, r * 5 + c + 6, r * 5 + c, r * 5 + c + 6, r * 5 + c + 5] for r in range(14) for c in range(4)]).reshape(-1, 3); g = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]]); m.add(V, F if g[1] < 0 else F[:, ::-1], bone='deck', color=p.get('lining', (.13, .135, .13)), rough=.55, metal=0., wear=.1)
    print('  under the lining:', drop(m, ['deck'], lambda T, g: (T[:, :, 1].max(1) < np.interp(T[:, :, 2].mean(1), zs, hy) - .03) & (np.abs(g[:, 1]) < .5)))
    for zz in np.linspace(z1 + .35, z0 - .35, 5): m.box([0, float(np.interp(zz, zs, hy)) - .015 - p.get('sink', .06), zz], [2 * x - .16, .03, .05], bone='deck', color=p.get('lining', (.13, .135, .13)), rough=.55, metal=0., wear=.1)      # stiffeners
    # ---- the generator's parts
    D = Fit(m, G, at, tag='Crew', **p.get('look', {})); D.seen = set(); D.screens(os.path.join(d, i + '-screens.png')); m.bone('breech', 'turret', G.piv['Breech'] + at); m.bone('breech.block', 'breech', G.piv['Breech_block'] + at)
    skip = 0; roofz = Z + R
    ts = m.sel(bone='turret.shell')
    for q in G.parts:
        ch, part, slot, F = q['node'], q['node'][-1], q['slot'], q['F']
        if any(c.startswith(('Hatch_', 'Visor')) for c in ch): continue
        if 'Turret' in ch: D.put(q, F, 'breech.block' if 'Breech_block' in ch else 'breech' if 'Breech' in ch else 'turret'); continue
        if part == 'Cabin_T':
            if slot in ('wall', 'liner'): continue
            L = pieces(q); c = np.array([q['P'][F[L == k]].reshape(-1, 3)[:, 2].mean() + at[2] for k in range(L.max() + 1)]); on = c[L] < Z + R
            D.put(q, F[~on], 'deck')
            # what hangs under the turret roof: down or up to the real roof
            D.put(q, F[on], 'turret.shell'); continue
        if part in ('Cabin_L', 'Cabin_R', 'Cabin_F', 'Cabin_K', 'Cabin_B'):
            if slot == 'rubber' and part != 'Cabin_B' or slot == 'rubber':
                L = pieces(q); bad = [k for k in range(L.max() + 1) if np.ptp(q['P'][F[L == k]].reshape(-1, 3)[:, 0]) > .5 and np.ptp(q['P'][F[L == k]].reshape(-1, 3)[:, 1]) < 1.5 and np.ptp(q['P'][F[L == k]].reshape(-1, 3)[:, 2]) > .3]; F = F[~np.isin(L, bad)]
            F = clip(q, F, lambda P: deck(P[:, 2] + at[2]) - .045 - (P[:, 1] + at[1]))
        D.put(q, F, par)
    m._lab(); print('  compartment:', D.n, 'triangles')
    # ---- holes under the hatches that open
    for h in p.get('hatches', []):
        lo, hi = m.bounds(m.sel(bone=h['bone'])); c = (lo + hi) / 2; r = h.get('r', min(hi[0] - lo[0], hi[2] - lo[2]) / 2 * .82); on = 'turret.shell' if h.get('on', 1) else 'deck'; k = cut_round(m, [on], c, r, lo[1] - h.get('deep', .4), lo[1] + h.get('lift', .05)); a = np.linspace(0, 2 * np.pi, 25); C_ = lambda rr, y: np.stack([c[0] + rr * np.cos(a), np.full(25, y), c[2] + rr * np.sin(a)], 1)
        V = np.vstack([C_(r + .005, lo[1] - .004), C_(r + .005, lo[1] - .16)]); F = [[j, j + 1, 25 + j] for j in range(24)] + [[j + 1, 26 + j, 25 + j] for j in range(24)]; F = np.array(F); g = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]]); F = F[:, ::-1] if g @ (c - V[F[0, 0]]) < 0 else F; m.add(V, F, bone=on, color=(.35, .36, .34), rough=.5, metal=.3, wear=0); print('  hatch', h['bone'], 'hole', k, 'triangles')
    # ---- the clip
    T = 12.; go = lambda t: pulse(t, .4, 11.6, 2.2, 2.2)[:, 0] if np.ndim(pulse(t, .4, 11.6, 2.2, 2.2)) > 1 else pulse(t, .4, 11.6, 2.2, 2.2); go2 = lambda t: np.ravel(pulse(t, 1.2, 10.8, 2., 2.)); L_ = p.get('lift', [2.5, -2.4]); v = lambda *a: np.stack(np.broadcast_arrays(*a), 1).astype(float)
    tr = {'turret.shell': dict(move=lambda t: v(0 * t, np.ravel(go(t)) * L_[0], np.ravel(ramp(t, 1.2, 3.)) * (1 - np.ravel(ramp(t, 9., 10.8))) * L_[1])), 'deck': dict(rot=lambda t: v(0 * t, 0 * t, go2(t) * 122)),
          'turret': dict(rot=lambda t: v(0 * t, 38 * np.sin(np.clip((t - 4.8) / 3.4, 0, 1) * 2 * np.pi), 0 * t)), 'breech': dict(move=lambda t: v(0 * t, 0 * t, -.22 * np.ravel(pulse(t, 4., 4.7, .08, .5)))), 'breech.block': dict(move=lambda t: v(0 * t, -.15 * np.ravel(pulse(t, 4.1, 7.6, .15, .3)), 0 * t))}
    m.play('Crew Compartment', T, tr); return m
def heli(i, d, C):
    """attack helicopter: the painted canopy is cut away, a framed glass one with two doors is built on measured lines, and a two-seat cockpit sits under it"""
    m = Anim(i, base=BASE_M); G = Glb(os.path.join(d, i + '.glb')); p = C['place']; K = np.array(p['canopy'], float); K = K[K[:, 0].argsort()]; zr, zf = K[0, 0], K[-1, 0]; at = np.array([0, p['floor'], p['front'] - C['design']['vol']['L'] / 2]); at_ = lambda c: (lambda z: np.interp(z, K[:, 0], K[:, c]))
    ys, xs, yt, xt, yr = (at_(c) for c in range(1, 6)); k = np.polyfit(K[:, 0], K[:, 1], 1); nr = unit([0, 1, -k[0]]); p0 = np.array([0, k[1], 0.]); big = np.array([[-.95, k[1] + k[0] * z - .1, z] for z in (zr, zf)]); lo, hi = np.array([-.95, big[:, 1].min(), zr - .002]), np.array([.95, 9, zf + .002])
    im = m.image('base', next(q['mat'] for q in m.P if m.J['materials'][q['mat']]['name'] == 'Airframe'))
    for pt, n in ((p0, nr), ([0, 0, zr], [0, 0, 1]), ([0, 0, zf], [0, 0, 1])): m.slice(pt, n, region(m, ['body'], lo, hi))
    n = drop(m, ['body'], lambda T, g: (T[:, :, 2].min(1) > zr - .002) & (T[:, :, 2].max(1) < zf + .002) & (((T.mean(1) - p0) @ nr) > 0) & (np.abs(T[:, :, 0]).max(1) < .95) & (T[:, :, 1].max(1) < yr(T[:, :, 2].mean(1)) + .45)); print(i, 'painted canopy off:', n)
    # everything of the airframe that would run through the pit
    v = C['design']['vol']; st = np.array(v['st']); zz = p['front'] - st[:, 0] * v['L']; O = zz.argsort(); wide = lambda z: np.interp(z, zz[O], st[O, 4]) - .02; flo = lambda z: np.interp(z, zz[O], st[O, 1]) + p['floor']; n = drop(m, ['body'], lambda T, g: ((np.abs(T[:, :, 0]) < wide(T[:, :, 2])) & (T[:, :, 1] > flo(T[:, :, 2]) + .04) & (T[:, :, 1] < ys(T[:, :, 2]) + .05) & (T[:, :, 2] > zr) & (T[:, :, 2] < zf)).any(1)); print('  old skin in the pit:', n)
    FR = dict(color=p.get('frame', (.085, .078, .066)), rough=.55, metal=.15, wear=0); GL = dict(mat=m.glassmat('car.windscreen', name='Canopy glass', tint=(.60, .67, .62), alpha=.05, coat=(.02, .03, .035), rough=.02), color=(1, 1, 1), wear=0); next(q for q in m.J['materials'] if q['name'] == 'Canopy glass')['extras']['glass'].update(ior=1.25)
    dr = [sorted(x) for x in p['doors']]; piv = {}
    for j, (a, b) in enumerate(dr): c = (a + b) / 2; piv[j] = m.bone('door.%d' % (j + 1), 'body', [float(xt(c)), float(yt(c)), c])
    def bar(P, r, bone='body', flat=1.): m.tube(P, r, segs=8, bone=bone, **FR)
    def pane(A, B, bone='body', bulge=.012):
        """glass between two edge lines (n x 3 each), slightly bowed out"""
        A, B = np.asarray(A, float), np.asarray(B, float); u = np.linspace(0, 1, 5)[:, None, None]; Q = A * (1 - u) + B * u; n_ = unit(np.cross(A[-1] - A[0], B.mean(0) - A.mean(0))); n_ = n_ if n_ @ (Q.mean((0, 1)) - [0, ys(np.clip(Q[..., 2].mean(), zr, zf)) - .3, Q[..., 2].mean()]) > 0 else -n_; w = np.sin(np.pi * u) * np.sin(np.pi * np.linspace(0, 1, len(A)))[None, :, None]; Q = Q + n_ * bulge * w; r, c = Q.shape[:2]; V = Q.reshape(-1, 3); F = np.array([[a * c + b, a * c + b + 1, (a + 1) * c + b, a * c + b + 1, (a + 1) * c + b + 1, (a + 1) * c + b] for a in range(r - 1) for b in range(c - 1)]).reshape(-1, 3); g = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]]); m.add(V, F if g @ n_ > 0 else F[:, ::-1], bone=bone, **GL)
    sill = lambda z, s, o=0: np.stack([s * (xs(z) + o), ys(z), z + 0 * z], -1); shd = lambda z, s, o=0: np.stack([s * (xt(z) + o), yt(z), z + 0 * z], -1); top = lambda z, x: np.stack([x + 0 * z, np.where(np.abs(x) > .3, yt(z), yr(z)), z + 0 * z], -1); ln = lambda a, b, n=9: np.linspace(a, b, n)
    zw = dr[0][1]                                     # the windscreen ends here, the front door begins
    for s in (1, -1): bar(sill(ln(zr - .02, zf, 14), s), .034); bar(shd(ln(zr - .02, zf, 14), s), .026)
    bar(np.array([sill(np.array(zf), s) for s in (1, -1)]), .034); bar(np.array([shd(np.array(zf), 1), [0, float(yr(zf)), zf], shd(np.array(zf), -1)]), .026); [bar(np.array([sill(np.array(zf), s), shd(np.array(zf), s)]), .028) for s in (1, -1)]
    for z in sorted({zw, *[x for q in dr for x in q]} | {zr}): z = float(z); bar(np.array([sill(np.array(z), 1), shd(np.array(z), 1), [xt(z) * .5, yr(z) - .015, z], [0, float(yr(z)), z], [-xt(z) * .5, yr(z) - .015, z], shd(np.array(z), -1), sill(np.array(z), -1)]), .03 if z != zr else .04)
    cross = lambda z, k=5: np.array([[x, float(yr(z)) - (float(yr(z)) - float(yt(z))) * abs(x / float(xt(z))) ** 2.2, z] for x in np.linspace(-float(xt(z)), float(xt(z)), k)])
    Z = [zf, zw] + [q[0] for q in dr]
    for a, b in zip(Z, Z[1:]): z = ln(a, b, 6); [pane(cross(z[h]), cross(z[h + 1]), bulge=0) for h in range(5)]                                    # windscreen and roof panes, curved
    for s in (1, -1): z = ln(zw + .02, zf - .02); pane(sill(z, s), shd(z, s), bulge=.004)      # beside the windscreen
    pane(np.array([sill(np.array(zf), s) for s in (1, -1)]), np.array([shd(np.array(zf), s) for s in (1, -1)]), bulge=.004)
    for j, (a, b) in enumerate(dr):
        z = ln(a + .035, b - .035); pane(sill(z, -1), shd(z, -1), bulge=.02); B = 'door.%d' % (j + 1); e = .012; pane(sill(z, 1, e), shd(z, 1, e), B, .02)
        L = np.vstack([sill(z, 1, e) + [0, .045, 0], shd(z, 1, e)[::-1] - [0, .03, 0], (sill(z, 1, e) + [0, .045, 0])[:1]]); bar(L, .020, B); c = sill(np.array((a * .8 + b * .2)), 1, .035) + [0, .06, 0]; m.box(c, [.02, .03, .12], bone=B, **FR)      # door frame and handle
        for q in (a + .16, b - .16): m.cyl(shd(np.array(q - .05), 1, .022), shd(np.array(q + .05), 1, .022), .016, bone='body', segs=10, **FR)          # hinges
    # collar where the new frame meets the old skin
    for s in (1, -1): z = ln(zr - .05, zf + .03, 14); L = sill(z, s, .03) - [0, .035, 0]; bar(L, .03)
    # ---- the pit
    D = Fit(m, G, at, tag='Pit'); D.seen = set(); D.screens(os.path.join(d, i + '-screens.png')); field = lambda P: ys(np.clip(P[:, 2] + at[2], zr, zf)) - .02 - (P[:, 1] + at[1])
    for q in G.parts:
        part, slot, F = q['node'][-1], q['slot'], q['F']
        if slot in ('glass2', 'pillar', 'liner') or any(c.startswith(('Canopy', 'Visor')) for c in q['node']) or part in ('Cabin_T', 'Cabin_F') and slot in ('glass', 'rubber', 'metal', 'structure'): continue
        if slot == 'glass': D.put(dict(q, slot='gloss'), F[:0], 'body'); continue
        if slot == 'holo': continue
        if slot == 'switches': q = boxy(q); F = q['F']
        elif part == 'Cabin_B' and slot in ('metal', 'hard'):      # screws, guards and collars: the tiny ones as blocks, the big ones as they are
            L = pieces(q); ext = np.array([np.ptp(q['P'][F[L == a]].reshape(-1, 3), 0).max() for a in range(L.max() + 1)]); tiny = ext[L] < .035; D.put(q, F[~tiny], 'body'); q = boxy(dict(q, F=F[tiny]), .005, 350); F = q['F']
        if part in ('Cabin_L', 'Cabin_R', 'Cabin_K', 'Cabin_F'): F = clip(q, F, field) if part != 'Cabin_K' else clip(q, F, lambda P: yr(np.clip(P[:, 2] + at[2], zr, zf)) - .05 - (P[:, 1] + at[1]) - np.maximum(np.abs(P[:, 0]) - .3, 0) * 1.1)
        D.put(q, F, 'body')
    m._lab(); print('  cockpit:', D.n, 'triangles')
    T = 8.; go = lambda t, a, b: np.ravel(pulse(t, a, b, 1.1, 1.1)); v3 = lambda *a: np.stack(np.broadcast_arrays(*a), 1).astype(float); m.play('Cockpit Doors', T, {**({'rotor': dict(rot=lambda t: v3(0 * t, 0 * t + p['rotor'], 0 * t))} if 'rotor' in p else {}), **{'door.%d' % (j + 1): dict(rot=lambda t, j=j: v3(0 * t, 0 * t, 78 * go(t, .3 + .5 * j, 7.1 + .4 * j))) for j in range(len(dr))}}); return m
def boat(i, d, C):
    """patrol boat: the crude old cabin fittings and the deck sheet through the cabin go, a full-height wheelhouse goes in, and the roof lifts off in the clip Wheelhouse Tour"""
    import armour; G = Glb(os.path.join(d, i + '.glb')); m = armour.boat(i, G) if i in armour.BOATS else Anim(i, base=BASE_M); p = C['place']; at = np.array([0, p['floor'], p['front'] - C['design']['vol']['L'] / 2]); hb = [b for b in ('body', 'hull', 'root') if b in m.bones]; par = hb[0]
    w0, w1, zr, zf, yc = p['room']; yw = p['walls']; glass = [k for k, q in enumerate(m.J['materials']) if str(q['name']).startswith(('MAT_V02', 'Cabin glass'))]; old = 0
    w1 = np.atleast_2d(w1 if isinstance(w1, list) else [[0., w1]]); ws = lambda z: np.interp(z, w1[:, 0], w1[:, 1]); wq = np.atleast_2d(w0 if isinstance(w0, list) else [[0., w0]]); wl = lambda z: np.interp(z, wq[:, 0], wq[:, 1]); w0 = wq[:, 1].max(); yt = np.atleast_2d(yc if isinstance(yc, list) else [[0., yc]]); top = lambda z: np.interp(z, yt[:, 0], yt[:, 1]); yc = yt[:, 1].max(); yl = p.get('ledge', yw)      # below the ledge the room is as wide as the lower house, above it as the upper one
    cut_rect(m, hb, w0, zf, zr, p['floor'] + .02, yl); cut_rect(m, hb, w1[:, 1].max(), zf, zr, p['floor'] + .02, yc); m.slice([0, yl, 0], [0, 1, 0], region(m, hb, np.array([-w0, yl - .3, zr]), np.array([w0, yl + .3, zf])))
    S_ = sel_tri(m, hb, lambda T, g: ((np.abs(T[:, :, 0]) < np.where(T[:, :, 1].mean(1, keepdims=True) < yl, wl(T[:, :, 2]), ws(T[:, :, 2])) + .002) & (T[:, :, 2] < zf + .002) & (T[:, :, 2] > zr - .002) & (T[:, :, 1] > p['floor'] + .02) & (T[:, :, 1] < top(T[:, :, 2]))).all(1))
    for q, k in zip(m.P, S_):
        if len(k) and q['mat'] not in glass: q['F'] = q['F'][~k]; old += int(k.sum())
    m._lab()
    print(i, 'old cabin off:', old)
    L = [q['mat'] for q in m.P]
    for k in glass: g = m.J['materials'][k].setdefault('extras', {}).get('glass'); g and g.update(ior=1.25)
    # ---- doors in the side walls get real openings
    holes = []
    for b in p.get('doors', []):
        lo, hi = m.bounds(m.sel(bone=b)); e = .03; s = 1 if lo[0] > 0 else -1; bx = (min(abs(lo[0]), abs(hi[0])) - .30, max(abs(lo[0]), abs(hi[0])) + .02); A = np.array([bx[0] if s > 0 else -bx[1], lo[1] + e, lo[2] + e]); B = np.array([bx[1] if s > 0 else -bx[0], hi[1] - e, hi[2] - e])
        for ax in (1, 2):
            for v in (A[ax], B[ax]): n = np.eye(3)[ax]; m.slice(n * v, n, region(m, hb, A, B))
        print('  doorway', b, drop(m, hb, lambda T, g: ((T.min(1) > A - .002) & (T.max(1) < B + .002)).all(1))); holes.append((s, A, B))
    # ---- the roof comes off
    r = p['roof']; lo, hi = np.array([-r['w'], r['y'], r['z'][0]]), np.array([r['w'], 99, r['z'][1]]); allb = [b for b in m.bones if b not in hb]; hang = [b for b in children(m, par) if (m.pivot(b) > lo - [0, .05, 0]).all() and (m.pivot(b) < hi).all()]
    m.slice([0, r['y'], 0], [0, 1, 0], region(m, hb, lo - [0, .5, 0], hi)); m.bone('roof', par, m.pivot(par)); n = to_bone(m, sel_tri(m, hb, lambda T, g: ((T.mean(1) > lo) & (T.mean(1) < hi)).all(1) & (T[:, :, 1].min(1) > r['y'] - .002)), 'roof'); [reparent(m, [b], par, 'roof') for b in hang]; print('  roof:', n, 'triangles, with', hang)
    # ---- the wheelhouse
    D = Fit(m, G, at, tag='Cabin'); D.seen = set(); D.screens(os.path.join(d, i + '-screens.png')); m.bone('helm', par, G.piv['Steering_wheel'] + at); ax = G.rot['Steering_wheel'][:, 2]
    X = lambda P: P + at
    for q in G.parts:
        part, slot, F = q['node'][-1], q['slot'], q['F']
        if slot in ('glass', 'glass2', 'liner', 'holo', 'lampc') or part == 'Cabin_T' or part.startswith('Visor'): continue
        if slot == 'switches': q = boxy(q, most=500); F = q['F']
        if part in ('Cabin_L', 'Cabin_R', 'Cabin_F'): F = clip(q, F, lambda P: yw - .02 - X(P)[:, 1])
        else: F = clip(q, F, lambda P: top(X(P)[:, 2]) - .04 - X(P)[:, 1])
        if part in ('Cabin_L', 'Cabin_R'):
            for s, A, B in holes:
                if (part == 'Cabin_L') != (s > 0): continue
                f0, f1 = clip(q, F, lambda P: X(P)[:, 2] - B[2]), clip(q, F, lambda P: A[2] - X(P)[:, 2]); mid = clip(q, clip(q, F, lambda P: B[2] - X(P)[:, 2]), lambda P: X(P)[:, 2] - A[2]); F = np.vstack([f0, f1, clip(q, mid, lambda P: X(P)[:, 1] - B[1]), clip(q, mid, lambda P: A[1] - X(P)[:, 1])])
        if 'side' in p and len(F): sd = np.array(p['side']); Y = X(q['P'][F].reshape(-1, 3)).reshape(-1, 3, 3); F = F[(np.abs(Y[:, :, 0]) < np.interp(Y[:, :, 2], sd[:, 0], sd[:, 1])).all(1)]
        D.put(q, F, 'helm' if 'Steering_wheel' in q['node'] else par)
    m._lab(); print('  wheelhouse:', D.n, 'triangles')
    T = 10.; v3 = lambda *a: np.stack(np.broadcast_arrays(*a), 1).astype(float); up = lambda t: np.ravel(pulse(t, .4, 9.6, 2., 2.)); m.play('Wheelhouse Tour', T, {'roof': dict(move=lambda t: v3(0 * t, up(t) * r.get('lift', 1.8), up(t) * r.get('back', -.9))), 'helm': dict(rot=spin(lambda t: .32 * np.sin(np.clip((t - 3) / 4.2, 0, 1) * 2 * np.pi), ax))}); return m
if __name__ == '__main__':
    d = sys.argv[1]; out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(H_, '..', '..'); C = json.load(open(os.path.join(H_, 'cabins.json'))); ids = [a for a in sys.argv[2:] if a in C and a != out]
    for i in ids: {'tank': tank, 'trainer': heli, 'boat': boat}[C[i]['design']['kind']](i, d, C[i]).save(out)
