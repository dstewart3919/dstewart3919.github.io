"""Repair of Tripo models that went through remodel/pbr.py: holes, wobbly panels, and picture maps with false rims.

    python3 src/tripo/repair.py <id> [...|all] [--out folder] [--from commit]      (settings of each model: repair_specs.py; --from: the commit that holds the unrepaired model)
    node src/tripo/slim_one.mjs <id>.js <id>.js && node src/reduce/finish.mjs <id>.js          then slim and pack

What was wrong: pbr.height_map gives every patch of the picture a rounded edge (made for cut-out reference sheets, where a patch edge IS an outline). A Tripo picture is hundreds of
patches of one skin, so each got a raised rim: cracks all over, and a quilted look. Texels whose bake had hit the inside of the model point into the surface and light black: they look
like holes. Slots were guessed by brightness: white paint became bare metal, dark paint became wood or rubber. Tripo's painted-in shadows darkened the undersides twice.
What this does, from the same file: welds, closes pinholes, evens out panels (bilateral filter on the face directions, corners stay), gives edges a crease; keeps the baked detail only
where it can be trusted (away from patch edges, not pointing inward), drops the rest; makes height and grooves patch by patch without rims; takes most of the painted shadow out;
writes one roughness/metal picture by what a texel shows, with the Material Manager's surface as fine grain (extras.detail)."""
import sys, os, json, subprocess, tempfile, io, contextlib, numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); sys.path[:0] = [HERE, os.path.join(ROOT, 'src', 'review')]
from sculpt import Model
nz = lambda x: x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-12)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def gather(m):
    """all pieces as one mesh; corners keep their own texture place, W says which corners are the same point"""
    A = {k: np.vstack([p['A'][k] for p in m.P]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}; o = np.cumsum([0] + [len(p['A']['POSITION']) for p in m.P]); F = np.vstack([p['F'] + b for p, b in zip(m.P, o)]); M = np.concatenate([[p['mat']] * len(p['F']) for p in m.P])
    V = A['POSITION'].astype(float); s = np.ptp(V, 0).max(); _, W = np.unique(np.round(V / s * 1e5).astype(np.int64), axis=0, return_inverse=True); W = W.ravel(); P = np.zeros((W.max() + 1, 3)); c = np.bincount(W); [P.__setitem__((slice(None), k), np.bincount(W, V[:, k]) / c) for k in range(3)]
    Q = W[F]; ok = (Q[:, 0] != Q[:, 1]) & (Q[:, 1] != Q[:, 2]) & (Q[:, 0] != Q[:, 2]); return A, F[ok], M[ok], W, P, s
def holes(F, W, limit=60):
    """triangles that close every open loop of up to `limit` edges (also a loop whose last side already has its two faces)"""
    Q = W[F]; E = np.concatenate([np.c_[Q[:, k], Q[:, (k + 1) % 3]] for k in range(3)]); C = np.concatenate([np.c_[F[:, k], F[:, (k + 1) % 3]] for k in range(3)]); u = np.sort(E, 1); u = u[:, 0] * (W.max() + 1) + u[:, 1]; _, i, c = np.unique(u, return_index=True, return_counts=True)
    left = {tuple(E[j]): tuple(C[j]) for j in i[c == 1]}; out = []; loops = 0
    while left:
        (a, b), (ca, cb) = left.popitem(); path = [(b, cb), (a, ca)]; turned = False                                              # the closing face runs the other way round
        while len(path) < limit:
            v = path[-1][0]; e = next((e for e in left if v in e), None)
            if e is None and not turned: path.reverse(); turned = True; continue                                   # the other end may go on
            if e is None: break
            f = left.pop(e); k = 1 - e.index(v)
            if e[k] == path[0][0]: break
            path.append((e[k], f[k]))
        if turned: path.reverse()
        if 3 <= len(path) < limit: loops += 1; out += [(path[0][1], path[j][1], path[j + 1][1]) for j in range(1, len(path) - 1)]
    return np.array(out, int).reshape(-1, 3), loops
def panels(P, Q, size, turn=.32, rounds=14, reach=.0012):
    """flat where it is nearly flat, sharp where it is an edge: face directions evened out among neighbours that nearly agree, then the points follow"""
    n = len(P); vf = np.argsort(Q.ravel(), kind='stable') // 3; st = np.searchsorted(np.sort(Q.ravel()), np.arange(n + 1)); E = np.concatenate([np.sort(Q[:, [k, (k + 1) % 3]], 1) for k in range(3)]); t = np.tile(np.arange(len(Q)), 3); o = np.lexsort((E[:, 1], E[:, 0])); K = E[o]; s = np.where((K[1:] == K[:-1]).all(1))[0]; a, b = t[o[s]], t[o[s + 1]]
    f = lambda X: np.cross(X[Q[:, 1]] - X[Q[:, 0]], X[Q[:, 2]] - X[Q[:, 0]]); c = f(P); ar = np.linalg.norm(c, axis=1); N = nz(c); C = P[Q].mean(1); d = np.linalg.norm(C[a] - C[b], axis=1); sc = d.mean() * 1.5; near = np.exp(-d * d / (2 * sc * sc))
    for _ in range(rounds):
        w = near * np.exp(-((N[a] - N[b]) ** 2).sum(1) / (2 * turn * turn)); S = N * ar[:, None]
        for x, y in ((a, b), (b, a)):
            for k in range(3): S[:, k] += np.bincount(x, w * ar[y] * N[y, k], len(Q))
        N = nz(S)
    X = P.copy(); cnt = np.maximum(np.bincount(Q.ravel(), minlength=n), 1); lim = reach * size
    for _ in range(18):
        C = X[Q].mean(1); D = np.zeros_like(X)
        for j in range(3):
            h = ((C - X[Q[:, j]]) * N).sum(1)
            for k in range(3): D[:, k] += np.bincount(Q[:, j], h * N[:, k], n)
        X = X + D / cnt[:, None]; g = X - P; l = np.linalg.norm(g, axis=1, keepdims=True); X = P + g * np.minimum(1, lim / np.maximum(l, 1e-12))
    bad = (nz(f(X)) * nz(c)).sum(1) < .2; keep = np.zeros(n, bool); keep[Q[bad]] = True; X[keep] = P[keep]; return X, float(np.linalg.norm(X - P, axis=1).mean() / size), int(bad.sum())
def shade(P, Q, crease=40):
    """a direction for every corner of every triangle: evened out over neighbours that meet at less than `crease` degrees"""
    c = np.cross(P[Q[:, 1]] - P[Q[:, 0]], P[Q[:, 2]] - P[Q[:, 0]]); u = nz(c); q = Q.ravel(); o = np.argsort(q, kind='stable'); st = np.searchsorted(q[o], np.arange(len(P) + 1)); f = o // 3; out = np.zeros((len(q), 3)); own = np.repeat(np.arange(len(Q)), 3); n = st[q + 1] - st[q]; cs = np.cos(np.radians(crease))
    for j in range(int(n.max())): w = j < n; g = f[st[q[w]] + j]; k = (u[g] * u[own[w]]).sum(1) > cs; i = np.where(w)[0][k]; out[i] += c[g[k]]
    z = np.linalg.norm(out, axis=1) < 1e-15; out[z] = u[own[z]]; return nz(out).reshape(-1, 3, 3)
def frame(P3, U3):
    e1, e2 = P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]; a, b = U3[:, 1] - U3[:, 0], U3[:, 2] - U3[:, 0]; D = a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]; D[np.abs(D) < 1e-14] = 1e-14; return (e1 * b[:, 1:] - e2 * a[:, 1:]) / D[:, None], (e2 * a[:, :1] - e1 * b[:, :1]) / D[:, None]
def blur(x, w, s):
    """blur that never looks past the edge of a patch (w: 1 on patches)"""
    k = cv2.GaussianBlur(w.astype(np.float32), (0, 0), s); y = cv2.GaussianBlur(x * (w if x.ndim == 2 else w[..., None]).astype(np.float32), (0, 0), s); return y / np.maximum(k, 1e-3)[(...,) + (None,) * (x.ndim - 2)]
def spread(img, fg, px=24):
    """the space between the patches takes the nearest texel, so nothing bleeds in from there"""
    d, l = cv2.distanceTransformWithLabels((~fg).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros(l.max() + 1, int); y, x = np.where(fg); at[l[y, x]] = y * fg.shape[1] + x; o = img.copy(); g = ~fg; o[g] = img.reshape(-1, *img.shape[2:])[at[l[g]]]; return o

def level(img, fg, U, C, Q, W, most=.16):
    """the same place in two patches of the picture gets the same colour: a soft correction a corner, spread inside each patch. Real paint edges (a step over `most`) are left alone.
    U: place of each corner in the picture, C: corner numbers of the triangles, Q: their points, W: point of each corner. Returns the correction at every corner."""
    S = img.shape[0]; n = len(U); b = spread(blur(img, fg, 1.5), fg); x = np.clip((U * S - .5).round().astype(int), 0, S - 1); c = b[x[:, 1], x[:, 0]].astype(float); o = np.argsort(W, kind='stable'); w = W[o]
    i, j = [], []
    for k in range(1, 5): e = np.where(w[k:] == w[:-k])[0]; i.append(o[e]); j.append(o[e + k])
    i, j = np.concatenate(i), np.concatenate(j); d = c[j] - c[i]; h = np.exp(-(np.abs(d).max(1) / most) ** 4); a = np.concatenate([C[:, 0], C[:, 1], C[:, 2]]); z = np.concatenate([C[:, 1], C[:, 2], C[:, 0]]); D = np.bincount(a, minlength=n) + np.bincount(z, minlength=n) + 1e-6; g = np.zeros((n, 3)); inner = .35
    m = np.bincount(i, h, n) + np.bincount(j, h, n)
    for _ in range(400):
        y = np.empty_like(g)
        for k in range(3): y[:, k] = 4 * (np.bincount(i, h * (g[j, k] + d[:, k]), n) + np.bincount(j, h * (g[i, k] - d[:, k]), n)) + inner * (np.bincount(a, g[z, k], n) + np.bincount(z, g[a, k], n))
        g = y / (4 * m + inner * D + .01)[:, None]
    l = lambda v: float((np.abs(v).mean(1) * h).sum() / h.sum()); return g, (l(d), l(d + g[j] - g[i]))
def raster(U3, S, work):
    """triangle and place on it of every texel (gbuffer.mjs does the same for a file)"""
    open(work + '/r.mjs', 'w').write("import fs from 'fs';const S=%d,b=fs.readFileSync('%s/u.f32'),U=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),T=new Int32Array(S*S).fill(-1),B=new Float32Array(S*S*3);for(let t=0;t<U.length/6;t++){const x=[0,1,2].map(k=>U[t*6+k*2]*S-.5),y=[0,1,2].map(k=>U[t*6+k*2+1]*S-.5),D=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(Math.abs(D)<1e-9)continue;for(let j=Math.max(0,Math.floor(Math.min(...y)));j<=Math.min(S-1,Math.ceil(Math.max(...y)));j++)for(let i=Math.max(0,Math.floor(Math.min(...x)));i<=Math.min(S-1,Math.ceil(Math.max(...x)));i++){const v=((i-x[0])*(y[2]-y[0])-(x[2]-x[0])*(j-y[0]))/D,w=((x[1]-x[0])*(j-y[0])-(i-x[0])*(y[1]-y[0]))/D,u=1-v-w;if(u<-1e-4||v<-1e-4||w<-1e-4)continue;const k=j*S+i;T[k]=t;B[k*3]=u;B[k*3+1]=v;B[k*3+2]=w;}}fs.writeFileSync('%s/t.i32',Buffer.from(T.buffer));fs.writeFileSync('%s/b.f32',Buffer.from(B.buffer));process.exit(0)" % (S, work, work, work))
    U3.astype(np.float32).tofile(work + '/u.f32'); subprocess.run(['node', work + '/r.mjs'], check=True); return np.fromfile(work + '/t.i32', np.int32).reshape(S, S), np.fromfile(work + '/b.f32', np.float32).reshape(S, S, 3)

def one(mid, out=None, spec=None, base='f62f8f4'):
    import repair_specs as RS
    s = {**RS.DEFAULT, **RS.SPECS.get(mid, {}), **(spec or {})}; log = {'id': mid}
    with contextlib.redirect_stdout(io.StringIO()): m = Model(mid, base)
    J = m.J; A, F, M, W, P, size = gather(m); td = os.path.join(ROOT, 'textures', mid); rd = lambda k, f=1: cv2.imdecode(np.frombuffer(subprocess.run(['git', '-C', ROOT, 'show', f'{base}:textures/{mid}/{k}'], capture_output=True).stdout, np.uint8), f)
    if s.get('main'):                                                                              # loose second pieces that do not belong (a stray arm) go; what is left stands over the origin again
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; Q = W[F]; n = len(P); l = connected_components(coo_matrix((np.ones(2 * len(Q)), (np.r_[Q[:, 0], Q[:, 1]], np.r_[Q[:, 1], Q[:, 2]])), (n, n)), False)[1][Q[:, 0]]; k = l == np.bincount(l).argmax(); F, M = F[k], M[k]; u = np.unique(W[F]); P[:, [0, 2]] -= (P[u].min(0) + P[u].max(0))[[0, 2]] / 2; log['dropped'] = int((~k).sum())
    if s.get('pick'):                                                                              # a reference sheet that came back as four half copies side by side: the one whole copy stays, turned upright, at its real size
        y0, y1, x1 = s['pick']; c = P[W[F]].mean(1); k = (c[:, 1] > y0) & (c[:, 1] < y1) & (c[:, 0] < x1); F, M = F[k], M[k]; log['dropped'] = int((~k).sum())
    if s.get('place') is not None:
        R, long = np.array(s['place'][0], float), s['place'][1]; R = nz(R); u = np.unique(W[F]); P = P @ R.T; size0 = np.ptp(P[u], 0).max(); f = long / size0; P *= f; lo, hi = P[u].min(0), P[u].max(0); P -= [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; A['NORMAL'] = A['NORMAL'] @ R.T; size = long
    H, loops = holes(F, W); log['closed'] = loops
    alb = rd('albedo.webp').astype(np.float32) / 255; nrm = rd('normal.webp')[..., ::-1].astype(np.float32) / 127.5 - 1; hgt = rd('height.webp', 0).astype(np.float32) / 255; S = alb.shape[0]
    X, moved, held = panels(P, W[F], size, **s['panels']); log['evened'] = round(moved * 1e4, 2); F0 = len(F); F = np.vstack([F, H]); Q = W[F]; N3 = shade(X, Q, s['crease']); U3 = A['TEXCOORD_0'][F].astype(float)
    with tempfile.TemporaryDirectory() as d:
        tri, ba = raster(U3[:F0], S, d); fg = tri >= 0; t = tri[fg]; b = ba[fg][..., None]
        Vn = np.zeros_like(X); [Vn.__setitem__((slice(None), k), np.bincount(Q.ravel(), N3.reshape(-1, 3)[:, k], len(X))) for k in range(3)]; Vn = nz(Vn)
        X.astype(np.float32).tofile(d + '/v'); Vn.astype(np.float32).tofile(d + '/n'); Q.astype(np.uint32).tofile(d + '/i'); subprocess.run(['node', os.path.join(HERE, 'ao.mjs'), d + '/v', d + '/n', d + '/i', d + '/o', str(.16 * size)], check=True); ao = np.fromfile(d + '/o', np.float32)
    on = lambda q: (lambda Z: (Z.__setitem__(fg, q), Z)[1])(np.zeros((S, S) + q.shape[1:], np.float32)); dist = cv2.distanceTransform(fg.astype(np.uint8), cv2.DIST_L2, 5)
    pos = on((X[Q[t]] * b).sum(1)); nn = nz((N3[t] * b).sum(1)); aot = on((ao[Q[t]] * b[..., 0]).sum(1))
    # ---- baked detail: what the old map said in the world, where it can be believed, seen from the new surface
    gx, gy = cv2.Sobel(hgt, cv2.CV_32F, 1, 0, ksize=3) * 4, cv2.Sobel(hgt, cv2.CV_32F, 0, 1, ksize=3) * 4; l = np.sqrt(gx * gx + gy * gy + 1); o = nz(np.dstack([nrm[..., 0] + .65 * gx / l, nrm[..., 1] - .65 * gy / l, nrm[..., 2]]))[fg]
    T0, B0 = frame(P[Q[:F0]], U3[:F0]); T1, B1 = frame(X[Q[:F0]], U3[:F0]); n0 = nz((A['NORMAL'][F[t]] * b).sum(1)); og = lambda v, n: nz(v - n * (v * n).sum(1, keepdims=True)); w = og(T0[t], n0) * o[:, :1] - og(B0[t], n0) * o[:, 1:2] + n0 * o[:, 2:]
    x, y, z = (w * og(T1[t], nn)).sum(1), -(w * og(B1[t], nn)).sum(1), (w * nn).sum(1); trust = on(((z > .45) & (o[:, 2] > .3)).astype(np.float32)); trust = (cv2.erode(trust, np.ones((3, 3))) > 0) & (dist > 6); log['believed'] = round(float(trust[fg].mean()), 2)
    sl = on(np.c_[x, y] / np.maximum(z, .3)[:, None]); hp = np.where(trust[..., None], sl - blur(sl, trust, s['span']), 0); hp = np.clip(hp, -.9, .9) * smooth(6, 12, dist)[..., None] * s['baked']
    # ---- colour: painted shadow out (by the shape's own shadow and by which way a place faces), as far as the model needs
    L = np.maximum(alb.mean(2), .02); e = np.log(L[fg]); K = np.c_[np.ones(len(e)), np.log(np.maximum(aot[fg], .12)), nn[:, 1], nn[:, 1] ** 2]; i = np.random.default_rng(1).choice(len(e), min(len(e), 200000), False); k = np.linalg.lstsq(K[i], e[i], rcond=None)[0]; k[1] = np.clip(k[1], 0, .9); g = K[:, 1:] @ k[1:]; g -= np.mean(g); log['shadow'] = [round(float(v), 2) for v in k[1:]]
    al = alb.copy(); lift = np.exp(-s['delight'] * np.clip(g, -1.6, .4)); v = al[fg] * np.minimum(lift, 2.6)[:, None] * s['tone']; al[fg] = np.where(v > .7, .7 + .2 * np.tanh((v - .7) / .2), v)      # whitest white stays under .9
    # ---- patches meet in the same colour
    g, lv = level(al, fg, A['TEXCOORD_0'], F[:F0], W[F[:F0]], W); log['steps'] = [round(v * 255, 1) for v in lv]; al[fg] = np.clip(al[fg] + (g[F[t]] * b).sum(1), 0, 1)
    # ---- what each texel is
    ctx = dict(pos=pos, up=on(nn), al=al, raw=alb, fg=fg, size=size, dist=dist, blur=blur, smooth=smooth, spread=spread, lo=X.min(0), hi=X.max(0), ao=aot); al, rough, metal, glow, glass = RS.surfaces(mid, s, ctx); al = al.astype(np.float32); glass = glass.astype(np.float32)
    # ---- grooves: dark lines of the paint a little lower, patch by patch, level at every patch edge
    G = al.mean(2) * fg; c1, c2, c3 = blur(G, fg, 1.0), blur(G, fg, 5.), blur(G, fg, 16.); h = (c1 - c2) * 1.0 + (c2 - c3) * .4; q = np.percentile(np.abs(h[fg]), 97) + 1e-4; h = np.clip(h / max(q, s['quiet']), -1, 1) * smooth(1, 9, dist) * fg; hh = np.clip(1 + np.minimum(h, 0) * .9, 0, 1)
    gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8, cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8; sx, sy = hp[..., 0] - gx * s['groove'], hp[..., 1] + gy * s['groove']; sx, sy = sx * (1 - glass), sy * (1 - glass); hh = 1 - (1 - hh) * (1 - glass); nm = nz(np.dstack([sx, sy, np.ones_like(sx)]))
    enc = lambda im, q: cv2.imencode('.webp', np.clip(im, 0, 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
    al = spread(al, fg); nm = spread(nm, fg); hh = np.where(fg, hh, 1); orm = spread(np.dstack([metal, rough, .35 + .65 * aot]).astype(np.float32), fg)      # BGR: blue metal, green roughness, red the shape's own shadow
    J['images'] = []; J['textures'] = []; J['samplers'] = J.get('samplers') or [{}]
    def tex(b): J['images'].append(dict(mimeType='image/webp', _new=b)); J['textures'].append(dict(sampler=0, extensions={'EXT_texture_webp': dict(source=len(J['images']) - 1)})); return len(J['textures']) - 1
    pics = dict(albedo=enc(al * 255, 90), normal=enc((nm * .5 + .5)[..., ::-1] * 255, 92), rough_metal=enc(orm * 255, 88), height=enc(hh * 255, 86))
    M0 = dict(name=s['name'], doubleSided=False, pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex(pics['albedo'])), metallicRoughnessTexture=dict(index=tex(pics['rough_metal'])), metallicFactor=1.0, roughnessFactor=1.0), normalTexture=dict(index=tex(pics['normal']), scale=1.0), occlusionTexture=dict(index=1, strength=1.0), extras=dict(detail=dict(id=s['detail'][0], m=s['detail'][1], n=s['detail'][2])))
    if s['depth']: M0['extras']['parallax'] = dict(texture=tex(pics['height']), depth=[s['depth']] * 2, source='grooves of the paint, patch by patch (tripo/repair.py)')
    if glow is not None and glow.max() > .02: pics['emissive'] = enc(spread(glow, fg) * 255, 90); M0['emissiveTexture'] = dict(index=tex(pics['emissive'])); M0['emissiveFactor'] = [1, 1, 1]; M0.setdefault('extensions', {})['KHR_materials_emissive_strength'] = dict(emissiveStrength=s['glow']); J['extensionsUsed'] = sorted(set(J.get('extensionsUsed', [])) | {'KHR_materials_emissive_strength'})
    J['materials'] = [M0]
    # ---- one mesh again: a corner for every (texture place, direction)
    key = np.c_[F.ravel(), np.round(N3.reshape(-1, 3) * 120)].astype(np.int64); _, fi, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); c = F.ravel()[fi]; p = m.P[0]; p['A'] = {k: A[k][c] for k in ('TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}; p['A'].update(POSITION=X[W[c]], NORMAL=N3.reshape(-1, 3)[fi], ); p['F'] = inv.ravel().reshape(-1, 3); p['mat'] = 0; p['w'] = np.unique(W[c], return_inverse=True)[1].ravel(); p['T'].pop('COLOR_0', None); m.P = [p]; m._lab()
    J['asset'].setdefault('extras', {})['repaired'] = dict(tool='src/tripo/repair.py', source=base); log['tris'] = [F0, len(F)]
    od = out or ROOT; os.makedirs(od, exist_ok=True); m.save(od)
    if not out:
        json.dump(dict(model=mid, status='everything is inside the GLB; this file and the pictures are a copy for other programs', about='One skin on one atlas (TEXCOORD_0, as Tripo made it), repaired by src/tripo/repair.py: no raised rims at patch edges, no inward normals, painted shadow taken out, roughness and metal by what each place is made of (paint, glass, gold, gunmetal, rubber, track).',
            repaired_from=base, textureDir=f'textures/{mid}/', textures={k: k + '.webp' for k in pics}, parallax=dict(depth=s['depth'], units='share of the atlas (UV)', whiteIsHigh=True), grain=dict(zip(('tile', 'metres', 'strength'), s['detail'])),
            slots=[dict(id='MAT_TRIPO_skin', glbMaterial=M0['name'], triangles=len(F), pbr=dict(baseColorTexture='albedo.webp', metallicRoughnessTexture='rough_metal.webp', normalTexture='normal.webp', heightTexture='height.webp', parallaxDepth=s['depth'], **(dict(emissiveTexture='emissive.webp', emissiveFactor=[1, 1, 1], emissiveStrength=s['glow']) if 'emissive' in pics else {})))]), open(os.path.join(ROOT, mid + '.materials.json'), 'w'), indent=1)
    if not out: td = os.path.join(ROOT, 'textures', mid); [os.remove(os.path.join(td, f)) for f in os.listdir(td)]; [open(os.path.join(td, k + '.webp'), 'wb').write(v) for k, v in pics.items()]
    return log
if __name__ == '__main__':
    import repair_specs as RS; av = sys.argv[1:]; o = av[av.index('--out') + 1] if '--out' in av else None; fr = av[av.index('--from') + 1] if '--from' in av else 'f62f8f4'; ids = [a for a in av if not a.startswith('--') and a not in (o, fr)]
    for i in (list(RS.SPECS) if ids == ['all'] else ids): print(json.dumps(one(i, o, base=fr)), flush=True)
