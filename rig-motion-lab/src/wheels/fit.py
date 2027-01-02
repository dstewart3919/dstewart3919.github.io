"""Put generated wheels (src/wheels/gen.cjs) on the Lab's vehicles, in place of the ones they had.
     NODE_PATH=... node src/wheels/gen.cjs /tmp/wheels && python3 src/wheels/fit.py /tmp/wheels [id ...] [--out dir]
Rim, tyre and disc go on the wheel's bone and turn; the caliper goes on the hub bone, which steers but does not turn.
A wheel is scaled by its real tyre size to the vehicle (never more than about 2 %) so that it stands on the ground."""
import sys, os, json, base64; sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'review')]
from sculpt import *
from animate import *
from animate import Anim, spin, qmul, rmat
BASE_ = 'aa7f885'                                  # the models before this pass, so that it can be run again
hexlin = lambda h: lin(*[int(h[i:i + 2], 16) for i in (1, 3, 5)])

def texmat(m, name, T, rough, metal=0., mask=False, normal=1., tint=1.):
    """A material with the generator's own pictures (tread or side wall)."""
    J = m.J
    for i, q in enumerate(J['materials']):
        if q.get('name') == name: return i
    def pic(k):
        b = np.frombuffer(base64.b64decode(T[k]), np.uint8); im = cv2.imdecode(b, cv2.IMREAD_UNCHANGED); im = im if mask and k == 'base' else im[:, :, :3]
        J.setdefault('images', []).append(dict(name=name + ' ' + k, mimeType='image/webp', _new=cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 92])[1].tobytes())); J.setdefault('textures', []).append(dict(extensions=dict(EXT_texture_webp=dict(source=len(J['images']) - 1)))); m._ext('EXT_texture_webp'); return len(J['textures']) - 1
    q = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[tint] * 3 + [1], baseColorTexture=dict(index=pic('base')), metallicFactor=metal, roughnessFactor=rough))
    if 'normal' in T: q['normalTexture'] = dict(index=pic('normal'), scale=normal)
    if 'height' in T: q['extras'] = dict(parallax=dict(texture=pic('height'), depth=[T['depth'] * .7] * 2, source='wheel generator, tread pattern'))
    if mask: q.update(alphaMode='MASK', alphaCutoff=.45)
    J['materials'].append(q); return len(J['materials']) - 1

def put(m, bone, P, N, F, mat, color=(1, 1, 1), uv=None, ao=1.):
    """Finished triangles with their own normals (and texture places) on one bone."""
    n = len(P); q = next((p for p in m.P if p.get('whl') and p['mat'] == mat), None)
    if q is None:
        q = dict(new=1, whl=1, node=next(p['node'] for p in m.P), mesh=m.P[0]['mesh'], pi=None, mat=mat, W=m.P[0]['W'], F=np.zeros((0, 3), np.int64), A=dict(POSITION=np.zeros((0, 3)), NORMAL=np.zeros((0, 3)), COLOR_0=np.zeros((0, 4)), JOINTS_0=np.zeros((0, 4), np.uint8), WEIGHTS_0=np.zeros((0, 4))), T=dict(POSITION=(5126, False), NORMAL=(5126, False), COLOR_0=(5121, True), JOINTS_0=(5121, False), WEIGHTS_0=(5121, True)))
        if uv is not None: q['A']['TEXCOORD_0'] = np.zeros((0, 2)); q['T']['TEXCOORD_0'] = (5126, False)
        m.P.append(q)
    j = np.zeros((n, 4), np.uint8); j[:, 0] = m.bones.index(bone); w = np.zeros((n, 4)); w[:, 0] = 1; new = dict(POSITION=P, NORMAL=N, COLOR_0=np.c_[np.clip(np.broadcast_to(color, (n, 3)) * np.reshape(ao, (-1, 1)), 0, 1), np.ones(n)], JOINTS_0=j, WEIGHTS_0=w)
    if uv is not None: new['TEXCOORD_0'] = uv
    q['F'] = np.vstack([q['F'], np.asarray(F).reshape(-1, 3) + len(q['A']['POSITION'])]); q['A'] = {a: np.vstack([q['A'][a], new[a]]) for a in q['A']}

def wheel(m, W, centre, r, spin, still=None, cal=None, side=None, tag='', dark=1., carbon=None, light=None, tilt=0.):
    """W: a file of gen.cjs. centre: the tyre's middle in model metres. r: radius on this vehicle. cal: caliper angle (degrees, 0 = towards the front, 90 = up)."""
    c = np.asarray(centre, float); s = side or np.sign(c[0]); k = r / W['R']; assert abs(k - 1) < .03, f"{W['name']}: size {W['size']} is {k:.3f} off"
    M = np.array([[0, 0, s], [0, 1, 0], [-s, 0, 0]], float); seat = W['R'] * .7; tris = 0
    for p in W['parts']:
        P = np.array(p['pos'], float).reshape(-1, 3); N = np.array(p['nrm'], float).reshape(-1, 3); L = p['look']; tris += len(p['idx']) // 3; bone = spin; uv = None; col = (1, 1, 1); ao = 1.
        if p['set'] == 'still':
            a = np.radians(cal if s < 0 else 180 - cal); Q = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); P, N = P @ Q.T, N @ Q.T; bone = still
        if L['k'] in ('tread', 'wall', 'letters'):
            T = W['maps'][L['k']]; uv = np.array(p['uv'], float).reshape(-1, 2); uv = np.c_[uv[:, 0], 1 - uv[:, 1]] if T['flip'] else uv
            if L['k'] == 'letters': mat = texmat(m, 'Tyre letters ' + tag, T, .7, mask=True); col = np.array([.10, .10, .102]) if not W['set'].get('white') else np.array([.6, .59, .55])
            else: mat = texmat(m, ('Tyre tread ' if L['k'] == 'tread' else 'Tyre wall ') + tag, T, .84 if L['k'] == 'tread' else .74, normal=1. if L['k'] == 'tread' else .8, tint=.24 if L['k'] == 'tread' or W['set'].get('letter') != 'white' else .5)
        elif L['k'] == 'pin': mat = m.lightmat(*(light or ([.1, .5, 1], 2.)))
        elif L['k'] == 2 and carbon is not None: mat = carbon[0]; col = carbon[1]
        else:
            hi = hexlin(L['c']).mean(); rough, metal = round(L['r'], 2), round(min(L['m'], .8) if hi > .3 else L['m'], 2); mat = m.newmat('Wheel r%.2f m%.2f' % (rough, metal), rough, metal); col = hexlin(L['c']) * (1. if hi > .3 and metal > .5 else .62 if metal > .5 else .5) * dark     # bright metal keeps some body colour: the Lab's sky is dark
            if p['name'].startswith('barrel'): ao = 1 - .55 * np.clip((W['W'] / 2 - .02 - P[:, 2]) / (W['W'] * .5), 0, 1)     # the deep end of the barrel gets little light
        put(m, bone, P * k @ M.T + c, unit(N @ M.T), p['idx'], mat, col, uv, ao)
    print(f"  {spin}: {W['size']} on {W['rim']} ({W['by']}), scale {k:.4f}, {tris} triangles"); return k

def matid(m, name): return next(i for i, q in enumerate(m.J['materials']) if q.get('name') == name)
def clear(m, *bones, keep=None):
    s = m.sel(bone=bones[0])
    for b in bones[1:]: s = [a | c for a, c in zip(s, m.sel(bone=b))]
    m.delete(s)
def outer(m, bone):
    """how far out the old tyre's side wall stood"""
    c = m.pivot(bone); P = m.pts(m.sel(bone=bone)); r = np.hypot(P[:, 1] - c[1], P[:, 2] - c[2]); return np.abs(P[(r > .8 * r.max())][:, 0]).max()

def inside(m, c, r, x0, x1, skip=('glass',)):
    """what is left of the body inside a wheel's own space (old calipers and discs, torn lining)"""
    s = np.sign(c[0]) or 1; n = 0
    for p in m.P:
        if p.get('whl') or any(k in str(m.J['materials'][p['mat']].get('name')).lower() for k in skip): continue
        V = p['A']['POSITION']; k = (np.hypot(V[:, 1] - c[1], V[:, 2] - c[2]) < r) & (V[:, 0] * s > x0) & (V[:, 0] * s < x1); f = k[p['F']].all(1); n += f.sum(); p['F'] = p['F'][~f]
    m._lab(); print('  cleared', n, 'triangles of the body out of the wheel space')
def addto(m, clip, tracks):
    """more moving parts for a clip that stays as it is"""
    a = next(q for q in m.J['animations'] if q['name'] == clip); ex = dict(a.get('extras') or {}); T = max(float(m._val(q['input']).max()) for q in a['samplers']); m.play(clip, T, tracks, extend=True); a['extras'] = ex
# ---- the vehicles
def classic(i, front, rear, **kw):
    """hubs hub.FL/FR, wheels wheel.FL/FR/RL/RR; the rear uprights ride on the root"""
    m = Anim(i, base=BASE_); O = {k: (m.pivot('wheel.' + k), outer(m, 'wheel.' + k)) for k in ('FL', 'FR', 'RL', 'RR')}; clear(m, *['wheel.' + k for k in O], 'hub.FL', 'hub.FR'); cb = kw.pop('carbon', None)
    for c, x in O.values(): inside(m, c, c[1] * .97, .625, x + .02)
    for k, (c, x) in O.items():
        W = front if k[0] == 'F' else rear; s = np.sign(c[0]); r = c[1] - .001; w = W['W'] * r / W['R']
        wheel(m, W, [s * (x - w / 2), c[1], c[2]], r, 'wheel.' + k, 'hub.' + k if k[0] == 'F' else 'root', cal=(145 if k[0] == 'F' else 35), tag=k[0], carbon=cb and (matid(m, cb[0]), cb[1]), **kw)
    return m
def hypercar(G): return classic('hypercar', G['hypercar_f'], G['hypercar_r'], light=([.03, .41, 1.], 1.4))
def supercar(G): return classic('supercar', G['supercar_f'], G['supercar_r'])
def road(i, front, rear, **kw):
    m = Anim(i, base=BASE_); O = {k: (m.pivot('wheel' + k), outer(m, 'wheel' + k)) for k in ('F.L', 'F.R', 'R.L', 'R.R')}; clear(m, *['wheel' + k for k in O], *['hub' + k for k in O])
    for k, (c, x) in O.items():
        W = front if k[0] == 'F' else rear; s = np.sign(c[0]); r = c[1] - .001; w = W['W'] * r / W['R']; inside(m, c, r * .97, x - w - .01, x + .01)
        wheel(m, W, [s * (x - w / 2), c[1], c[2]], r, 'wheel' + k, 'hub' + k, cal=(145 if k[0] == 'F' else 35), tag=k[0] if front is not rear else '', **kw)
    return m
def silver(G):
    """The Tripo supercar: its wheels were cut out of the scan; the new ones get uprights that steer with them."""
    m = Anim('tl050_supercar_silver', base=BASE_); O = {k: m.pivot('wheel.' + k) for k in ('FL', 'FR', 'RL', 'RR')}; clear(m, *['wheel.' + k for k in O])
    for k in ('FL', 'FR'): m.bone('hub.' + k, 'chassis', O[k])
    for k, c in O.items(): inside(m, c, .386, .45, 1.2); arch(m, 'chassis', c, .386, .392); well(m, 'chassis', c, .392, .58, 1.0)
    for k, c in O.items(): W = G['silver_f'] if k[0] == 'F' else G['silver_r']; s = np.sign(c[0]); r = c[1] - .002; w = W['W'] * r / W['R']; x = 1.045 if k[0] == 'F' else 1.066; wheel(m, W, [s * (x - w / 2), c[1], c[2]], r, 'wheel.' + k, 'hub.' + k if k[0] == 'F' else 'chassis', cal=(145 if k[0] == 'F' else 35), tag=k[0])
    for a in m.J['animations']:
        for k in ('FL', 'FR'):
            n = m.node('wheel.' + k); q = next((c for c in a['channels'] if c['target'].get('node') == n and c['target']['path'] == 'rotation'), None)
            if not q: continue
            S = a['samplers'][q['sampler']]; t = m._val(S['input']).ravel(); R = rmat(m._val(S['output'])); y = np.degrees(np.arctan2(-R[:, 2, 0], R[:, 0, 0]))
            if np.abs(y).max() > .5: addto(m, a['name'], {'hub.' + k: dict(rot=[(float(u), (0, float(v), 0), 'lin') for u, v in zip(t, y)])}); print('  steering for', a['name'], k, round(float(np.abs(y).max()), 1))
    return m
def well(m, bone, c, r, x0, x1, segs=40):
    """a dark arch lining: the inside of a drum, open at the street side and at the ground"""
    s = np.sign(c[0]); A = np.radians(np.linspace(-38, 218, segs + 1)); P = []; N = []; F = []; mat = m.newmat('Wheel r0.95 m0.00', .95, 0.)
    for x in (x0, x1):
        for a in A: P.append([s * x, c[1] + r * np.sin(a), c[2] + r * np.cos(a)]); N.append([0, -np.sin(a), -np.cos(a)])
    n = segs + 1; F += [t for i in range(segs) for t in ([i, i + 1, n + i], [i + 1, n + i + 1, n + i])]; o = len(P); P += [[s * x0, c[1], c[2]]] + [[s * x0, c[1] + r * np.sin(a), c[2] + r * np.cos(a)] for a in A]; N += [[s, 0, 0]] * (n + 1); F += [[o, o + 1 + i, o + 2 + i] for i in range(segs)] + [[o, o + n, o + 1]]
    P, N, F = np.array(P), np.array(N, float), np.array(F); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); f = (g * N[F].sum(1)).sum(1) < 0; F[f] = F[f][:, ::-1]; put(m, bone, P, N, F, mat, (.006, .006, .0065))
def arch(m, bone, c, r, rt, a0=-22, a1=202, n=57):
    """the scan's torn arch edge: trimmed back to a clean circle and covered with a slim dark moulding that follows the body"""
    s = np.sign(c[0]); A = np.linspace(a0, a1, n)
    V = np.vstack([p['A']['POSITION'][p['F']].reshape(-1, 3) for p in m.P if not p.get('whl')]); V = V[V[:, 0] * s > .8]; d = np.hypot(V[:, 1] - c[1], V[:, 2] - c[2]); a = np.degrees(np.arctan2(V[:, 1] - c[1], V[:, 2] - c[2])) ; a = np.where(a < -90, a + 360, a); x = np.full(n, np.nan)
    for i, q in enumerate(A):
        k = (np.abs(a - q) < 5) & (d > r - .004) & (d < r + .035)
        if k.sum() > 3: x[i] = np.percentile(V[k, 0] * s, 85)
    g = ~np.isnan(x); x = np.interp(A, A[g], x[g]); q = np.pad(x, 4, 'edge'); x = np.convolve(q, np.ones(9) / 9, 'valid'); print('  arch', x.min().round(3), x.max().round(3))
    T = np.radians(A); P = np.c_[s * (x - .002), c[1] + rt * np.sin(T), c[2] + rt * np.cos(T)]; m.tube(P, .0115, 8, bone=bone, color=(.012, .012, .013), rough=.45, metal=.2)
def ring(m, bone, c, x, r0, r1, th, mat, color=(1, 1, 1), gaps=0, gap=10., segs=72, bev=.003):
    """a flat bevelled ring round the axle at x (thickness th outwards), whole or in arcs with gaps (degrees)"""
    P, N, F = [], [], []; s = np.sign(x); arcs = [(0, 360)] if not gaps else [(360 / gaps * k + gap / 2, 360 / gaps * (k + 1) - gap / 2) for k in range(gaps)]; pr = [(r0, 0, -1, 0), (r0, th - bev, -1, 0), (r0 + bev, th, -.4, 1), (r1 - bev, th, .4, 1), (r1, th - bev, 1, 0), (r1, 0, 1, 0)]
    for a, b in arcs:
        n = max(2, int(segs * (b - a) / 360)) + 1; o = len(P); A = np.radians(np.linspace(a, b, n))
        for q in A:
            for r, d, nr, nx in pr: P.append([c[0] + x + s * d, c[1] + r * np.sin(q), c[2] + r * np.cos(q)]); N.append([s * nx, nr * np.sin(q), nr * np.cos(q)])
        k = len(pr)
        for i in range(n - 1):
            for j in range(k - 1): u, v, w, z = o + i * k + j, o + i * k + j + 1, o + (i + 1) * k + j, o + (i + 1) * k + j + 1; F += ([u, w, v], [v, w, z]) if s > 0 else ([u, v, w], [v, z, w])
        if gaps:
            for e in (0, n - 1): i = o + e * k; F += [[i, i + j, i + j + 1][::1 if (e == 0) == (s > 0) else -1] for j in range(1, k - 1)]
    P, N, F = np.array(P), unit(np.array(N)), np.array(F); put(m, bone, P, N, F, mat, color)
def bike(G):
    """The light cycle: hubless wheels that were one piece with the body are cut out; new ones turn round a fixed inner race."""
    m = Anim('tl017_motorcycle_black_cyan', base=BASE_); W = dict(G['bike']); C = {'wheel.F': np.array([0, .3087, .791]), 'wheel.R': np.array([0, .3086, -.785])}; r = .3077; hx = .203; cy = [.07, .55, .62]
    W['parts'] = [p for p in W['parts'] if p['name'].split('.')[0] in ('barrel', 'tread', 'wall', 'bead')]                      # no face, no hub: you look right through
    for n, c in C.items():
        near = lambda: m.sel(fn=lambda P: np.hypot(P[:, 1] - c[1], P[:, 2] - c[2]) < .36)
        for x in (hx, -hx): m.slice([x, 0, 0], [1, 0, 0], near())
        k = 0
        for p in m.P:
            V = p['A']['POSITION']; d = np.hypot(V[:, 1] - c[1], V[:, 2] - c[2]); low = V[:, 1] < c[1]; s = np.where(low, .335, .3125); f = ((d < s) & (np.abs(V[:, 0]) < hx + 1e-4))[p['F']].all(1); k += f.sum(); p['F'] = p['F'][~f]
        m._lab(); print('  ', n, 'cut', k, 'triangles')
    m.bone('wheel.F', 'body', C['wheel.F']); m.bone('wheel.R', 'body', C['wheel.R']); L = m.lightmat(cy, 2.6); dark = m.newmat('Wheel r0.28 m0.60', .28, .6); st = m.newmat('Wheel r0.20 m0.80', .2, .8)
    for n, c in C.items():
        wheel(m, W, c, r, n, side=1, tag='bike')
        for s in (1, -1):
            ring(m, n, c, .172 * s, .190, .226, .012, dark, (.02, .021, .024)); ring(m, n, c, .183 * s, .196, .220, .004, L, gaps=3, gap=9); ring(m, 'body', c, .168 * s, .153, .187, .014, st, (.09, .095, .10)); ring(m, 'body', c, .181 * s, .158, .1615, .003, L, segs=60, bev=.001)
        # inner skin of the race: an open tube seen from inside
        A = np.linspace(0, 2 * np.pi, 61); P = np.array([[c[0] + x, c[1] + .1535 * np.sin(a), c[2] + .1535 * np.cos(a)] for a in A for x in (-.17, .17)]); N = np.array([[0, -np.sin(a), -np.cos(a)] for a in A for x in (0, 1)]); F = []
        for i in range(60): a, b, d, e = 2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 3; F += [[a, d, b], [b, d, e]]
        F = np.array(F); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); F[(g * N[F[:, 0]]).sum(1) < 0] = F[(g * N[F[:, 0]]).sum(1) < 0][:, ::-1]; put(m, 'body', P, N, F, st, (.05, .052, .056))
    C2 = 2 * np.pi * r; both = lambda k: {n: dict(rot=spin(k, 'x')) for n in C}; go = lambda n, T: round(m_speed(m, n) * T / C2)
    addto(m, 'Ride', both(go('Ride', 4.))); addto(m, 'Lean Turn', both(go('Lean Turn', 5.))); v = go('Launch', 4.); addto(m, 'Launch', both(lambda t: v * .8 * np.clip((np.asarray(t, float) - .95) / 3.05, 0, 1) ** 1.4)); return m
def m_speed(m, n): return float(next(a for a in m.J['animations'] if a['name'] == n)['extras']['speed'])
def v017_thunderhawk(G): return road('v017_thunderhawk', G['thunder'], G['thunder'])
def v026_mammothvan(G): return road('v026_mammothvan', G['van_f'], G['van_r'])
JOBS = dict(hypercar=hypercar, supercar=supercar, v017_thunderhawk=v017_thunderhawk, v026_mammothvan=v026_mammothvan, tl050_supercar_silver=silver, tl017_motorcycle_black_cyan=bike)
if __name__ == '__main__':
    av = sys.argv[1:]; out = av[av.index('--out') + 1] if '--out' in av else None; d = av[0]; G = {f[:-5]: json.load(open(os.path.join(d, f))) for f in os.listdir(d) if f.endswith('.json')}
    for i in [a for a in av[1:] if a in JOBS] or JOBS:
        print(i); m = JOBS[i](G); m._lab(); m.J['asset'].setdefault('extras', {})['wheels'] = 'src/wheels/fit.py'; sc = m.J['asset']['extras'].get('sculpt'); m.J['asset']['extras'].pop('reduced', None); m.save(out)
