"""Shared glass and light helpers for the ship group (v085..v100, v048, v049, v060). Not a pass itself.

    from _ships_lib import *
    s = Ship('v085_...')          # Model at GLASSBASE; s.m is the model. New parts are collected and added in one go by s.done()
    s.windows([...])              # deck rows of small lit and dark panes on flat, near-vertical plates, one mesh per light
    s.bridge(...)                 # swaps a tower tier for a glazed gallery with a lit room behind it
    s.engines()                   # stator, hot ring and plug in every bell instead of one flat disc
    s.flood([...])                # belly lamps, and the plates near them lit in their own colours
    s.navs(...), s.lamp(...), s.beacons()
Depth maps (one per view axis) do what ray() does, for thousands of points at once: `s.hit(axis, a, b)`."""
import sys, copy; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review'); sys.path.insert(0, '/home/claude/rig-motion-lab/src/review/passes')
from sculpt import *
A = np.array
AX = {'+x': (0, 1, 2, 1), '-x': (0, -1, 2, 1), '+y': (1, 1, 0, 2), '-y': (1, -1, 0, 2), '+z': (2, 1, 0, 1), '-z': (2, -1, 0, 1)}   # depth axis, sign, map axes
WARM = (1., .77, .55); RED = (1., .05, .03); GREEN = (.05, 1., .22); WHITE = (.9, .95, 1.)
DARK = (.03, .031, .035)

class Ship:
    def __init__(g, mid, res=.08):
        g.m = Model(mid, base=GLASSBASE); g.res = res; g.snap = 256 if res >= .06 else 2048; g.maps = {}; g.q = {}; g.rs = np.random.RandomState(int(re.search(r'\d+', mid)[0])); g.m._put = g._collect; g.t0 = sum(len(p['F']) for p in g.m.P); g.n = {}
    # ---- collecting
    def _collect(g, V, F, mirror, kw):
        kw = dict(kw); c = kw.pop('color', (1, 1, 1)); wear = kw.pop('wear', .25); bone = kw.pop('bone', None); V = np.asarray(V, float); F = np.asarray(F, np.int64); C = np.broadcast_to(np.asarray(c, float), (len(V), 3)).copy()
        if wear: C *= (1 + g.rs.uniform(-.3, .3) * wear)
        for s in ((1, -1) if mirror else (1,)):
            b = bone if s > 0 or not bone else bone.replace('.L', '.\0').replace('.R', '.L').replace('.\0', '.R'); k = (b, tuple(sorted((a, tuple(x) if isinstance(x, (list, tuple)) else x) for a, x in kw.items()))); q = g.q.setdefault(k, dict(V=[], F=[], C=[], n=0)); q['V'].append(V * [s, 1, 1]); q['F'].append((F if s > 0 else F[:, ::-1]) + q['n']); q['C'].append(C); q['n'] += len(V)
    def quads(g, Q, mirror=False, **kw):
        """n x 4 x 3 corners, counter-clockwise from outside: two triangles each."""
        Q = np.asarray(Q, float).reshape(-1, 4, 3); n = len(Q)
        if n: i = np.arange(n)[:, None] * 4; g._collect(Q.reshape(-1, 3), np.vstack([i + [0, 1, 2], i + [0, 2, 3]]), mirror, dict(dict(wear=0), **kw))
    def bar(g, c, size, rot=None, **kw):
        """Plain box, 12 triangles."""
        h = A(size, float) / 2; R = np.eye(3) if rot is None else rot; Q = []
        for a in range(3):
            for s in (1, -1): n, u, v = np.zeros(3), np.zeros(3), np.zeros(3); n[a] = s * h[a]; u[(a + 1) % 3] = h[(a + 1) % 3]; v[(a + 2) % 3] = s * h[(a + 2) % 3]; Q.append([n - u - v, n + u - v, n + u + v, n - u + v])
        g.quads(A(Q) @ A(R).T + A(c, float), **kw)
    def done(g, limit=8000, pack=True):
        m = g.m; del m._put
        for (b, kw), q in g.q.items(): m.add(np.vstack(q['V']), np.vstack(q['F']), bone=b, color=np.vstack(q['C']), wear=0, **dict(kw))
        t = sum(len(p['F']) for p in m.P); g.runs(); print(m.id, 'triangles %d -> %d (%+d)' % (g.t0, t, t - g.t0), 'OVER' if t - g.t0 > limit else 'ok', g.n); m.save()
        if pack: g.pack()
        a = int(subprocess.run(['git', '-C', REPO, 'cat-file', '-s', f'{GLASSBASE}:{m.src}'], capture_output=True).stdout); b = os.path.getsize(os.path.join(REPO, m.src)); print('  file %.2f -> %.2f MB (%+.0f %%)' % (a / 1e6, b / 1e6, 100 * b / a - 100), 'OVER' if b > a * 1.2 else 'ok')
    def runs(g, ch=1250):
        """One primitive per material, quads cut into equal runs: their index, joint and weight lists are then the same bytes and pack() stores them once."""
        m = g.m; m._compact(); by = {}
        for p in m.P: p['A']['POSITION'] = np.round(p['A']['POSITION'] * g.snap) / g.snap; p['A']['NORMAL'] = unit(np.round(p['A']['NORMAL'] * 60) / 60 + [0, 1e-9, 0])
        for p in m.P:
            if len(p['F']): by.setdefault((p['mat'], p['node'], p['mesh'], tuple(sorted(p['A'])), tuple(sorted((k, v) for k, v in p['T'].items()))), []).append(p)
        out = []; pat = A([0, 1, 2, 0, 2, 3])
        for L in by.values():
            Qd, Rs = [], []
            for p in L:
                F = p['F']; i = 0; q, r = [], []
                if len(F) * 1.8 > len(p['A']['POSITION']): Rs.append((p, F)); continue
                while i < len(F):
                    a = F[i]; b = F[i + 1] if i + 1 < len(F) else None
                    if b is not None and a[0] == b[0] and a[2] == b[1]: q.append((a[0], a[1], a[2], b[2])); i += 2
                    else: r.append(a); i += 1
                for K, X in ((Qd, A(q, int).reshape(-1, 4)), (Rs, A(r, int).reshape(-1, 3))):
                    if len(X): K.append((p, X))
            def mk(K, w):
                at = {a: np.vstack([p['A'][a][X.ravel()] for p, X in K]) for a in K[0][0]['A']}; n = len(next(iter(at.values()))); step = ch * 4 if w == 4 else n
                for c in range(0, n, step):
                    e = dict(K[0][0]); e.pop('w', None); k = min(step, n - c); e['A'] = {a: x[c:c + step] for a, x in at.items()}; e['F'] = (np.arange(k // 4)[:, None] * 4 + pat).reshape(-1, 3) if w == 4 else np.arange(k).reshape(-1, 3); out.append(e)
            if Qd and sum(len(x[1]) for x in Qd) > 200: mk(Qd, 4)
            else: Rs = [(p, np.vstack([X[:, :3], X[:, [0, 2, 3]]])) for p, X in Qd] + Rs
            if Rs:                                                            # the rest keeps shared corners
                V = {a: np.vstack([p['A'][a] for p, _ in Rs]) for a in Rs[0][0]['A']}; o = np.cumsum([0] + [len(next(iter(p['A'].values()))) for p, _ in Rs]); e = dict(Rs[0][0]); e.pop('w', None); e['A'] = V; e['F'] = np.vstack([X + k for (p, X), k in zip(Rs, o)]); out.append(e)
        for e in out: e['pi'] = e['pi'] if e.get('pi') is not None else None
        m.P = out; m._lab()
    def pack(g):
        """Store equal buffer views once, and a view that is the start of a longer one not at all."""
        m = g.m; f = os.path.join(REPO, m.src); t = open(f).read(); q = re.search(r'"([A-Za-z0-9+/=]{200,})"', t); b = zlib.decompress(base64.b64decode(q[1])); n = struct.unpack_from('<I', b, 12)[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]; W = J['bufferViews']; D = [B[v['byteOffset']:v['byteOffset'] + v['byteLength']] for v in W]; img = {x['bufferView'] for x in J.get('images', []) if 'bufferView' in x}
        views, out, mp, own, off = [], [], {}, {}, 0
        for i in sorted(range(len(W)), key=lambda i: -len(D[i])):
            k = (D[i][:64], W[i].get('target'), W[i].get('byteStride'), i in img); hit = next((j for j, d in own.get(k, []) if d.startswith(D[i])), None)
            if hit is None: hit = len(views); own.setdefault(k, []).append((hit, D[i])); mp[i] = hit; views.append((i, {**W[i]})); continue
            mp[i] = hit
        order = sorted(range(len(views)), key=lambda j: views[j][0]); new = {j: k for k, j in enumerate(order)}; V2 = []
        for j in order: i, v = views[j]; d = D[i] + b'\0' * (-len(D[i]) % 4); V2.append({**v, 'byteOffset': off}); out.append(d); off += len(d)
        for a in J['accessors']: a['bufferView'] = new[mp[a['bufferView']]]
        for a in J.get('images', []):
            if 'bufferView' in a: a['bufferView'] = new[mp[a['bufferView']]]
        bl = b''.join(out); J['bufferViews'] = V2; J['buffers'] = [dict(byteLength=len(bl))]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); z = b'glTF' + struct.pack('<III4s', 2, 28 + len(js) + len(bl), len(js), b'JSON') + js + struct.pack('<I4s', len(bl), b'BIN\0') + bl
        open(f, 'w').write(t[:q.start()] + '"' + base64.b64encode(zlib.compress(z, 9)).decode() + '"' + t[q.end():])
    # ---- surface maps
    def map(g, ax):
        if ax in g.maps: return g.maps[ax]
        d, s, a, b = AX[ax]; lo, hi = g.m.bounds(); lo, hi = lo - 1, hi + 1; W, H = [int((hi[i] - lo[i]) / g.res) + 2 for i in (a, b)]; D = np.full((H, W), -1e9); I = np.full((H, W), -1, np.int64); T, M, L = [], [], []
        for i, p in enumerate(g.m.P):
            if len(p['F']): T.append(p['A']['POSITION'][p['F']]); M.append(np.full(len(p['F']), p['mat'])); L.append(g.m.L[i][p['F'][:, 0]])
        T = np.vstack(T); N = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); X, Y, Z = (T[..., a] - lo[a]) / g.res, (T[..., b] - lo[b]) / g.res, T[..., d] * s
        x0, x1, y0, y1 = np.ceil(X.min(1)).astype(int), np.floor(X.max(1)).astype(int), np.ceil(Y.min(1)).astype(int), np.floor(Y.max(1)).astype(int); det = (X[:, 1] - X[:, 0]) * (Y[:, 2] - Y[:, 0]) - (X[:, 2] - X[:, 0]) * (Y[:, 1] - Y[:, 0])
        for t in np.where((np.abs(det) > 1e-6) & (x1 >= x0) & (y1 >= y0))[0]:
            xs, ys = np.arange(x0[t], x1[t] + 1), np.arange(y0[t], y1[t] + 1)[:, None]; u = ((xs - X[t, 0]) * (Y[t, 2] - Y[t, 0]) - (ys - Y[t, 0]) * (X[t, 2] - X[t, 0])) / det[t]; v = ((X[t, 1] - X[t, 0]) * (ys - Y[t, 0]) - (Y[t, 1] - Y[t, 0]) * (xs - X[t, 0])) / det[t]; z = Z[t, 0] + u * (Z[t, 1] - Z[t, 0]) + v * (Z[t, 2] - Z[t, 0]); q = (slice(y0[t], y1[t] + 1), slice(x0[t], x1[t] + 1)); k = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (z > D[q]); D[q][k] = z[k]; I[q][k] = t
        N *= np.where(N[:, d] * s < 0, -1, 1)[:, None]; g.maps[ax] = r = dict(D=D, I=I, N=N, M=np.concatenate(M), L=np.concatenate(L), lo=lo, T=T); return r
    def look(g, ax, P):
        """depth and triangle under points (x, y, z rows; the depth coordinate is ignored)"""
        r = g.map(ax); d, s, a, b = AX[ax]; P = np.asarray(P, float); j = np.clip(np.round((P[..., a] - r['lo'][a]) / g.res).astype(int), 0, r['D'].shape[1] - 1); i = np.clip(np.round((P[..., b] - r['lo'][b]) / g.res).astype(int), 0, r['D'].shape[0] - 1); return r['D'][i, j], r['I'][i, j]
    def hit(g, ax, p):
        """(point, normal) of the outermost surface at p along the axis, or None"""
        r = g.map(ax); d, s = AX[ax][:2]; D, I = g.look(ax, A(p, float)); 
        if I < 0: return None
        q = A(p, float); q[d] = D * s; return q, r['N'][I]
    # ---- windows
    def rows(g, ax, box, w, h, pitch, deck, dens, run=(3, 9), ny=(-.35, .75), mats=(0, 1), tol=.05, margin=.09, gap=1, minrun=2):
        """Runs of flat w x h spots on deck lines: list of runs, each a list of (centre, side, up, normal)."""
        r = g.map(ax); d, s, a, b = AX[ax]; lo, hi = A(box[0], float), A(box[1], float); us = np.arange(np.ceil(lo[a] / pitch), hi[a] / pitch) * pitch; vs = np.arange(np.ceil(lo[1] / deck), hi[1] / deck) * deck
        if not len(us) or not len(vs): return []
        U, V = np.meshgrid(us, vs); P = np.zeros(U.shape + (3,)); P[..., a] = U; P[..., 1] = V; D, I = g.look(ax, P); P[..., d] = D * s; N = r['N'][I]; ok = (I >= 0) & np.isin(r['M'][I], mats) & (N[..., 1] > ny[0]) & (N[..., 1] < ny[1]) & (np.abs(N[..., d]) > .52) & (P[..., d] >= lo[d]) & (P[..., d] <= hi[d]); up = unit(A([0, 1., 0]) - N * N[..., 1:2]); sd = np.cross(up, N)
        P0 = r['T'][I][..., 0, :]; P[..., d] = P0[..., d] - ((P - P0) * N * (np.arange(3) != d)).sum(-1) / np.where(np.abs(N[..., d]) < .1, 1, N[..., d])    # exact plane of the plate
        for x in (-1, -.5, 0, .5, 1):
            for y in (-1, 0, 1): Q = P + sd * (x * (w / 2 + margin))[..., None] if np.ndim(w) else P + sd * x * (w / 2 + margin) + up * y * (h / 2 + margin); E, _ = g.look(ax, Q); pl = Q[..., d] * s; ok &= np.abs(E - pl) < tol + .06 * (1 - np.abs(N[..., d]))
        L = r['L'][I]; out = []
        for i in range(len(vs)):
            j = 0
            while j < len(us):
                if not ok[i, j]: j += 1; continue
                e = j
                while e < len(us) and ok[i, e] and L[i, e] == L[i, j] and (N[i, e] @ N[i, j]) > .995 and e - j < g.rs.randint(*run): e += 1
                if e - j >= minrun and g.rs.rand() < dens: out.append([(P[i, k], sd[i, k], up[i, k], N[i, k]) for k in range(j, e)])
                j = e + gap
        return out
    def pane(g, c, S, U, N, w, h, z): return np.stack([c - S * w / 2 - U * h / 2 + N * z, c + S * w / 2 - U * h / 2 + N * z, c + S * w / 2 + U * h / 2 + N * z, c - S * w / 2 + U * h / 2 + N * z])
    def windows(g, zones, w=.42, h=.26, pitch=.7, deck=1.05, lit=.7, color=WARM, strength=1.6, z=.045, clear=True, cap=560, bed=(.018, .018, .02), **kw):
        """zones: (axes, box, density[, overrides]). Old scattered two-triangle lights go first (clear)."""
        m = g.m
        if clear: g.clear()
        R = []
        for q in zones:
            o = dict(w=w, h=h, pitch=pitch, deck=deck, **kw); o.update(q[3] if len(q) > 3 else {})
            for ax in q[0].split(): R += [(o['w'], o['h'], r) for r in g.rows(ax, q[1], o.pop('w'), o.pop('h'), **o)] if False else [(o['w'], o['h'], r) for r in g.rows(ax, q[1], dens=q[2], **o)]
        g.rs.shuffle(R); n, K = 0, []
        for r in R:
            if n + len(r[2]) <= cap: K.append(r); n += len(r[2])
        F, B, D = [], [[], []], []
        for ww, hh, r in K:
            bright = g.rs.rand() < .8
            q0, q1 = r[0], r[-1]; S, U, N = q0[1:]; e = 1 if (q1[0] - q0[0]) @ S >= 0 else -1; a, b = (q0[0], q1[0]) if e > 0 else (q1[0], q0[0]); hw, hh2 = S * (ww / 2 + .06), U * (hh / 2 + .06); F.append([a - hw - hh2 + N * z * .55, b + hw - hh2 + N * z * .55, b + hw + hh2 + N * z * .55, a - hw + hh2 + N * z * .55])
            for c, S, U, N in r:
                u = g.rs.rand(); (D if u > lit else B[0 if (bright and u < lit * .8) else 1]).append(g.pane(c, S, U, N, ww, hh, z))
        g.quads(F, color=bed, rough=.5, metal=.5); g.quads(D, color=(.012, .014, .018), rough=.08, metal=0.); g.quads(B[0], mat=m.lightmat(color, strength, name='Windows')); g.quads(B[1], mat=m.lightmat(color, strength * .42, name='Windows dim')); g.n['windows'] = g.n.get('windows', 0) + n
    def clear(g, name='Lights'):
        m = g.m
        for i, p in enumerate(m.P):
            if len(p['F']) and m.J['materials'][p['mat']]['name'] == name: c = np.bincount(m.L[i][p['F'][:, 0]], minlength=m.np + 1); p['F'] = p['F'][c[m.L[i][p['F'][:, 0]]] > 2]
        g.maps = {}
    def slots(g, zones, color, strength=2.4, w=2.2, h=.13, pitch=2.5, deck=1.05, z=.05, light=None, **kw):
        """Long lit slots in the plates: the light channels between armour. zones as in windows."""
        F, B = [], []
        for q in zones:
            for ax in q[0].split():
                for r in g.rows(ax, q[1], w=w, h=h, pitch=pitch, dens=q[2], minrun=1, deck=deck, **{**kw, **(q[3] if len(q) > 3 else {})}):
                    for c, S, U, N in r: F.append(g.pane(c, S, U, N, w + .16, h + .16, z * .5)); B.append(g.pane(c, S, U, N, w, h, z))
        g.quads(F, color=(.014, .014, .016), rough=.45, metal=.6); g.quads(B, mat=g.m.lightmat(color, strength, light)); g.n['slots'] = g.n.get('slots', 0) + len(B)
    # ---- glazed bridge
    def cut(g, box):
        """Remove the hull parts that lie wholly inside a box."""
        m = g.m; lo, hi = A(box[0], float), A(box[1], float); n = 0
        for i, p in enumerate(m.P):
            if not len(p['F']): continue
            V = p['A']['POSITION']; L = m.L[i]; k = ((V >= lo) & (V <= hi)).all(1); bad = np.zeros(m.np + 1, bool); f = L[p['F'][:, 0]]; u = np.unique(f); out = np.zeros(m.np + 1, bool); np.logical_or.at(out, L[L >= 0], ~k[L >= 0]); d = ~out[f]; n += d.sum(); p['F'] = p['F'][~d]
        g.maps = {}; return n
    def ring(g, c, wl, y, cut, s=1.): 
        w, l = wl[0] / 2 * s, wl[1] / 2 * s; e = min(w, l) * cut; return A([(c[0] + a, y, c[1] + b) for a, b in ((w, l - e), (w, -l + e), (w - e, -l), (-w + e, -l), (-w, -l + e), (-w, l - e), (-w + e, l), (w - e, l))])
    def gallery(g, c, y0, y1, bot, top, cut=.25, col=(.12, .12, .13), pane=1., accent=(.3, .7, 1.), warm=WARM, tint=(.75, .88, .95), post=.09, slab=.3, dy=None, remove=True, strength=1.1, room=.76, desk=True, over=.12, shift=(0, 0), margin=.7):
        """A tower tier made of glass: floor and roof slabs, posts, clear panes all round, inside a lit ceiling, wall screens and a console ring."""
        m = g.m; f = max(bot[0], top[0]) / 2 + margin, max(bot[1], top[1]) / 2 + margin
        if remove: g.cut([[c[0] - f[0], y0 - .45, c[1] - f[1]], [c[0] + f[0], y1 + .45, c[1] + f[1]]])
        for i, p in enumerate(m.P):                                                # hull pieces that still stick into the room
            for l in (np.unique(m.L[i][p['F'][:, 0]]) if len(p['F']) and p['mat'] in (0, 1) else ()):
                V = p['A']['POSITION'][m.L[i] == l]; lo, hi = V.min(0), V.max(0); q = (lo + hi) / 2
                if y0 + .1 < q[1] < y1 and abs(q[0] - c[0]) < f[0] and abs(q[2] - c[1]) < f[1]: 
                    if remove and (hi - lo)[1] > .5 * (y1 - y0): p['F'] = p['F'][m.L[i][p['F'][:, 0]] != l]
        h = y1 - y0; B, T = g.ring(c, bot, y0, cut), g.ring((c[0] + shift[0], c[1] + shift[1]), top, y1, cut); lerp = lambda s, k=1.: (lambda q: A([c[0], 0, c[1]]) + (q - A([c[0], 0, c[1]])) * [k, 1, k])(B * (1 - s) + T * s); sill = .2
        m.plate(lerp(sill * .5)[::-1], h * sill + .1, bev=.05, color=col, rough=.5, metal=.5); m.plate(A([*lerp(0, 1.)]) - [0, .1, 0] if False else lerp(.97, 1 + over)[::-1], slab, bev=.06, color=col, rough=.5, metal=.5)
        m.plate(lerp(.97, .8)[::-1] + [0, slab * .62, 0], slab * .4, bev=.05, color=tuple(v * .55 for v in col), rough=.6, metal=.4)
        G, SC, RM, DK_ = [], [], [], []; lo_, hi_ = lerp(sill), lerp(.93); a0, a1 = lerp(sill, room), lerp(.93, room)
        for i in range(8):
            j = (i + 1) % 8; n = max(1, int(round(np.linalg.norm(lo_[j] - lo_[i]) / pane)))
            for k in range(n): u, v = k / n, (k + 1) / n; G.append([lo_[i] * (1 - u) + lo_[j] * u, lo_[i] * (1 - v) + lo_[j] * v, hi_[i] * (1 - v) + hi_[j] * v, hi_[i] * (1 - u) + hi_[j] * u])
            for k in range(n):
                p, q = [x[i] * (1 - k / n) + x[j] * k / n for x in (lo_, hi_)]; d = q - p; o = unit(np.cross(lo_[j] - lo_[i], d)); s = unit(np.cross(d, o)); g.bar((p + q) / 2, (post * (1.6 if k == 0 else 1), np.linalg.norm(d) + .06, post * 1.5), rot=np.stack([s, unit(d), o], 1), color=col, rough=.5, metal=.5)
            RM.append([a0[i], a0[j], a1[j], a1[i]]); e = np.linalg.norm(a0[j] - a0[i]); n = int(e / .75); o = unit(np.cross(a0[j] - a0[i], a1[i] - a0[i])) * .03
            for k in range(n):
                if g.rs.rand() < .25: continue
                u, v = (k + .14) / n, (k + .86) / n; f0, f1 = .38, .82; L = lambda t, y: a0[i] * (1 - t) * (1 - y) + a0[j] * t * (1 - y) + a1[i] * (1 - t) * y + a1[j] * t * y + o; SC.append([L(u, f0), L(v, f0), L(v, f1), L(u, f1)])
            if desk: b0, b1 = lerp(sill, .92), lerp(sill, .85); y = [0, h * .24, 0]; DK_ += [[b0[i], b0[j], b0[j] + y, b0[i] + y], [b0[i] + y, b0[j] + y, b1[j] + y, b1[i] + y], [b1[j], b1[i], b1[i] + y, b1[j] + y]]
        fl = lerp(sill + .01, 1); c0 = fl.mean(0); r0, r1 = lerp(.925, .97), lerp(.925, .80); CE = [[r0[j], r0[i], r1[i], r1[j]] for i, j in ((i, (i + 1) % 8) for i in range(8))]
        g.quads(RM, color=(.06, .05, .045), rough=.7, metal=0., glow=tuple(v * .27 for v in warm)); g.quads([[fl[i], fl[(i + 1) % 8], c0, c0] for i in range(0)], color=col); g.quads(DK_, color=(.03, .03, .035), rough=.5, metal=.2); g.quads(SC, mat=m.lightmat(accent, 1.5, name='Bridge screens')); g.quads(CE, mat=m.lightmat(warm, strength, name='Bridge light')); g.quads(G, mat=m.glassmat('glass.window', tint=tint, alpha=.05)); g.n['bridge panes'] = g.n.get('bridge panes', 0) + len(G)
    # ---- engines
    def engines(g, color, core=1.9, disc=1.5, light=None, hot=None, minr=.0, skip=lambda c: False, name='Engine glow', segs=16, vanes=9):
        """Every bell gets depth: dim back wall, turning vanes in front of it, a hot ring and a plug. Finds the flat discs of 'Engine glow'."""
        m = g.m; mi = [i for i, x in enumerate(m.J['materials']) if x.get('name') == name][0]; E = []
        for i, p in enumerate(m.P):
            if p['mat'] != mi or not len(p['F']): continue
            for l in np.unique(m.L[i][p['F'][:, 0]]):
                V = p['A']['POSITION'][m.L[i] == l]; lo, hi = V.min(0), V.max(0); s = hi - lo; a = int(np.argmin(s))
                if s[a] < .03 * s.max(): E.append((l, (lo + hi) / 2, a, s.max() / 2, m.bones[np.bincount(m.bone_of(i)[m.L[i] == l]).argmax()]))
        n = 0
        for l, c, a, r, bn in E:
            if skip(c): continue
            near = [i for i, p in enumerate(m.P) if p['mat'] == mi]
            for i in near:
                p = m.P[i]; V = p['A']['POSITION']; ok = np.linalg.norm(np.delete(V - c, a, 1), axis=1) < r * 1.05; ok &= np.abs(V[:, a] - c[a]) < r * 1.2; p['F'] = p['F'][~ok[p['F']].all(1)]
            d = np.zeros(3); d[a] = -1; r = r / .62                                          # r: bell radius (the kit's disc is 0.62 r)
            k = dict(segs=segs, bone=bn); hc = hot or tuple(.5 + .5 * v for v in color); dl = m.lightmat(color, disc, light, name='Engine wall'); cl = m.lightmat(hc, core, light, name='Engine core')
            m.lathe(c - d * .02, c + d * .05, [(0, r * .66), (1, r * .64)], mat=dl, wear=0, **k)
            q = .5 if a == 1 else 1.                                                   # lift bells are shallow
            m.lathe(c, c + d * r * .55 * q, [(0, r * .17), (.55, r * .17), (.8, r * .12), (.8, r * .1)], color=(.05, .045, .045), rough=.4, metal=.9, angle=30, segs=10, bone=bn); m.lathe(c + d * r * .44 * q, c + d * r * .74 * q, [(0, r * .11), (.5, r * .08), (1, r * .01)], mat=cl, wear=0, segs=10, angle=60, bone=bn)
            u = unit(np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])); v = np.cross(d, u); th = r * .035
            for i in range(vanes): t = i * 2 * np.pi / vanes; e = u * np.cos(t) + v * np.sin(t); f = np.cross(d, e); R = np.stack([f, e, d], 1) @ rotm('y', 28); g.bar(c + e * r * .40 + d * r * .2 * q, (th * 2, r * .52, r * .26 * q), rot=R, color=(.03, .026, .025), rough=.4, metal=.9, bone=bn)
            w = r * .035; m.lathe(c + d * r * .42 * q, c + d * r * .52 * q, [(0, r * .44), (.3, r * .51), (.9, r * .50), (1, r * .44), (.5, r * .42), (0, r * .44)], mat=cl, wear=0, angle=60, **k); n += 1
        g.n['engines'] = n
    # ---- lamps
    def lamp(g, at, dir, r, color, strength=2.2, light=None, bone=None, mirror=False, segs=8, base=DARK, dome=True):
        """Small lamp: dark socket, lit bulb under a clear dome."""
        d = unit(dir); at = A(at, float); k = dict(bone=bone, mirror=mirror, segs=segs); g.m.lathe(at - d * r * .5, at + d * r * .3, [(0, r * 1.3), (1, r * 1.2)], color=base, rough=.45, metal=.7, angle=30, **k); g.m.lathe(at + d * r * .25, at + d * r * .95, [(0, r * .85), (.6, r * .65), (1, r * .2)], mat=g.m.lightmat(color, strength, light), wear=0, angle=70, **k); g.n['lamps'] = g.n.get('lamps', 0) + (2 if mirror else 1)
        if dome: g.m.lathe(at + d * r * .28, at + d * r * 1.2, [(0, r * 1.02), (.6, r * .8), (1, r * .25)], mat=g.m.glassmat('glass.window', tint=[.35 + .65 * v for v in color]), wear=0, angle=70, **k)
    def navs(g, y, z, r=.42, stern=None, strobe=None, strength=2.4):
        """Red to port (+x), green to starboard, white at the stern, a strobe: seated on the surface."""
        for ax, c in (('+x', RED), ('-x', GREEN)):
            h = g.hit(ax, (0, y, z))
            if h: g.lamp(h[0], h[1], r, c, strength)
        if stern is not None:
            h = g.hit('-z', stern)
            if h: g.lamp(h[0], h[1], r * .9, WHITE, 2.2)
        if strobe is not None:
            h = g.hit(strobe[0], strobe[1])
            if h: g.lamp(h[0], h[1], r * .8, WHITE, 3.2, dict(mode='strobe', rate=.8))
    def beacons(g, color=RED, strength=3., scale=1.9, rate=.7, size=.2):
        """The little cubes on the mast tips become blinking beacons."""
        m = g.m; n = 0
        for i, p in enumerate(list(m.P)):
            if not len(p['F']) or m.J['materials'][p['mat']]['name'] != 'Lights': continue
            for l in np.unique(m.L[i][p['F'][:, 0]]):
                k = m.L[i] == l; V = p['A']['POSITION'][k]; s = np.ptp(V, 0)
                if s.max() < size * 1.25 and s.min() > size * .8: c = V.mean(0); p['F'] = p['F'][~k[p['F']].all(1)]; r = size * scale / 2; m.lathe(c - [0, r, 0], c + [0, r, 0], [(0, r * .2), (.2, r * .8), (.5, r), (.8, r * .8), (1, r * .2)], mat=m.lightmat(color, strength, dict(mode='blink', rate=rate, amt=.85, phase=round((n % 3) * .33, 2))), wear=0, segs=8, angle=80); n += 1
        g.n['beacons'] = n
    # ---- living parts
    def cells(g, mat, tris=(0, 1e9), fn=None):
        """Parts of a material as (primitive, label, centre, outward axis, base centre, height). Outward: the mean normal of the part."""
        m = g.m; mi = [i for i, x in enumerate(m.J['materials']) if x.get('name') == mat][0]; out = []
        for i, p in enumerate(m.P):
            if p['mat'] != mi or not len(p['F']): continue
            f = m.L[i][p['F'][:, 0]]
            for l, n in zip(*np.unique(f, return_counts=True)):
                if not tris[0] <= n <= tris[1]: continue
                T = p['A']['POSITION'][p['F'][f == l]]; N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); V = T.reshape(-1, 3); o = unit(N.sum(0)); c = V.mean(0); h = (V - c) @ o; b = c + o * h.min()
                if fn is None or fn(c): out.append(dict(i=i, l=l, c=c, n=o, b=b, h=np.ptp(h), r=np.linalg.norm((V - c) - np.outer(h, o), axis=1).max(), bone=m.bones[np.bincount(m.bone_of(i)[m.L[i] == l]).argmax()]))
        return out
    def copy(g, c, k, mat, lift=0., drop=False, kn=None):
        """The part again, scaled by k about its base (kn: along its axis), in another material. drop: take the original away."""
        p = g.m.P[c['i']]; f = g.m.L[c['i']][p['F'][:, 0]] == c['l']; u, F = np.unique(p['F'][f], return_inverse=True); d = p['A']['POSITION'][u] - c['b']; h = d @ c['n']; V = c['b'] + (d - np.outer(h, c['n'])) * k + np.outer(h * (k if kn is None else kn), c['n']) + c['n'] * lift
        g._collect(V, F.reshape(-1, 3), False, dict(mat=mat, bone=c['bone'], wear=0, angle=80))
        if drop: p['F'] = p['F'][~f]
    def blob(g, c, R, radii, segs=14, rows=8, **kw):
        """Ellipsoid: R columns are its axes, radii along them. Eyes, beads."""
        t = np.linspace(0, np.pi, rows + 1)[1:-1]; a = np.arange(segs) * 2 * np.pi / segs; V = [[0, 0, 1.]] + [[np.sin(q) * np.cos(b), np.sin(q) * np.sin(b), np.cos(q)] for q in t for b in a] + [[0, 0, -1.]]; i = np.arange(segs); j = (i + 1) % segs; F = [np.stack([0 * i, 1 + i, 1 + j], 1)]
        for k in range(rows - 2): p, q = 1 + k * segs, 1 + (k + 1) * segs; F += [np.stack([p + i, q + i, q + j], 1), np.stack([p + i, q + j, p + j], 1)]
        e = 1 + (rows - 2) * segs; F.append(np.stack([0 * i + e + segs, e + j, e + i], 1)); mi = kw.pop('mirror', False); kw.setdefault('wear', 0); kw.setdefault('angle', 80); g._collect(A(V) * radii @ A(R).T + A(c, float), np.vstack(F), mi, kw)
    def veins(g, mat, color, strength, light=None, size=9, lo=.10, hi=.30, soft=.8, keep=False, cloud=0.):
        """Light in the dark cracks of a skin texture. cloud: 0..1 lets it come and go in patches."""
        m = g.m; J = m.J; M = J['materials'][mat]; a = m.image('base', mat).astype(np.float32).max(2) / 255; b = cv2.GaussianBlur(a, (0, 0), 1); h = cv2.morphologyEx(b, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))) - b; k = cv2.GaussianBlur(np.clip((h - lo) / (hi - lo), 0, 1), (0, 0), soft)
        if cloud: n = g.rs.rand(5, 5).astype(np.float32); n = cv2.resize(np.tile(n, (3, 3)), (3 * a.shape[1], 3 * a.shape[0]), interpolation=cv2.INTER_CUBIC)[a.shape[0]:2 * a.shape[0], a.shape[1]:2 * a.shape[1]]; k *= 1 - cloud + cloud * np.clip((n - .35) * 2.6, 0, 1)
        c = A(color, float); e = np.clip(k[..., None] * (c / c.max()) ** (1 / 2.2) * 255, 0, 255)[..., ::-1]; g.emis(mat, e, strength, light); print('veins: %.1f %% lit' % (100 * k.mean()))
    def emis(g, mat, img, strength, light=None, q=80):
        J = g.m.J; M = J['materials'][mat]; J.setdefault('images', []).append(dict(_new=cv2.imencode('.webp', img.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes(), mimeType='image/webp', name='glow')); J.setdefault('textures', []).append(dict(extensions={'EXT_texture_webp': {'source': len(J['images']) - 1}}, **({'sampler': 0} if J.get('samplers') else {}))); g.m._ext('EXT_texture_webp')
        M['emissiveTexture'] = dict(index=len(J['textures']) - 1); g.glow(mat, (1, 1, 1), strength, light)
    def glow(g, mat, color, strength, light=None):
        M = g.m.J['materials'][mat]; M['emissiveFactor'] = [float(v) for v in color]; M.setdefault('extensions', {})['KHR_materials_emissive_strength'] = {'emissiveStrength': float(strength)}; g.m._ext('KHR_materials_emissive_strength')
        if light: M.setdefault('extras', {})['light'] = light
        return mat
    # ---- floodlight
    def lit(g, mat, warm, k):
        """A copy of a hull material that is lit in its own texture (as if a lamp shone on it)."""
        J = g.m.J; n = 'Floodlit %d %.3f %s' % (mat, k, ','.join('%.2f' % v for v in warm))
        for i, x in enumerate(J['materials']):
            if x.get('name') == n: return i
        x = copy.deepcopy(J['materials'][mat]); x['name'] = n; x['emissiveTexture'] = dict(x['pbrMetallicRoughness']['baseColorTexture']); x['emissiveFactor'] = [float(min(1, v * k)) for v in warm]; x.get('extensions', {}).pop('KHR_materials_emissive_strength', None); J['materials'].append(x); return len(J['materials']) - 1
    def paint(g, fn, warm, mats=(0, 1)):
        """fn(centres, normals) -> strength per face (0 = leave). Faces move to floodlit copies of their material, UVs kept."""
        m = g.m; new = []
        for i, p in enumerate(list(m.P)):
            if p['mat'] not in mats or not len(p['F']): continue
            T = p['A']['POSITION'][p['F']]; N = unit(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); L = m.L[i][p['F'][:, 0]]; cnt = np.bincount(L); C = T.mean(1); S = np.zeros((len(cnt), 3)); np.add.at(S, L, C); small = cnt[L] <= 60; C[small] = (S[L] / cnt[L][:, None])[small]; k = fn(C, N)
            lv = np.array([0, .018, .035, .055, .08, .115, .16, .22, .3, .42, .6]); q = lv[np.argmin(np.abs(k[:, None] - lv), 1)]
            for v in np.unique(q[q > 0]):
                f = q == v; u, F = np.unique(p['F'][f], return_inverse=True); e = dict(p); e.pop('w', None); e.update(mat=g.lit(p['mat'], warm, v), A={a: x[u].copy() for a, x in p['A'].items()}, F=F.reshape(-1, 3), pi=None, lit=1); new.append(e)
            p['F'] = p['F'][q == 0]
        by = {}
        for e in new:                                                         # one primitive per material
            q = by.get(e['mat'])
            if q is None: by[e['mat']] = e
            else: q['F'] = np.vstack([q['F'], e['F'] + len(q['A']['POSITION'])]); q['A'] = {a: np.vstack([q['A'][a], e['A'][a]]) for a in q['A']}
        m.P += list(by.values()); m._lab(); g.maps = {}
    def flood(g, pts, warm=(1., .74, .45), R=9., k=.11, r=.55, strength=2., lamps=True, ymax=None, up=-.25, light=None):
        """Belly lamps at (x, z) points (mirrored), shining on the plates round them."""
        P = [(x * s, z) for x, z in pts for s in ((1, -1) if x else (1,))]; H = [g.hit('-y', (x, 0, z)) for x, z in P]; lim = ymax if ymax is not None else 1e9
        if lamps:
            fl = g.m.bounds()[0][1]                                                   # none under a landing foot
            for h in H:
                if h and h[0][1] > fl + 1.2: n = unit(h[1] * [1, 1, 1] + [0, -1.5, 0]); g.lamp(h[0], n, r, warm, strength, light, segs=10, dome=False)
        Q = A(P)
        def fn(C, N): d = np.min(np.linalg.norm(C[:, None, [0, 2]] - Q[None], axis=2), 1); return np.where((N[:, 1] < up) & (C[:, 1] < lim), k * np.clip(1.05 - d / R, 0, 1) ** 1.3, 0)
        g.paint(fn, warm)
    def strips(g, color, strength, size=None, light=None, glass=False, keep=lambda s, c: True):
        """Give the box lights that stay (belly strips, slots) this model's strip light."""
        m = g.m; s = m.sel(mat='Lights')
        for i, p in enumerate(m.P):
            if not s[i].any(): continue
            for l in np.unique(m.L[i][s[i]]):
                k = m.L[i] == l; V = p['A']['POSITION'][k]
                if not keep(np.ptp(V, 0), V.mean(0)): s[i] &= ~k
        m.reassign(s, m.lightmat(color, strength, light)); g.maps = {}
