"""Put a cabin made by the VIG system (src/vig/gen.cjs) into a car, in place of the one it had. For now only the silver supercar.
     NODE_PATH=... node src/vig/gen.cjs /tmp/vig && python3 src/vig/place.py /tmp/vig [--out dir]       then node src/reduce/finish.mjs supercar.js
cabins.json holds the cabin volume, measured under the car's own canopy, and where its front bulkhead and floor sit in the car.
Everything the canopy already does (roof, pillars, windows, visors) is left out; the inside mirror moves with the canopy; the steering wheel has its own bone
and turns with the front wheels in every clip that steers."""
import sys, os, io, json, struct; H_ = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H_, '..', x) for x in ('review', 'wheels', '.')]
from sculpt import *
from animate import Anim, qaxis, qmul, qmat, keys
import build_supercar as S
from fit import put as put_
BASE_ = 'ce92dca'
class Glb:
    """a GLB as a list of pieces in cabin metres: part (its moving node and all parents), slot, points, normals, texture places, colours, triangles"""
    def __init__(g, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g.J = J = json.loads(b[20:20 + n]); g.B = b[28 + n:]; g.parts = []; g.piv = {}; g.rot = {}
        def walk(i, W, chain):
            q = J['nodes'][i]; M = np.eye(4)
            if 'matrix' in q: M = np.array(q['matrix'], float).reshape(4, 4).T
            else: M[:3, :3] = g.R(q.get('rotation', [0, 0, 0, 1])) * np.array(q.get('scale', [1, 1, 1])); M[:3, 3] = q.get('translation', [0, 0, 0])
            W = W @ M
            if 'mesh' not in q: chain = chain + [q['name']]; g.piv[q['name']] = W[:3, 3]; g.rot[q['name']] = W[:3, :3]
            for p in J['meshes'][q['mesh']]['primitives'] if 'mesh' in q else []:
                a = p['attributes']; P = g.acc(a['POSITION']) @ W[:3, :3].T + W[:3, 3]; N = unit(g.acc(a['NORMAL']) @ np.linalg.inv(W[:3, :3])); F = g.acc(p['indices']).astype(int).reshape(-1, 3); g.parts.append(dict(node=chain, slot=J['materials'][p['material']]['name'], P=P, N=N, F=F, uv=g.acc(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else np.zeros((len(P), 2)), C=g.acc(a['COLOR_0'])[:, :3] if 'COLOR_0' in a else np.ones((len(P), 3))))
            for c in q.get('children', []): walk(c, W, chain)
        for r in J['scenes'][J.get('scene', 0)]['nodes']: walk(r, np.eye(4), [])
    @staticmethod
    def R(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    def acc(g, i): a = g.J['accessors'][i]; v = g.J['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; x = np.frombuffer(g.B, {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)); return x.reshape(-1, k).astype(float) if k > 1 else x
    def pic(g, slot, k='base'):
        q = next(m for m in g.J['materials'] if m['name'] == slot); t = dict(base=q['pbrMetallicRoughness'].get('baseColorTexture'), normal=q.get('normalTexture'), glow=q.get('emissiveTexture'))[k]
        if t is None: return None
        v = g.J['bufferViews'][g.J['images'][g.J['textures'][t['index']]['source']]['bufferView']]; return cv2.imdecode(np.frombuffer(g.B, np.uint8, v['byteLength'], v.get('byteOffset', 0)), cv2.IMREAD_UNCHANGED)

def shrink(im, n): return cv2.resize(im, (n, round(n * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA)
def cloth(m, G, slot, name, rough, metal=0., size=256, tint=1., normal=1., mask=False):
    """a material of the Lab with the cabin's own pictures"""
    J = m.J; old = next((i for i, q in enumerate(J['materials']) if q.get('name') == name), None)
    if old is not None: return old
    def tex(im, q): J.setdefault('images', []).append(dict(name=name, mimeType='image/webp', _new=cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes())); J.setdefault('textures', []).append(dict(extensions=dict(EXT_texture_webp=dict(source=len(J['images']) - 1)))); m._ext('EXT_texture_webp'); return len(J['textures']) - 1
    b, n = G.pic(slot), G.pic(slot, 'normal'); b = b if mask else b[:, :, :3]; q = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[tint] * 3 + [1], baseColorTexture=dict(index=tex(shrink(b, size) if len(b) > size else b, 88)), metallicFactor=metal, roughnessFactor=rough))
    if n is not None: q['normalTexture'] = dict(index=tex(shrink(n[:, :, :3], size), 86), scale=normal)
    if mask: q.update(alphaMode='MASK', alphaCutoff=.45, doubleSided=True)
    J['materials'].append(q); return len(J['materials']) - 1

def supercar(d, C):
    m = Anim('supercar', base=BASE_); G = Glb(os.path.join(d, 'supercar.glb')); at = np.array([0, C['place']['floor'], C['place']['front'] - C['design']['vol']['L'] / 2])
    # ---- the old cabin: a flat lid at hood height with boxes on it
    n = 0
    for p in m.P:
        nm = str(m.J['materials'][p['mat']]['name']); V, F = p['A']['POSITION'], p['F']
        if not len(F) or not nm.startswith(('Sculpt', 'Light', 'Skid')): continue
        inv = np.unique(np.round(V, 4), axis=0, return_inverse=True)[1].ravel(); H = inv[F]; N = inv.max() + 1; c = connected_components(coo_matrix((np.ones(len(H) * 2), (np.r_[H[:, 0], H[:, 1]], np.r_[H[:, 1], H[:, 2]])), (N, N)))[1][H[:, 0]]; kill = np.zeros(len(F), bool)
        for q in np.unique(c): T = V[F[c == q]].reshape(-1, 3); lo, hi = T.min(0), T.max(0); kill |= (c == q) & bool(lo[1] > .64 and hi[1] < 1.03 and np.abs(T[:, 0]).max() < .56 and hi[2] < 1.27 and lo[2] > -.57)
        p['F'] = F[~kill]; n += kill.sum()
    m._lab(); print('old cabin:', n, 'triangles')
    edge(m, C); underside(m); next(q for q in m.J['materials'] if q.get('name') == 'Cockpit glass')['extras']['glass'].update(ior=1.25, tint=[.72, .78, .80])      # coated glass: clear to look through, no milky veil
    # ---- the new one
    steer = m.bone('steer', 'body', G.piv['Steering_wheel'] + at); axis = G.rot['Steering_wheel'][:, 2]; mir = np.vstack([q['P'][q['F']].reshape(-1, 3) for q in G.parts if q['slot'] == 'mirror']); mlo, mhi = mir.min(0) - .05, mir.max(0) + .05
    P_ = lambda name, r, k: m.newmat(name, r, k); suede = lambda: cloth(m, G, 'seat', 'Cabin suede', .92, tint=.8)
    LOOK = dict(seat=(suede, None), dashL=(suede, None), wall=(suede, None), wheel=(suede, None), dash=(suede, None), insert=(lambda: cloth(m, G, 'insert', 'Cabin hex leather', .5, tint=.7), None), belt=(lambda: cloth(m, G, 'belt', 'Cabin harness', .7), None), trim=(lambda: cloth(m, G, 'trim', 'Cabin carbon', .22, .1), None), shell=(lambda: cloth(m, G, 'trim', 'Cabin carbon', .22, .1), None),
        floor=(lambda: cloth(m, G, 'floor', 'Cabin carpet', .95, tint=.9), None), floor2=(lambda: cloth(m, G, 'floor', 'Cabin carpet', .95, tint=.9), None), soft=(lambda: cloth(m, G, 'floor', 'Cabin carpet', .95, tint=.9), None), thread=(lambda: cloth(m, G, 'thread', 'Cabin thread', .7, mask=True, size=64), (.27, .75, 0)),
        metal=(lambda: P_('Cabin metal', .3, .8), (.42, .42, .43)), hard=(lambda: P_('Cabin plastic', .6, 0.), (.014, .014, .015)), skin=(lambda: P_('Cabin plastic', .6, 0.), (.014, .014, .015)), rubber=(lambda: P_('Cabin plastic', .6, 0.), (.006, .006, .0065)), gloss=(lambda: P_('Cabin gloss', .12, .1), (.004, .004, .005)), structure=(lambda: P_('Cabin metal', .3, .8), (.4, .03, .02)), switches=(lambda: P_('Cabin plastic', .6, 0.), 'own'), tint=(lambda: P_('Cabin plastic', .6, 0.), 'own'),
        glow=(lambda: m.lightmat((.45, 1, .06), .9), (1, 1, 1)), mirror=(lambda: matid_(m, 'mirror'), (1, 1, 1)), screen=(lambda: screen(m, lit), (1, 1, 1)))
    # the lit displays: only the used corner of the generator's picture, at its full size
    lit = cv2.flip(cv2.imread(os.path.join(d, 'supercar-screens.png')), 0); U = np.vstack([q['uv'] for q in G.parts if q['slot'] == 'screen']); wh = np.array(lit.shape[1::-1]); a, b = np.floor(U.min(0) * wh).astype(int), np.ceil(U.max(0) * wh).astype(int); lit = lit[a[1]:b[1], a[0]:b[0]]; tot = 0
    for q in G.parts:      # the shoulder straps dive into the padding just under their slots: take them up to the slots
        if q['slot'] == 'belt' and q['node'][-1].startswith('SeatBack'):
            slot = next(o for o in G.parts if o['node'] == q['node'] and o['slot'] == 'hard'); y = slot['P'][:, 1].mean(); z = slot['P'][:, 2].max(); e = q['P'][:, 1] > q['P'][:, 1].max() - .013; e &= q['P'][:, 2] < q['P'][e][:, 2].min() + .02; q['P'][e] += [0, y - q['P'][e][:, 1].mean(), z + .002 - q['P'][e][:, 2].mean()]
    for q in G.parts:
        if q['slot'] == 'screen': q['uv'] = (q['uv'] * wh - a) / (b - a)
    for q in G.parts:
        part, slot, P, F, bone = q['node'][-1], q['slot'], q['P'], q['F'], 'body'; c = P[F].mean(1) + at
        if len(F) == 0 or part.startswith('Visor') or part == 'Cabin_T' or slot in ('glass', 'glass2', 'pillar', 'liner', 'lampc'): continue
        if 'Steering_wheel' in q['node']: bone = 'steer'
        if part == 'Cabin_F':
            k = ((P[F].min(1) > mlo) & (P[F].max(1) < mhi)).all(1)
            if k.any(): bone = 'canopy'; F = F[k]
        if bone == 'body' and part.startswith(('Cabin_L', 'Cabin_R', 'Cabin_F', 'Door')): F = F[(P[F][:, :, 1] + at[1]).max(1) < RIM]
        if not len(F): continue
        u = np.unique(F); r = np.zeros(len(P), int); r[u] = np.arange(len(u)); f, col = LOOK[slot]; mat = f(); tex = 'baseColorTexture' in m.J['materials'][mat].get('pbrMetallicRoughness', {}) or 'emissiveTexture' in m.J['materials'][mat]; col = q['C'][u] * .5 if isinstance(col, str) else (1, 1, 1) if col is None else col
        put_(m, bone, P[u] + at, q['N'][u], r[F], mat, col, q['uv'][u] if tex else None); tot += len(F)
    m._lab(); print('new cabin:', tot, 'triangles'); rim(m, C, suede()); turn(m, 'steer', axis)
    return m
# ---- where the car ends and the cabin begins. The cabin's rim runs along its belt; the hull's upper skin (analytic) carries a trim from that rim to under the canopy frame.
Z0 = S.Z0; ZF, ZR = .97, -.545
hull = lambda x, z: S.top(np.abs(x), Z0 - z) + S.carve(np.abs(x), Z0 - z)[0]
def belt(C, z): v = C['design']['vol']; t = (C['place']['front'] - np.asarray(z, float)) / v['L']; q = np.array(v['st']); return np.interp(t, q[:, 0], q[:, 4]) - .012 - .075 * (lambda u: u * u * (3 - 2 * u))(np.clip((np.asarray(z, float) - .74) / .2, 0, 1))      # narrower at the front, where it runs in under the ends of the dash
def edge(m, C):
    """the hull's old opening was cut along its triangles: take away what stands over the cabin and pull the rest back to the rim"""
    n = 0; b = m.bones.index('body')
    for p in m.P:
        if m.J['materials'][p['mat']]['name'] not in ('Silver and lime paint', 'Carbon fibre', 'Skid plank'): continue
        V, F = p['A']['POSITION'], p['F']; ok = (p['A']['JOINTS_0'][:, 0] == b) & (V[:, 1] > .60) & (V[:, 1] < 1.1); i = ok & (np.abs(V[:, 0]) < belt(C, V[:, 2]) + .006) & (V[:, 2] < ZF + .01) & (V[:, 2] > ZR - .01)
        k = i[F].all(1); p['F'] = F[~k]; n += k.sum(); j = np.zeros(len(V), bool); j[np.unique(p['F'])] = True; j &= i; v = V[j]; dx = belt(C, v[:, 2]) + .006 - np.abs(v[:, 0]); df = ZF + .01 - v[:, 2]; dr = v[:, 2] - ZR + .01; w = np.argmin([dx, df, dr], 0); v[:, 0] += np.where(w == 0, dx * np.where(v[:, 0] < 0, -1, 1), 0); v[:, 2] += np.where(w == 1, df, 0) - np.where(w == 2, dr, 0); v[:, 1] = hull(v[:, 0], v[:, 2]); V[j] = v; print('  edge', m.J['materials'][p['mat']]['name'], k.sum(), 'out,', j.sum(), 'points moved')
    m._lab()
def underside(m, glass='Cockpit glass'):
    """a canopy built as a closed bubble has a glass floor, which would lie across the cabin like a milky film: only the outer skin may stay"""
    p = next(p for p in m.P if m.J['materials'][p['mat']].get('name') == glass and len(p['F'])); V = p['A']['POSITION']
    def under():
        T = V[p['F']]; c = T.mean(1); e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; g = unit(np.cross(e1, e2)); out = np.zeros(len(T), bool); d = T[:, :, [0, 2]]; cr = lambda a, b: a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
        for i in np.where(np.abs(g[:, 1]) > .3)[0]:      # a flat-lying piece with more of the glass straight above it
            q = c[i, [0, 2]]; s = np.stack([cr(d[:, (k + 1) % 3] - d[:, k], q - d[:, k]) for k in range(3)], 1); hit = ((s > 1e-9).all(1) | (s < -1e-9).all(1)) & (np.abs(g[:, 1]) > 1e-3); hit[i] = False
            y = T[hit, 0, 1] - ((q[0] - T[hit, 0, 0]) * g[hit, 0] + (q[1] - T[hit, 0, 2]) * g[hit, 2]) / g[hit, 1]; out[i] = (y > c[i, 1] + .02).any()
        return out
    k = under(); T = V[p['F'][k]]; print('glass underside:', k.sum(), 'triangles, y', T[..., 1].min().round(3), 'to', T[..., 1].max().round(3)); p['F'] = p['F'][~k]; m._lab(); assert not under().any(), 'glass still lies across the cabin'
def grid(m, Gr, mat, up, k=13.9, color=(1, 1, 1)):
    Gr = np.asarray(Gr, float); a, b = Gr.shape[:2]; P = Gr.reshape(-1, 3); F = np.array([[i * b + j, i * b + j + 1, (i + 1) * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j] for i in range(a - 1) for j in range(b - 1)]).reshape(-1, 3); g = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if (g @ np.asarray(up, float)).sum() < 0: F = F[:, ::-1]; g = -g
    N = np.zeros_like(P); [np.add.at(N, F[:, q], g) for q in range(3)]; d = lambda ax: np.r_[0, np.cumsum(np.linalg.norm(np.diff(Gr, axis=ax).mean(1 - ax), axis=-1))]; U = np.stack(np.meshgrid(d(0), d(1), indexing='ij'), -1).reshape(-1, 2) * k; put_(m, 'body', P, unit(N), F, mat, color, U)
def rim(m, C, mat):
    h = lambda x, z: hull(x, z) + .008; cw = lambda z: np.asarray(S.H.Cw(np.clip(Z0 - z, .98, 2.95)), float)
    z = np.linspace(ZF + .02, ZR - .075, 48); xi = belt(C, z); path = []
    for s in (1, -1):
        r = np.clip((-.15 - z) / .2, 0, 1); xo = np.maximum(cw(z) + .03, xi + .012) * (1 - r) + (xi + .022) * r; L = [np.stack([s * xi, np.full(len(z), RIM - .075), z], -1),      # the lip always reaches below the top of the cabin's own wall
             np.stack([s * xi, h(xi, z) - .004, z], -1), np.stack([s * (xi + .004), h(xi, z), z], -1)] + [np.stack([s * x, h(x, z), z], -1) for x in (xi + (xo - xi) * t for t in (.25, .5, .75, 1))]; grid(m, np.stack(L, 1), mat, (-s * .6, 1, 0))
        path.append(np.stack([s * (xi + .001), h(xi, z) + .001, z], -1)[(z < .75) & (z > ZR)])
    t = np.linspace(-1, 1, 25)
    for zz, sg in ((np.r_[.885, .90, ZF, ZF + .025 + (1.338 - ZF - .025) * np.sin(np.linspace(0, np.pi / 2, 18))], 1), (np.r_[ZR, ZR, ZR - .004, np.linspace(ZR - .02, ZR - .075, 4)], -1)):
        rows = []
        for i, q in enumerate(zz): w = float(np.maximum(cw(np.array(q)) + .025, belt(C, ZF) + .012 if sg > 0 and q < 1.0 else 0)) * float(np.sqrt(np.clip(1 - max(0, (q - 1.245) / .096) ** 2, .02, 1))) if sg > 0 else float(belt(C, q)) + .012; x = t * w; rows.append(np.stack([x, h(x, np.full(25, q)) - (((.05, .02) if sg > 0 else (.05, .004))[i] if i < 2 else .002 if sg > 0 else 0), np.full(25, q)], -1))
        grid(m, np.stack(rows), mat, (0, 1, -sg * .5))
    for q in path: m.tube(q[::3], .0035, segs=6, bone='body', mat=m.lightmat((.45, 1, .06), .9), color=(1, 1, 1), wear=0)
def turn(m, bone, axis, ratio=2.4):
    """the steering wheel follows the left front hub in every clip that moves it"""
    hub = m.node('hub.FL')
    for a in m.J['animations']:
        c = next((c for c in a['channels'] if c['target'].get('node') == hub and c['target']['path'] == 'rotation'), None)
        if c is None: continue
        s = a['samplers'][c['sampler']]; t, q = m._val(s['input']).ravel(), m._val(s['output']); yaw = np.unwrap(2 * np.arctan2(q[:, 1], q[:, 3])); yaw = (yaw + np.pi) % (2 * np.pi) - np.pi; ex = dict(a.get('extras') or {}); T = max(float(m._val(k['input']).max()) for k in a['samplers']); A = unit(axis)
        from animate import spin; m.play(a['name'], T, {bone: dict(rot=spin(lambda u, t=t, y=yaw: np.interp(u, t, y) * ratio / (2 * np.pi), A))}, extend=True); a['extras'] = ex; print('  steering in', a['name'], 'up to', round(float(np.degrees(np.abs(yaw).max() * ratio))), 'degrees')
RIM = .715
def matid_(m, word): return next(i for i, q in enumerate(m.J['materials']) if (q.get('extras') or {}).get('reflect', {}).get('type') == word)
def screen(m, im):
    old = next((i for i, q in enumerate(m.J['materials']) if q.get('name') == 'Cabin screens'), None)
    if old is not None: return old
    J = m.J; J['images'].append(dict(name='Cabin screens', mimeType='image/webp', _new=cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, 90])[1].tobytes())); J['textures'].append(dict(extensions=dict(EXT_texture_webp=dict(source=len(J['images']) - 1)))); t = dict(index=len(J['textures']) - 1); print('screens', im.shape)
    J['materials'].append(dict(name='Cabin screens', pbrMetallicRoughness=dict(baseColorFactor=[.01, .01, .012, 1], metallicFactor=0, roughnessFactor=.15), emissiveFactor=[1, 1, 1], emissiveTexture=t)); return len(J['materials']) - 1
if __name__ == '__main__':
    d = sys.argv[1]; out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(H_, '..', '..'); C = json.load(open(os.path.join(H_, 'cabins.json'))); m = supercar(d, C['supercar']); m.save(out)
