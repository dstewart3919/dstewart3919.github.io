"""Helpers shared by the hero-model passes (rex .. xbot, t01_testbot): shader-painted materials with baked occlusion for new
parts, rounded lofts, and the fix for props that the automatic glow lights up by mistake.
   k = Kit(m); W = k.mat('White shell', proc='hull', wear=.2); m.box(..., mat=W); k.loft(...); k.finish(); m.save()"""
import sys
sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *

class Kit:
    def __init__(k, m, seed=5): k.m = m; k.q = 1.; k.D = {}; k.rs = np.random.default_rng(seed)
    def mat(k, name, proc='mech', rough=.5, metal=0., wear=.35, glow=0., bare=0., stripes=0., scale=1., tile=1., maps=None, depth=.004, normal=.5):
        """A material drawn by the viewer's mech or hull shader. wear 0..1 paint chips, glow 0..1, bare 1 = bare metal, stripes 1 = hazard stripes.
        maps: (model id, material index) to borrow its tri-planar detail, normal and height maps."""
        m = k.m; i = m.newmat(name, rough, metal); M = m.J['materials'][i]; M['extras'] = dict(procedural=proc, matScale=scale, texTile=tile); k.D[i] = (stripes, wear, glow, bare)
        if maps:
            s = Model(maps[0]); S = s.J['materials'][maps[1]]; t = []
            for key in ('base', 'normal', 'height'):
                im = s.J['images'][s._imi(key, maps[1])]; v = s.J['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); m.J.setdefault('images', []).append(dict(name='px_' + key, mimeType='image/webp', _new=s.B[o:o + v['byteLength']]))
                m.J.setdefault('textures', []).append({'extensions': {'EXT_texture_webp': {'source': len(m.J['images']) - 1}}}); t.append(len(m.J['textures']) - 1)
            m._ext('EXT_texture_webp'); M['pbrMetallicRoughness']['baseColorTexture'] = dict(index=t[0]); M['normalTexture'] = dict(index=t[1], scale=normal); M['extras']['parallax'] = dict(texture=t[2], depth=[depth, depth], source=S['extras']['parallax'].get('source', ''))
        return i
    def loft(k, secs, n=36, axis='y', mirror=False, cap=True, **kw):
        """Closed rounded body through sections (t, cu, cv, ru, rv, p): position on the axis, centre and half sizes across it, p = 2 ellipse .. 8 near box.
        axis y: u = x, v = z; axis z: u = x, v = y; axis x: u = z, v = y."""
        n = max(8, int(n * k.q)); th = np.arange(n) * 2 * np.pi / n + np.pi / n; V = []; A = []
        for t, cu, cv, ru, rv, p in secs:
            c, s = np.cos(th), np.sin(th); r = (np.abs(c) ** p + np.abs(s) ** p) ** (-1 / p); u, v = cu + ru * r * c, cv + rv * r * s; q = 0 * u + t
            V.append(np.stack({'y': (u, q, v), 'z': (u, v, q), 'x': (q, v, u)}[axis], 1))
        V.append(V[0].mean(0)[None]); V.append(V[-2].mean(0)[None]); V = np.vstack(V); i = np.arange(n); j = (i + 1) % n; F = []; m = len(secs)
        for a in range(m - 1): p, q = a * n, (a + 1) * n; F += [np.stack([p + i, q + i, q + j], 1), np.stack([p + i, q + j, p + j], 1)]
        F += [np.stack([0 * i + m * n, i, j], 1), np.stack([0 * i + m * n + 1, (m - 1) * n + j, (m - 1) * n + i], 1)]; F = np.vstack(F)
        a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
        if (np.cross(a, b) * c).sum() < 0: F = F[:, ::-1]
        kw.setdefault('angle', 40); return k.m._put(V, F, mirror, kw)
    @staticmethod
    def fine(secs, n=14):
        """Smooth in-between sections (shape-preserving curve through the given ones)."""
        from scipy.interpolate import PchipInterpolator
        S = np.asarray(secs, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S[:, [0, 3, 4]], axis=0), axis=1) + 1e-6)]; return [tuple(r) for r in PchipInterpolator(d, S)(np.linspace(0, d[-1], n))]
    def wrap(k, secs, t0, t1, a0, a1, out=.006, th=.008, na=20, nt=8, taper=0., bev=.35, mirror=False, **kw):
        """Armour plate that follows a y-axis loft: from height t0 to t1 and angle a0 to a1 (degrees from the front, + towards the left), raised by out, th thick, with a bevelled rim.
        taper narrows the angle span at the t1 end."""
        na, nt = max(4, int(na * k.q)), max(3, int(nt * k.q)); S = np.asarray(k.fine(secs, 60), float); S = S[np.argsort(S[:, 0])]; g = lambda t, a: [np.interp(t, S[:, 0], S[:, c]) for c in range(1, 6)]
        T, A = np.meshgrid(np.linspace(t0, t1, nt), np.linspace(-1, 1, na), indexing='ij'); f = (T - t0) / (t1 - t0); mid = (a0 + a1) / 2; an = np.radians(mid + A * (a1 - a0) / 2 * (1 - taper * f)); cu, cv, ru, rv, p = g(T, an)
        def at(o): s, c = np.sin(an), np.cos(an); r = (np.abs(s) ** p + np.abs(c) ** p) ** (-1 / p); return np.stack([cu + (ru + o) * r * s, T, cv + (rv + o) * r * c], -1)
        e = np.minimum(np.minimum(np.arange(nt), nt - 1 - np.arange(nt))[:, None], np.minimum(np.arange(na), na - 1 - np.arange(na))[None]) == 0; O = at(out + th * np.where(e, 1 - bev, 1)); I = at(out - th * .6); V = np.vstack([O.reshape(-1, 3), I.reshape(-1, 3)]); n = nt * na; F = []
        for i in range(nt - 1):
            for j in range(na - 1): a, b, c, d = i * na + j, i * na + j + 1, (i + 1) * na + j + 1, (i + 1) * na + j; F += [[a, b, c], [a, c, d], [n + a, n + c, n + b], [n + a, n + d, n + c]]
        ring = [(0, j) for j in range(na)] + [(i, na - 1) for i in range(1, nt)] + [(nt - 1, j) for j in range(na - 2, -1, -1)] + [(i, 0) for i in range(nt - 2, 0, -1)]; R = [i * na + j for i, j in ring]
        for a, b in zip(R, R[1:] + R[:1]): F += [[a, n + a, n + b], [a, n + b, b]]
        F = np.array(F); c0 = V.mean(0) - np.array([0, 0, 0]); q = O[nt // 2, na // 2] - I[nt // 2, na // 2]; f0 = F[((nt // 2) * (na - 1) + na // 2) * 4]
        if np.cross(V[f0[1]] - V[f0[0]], V[f0[2]] - V[f0[0]]) @ q < 0: F = F[:, ::-1]
        kw.setdefault('angle', 28); return k.m._put(V, F, mirror, kw)
    def drape(k, O, d, out=.004, th=.008, sel=None, bev=.35, **kw):
        """Panel laid on the model: O is a (rows, columns, 3) grid of ray starts, d the ray direction (one, or one per point). Follows the surface, out proud of it, th thick, closed."""
        m = k.m; O = np.asarray(O, float); a, b = O.shape[:2]; D = np.broadcast_to(np.asarray(d, float), O.shape); H = np.full(O.shape, np.nan)
        for i in range(a):
            for j in range(b):
                q = m.ray(O[i, j], D[i, j], sel)
                if q is not None: H[i, j] = q
        if np.isnan(H).any():                                  # a miss takes the nearest hit's distance
            t = ((H - O) * unit(D)).sum(-1); g = np.isfinite(t); I, J = np.indices(t.shape); c = cKDTree(np.c_[I[g], J[g]]); t[~g] = t[g][c.query(np.c_[I[~g], J[~g]])[1]]; H = O + unit(D) * t[..., None]
        U, V_ = np.gradient(H, axis=0), np.gradient(H, axis=1); N = unit(np.cross(U, V_)); s = np.sign((N * -D).sum()); N *= s; e = np.minimum(np.minimum(np.arange(a), a - 1 - np.arange(a))[:, None], np.minimum(np.arange(b), b - 1 - np.arange(b))[None]) == 0
        T = H + N * (out + th * np.where(e, 1 - bev, 1))[..., None]; B = H + N * (out - th * .8 - .002); n = a * b; V = np.vstack([T.reshape(-1, 3), B.reshape(-1, 3)]); F = []
        for i in range(a - 1):
            for j in range(b - 1): p, q, r, w = i * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j; F += [[p, q, r], [p, r, w], [n + p, n + r, n + q], [n + p, n + w, n + r]]
        ring = [j for j in range(b)] + [i * b + b - 1 for i in range(1, a)] + [(a - 1) * b + j for j in range(b - 2, -1, -1)] + [i * b for i in range(a - 2, 0, -1)]
        for p, q in zip(ring, ring[1:] + ring[:1]): F += [[p, n + p, n + q], [p, n + q, q]]
        F = np.array(F); f = F[(a // 2) * (b - 1) * 4 - 2 * 0]; f = F[0]
        if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ N[0, 0] < 0: F = F[:, ::-1]
        kw.setdefault('angle', 30); mir = kw.pop('mirror', False); return m._put(V, F, mir, kw)
    @staticmethod
    def quad(p, na, nb):
        """Grid between four corners p00, p0n, pn0, pnn (rows, columns)."""
        p = np.asarray(p, float); u = np.linspace(0, 1, na)[:, None, None]; v = np.linspace(0, 1, nb)[None, :, None]; return (p[0] * (1 - v) + p[1] * v) * (1 - u) + (p[2] * (1 - v) + p[3] * v) * u
    def line_holes(k, sel, r, px=None, amin=2e-5, inset=.0, bone='body', lip={}, wall={}, n=56):
        """Clean rims for openings seen from the side (trigger guards, stock windows): finds each hole in the side silhouette and lines it with a smooth wall and a rolled lip on both faces."""
        m = k.m; px = px or r / 5; lo, hi = m.bounds(sel); W = (np.ptp([lo, hi], axis=0)[[2, 1]] / px).astype(int) + 8; im = np.zeros((W[1], W[0]), np.uint8); V_ = []
        for p, q in zip(m.P, sel):
            F = p['F'][q[p['F']].all(1)]; V = p['A']['POSITION']; V_.append(V[q])
            for t in ((V[F][:, :, [2, 1]] - lo[[2, 1]]) / px + 4).round().astype(np.int32): cv2.fillConvexPoly(im, t, 255)
        V_ = np.vstack(V_); cs, h = cv2.findContours(im, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); out = []
        for c, q in zip(cs, h[0]):
            if q[3] < 0 or cv2.contourArea(c) * px * px < amin: continue
            P = c[:, 0].astype(float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1))]; P = np.stack([np.interp(np.linspace(0, d[-1], 400, False), d, np.r_[P[:, a], P[0, a]]) for a in (0, 1)], 1)
            f = np.fft.fft(P, axis=0); f[8:-7] = 0; P = np.fft.ifft(f, axis=0).real[::max(1, 400 // n)]; C = P.mean(0); P = C + (P - C) * (1 - inset); Q = (P - 4) * px + lo[[2, 1]]; hw = np.array([np.abs(V_[np.linalg.norm(V_[:, [2, 1]] - q_, axis=1) < r * 4][:, 0]).max(initial=r) for q_ in Q]); hw = np.convolve(np.r_[hw, hw, hw], np.ones(9) / 9, 'same')[len(hw):2 * len(hw)]
            for s in (1, -1): R = np.stack([s * hw, Q[:, 1], Q[:, 0]], 1); R = np.vstack([R, R[:2]]); m.tube(R, r, 10, bone=bone, **lip)
            u = np.linspace(-1, 1, 5); nn = unit(np.stack([np.roll(Q[:, 1], -1) - np.roll(Q[:, 1], 1), -(np.roll(Q[:, 0], -1) - np.roll(Q[:, 0], 1))], 1)); ctr = Q.mean(0); nn *= np.sign(((Q - ctr) * nn).sum(1).mean()); a = len(Q); V = []
            for o in (-r * .5, r * 1.2):
                for w in u: V.append(np.stack([w * hw, Q[:, 1] + nn[:, 1] * o, Q[:, 0] + nn[:, 0] * o], 1))
            V = np.vstack(V); j = np.arange(a); j1 = (j + 1) % a; F = [np.stack([w * a + j, w * a + j1, (w + 1) * a + j1], 1) for w in range(4)] + [np.stack([w * a + j, (w + 1) * a + j1, (w + 1) * a + j], 1) for w in range(4)]; F = np.vstack(F); G = F + 5 * a; F = np.vstack([F, G[:, ::-1]])
            t = V[F[0]]; nrm = np.cross(t[1] - t[0], t[2] - t[0]); inward = np.array([0, *(ctr - Q[0])[::-1]])
            if nrm @ inward < 0: F = F[:, ::-1]
            m.add(V, F, bone=bone, angle=50, **wall); out.append((ctr[::-1], hw.mean()))
        return out
    def shell(k, a, b, secs, n=32, mirror=False, twist=None, **kw):
        """loft along any line from a to b: secs (f 0..1, off_u, off_v, ru, rv, p); u is sideways (world X as far as possible), v the front."""
        a, b = np.asarray(a, float), np.asarray(b, float); t = unit(b - a); u = np.array([1., 0, 0]); u = unit(u - t * (u @ t)); v = np.cross(u, t); v = -v if v[2] < 0 else v; L = np.linalg.norm(b - a); th = np.arange(n) * 2 * np.pi / n + np.pi / n; V = []
        for f, cu, cv, ru, rv, p in secs: c, s = np.cos(th), np.sin(th); r = (np.abs(c) ** p + np.abs(s) ** p) ** (-1 / p); V.append(a + t * f * L + np.outer(cu + ru * r * c, u) + np.outer(cv + rv * r * s, v))
        m = len(secs); V.append(V[0].mean(0)[None]); V.append(V[m - 1].mean(0)[None]); V = np.vstack(V); i = np.arange(n); j = (i + 1) % n; F = []
        for q0 in range(m - 1): p, q = q0 * n, (q0 + 1) * n; F += [np.stack([p + i, q + i, q + j], 1), np.stack([p + i, q + j, p + j], 1)]
        F += [np.stack([0 * i + m * n, i, j], 1), np.stack([0 * i + m * n + 1, (m - 1) * n + j, (m - 1) * n + i], 1)]; F = np.vstack(F); c0 = V.mean(0); a, b, c = V[F[:, 0]] - c0, V[F[:, 1]] - c0, V[F[:, 2]] - c0
        if (np.cross(a, b) * c).sum() < 0: F = F[:, ::-1]
        kw.setdefault('angle', 40); return k.m._put(V, F, mirror, kw)
    def bolts(k, pts, nrm, r, h, mirror=False, **kw):
        nrm = unit(nrm)
        for p in np.atleast_2d(pts): k.m.cyl(np.asarray(p) - nrm * h * .4, np.asarray(p) + nrm * h, r, r * .85, bev=r * .2, segs=6, mirror=mirror, **kw)
    def bake_ao(k, prims, grid=90, floor=True, lo_ao=.3):
        """Occlusion from a voxel grid of the whole model into the vertex alpha of these primitives (the mech and hull shaders read it as AO)."""
        P = k.m.P; A = np.vstack([p['A']['POSITION'][p['F']].reshape(-1, 3, 3) for p in P if len(p['F'])]); lo, hi = A.min((0, 1)), A.max((0, 1)); h = (hi - lo).max() / grid; lo = lo - 6 * h; dim = np.ceil((hi + 6 * h - lo) / h).astype(int); occ = np.zeros(dim, bool); n = max(4, int(min(16, np.linalg.norm(A[:, 1] - A[:, 0], axis=1).max() / h)))
        for u in range(n + 1):
            for v in range(n + 1 - u): q = np.floor((A[:, 0] * (1 - (u + v) / n) + A[:, 1] * u / n + A[:, 2] * v / n - lo) / h).astype(int); occ[q[:, 0], q[:, 1], q[:, 2]] = True
        rs = np.random.default_rng(3); d = unit(rs.normal(size=(48, 3)))
        for i in prims:
            V, N = P[i]['A']['POSITION'], P[i]['A']['NORMAL']; ao = np.zeros(len(V)); ws = 0 * ao
            for e in d:
                c = N @ e; dd = np.where(c[:, None] < 0, -e, e); w = np.abs(c) + .05; hit = 0 * ao
                for s in (2.2, 3.6, 5.5, 8.5, 13): q = np.clip(np.floor((V + N * h * 1.3 + dd * s * h - lo) / h).astype(int), 0, dim - 1); hit = np.maximum(hit, occ[q[:, 0], q[:, 1], q[:, 2]] * (1 - s / 17))
                ao += w * (1 - hit); ws += w
            P[i]['A']['COLOR_0'][:, 3] = lo_ao + (1 - lo_ao) * np.clip(ao / ws, 0, 1) ** 1.2
    def finish(k, ao=True, grid=90):
        """Write the shader attributes of the kit's materials: call once, after the last part and before m.save()."""
        m = k.m; mine = [i for i, p in enumerate(m.P) if p['mat'] in k.D and p.get('new')]
        for i in mine:
            p = m.P[i]; V = p['A']['POSITION']; n = len(V); s, w, g, b = k.D[p['mat']]; D = np.tile([s, w, g, b], (n, 1)).astype(float)
            # bevels: thin smooth groups are bare edges, so they get the full wear
            F = p['F']; nl, lab = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(n, n)), directed=False); fl = lab[F[:, 0]]; ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) / 2; A = np.bincount(fl, ar, nl); lo = np.full((nl, 3), 1e9); hi = -lo; np.minimum.at(lo, lab, V); np.maximum.at(hi, lab, V); L = np.linalg.norm(hi - lo, axis=1); thin = A / np.maximum(L, 1e-9) ** 2 < .06
            if g == 0 and w > 0: D[thin[lab], 1] = min(1, w * 2.4); D[thin[lab], 0] = 0
            p['A']['_DETAIL'] = D; p['T']['_DETAIL'] = (5121, True); p['A']['_FOLD'] = ((V @ np.array([1., 1, .3])) * m.J['materials'][p['mat']]['extras']['matScale'] * 3)[:, None]; p['T']['_FOLD'] = (5126, False)
        if ao and mine: k.bake_ao(mine, grid)

def quiet_glow(m, bone, at, r, n=(0, 0, 1), color=(.1, .8, 1.)):
    """autoGlow (lab-materials.js) lights the whole prop when its description says 'the glowing ...' and no material is emissive.
    One small real light (a seated lens) switches that off."""
    n = unit(n); at = np.asarray(at, float); m.cyl(at - n * r * .5, at + n * r * .35, r, r * .8, segs=16, bone=bone, color=color, glow=np.asarray(color) * 1.5, wear=0)
