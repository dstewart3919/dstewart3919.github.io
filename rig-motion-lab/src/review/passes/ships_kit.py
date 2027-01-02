"""Hard-surface kit for the ship passes (group "ships"): real plate relief instead of projected smears.

A Kit takes a reviewed Model, drops the meshes named in `keep=...` or all of them, and gives it two tiled, generated
panel textures (hull, mech) plus plain glow / glass materials. Shapes are lofts whose faces are split into armour plates
with their own height, gap and tint; every part is written once for +x and mirrored. Bones, clips, name, scale, +Z front stay.
Not a pass itself: v0xx/v1xx scripts import it."""
import sys; sys.path.insert(0, '/home/claude/rig-motion-lab/src/review')
from sculpt import *
A = np.array

# ---------------------------------------------------------------- textures (tileable)
def _rects(rs, x0, y0, x1, y1, lo, hi, out):
    w, h = x1 - x0, y1 - y0
    if (w <= hi and h <= hi and rs.rand() < .55) or (w < 2 * lo and h < 2 * lo): out.append((x0, y0, x1, y1)); return
    if (w > h * rs.uniform(.6, 1.5) and w >= 2 * lo) or h < 2 * lo: c = rs.randint(lo, w - lo + 1) + x0; _rects(rs, x0, y0, c, y1, lo, hi, out); _rects(rs, c, y0, x1, y1, lo, hi, out)
    else: c = rs.randint(lo, h - lo + 1) + y0; _rects(rs, x0, y0, x1, c, lo, hi, out); _rects(rs, x0, c, x1, y1, lo, hi, out)
def _noise(rs, n, f):
    a = rs.rand(f, f).astype(np.float32); a = np.tile(a, (3, 3)); b = cv2.resize(a, (3 * n, 3 * n), interpolation=cv2.INTER_CUBIC); return b[n:2 * n, n:2 * n]
def _normal(H, k):
    gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * k; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * k; n = unit(np.dstack([-gx, gy, np.ones_like(H)])); return ((n * .5 + .5) * 255)[..., ::-1]
def panels(n=1024, seed=1, lo=34, hi=190, line=3, rivets=.35, vents=.12, grime=.35, lights=0., lcol=(1, .7, .3), contrast=.16, wear=.5, organic=0):
    rs = np.random.RandomState(seed); L = np.full((n, n), .8, np.float32); H = np.zeros((n, n), np.float32); E = np.zeros((n, n, 3), np.float32); R = []; _rects(rs, 0, 0, n, n, lo, hi, R)
    for x0, y0, x1, y1 in R:
        w, h = x1 - x0, y1 - y0; t = rs.normal(0, contrast * .6); z = rs.uniform(0, 1.6); L[y0:y1, x0:x1] += t; H[y0:y1, x0:x1] = z
        L[y0:y0 + line, x0:x1] = .16; L[y0:y1, x0:x0 + line] = .16; H[y0:y0 + line, x0:x1] = -2; H[y0:y1, x0:x0 + line] = -2
        L[y0 + line:y0 + line + 2, x0 + line:x1] += .16 * wear; L[y0 + line:y1, x0 + line:x0 + line + 2] += .12 * wear
        q = rs.rand()
        if q < vents and min(w, h) > 26:
            a, b = x0 + 9, x1 - 7; c, d = y0 + 9, y1 - 7
            for s in range(c, d - 2, 7): L[s:s + 4, a:b] = .2; H[s:s + 4, a:b] = -2.4
        elif q < vents + .2 and min(w, h) > 40:
            i = rs.randint(9, 15); cv2.rectangle(L, (x0 + i, y0 + i), (x1 - i, y1 - i), .3, 1); cv2.rectangle(H, (x0 + i, y0 + i), (x1 - i, y1 - i), z + 1.2, -1); cv2.rectangle(H, (x0 + i, y0 + i), (x1 - i, y1 - i), z - 1.5, 1)
        elif q < vents + .2 + rivets and min(w, h) > 24:
            for s in range(x0 + 10, x1 - 6, 13):
                for v in (y0 + 9, y1 - 6): cv2.circle(L, (s, v), 1, .42, -1); cv2.circle(H, (s, v), 2, z + 1.5, -1)
        if lights and rs.rand() < lights:
            v = rs.randint(y0 + 6, max(y0 + 7, y1 - 6))
            for s in range(x0 + 8, x1 - 8, 9):
                if rs.rand() < .62: E[v:v + 3, s:s + 5] = A(lcol) * rs.uniform(.5, 1); L[v:v + 3, s:s + 5] = .5
    g = _noise(rs, n, 6) * .5 + _noise(rs, n, 24) * .3 + _noise(rs, n, 96) * .2; st = cv2.blur(np.tile(rs.rand(n, n).astype(np.float32), (3, 1)), (3, 91))[n:2 * n]; st = (st - st.mean()) / st.std() * .05
    L *= 1 - grime * np.clip(g - .38, 0, 1) * 1.6; L += st * grime * 1.4; sc = _noise(rs, n, 170); L -= np.clip(sc - .86, 0, 1) * 1.1 * grime; H += _noise(rs, n, 128) * .35
    L = np.clip(L, .06, 1); warm = _noise(rs, n, 9)[..., None] * .05; C = L[..., None] * (1 + warm * A([-1., -.2, .7])); return np.clip(C, 0, 1) * 255, _normal(H, .33), E[..., ::-1] * 255, H

def rect(w, yt, yb, a=.7, b=.3, c=.3, d=.6):
    """Half section of a bevelled slab hull: 6 corners from top centre to bottom centre."""
    h = yt - yb; return [(0, yt), (w * a, yt), (w, yt - h * b), (w, yb + h * c), (w * d, yb), (0, yb)]
def ell(rx, ry, cy, n=8): t = np.linspace(0, np.pi, n + 1); return [(rx * np.sin(q), cy + ry * np.cos(q)) for q in t]
def crackle(n=1024, seed=1, cells=170, line=2.2, grime=.4, contrast=.1, pits=260, fine=1200, ink=1., veins=0., lcol=None, lights=0, **_):
    """Tileable grown skin: large plates split by dark cracks, a finer craze inside them, pits and pores."""
    rs = np.random.RandomState(seed); yy, xx = np.mgrid[0:n, 0:n]; Q = np.c_[xx.ravel(), yy.ravel()].astype(np.float32); w = np.stack([_noise(rs, n, 9), _noise(rs, n, 9)], -1).reshape(-1, 2) * 46; Q2 = (Q + w) % n
    def vor(c):
        p = rs.rand(c, 2) * n; d, i = cKDTree(p, boxsize=n).query(Q2, k=2); return (d[:, 1] - d[:, 0]).reshape(n, n).astype(np.float32), i[:, 0].reshape(n, n)
    e, i = vor(cells); f, j = vor(fine); t = rs.normal(0, contrast, cells)[i].astype(np.float32); u = np.clip(e / 34, 0, 1); L = .84 + t * .5; H = np.sqrt(u) * 5; L *= 1 - .38 * ink * (1 - np.clip(e / 13, 0, 1)); L[e < line * 1.7] *= 1 - .68 * ink; H[e < line * 1.7] -= 1.2; q = f < 1.5; L[q] *= .82; H[q] -= .5
    for _ in range(pits): x, y, r = rs.randint(0, n), rs.randint(0, n), rs.randint(2, 6); cv2.circle(L, (x, y), r, .34, -1); cv2.circle(H, (x, y), r + 1, 0., -1)
    g = _noise(rs, n, 7) * .55 + _noise(rs, n, 30) * .45; L *= 1 - grime * np.clip(g - .35, 0, 1) * 1.4; H += _noise(rs, n, 90) * .7; warm = _noise(rs, n, 8)[..., None] * .08; L = np.clip(L, .06, 1); return np.clip(L[..., None] * (1 + warm * A([-1.2, -.2, .8])), 0, 1) * 255, _normal(cv2.GaussianBlur(H, (0, 0), .8), .3 * (.4 + .6 * ink)), (np.clip(1 - e / 9, 0, 1) ** 2 * (.3 + .7 * _noise(rs, n, 12)))[..., None] * A(lcol or (1, 1, 1))[::-1] * 255 * veins, H
def spl(P, n):
    """n points on a smooth curve through the rows of P (any width)."""
    from scipy.interpolate import PchipInterpolator as I
    P = np.asarray(P, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[:, :3], axis=0), axis=1))]; return I(s / s[-1], P)(np.linspace(0, 1, n))
def pack(m):
    """Store equal buffer views once (index lists, joints and weights of the plate runs), so the file stays small."""
    f = os.path.join(REPO, m.src); t = open(f).read(); q = re.search(r'"([A-Za-z0-9+/=]{200,})"', t); b = zlib.decompress(base64.b64decode(q[1])); n = struct.unpack_from('<I', b, 12)[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]; seen, views, out, mp, off = {}, [], [], {}, 0
    for i, v in enumerate(J['bufferViews']):
        d = B[v['byteOffset']:v['byteOffset'] + v['byteLength']]; key = (d, v.get('target'), v.get('byteStride'))
        if key not in seen: seen[key] = len(views); views.append({**v, 'byteOffset': off}); d += b'\0' * (-len(d) % 4); out.append(d); off += len(d)
        mp[i] = seen[key]
    for a in J['accessors']: a['bufferView'] = mp[a['bufferView']]
    for a in J.get('images', []): a['bufferView'] = mp[a['bufferView']] if 'bufferView' in a else None
    bl = b''.join(out); J['bufferViews'] = views; J['buffers'] = [dict(byteLength=len(bl))]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); g = b'glTF' + struct.pack('<III4s', 2, 28 + len(js) + len(bl), len(js), b'JSON') + js + struct.pack('<I4s', len(bl), b'BIN\0') + bl
    open(f, 'w').write(t[:q.start()] + '"' + base64.b64encode(zlib.compress(g, 9)).decode() + '"' + t[q.end():]); old = int(subprocess.run(['git', '-C', REPO, 'cat-file', '-s', f'{BASE}:{m.src}'], capture_output=True).stdout); print('packed %.2f MB, limit %.2f' % (os.path.getsize(f) / 1e6, old * 1.5e-6), 'OVER' if os.path.getsize(f) > old * 1.5 else 'ok')
class Kit:
    def __init__(k, m, seed=1, tile=14., mtile=7., lcol=(1., .55, .18), rough=.55, metal=.35, n=1024, keep=None, tex={}, mech={}, lgain=2.2, normal=.9, q=76, texf=None, texm=None, scale=1., eg=1.6, lg=3., ecol=None, parallax=True):
        k.m, k.rs, k.tile, k.mtile = m, np.random.RandomState(seed), tile, mtile; J = m.J; k.node, k.mesh, k.W = m.P[0]['node'], m.P[0]['mesh'], m.P[0]['W']
        if keep is None: m.P = []
        k.base0 = 0; k.bones = list(m.bones) or ['body']; img, mats = [], []
        def im(a, q_): img.append(dict(_new=cv2.imencode('.webp', np.clip(a, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q_])[1].tobytes(), mimeType='image/webp')); return len(img) - 1
        def mat(name, b, no, e, rough, metal):
            d = dict(name=name, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=im(b, q)), metallicFactor=metal, roughnessFactor=rough), normalTexture=dict(index=im(no, q - 4), scale=normal))
            if e is not None and e.max() > 0: d['emissiveTexture'] = dict(index=im(e, 70)); d['emissiveFactor'] = [1., 1., 1.]; d['extensions'] = {'KHR_materials_emissive_strength': dict(emissiveStrength=lgain)}
            return d
        k.sc = scale; b, no, e, h = (texf or panels)(**{**dict(n=n, seed=seed, lcol=lcol), **tex}); mats.append(mat('Hull plating (generated)', b, no, e, rough, metal))
        b, no, e, h = (texm or panels)(**{**dict(n=512, seed=seed + 50, lo=9, hi=60, line=3, vents=.4, contrast=.3, rivets=.15, lcol=lcol, lights=.05), **mech}); mats.append(mat('Machinery (generated)', b, no, e, .5, .55))
        def flat(name, r, me, glow=0, **x): d = dict(name=name, doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=me, roughnessFactor=r), **x); d.update(emissiveFactor=[float(v) for v in A(lcol) / max(lcol)], extensions={'KHR_materials_emissive_strength': dict(emissiveStrength=glow)}) if glow else None; return d
        mats += [flat('Lights', .5, 0, lg), flat('Bare metal', .38, .85), flat('Glass', .06, .1), flat('Engine glow', .5, 0, eg)]
        if ecol is not None: mats[5]['emissiveFactor'] = [float(v) for v in ecol]
        J['materials'], J['images'] = mats, img; J['textures'] = [dict(extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(len(img))]
        for e in ('EXT_texture_webp', 'KHR_materials_emissive_strength'): m._ext(e)
        k.b = {}; k.bone = 'body'; k.mir = True; k.note = []; k.jc = A([1., 1, 1])
    HULL, MECH, LIGHT, METAL, GLASS, GLOW = 0, 1, 2, 3, 4, 5
    def newmat(k, name, rough, metal, glow=None, gain=1., alpha=None):
        d = dict(name=name, doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[1., 1., 1., alpha or 1.], metallicFactor=metal, roughnessFactor=rough))
        if glow is not None: d['emissiveFactor'] = [float(v) for v in A(glow, float) / max(glow)]; d['extensions'] = {'KHR_materials_emissive_strength': dict(emissiveStrength=float(gain))}
        if alpha: d['alphaMode'] = 'BLEND'
        k.m.J['materials'].append(d); return len(k.m.J['materials']) - 1
    def nozfx(k, at, d, r, color, len_=6., both=True):
        for s in ((1, -1) if both and abs(at[0]) > .01 else (1,)): k.note.append(dict(type='thruster', at=[round(float(v), 3) for v in A(at) * [s, 1, 1]], dir=[int(v) if float(v).is_integer() else round(float(v), 3) for v in A(d, float) * [s, 1, 1]], r=round(r, 3), len=round(r * len_, 3), color=list(color)))
    # ---- raw faces
    def tri(k, V, N, F, mat, col, uv=None, mir=None, bone=None):
        """V n x 3, N n x 3 (or one normal), F, colour (linear, per vertex or one)."""
        V = np.asarray(V, float).reshape(-1, 3); n = len(V); N = np.broadcast_to(np.asarray(N, float), (n, 3)); C = np.broadcast_to(np.asarray(col, float), (n, 3)); F = np.asarray(F, np.int64).reshape(-1, 3); bone = bone or k.bone
        if uv is None: uv = np.zeros((n, 2))
 
        quad = n == 4 and len(F) == 2 and (F == [[0, 1, 2], [0, 2, 3]]).all()
        def put(V, N, F, b, C=C, uv=uv):
            q = k.b.setdefault((mat, quad), dict(V=[], N=[], C=[], U=[], B=[], F=[], n=0)); q['V'].append(V); q['N'].append(N); q['C'].append(C); q['U'].append(uv); q['B'].append(np.full(n, k.bones.index(b))); q['F'].append(F + q['n']); q['n'] += n
        put(V, N, F, bone)
        if k.mir if mir is None else mir:
            b = bone; b2 = b.replace('.L', '.\0').replace('.R', '.L').replace('.\0', '.R'); b2 = b2 if b2 in k.bones and b2 != b else b[:-1] + dict(L='R', R='L').get(b[-1], b[-1]); b = b2 if b2 in k.bones else b; put(V[::-1] * [-1, 1, 1], N[::-1] * [-1, 1, 1], F, b, C[::-1], uv[::-1]) if quad else put(V * [-1, 1, 1], N * [-1, 1, 1], F[:, ::-1], b)
    def _uv(k, P, n, mat, off=None):
        r = A([0, 0, 1.]) if abs(n[2]) < .8 else A([1., 0, 0]); v = unit(np.cross(n, r)); u = np.cross(v, n); t = k.tile if mat == 0 else k.mtile; return np.c_[P @ u, P @ v] / t + (k.rs.randint(0, 32, 2) / 32 if off is None else off)
    def face(k, P, mat=0, col=(.5, .5, .5), out=None, off=None, uv=None, **kw):
        """Flat convex polygon. out: a point it must face away from (or None: right-hand order)."""
        P = np.asarray(P, float); c = P.mean(0); n = np.cross(P - c, np.roll(P, -1, 0) - c).sum(0); l = np.linalg.norm(n)
        if l < 1e-6: return None
        n = n / l; co = np.asarray(col, float)
        if out is not None and (c - np.asarray(out, float)) @ n < 0: P = P[::-1]; n = -n; co = co[::-1] if co.ndim == 2 else co
        k.tri(P, n, [[0, i, i + 1] for i in range(1, len(P) - 1)], mat, co, k._uv(P, n, mat, off) if uv is None else uv, **kw); return n
    # ---- armour plates over a quad a b c d (a-b along u, a-d along v, right-hand outward)
    def pick(k, pal):
        w = A([p[0] for p in pal], float); return A(pal[k.rs.choice(len(pal), p=w / w.sum())][1], float) * k.rs.uniform(.86, 1.12)
    def plates(k, q, cell=(5, 3), h=(.12, .5), gap=.14, pal=((1, (.5, .5, .5)),), mat=0, under=(.05, .05, .055), big=0., bigh=(.8, 1.6), gre=.12, win=.0, wincol=None, cham=.35, skip=.0, colfn=None, base=True, smooth=False, wmat=None, gcol=(.09, .09, .1), hide=None, **kw):
        q = np.asarray(q, float); a, b, c, d = q; n = np.cross(c - a, d - b); l = np.linalg.norm(n)
        if l < 1e-5: return
        n = n / l; S = lambda u, v: (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v; U = (np.linalg.norm(b - a) + np.linalg.norm(c - d)) / 2; V = (np.linalg.norm(d - a) + np.linalg.norm(c - b)) / 2
        if base: k.face(q, 1, under, off=None, **kw)
        R = []
        def cut(u0, u1, v0, v1):
            w, t = (u1 - u0) * U, (v1 - v0) * V
            if w > cell[0] * k.rs.uniform(.75, 1.7) and w / cell[0] >= t / cell[1] * .6: s = k.rs.uniform(.35, .65); m_ = u0 + (u1 - u0) * s; cut(u0, m_, v0, v1); cut(m_, u1, v0, v1)
            elif t > cell[1] * k.rs.uniform(.75, 1.7): s = k.rs.uniform(.35, .65); m_ = v0 + (v1 - v0) * s; cut(u0, u1, v0, m_); cut(u0, u1, m_, v1)
            else: R.append((u0, u1, v0, v1))
        cut(0, 1, 0, 1)
        for u0, u1, v0, v1 in R:
            if k.rs.rand() < skip: continue
            P = A([S(u0, v0), S(u1, v0), S(u1, v1), S(u0, v1)])
            if hide is not None and all(hide(p) for p in P): continue
            H = k.rs.uniform(*h) if k.rs.rand() >= big else k.rs.uniform(*bigh); col = k.pick(pal)
            if colfn is not None:
                r = colfn(P.mean(0)); col = A(r, float) * k.rs.uniform(.88, 1.1) if r is not None else col
            T = k.slab(P, n, H, gap, cham * min(H, .5), mat, col, **kw)
            if T is None or len(T) != 4: continue
            c0 = T.mean(0); e1, e2 = T[1] - T[0], T[3] - T[0]; L1, L2 = np.linalg.norm(e1), np.linalg.norm(e2)
            if min(L1, L2) < .5: continue
            r = k.rs.rand()
            if r < gre:
                for _ in range(k.rs.randint(1, 4)):
                    s, t = k.rs.uniform(.14, .34, 2); x, y = k.rs.uniform(-.28, .28, 2); o = c0 + e1 * x + e2 * y; Q = A([o - e1 * s / 2 - e2 * t / 2, o + e1 * s / 2 - e2 * t / 2, o + e1 * s / 2 + e2 * t / 2, o - e1 * s / 2 + e2 * t / 2]); k.slab(Q, n, k.rs.uniform(.15, .5), 0, .05, 1, A(gcol) * k.rs.uniform(.7, 1.6), **kw)
            elif r < gre + win:
                w, g = min(.55, L1 * .12), min(.16, L2 * .1); m_ = int(L1 * .8 / (w * 1.9))
                for i in range(m_):
                    if k.rs.rand() < .3: continue
                    o = c0 + e1 / L1 * ((i - (m_ - 1) / 2) * w * 1.9) + n * .03; f1, f2 = e1 / L1 * w / 2, e2 / L2 * g / 2; k.face([o - f1 - f2, o + f1 - f2, o + f1 + f2, o - f1 + f2], wmat or 2, wincol if wincol is not None else (.4, .3, .2), off=0, **kw)
    def slab(k, P, n, H, gap, ch, mat, col, side=.5, foot=.28, **kw):
        """One raised plate on polygon P (n outward): gap to its neighbours, chamfered rim. Returns its top."""
        P = np.asarray(P, float); m = len(P); E = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1); keep = E > .02
        if keep.sum() < 3: return None
        P = P[keep]; m = len(P); c = P.mean(0); d = np.linalg.norm(P - c, axis=1, keepdims=True)
        def inset(Q, g):
            o = []
            for i in range(m):
                e0, e1 = unit(Q[i] - Q[i - 1]), unit(Q[(i + 1) % m] - Q[i]); n0, n1 = np.cross(n, e0), np.cross(n, e1); b = n0 + n1; o.append(Q[i] + b * g / max(1 + n0 @ n1, .35))
            return A(o)
        r = np.min([np.linalg.norm(np.cross(c - P[i], unit(P[(i + 1) % m] - P[i]))) for i in range(m)])
        if r < .06: return None
        gap = min(gap / 2, r * .25); ch = min(ch, r * .35, H * .8); B = inset(P, gap); T0 = B + n * (H - ch); T = inset(B, ch) + n * H; col = A(col, float); off = k.rs.rand(2)
        k.face(T, mat, col, off=off, **kw); ch = ch if r > .45 and H > .14 else 0; edge = A([[0, 0], [.09, 0], [.09, .012], [0, .012]]) + .02
        T0 = T0 if ch else T
        for i in range(m):
            j = (i + 1) % m
            if ch > 1e-3: k.face([T0[i], T0[j], T[j], T[i]], mat, np.minimum(col * 1.18, 1), uv=edge + .3, **kw)
            k.face([B[i], B[j], T0[j], T0[i]], mat, [col * foot] * 2 + [col * side * 1.4] * 2, uv=edge, **kw)
        return T
    # ---- lofts
    def loft(k, st, styles, cap0=None, cap1=None, **kw):
        """st: [(z, [(x, y), ...right half from top centre to bottom centre])...] nose to tail or tail to nose; styles: one dict per strip (or one for all)."""
        st = [(z, np.asarray(p, float)) for z, p in st]; K = len(st[0][1]); sy = 1 if st[0][0] < st[-1][0] else -1
        for (z0, p0), (z1, p1) in zip(st[:-1], st[1:]):
            for j in range(K - 1):
                s = styles[j] if isinstance(styles, (list, tuple)) else styles
                if s is None: continue
                a, b, c, d = [*p0[j], z0], [*p1[j], z1], [*p1[j + 1], z1], [*p0[j + 1], z0]; Q = [a, b, c, d] if sy > 0 else [b, a, d, c]
                k.plates(Q, **{**s, **kw})
        for (z, p), s, e in ((st[0], cap0, -sy), (st[-1], cap1, sy)):
            if s is None: continue
            t, b = p[0], p[-1]; cy = np.linspace(t[1], b[1], K)
            for j in range(K - 1):
                a, b_, c, d = [0, cy[j], z], [p[j][0], p[j][1], z], [p[j + 1][0], p[j + 1][1], z], [0, cy[j + 1], z]; Q = [a, b_, c, d] if e < 0 else [b_, a, d, c]
                k.plates(Q, **{**s, **kw})
    def frus(k, c, y0, y1, bot, top, shift=(0, 0), style=None, topstyle=None, cut=0., mirror=False, under=False, hole=None, **kw):
        """Tier: rectangle (w, l) at y0 to (w, l) at y1 centred on (x, z), corners cut by `cut` (share of width). Centre tiers are drawn whole."""
        cx, cz = c; m0 = k.mir; k.mir = mirror
        def ring(w, l, y, x, z):
            w, l = w / 2, l / 2; e = min(w, l) * cut; r = [(w, l - e), (w, -l + e), (w - e, -l), (-w + e, -l), (-w, -l + e), (-w, l - e), (-w + e, l), (w - e, l)] if cut else [(w, l), (w, -l), (-w, -l), (-w, l)]; return A([(x + a, y, z + b) for a, b in r])
        B, T = ring(*bot, y0, cx, cz), ring(*top, y1, cx + shift[0], cz + shift[1]); n = len(B)
        for i in range(n): j = (i + 1) % n; k.plates([B[i], B[j], T[j], T[i]], **{**style, **kw})
        ts = {**(topstyle or style), **kw}
        if hole: hw, hl, hz = hole; ts['hide'] = lambda p: abs(p[0] - cx) < hw / 2 - .2 and abs(p[2] - hz) < hl / 2 - .2
        if cut: e = 0; k.plates([T[0], T[1], T[4], T[5]], **ts); k.plates([T[7], T[0], T[5], T[6]], **ts); k.plates([T[1], T[2], T[3], T[4]], **ts)
        else: k.plates([T[0], T[1], T[2], T[3]], **ts)
        if under: k.plates([B[3], B[2], B[1], B[0]] if not cut else [B[5], B[4], B[1], B[0]], **ts)
        k.mir = m0
    def box(k, c, s, col=(.1, .1, .11), mat=1, R=None, ch=None, mirror=None, **kw):
        c, h = np.asarray(c, float), np.asarray(s, float) / 2; R = np.eye(3) if R is None else R; ch = min(h) * .18 if ch is None else ch; off = k.rs.rand(2)
        for ax in range(3):
            for sg in (1, -1):
                n = np.zeros(3); n[ax] = sg; u, v = np.zeros(3), np.zeros(3); u[(ax + 1) % 3] = 1; v[(ax + 2) % 3] = sg; hu, hv = h[(ax + 1) % 3], h[(ax + 2) % 3]
                f = lambda a, b, dz=0: R @ (n * (h[ax] - dz) + u * a + v * b) + c
                k.face([f(-hu + ch, -hv + ch), f(hu - ch, -hv + ch), f(hu - ch, hv - ch), f(-hu + ch, hv - ch)], mat, col, off=off, mir=mirror, **kw)
        if ch > 0:
            for ax in range(3):
                b1, b2 = (ax + 1) % 3, (ax + 2) % 3
                for s1 in (1, -1):
                    for s2 in (1, -1):
                        P = []
                        for e, q in ((-1, 0), (1, 0), (1, 1), (-1, 1)): p = np.zeros(3); p[ax] = e * (h[ax] - ch); p[b1] = s1 * (h[b1] - (ch if q else 0)); p[b2] = s2 * (h[b2] - (0 if q else ch)); P.append(R @ p + c)
                        k.face(P, mat, np.minimum(A(col) * 1.25, 1), out=c, off=off, mir=mirror, **kw)
    # ---- round parts (smooth normals)
    def lathe(k, at, d, prof, col=(.2, .2, .21), mat=3, segs=24, mirror=None, crease=35, uvk=None, **kw):
        """prof: rows (distance along d, radius[, colour]) in metres."""
        at, d = np.asarray(at, float), unit(d); u = unit(np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])); v = np.cross(d, u); th = np.arange(segs + 1) * 2 * np.pi / segs; C = np.outer(np.cos(th), u) + np.outer(np.sin(th), v)
        for i in range(len(prof) - 1):
            (s0, r0), (s1, r1) = prof[i][:2], prof[i + 1][:2]; c0, c1 = (A(p[2] if len(p) > 2 else col, float) for p in prof[i:i + 2]); ds, dr = s1 - s0, r1 - r0; l = np.hypot(ds, dr)
            if l < 1e-6: continue
            nr, na = ds / l, -dr / l
            def seg_n(q):
                if not 0 <= q < len(prof) - 1: return None
                a, b = prof[q][:2], prof[q + 1][:2]; e = np.hypot(b[0] - a[0], b[1] - a[1]); return A([(b[0] - a[0]) / e, -(b[1] - a[1]) / e]) if e > 1e-6 else None
            me = A([nr, na]); out = []
            for q in (i - 1, i + 1): o = seg_n(q); out.append(unit(me + o) if o is not None and me @ o > np.cos(np.radians(crease)) else me)
            V = np.vstack([at + d * s0 + C * r0, at + d * s1 + C * r1]); N = np.vstack([C * out[0][0] + d * out[0][1], C * out[1][0] + d * out[1][1]]); n = segs + 1; F = []
            for j in range(segs): F += [[j, j + 1, n + j + 1], [j, n + j + 1, n + j]]
            t = k.tile if mat == 0 else k.mtile; x = np.tile(np.round(max(r0, r1) * 2 * np.pi / t * 2 + .5) / 2 * th / (2 * np.pi), 2); y = np.r_[np.full(n, s0), np.full(n, s1)] / t
            k.tri(V, N, F, mat, np.vstack([np.tile(c0, (n, 1)), np.tile(c1, (n, 1))]), np.c_[y, x], mir=mirror, **kw)
    def nozzle(k, at, d, r, L=None, col=(.07, .07, .075), ring=(.22, .2, .18), glow=(1., .55, .2), fx=True, segs=24, mirror=None, flare=1.12, gl=.45, flen=6.):
        """Engine bell: starts at `at` (hull face), opens along d; ribbed shell, thick lip, deep dark throat, lit core."""
        L = L or r * 1.5; c, g = A(col), A(ring); a = r * .16; k.lathe(at, d, [(-L * .15, r * .98, c), (L * .1, r * .98, c), (L * .12, r * 1.08, g), (L * .22, r * 1.08, g), (L * .24, r, c * .7), (L * .42, r * .99, c * .7), (L * .44, r * 1.06, c * 1.6), (L * .5, r * 1.06, c * 1.6), (L * .52, r, c), (L * .84, r * flare * .97, c * 1.3), (L * .86, r * flare * 1.05, g), (L, r * flare * 1.05, g), (L, r * flare * .92, g * .8), (L * .7, r * .84, c * .5), (L * .3, r * .7, c * .35), (L * .28, r * .52, c * .3), (L * .34, r * .5, c * .6), (L * .34, r * .46, c)], mat=3, segs=segs, mirror=mirror)
        k.lathe(A(at) + unit(d) * L * .3, d, [(0, r * .5, A(glow) * [.8, .4, .3]), (L * .06, r * .3, A(glow) * [1, .6, .5]), (L * .08, 0, A(glow) * [1, .7, .6])], mat=5, segs=max(12, segs // 2), mirror=mirror); k.lathe(A(at) + unit(d) * L * .305, d, [(0, r * .62, A(glow) * gl * [.5, .15, .1]), (0.02, r * .52, A(glow) * gl * [.9, .4, .3])], mat=5, segs=segs, mirror=mirror)
        d = unit(d); u = unit(np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])); v = np.cross(d, u)
        for i in range(8): t = i * np.pi / 4 + .2; e = u * np.cos(t) + v * np.sin(t); f = np.cross(d, e); k.box(A(at) + d * L * .32 + e * r * 1.05, (r * .16, r * .14, L * .3), c * 1.3, 3, R=np.stack([f, e, d], 1), mirror=mirror, ch=0)
        if fx: k.nozfx(A(at) + d * L * 1.0, d, r * .62, glow, flen, both=(k.mir if mirror is None else mirror))
    def turret(k, at, s=1., col=(.1, .1, .11), up=(0, 1, 0), fwd=(0, 0, 1), barrels=2, mirror=None, el=8):
        at, y = np.asarray(at, float), unit(up); z = unit(A(fwd, float) - y * (A(fwd, float) @ y)); x = np.cross(y, z); R = np.stack([x, y, z], 1); c = A(col, float)
        k.lathe(at - y * .4 * s, y, [(0, 1.25 * s), (.75 * s, 1.25 * s), (.85 * s, 1.1 * s), (.85 * s, 0)], c * .7, 3, 14, mirror); k.box(at + y * .95 * s, (1.7 * s, 1. * s, 2. * s), c, 0, R, .28 * s, mirror); k.box(at + y * 1. * s + z * 1.05 * s, (1.3 * s, .55 * s, .5 * s), c * .6, 3, R, .1 * s, mirror); k.box(at + y * 1.55 * s - z * .4 * s, (.6 * s, .3 * s, .7 * s), c * 1.4, 1, R, .08 * s, mirror)
        q = rotm(x, -el) @ z
        for i in range(barrels): o = at + y * 1. * s + z * 1.2 * s + x * (i - (barrels - 1) / 2) * .62 * s; k.lathe(o, q, [(0, .2 * s), (.7 * s, .2 * s), (.72 * s, .13 * s), (2.3 * s, .12 * s), (2.32 * s, .18 * s), (2.7 * s, .18 * s), (2.7 * s, .1 * s), (2.3 * s, .09 * s)], c * .55, 3, 8, mirror)
    def tube(k, path, r, col=(.12, .12, .13), mat=3, segs=8, mirror=None, sec=(1, 1), up=None, uvl=None, **kw):
        """Smooth tube; r per point; sec: ellipse (across, along up)."""
        P = np.asarray(path, float); n = len(P); r = np.broadcast_to(np.asarray(r, float), n); T = unit(np.gradient(P, axis=0)); u = unit(np.cross(T[0], up if up is not None else ([0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0]))); th = np.arange(segs + 1) * 2 * np.pi / segs; V, N, U = [], [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = k.tile if mat == 0 else k.mtile
        for i in range(n):
            u = unit(np.cross(T[i], up)) if up is not None else unit(u - T[i] * (u @ T[i])); v = np.cross(u, T[i]) if up is not None else np.cross(T[i], u); V += list(P[i] + r[i] * (np.outer(np.cos(th) * sec[0], u) + np.outer(np.sin(th) * sec[1], v))); dr = np.gradient(r, L)[i] if n > 1 else 0; N += list(unit(np.outer(np.cos(th) / sec[0], u) + np.outer(np.sin(th) / sec[1], v) - T[i] * dr)); U += list(np.c_[np.full(segs + 1, L[i] / t), th / (2 * np.pi) * max(.5, np.round(2 * np.pi * r.max() / t * 2) / 2)])
        F = []; m = segs + 1; a, b, c = V[0], V[1], V[m]; fl = up is not None
        for i in range(n - 1):
            for j in range(segs): p, q = i * m + j, (i + 1) * m + j; F += [[p, p + 1, q + 1], [p, q + 1, q]]
        F = A(F); Va, Na = A(V), A(N); g = (np.cross(Va[F[:, 1]] - Va[F[:, 0]], Va[F[:, 2]] - Va[F[:, 0]]) * Na[F[:, 0]]).sum(1).sum() < 0; F = F[:, ::-1] if g else F; co = np.asarray(col, float)
        if co.ndim == 2: co = np.repeat(co, m, 0)
        k.tri(Va, Na, F, mat, co, A(U), mir=mirror, **kw)
        for i, s in ((0, -1), (n - 1, 1)):
            if r[i] > .03: k.face(Va[i * m:i * m + segs], mat, co[i * m] if co.ndim == 2 else co, out=P[i] - T[i] * s, off=0, mir=mirror, **kw)
    def antenna(k, at, h, r=.09, col=(.08, .08, .09), mirror=None, tip=True):
        at = np.asarray(at, float); k.lathe(at - [0, .2, 0], (0, 1, 0), [(0, r * 3), (.2 + h * .08, r * 2.6), (.2 + h * .1, r * 1.3), (h * .55, r), (h * .56, r * 1.8), (h * .6, r * 1.8), (h * .61, r * .7), (h, r * .35)], col, 3, 6, mirror)
        if tip: k.box(at + [0, h, 0], (.2, .2, .2), (.8, .5, .3), 2, mirror=mirror, ch=0)
    def crystal(k, at, d, L, r, mat, col, sides=6, base=.75, mirror=None, tw=0.):
        at, d = np.asarray(at, float), unit(d); u = unit(np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])); v = np.cross(d, u); th = np.arange(sides) * 2 * np.pi / sides + tw; j = k.rs.uniform(.75, 1.15, sides); ring = lambda s, q: at + d * s + (np.outer(np.cos(th), u) + np.outer(np.sin(th), v)) * (q * j)[:, None]; B, M = ring(0, r * base), ring(L * k.rs.uniform(.5, .68), r); tip = at + d * L; c = A(col, float)
        for i in range(sides):
            e = (i + 1) % sides; s = k.rs.uniform(.7, 1.25); k.face([B[i], B[e], M[e], M[i]], mat, np.minimum([c * s * .45, c * s * .45, c * s, c * s], 1), out=at + d * L * .4, off=0, mir=mirror); k.face([M[i], M[e], tip], mat, np.minimum([c * s, c * s, c * s * 1.5 + .18], 1), out=at + d * L * .4, off=0, mir=mirror)
    def grid(k, G, mat=0, col=(.5, .5, .5), closed=False, uvs=None, mirror=None, crease=None, flip=None, **kw):
        """Smooth surface from points G[i][j]; col one colour or per point; normals from the grid."""
        G = np.asarray(G, float); a, b = G.shape[:2]; du = np.gradient(G, axis=0); dv = (np.roll(G, -1, 1) - np.roll(G, 1, 1)) if closed else np.gradient(G, axis=1)
        if closed and np.allclose(G[:, 0], G[:, -1]): dv[:, 0] = dv[:, -1] = G[:, 1] - G[:, -2]
        N = np.cross(du, dv); l = np.linalg.norm(N, axis=2)
        for i in range(a):
            z = l[i] < 1e-7
            if z.any(): N[i][z] = N[min(i + 1, a - 1) if i < a / 2 else max(i - 1, 0)][z]
        N = unit(N); F = []
        for i in range(a - 1):
            for j in range(b - 1): p = i * b + j; F += [[p, p + b, p + b + 1], [p, p + b + 1, p + 1]]
        F = A(F)
        if flip: N = -N; F = F[:, ::-1]
        t = k.tile if mat == 0 else k.mtile; lu = np.r_[np.zeros((1, b)), np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2), 0)].mean(1); lv = np.c_[np.zeros(a), np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2), 1)].max(0); U = np.dstack(np.meshgrid(lu / t, lv / t, indexing='ij')) if uvs is None else uvs; C = np.asarray(col, float); k.tri(G, N.reshape(-1, 3), F, mat, C.reshape(-1, 3) if C.ndim == 3 else C, U.reshape(-1, 2), mir=mirror, **kw)
    def fin(k, Q, t0, t1, style, edge=None, fr=(.16, .84), back=None, mirror=None, sides=(1, -1)):
        """Wing or fin with real thickness: Q = root LE, root TE, tip TE, tip LE; half thickness t0 at the root, t1 at the tip; six-sided section, closed tip."""
        Q = np.asarray(Q, float); n = unit(np.cross(Q[1] - Q[0], Q[3] - Q[0])); L = lambda f, s, r: (Q[0] * (1 - f) + Q[1] * f + n * s * t0) if r else (Q[3] * (1 - f) + Q[2] * f + n * s * t1); m0 = k.mir; k.mir = m0 if mirror is None else mirror
        for s in sides:
            for a, b, sa, sb, st in ((0, fr[0], 0, s, edge or style), (fr[0], fr[1], s, s, style if s > 0 or back is None else back), (fr[1], 1, s, 0, edge or style)): q = [L(a, sa, 1), L(b, sb, 1), L(b, sb, 0), L(a, sa, 0)]; k.plates(q if s > 0 else q[::-1], **st)
        c = [L(0, 0, 0), L(fr[0], 1, 0), L(fr[1], 1, 0), L(1, 0, 0), L(fr[1], -1, 0), L(fr[0], -1, 0)]; k.face(c, 0, (edge or style)['pal'][0][1], out=Q.mean(0)); k.mir = m0
    # ---- grown, smooth parts
    def seg(k, P, n, col, mat=0, flare=.12, sec=(1, 1), up=None, segs=12, sub=3, seam=(.35, .33, .3), tip=None, mirror=None, bone=None, colfn=None, over=.18):
        """Limb, horn or claw built of n overlapping plates along rows (x, y, z, r) of P; tip: colour the last plates run to."""
        kw = dict(mirror=mirror, **({'bone': bone} if bone else {})); C = spl(P, 200); u = np.linspace(0, 1, 200); at = lambda t: np.array([np.interp(t, u, C[:, i]) for i in range(4)]); col = A(col, float); E = np.linspace(0, 1, n + 1)
        for i in range(n):
            t = np.linspace(E[i], min(1, E[i + 1] + over / n), sub + 1); R = A([at(q) for q in t]); f = 1 + flare * np.linspace(0, 1, sub + 1) if i < n - 1 else np.ones(sub + 1); c = col if tip is None else col * (1 - E[i] ** 2) + A(tip) * E[i] ** 2; c = c * k.rs.uniform(.9, 1.08); cc = np.outer(np.linspace(1, 1, sub + 1), c); cc[0] *= .55; k.tube(R[:, :3], np.maximum(R[:, 3] * f, .004), cc, mat, segs, sec=sec, up=up, **kw)
    def path(k, rows):
        """Body along a curve in the x = 0 plane: rows (z, y, half width, up, down[, squareness]) nose to tail."""
        k.pr = spl(np.c_[np.zeros(len(rows)), [r[1] for r in rows], [r[0] for r in rows], [r[2] for r in rows], [r[3] for r in rows], [r[4] for r in rows], [(r[5] if len(r) > 5 else 1.) for r in rows]], 400); k.pt = unit(np.gradient(k.pr[:, :3], axis=0))
    def surf(k, t, a, out=0.):
        """Point and normal on the body: t 0..1 nose to tail, a degrees from the top over the +x side."""
        def P(t, a): i = np.clip(t, 0, 1) * 399; f = lambda M: np.array([np.interp(i, np.arange(400), M[:, c]) for c in range(M.shape[1])]); r, T = f(k.pr), unit(f(k.pt)); X = A([1., 0, 0]); Y = np.cross(X, T); Y = Y if Y[1] > 0 else -Y; s, c = np.sin(np.radians(a)), np.cos(np.radians(a)); q = r[6]; return r[:3] + X * r[3] * np.sign(s) * abs(s) ** q + Y * (r[4] if c > 0 else r[5]) * np.sign(c) * abs(c) ** q
        p = P(t, a); d1, d2 = P(t + .004, a) - P(t - .004, a), P(t, a + 2) - P(t, a - 2); n = unit(np.cross(d1, d2)); n = n if n @ (p - A([0, *[np.interp(t * 399, np.arange(400), k.pr[:, c]) for c in (1, 2)]])) > 0 else -n; return p + n * out, n
    def shells(k, edges, a0, a1, col, mat=0, flare=.05, lip=.03, na=14, nt=5, colfn=None, over=.12, lift=0., mirror=None, scal=0.):
        """Overlapping carapace bands between body angles a0..a1; each band flares to a real lip at its rear edge. scal: scalloped edge."""
        col = A(col, float); size = k.pr[:, 3].max()
        for i in range(len(edges) - 1):
            e0, e1 = edges[i], edges[i + 1]; w = e1 - e0; G, C = [], []; s = k.rs.uniform(.92, 1.07); T = list(np.linspace(0, 1 + over, nt + 1)) + [1 + over, .9 + over]
            for j, q in enumerate(T):
                o = lift * size + flare * size * min(q, 1.) ** 1.6 - (lip * size if j == nt + 1 else lip * size * 1.6 if j == nt + 2 else 0); g, cc = [], []
                for a in np.linspace(a0, a1, na):
                    v = (a - a0) / (a1 - a0); t = e0 + w * (q + scal * np.sin(v * np.pi * 3) * min(q, 1)); p, n = k.surf(min(t, 1.), a, o); g.append(p); c = colfn(p, t, a) if colfn else None; cc.append((col if c is None else A(c, float)) * s * (.5 if j == 0 else .4 if j > nt else 1.))
                G.append(g); C.append(cc)
            G = A(G); fl = (np.cross(G[1, na // 2] - G[0, na // 2], G[0, na // 2 + 1] - G[0, na // 2]) @ k.surf((e0 + e1) / 2, (a0 + a1) / 2)[1]) < 0; k.grid(G, mat, A(C), flip=fl, mirror=mirror)
    def strake(k, P, col, h=.5, mat=0, n=40, mirror=None, edge=.45):
        """Raised rib lying on the body: rows (t, angle, half width) along it; h its height. Tapers where the width does."""
        P = np.asarray(P, float); u = np.linspace(0, 1, len(P)); from_ = np.linspace(0, 1, n); from scipy.interpolate import PchipInterpolator as I; R = I(u, P)(from_); C = [k.surf(t, a) for t, a, w in R]; c = A([q[0] for q in C]); N = A([q[1] for q in C]); T = unit(np.gradient(c, axis=0)); S = unit(np.cross(N, T)); G, K = [], []; col = A(col, float); wm = R[:, 2].max()
        for i in range(n): w = R[i, 2]; f = h * min(1, (w / wm) ** .6 + .05); G.append([c[i] + S[i] * w * x + N[i] * (f * y) - N[i] * 0 for x, y in ((-1, -.5), (-.98, .35), (-.8, .8), (-.4, 1), (0, 1.04), (.4, 1), (.8, .8), (.98, .35), (1, -.5))]); K.append([col * q for q in (edge * .6, edge * 1.3, 1, 1, 1, 1, 1, edge * 1.3, edge * .6)])
        G = A(G); m_ = n // 2; k.grid(G, mat, A(K), flip=(np.cross(G[m_ + 1, 4] - G[m_, 4], G[m_, 5] - G[m_, 4]) @ N[m_]) < 0, mirror=mirror)
    def membrane(k, O, I_, mat, col, n=24, m=6, th=.2, spar=None, sr=.5, rim=None, mirror=None, belly=.0, ribs=0):
        """Curved blade between an outer and an inner edge curve (rows x, y, z), two skins and spars along both edges."""
        a, b = spl(O, n), spl(I_, n); f = np.linspace(0, 1, m); L = A([[a[i] * (1 - q) + b[i] * q for q in f] for i in range(n)]); du = np.gradient(L, axis=0); dv = np.gradient(L, axis=1); N = np.cross(du, dv); N = unit(np.where(np.linalg.norm(N, axis=2, keepdims=True) < 1e-6, N[n // 2, m // 2], N)); bul = (np.sin(np.pi * f)[None, :, None] * np.linalg.norm(a - b, axis=1)[:, None, None]) * belly; C = np.repeat(np.repeat((A(col) * 1.)[None, None], n, 0), m, 1) * (.65 + .7 * np.abs(f - .5) * 1.4)[None, :, None]
        for s in (1, -1): k.grid(L + N * (th / 2 + bul) * s, mat, C, flip=s < 0, mirror=mirror)
        if spar is not None:
            t = np.linspace(0, 1, n); r = sr * (1 - t ** 2.2 * .93); k.tube(a, r, spar, 0, 10, mirror, sec=(1, 1)); k.tube(b, r * .7, spar, 0, 8, mirror)
            for i in range(1, ribs + 1): j = int(i * n / (ribs + 1)); k.tube(L[j], r[j] * .5, spar, 0, 6, mirror)
    def pod(k, t, a, ru, rv, glow, gcol, rim, rmat=0, bulge=.5, tilt=0., mirror=None, seg=20, out=0.):
        """Lit cell in a thick grown rim, seated on the body."""
        p, n = k.surf(t, a, out); q = k.surf(min(t + .01, 1), a, out)[0]; u = unit((q - p) - n * ((q - p) @ n)); v = np.cross(n, u); c, s = np.cos(np.radians(tilt)), np.sin(np.radians(tilt)); u, v = u * c + v * s, v * c - u * s; k.cell(p, n, u, v, ru, rv, glow, gcol, rim, rmat, bulge, mirror, seg)
    def cell(k, p, n, u, v, ru, rv, glow, gcol, rim, rmat=0, bulge=.5, mirror=None, seg=20):
        th = np.linspace(0, 2 * np.pi, seg + 1); r = min(ru, rv); D = np.outer(np.cos(th) * ru, u) + np.outer(np.sin(th) * rv, v); G = A([p + D * f + n * h * r for f, h in ((1.42, -.35), (1.3, .08), (1.16, .24), (1.02, .2), (.94, -.02), (.92, -.2))]); C = np.repeat(A([A(rim) * f for f in (.6, 1, 1.1, .9, .45, .25)])[:, None], seg + 1, 1); f = np.cross(G[1, 0] - G[0, 0], G[0, 1] - G[0, 0]) @ (n + unit(D[0])) < 0; k.grid(G, rmat, C, flip=f, mirror=mirror, closed=True)
        G = A([p + D * f + n * h * r for f, h in ((.95, -.18), (.8, -.18 + bulge * .5), (.55, -.18 + bulge * .8), (.28, -.18 + bulge * .95), (.02, -.18 + bulge))]); C = np.repeat(A([A(gcol) * f for f in (.2, .5, .9, 1.2, 1.4)])[:, None], seg + 1, 1); k.grid(G, glow, np.clip(C, 0, 1), flip=f, mirror=mirror, closed=True)
    # ---- finish
    def ground(k):
        """Metres from the lowest new vertex to y = 0."""
        return min(np.vstack(q['V'])[:, 1].min() for q in k.b.values())
    def done(k, snap=None, floor=None):
        if floor is not None:
            d = floor - k.ground()
            for q in k.b.values(): q['V'] = [v + [0, d, 0] for v in q['V']]
            for q in k.note: q['at'][1] = round(q['at'][1] + d, 3)
        snap = snap or (32 if k.m.pts is None or max(np.vstack(q['V']).max() for q in k.b.values()) > 20 and k.sc == 1 else 512)
        if k.sc != 1:
            for q in k.b.values(): q['V'] = [v / k.sc for v in q['V']]
            for q in k.note: q['at'] = [round(v / k.sc, 3) for v in q['at']]; q['r'] = round(q['r'] / k.sc, 3); q['len'] = round(q['len'] / k.sc, 3)
        m = k.m; T = dict(POSITION=(5126, False), NORMAL=(5126, False), COLOR_0=(5121, True), TEXCOORD_0=(5126, False), JOINTS_0=(5121, False), WEIGHTS_0=(5121, True)); al = [np.vstack(q['V']) for q in k.b.values()]; al = np.vstack(al); lo, hi = al.min(0), al.max(0)
        for (mt, quad), q in sorted(k.b.items()):
            V = np.round(np.vstack(q['V']) * snap) / snap; N = np.round(unit(np.vstack(q['N'])) * 60) / 60; N[np.linalg.norm(N, axis=1) < .1] = [0, 1, 0]; C = np.vstack(q['C']); U = np.round(np.vstack(q['U']) * 128) / 128; F = np.vstack(q['F']); a = V[F]; ok = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-7; n = len(V); j = np.zeros((n, 4), np.uint8); j[:, 0] = np.concatenate(q['B']); w = np.zeros((n, 4)); w[:, 0] = 1
            at = dict(POSITION=V, NORMAL=N, COLOR_0=np.c_[np.clip(C, 0, 1), np.ones(n)], TEXCOORD_0=U, JOINTS_0=j, WEIGHTS_0=w); F = F[ok]; ch = 10000 if quad else n   # quads go out in equal runs: identical index lists pack to nothing
            for c0 in range(0, n, ch):
                f = F[(F[:, 0] >= c0) & (F[:, 0] < c0 + ch)] - c0
                if len(f): m.P.append(dict(new=1, node=k.node, mesh=k.mesh, pi=None, mat=mt, W=k.W, F=f, A={a_: x[c0:c0 + ch] for a_, x in at.items()}, T=dict(T)))
        m._lab(); print('bounds', lo.round(2), hi.round(2), 'tris', sum(len(p['F']) for p in m.P)); pv = m.pivot('body') if 'body' in m.bones else np.zeros(3); [q.update(node='body', at=[round(float(v), 3) for v in A(q['at']) - pv]) for q in k.note if 'node' not in q]; os.makedirs('/tmp/ships', exist_ok=True); json.dump(k.note, open('/tmp/ships/fx_%s.json' % m.id, 'w')); m.save(); pack(m)
